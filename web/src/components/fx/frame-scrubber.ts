/**
 * Frame-accurate, 60 fps video scrubbing with WebCodecs.
 *
 * A <video> element can only finish about 20 seeks a second, so scroll-scrubbed footage steps. Instead this loads the
 * clip as a raw H.264 (Annex B) stream, splits it into frames itself, and decodes them with VideoDecoder: one keyframe
 * group (GOP) at a time, keeping the frames around the wanted position decoded and reading ahead in the direction of
 * travel. Drawing a decoded frame onto a canvas is then a cheap per-display-frame operation.
 *
 * Encode the stream with one access-unit delimiter per frame and no B-frames (see marketing/higgsfield-site-loops.md):
 *   ffmpeg -i in.mp4 -an -c:v libx264 -bf 0 -g 12 -x264-params aud=1 -bsf:v h264_mp4toannexb -f h264 story.h264
 */

export type FrameScrubber = {
  /** Number of frames in the clip. */
  count: number;
  width: number;
  height: number;
  /** Ask for frame i. Decoding happens in the background; onFrame fires when the wanted frame is ready. */
  want(i: number): void;
  /** Draw frame i, or the nearest decoded frame while i is still decoding. Returns the index drawn, or -1. */
  draw(ctx: CanvasRenderingContext2D, i: number): number;
  dispose(): void;
  /** Counters for tuning: frames decoded, GOPs decoded, total ms spent in decode+flush, draws that had to fall back. */
  stats: { frames: number; gops: number; decodeMs: number; misses: number };
};

type Unit = { data: Uint8Array; key: boolean };

/** Split an Annex B stream into access units (frames), starting a new unit at each delimiter (NAL type 9). */
function splitUnits(buf: Uint8Array): { units: Unit[]; sps: Uint8Array | null } {
  const starts: { at: number; nal: number; type: number }[] = [];
  for (let i = 0; i + 3 < buf.length; i++) {
    if (buf[i] === 0 && buf[i + 1] === 0) {
      const four = buf[i + 2] === 0 && buf[i + 3] === 1;
      if (four || buf[i + 2] === 1) {
        const nal = i + (four ? 4 : 3);
        starts.push({ at: i, nal, type: buf[nal]! & 0x1f });
        i = nal;
      }
    }
  }
  const units: Unit[] = [];
  let sps: Uint8Array | null = null;
  let begin = -1;
  let key = false;
  starts.forEach((s, n) => {
    if (s.type === 7 && !sps) sps = buf.subarray(s.nal, starts[n + 1]?.at ?? buf.length);
    if (s.type === 9) {
      if (begin >= 0) units.push({ data: buf.subarray(begin, s.at), key });
      begin = s.at;
      key = false;
    }
    if (s.type === 5) key = true;
  });
  if (begin >= 0) units.push({ data: buf.subarray(begin), key });
  return { units, sps };
}

const hex = (n: number) => n.toString(16).padStart(2, "0");

export async function loadFrameScrubber(url: string, onFrame: (i: number) => void, signal?: AbortSignal): Promise<FrameScrubber | null> {
  if (typeof VideoDecoder === "undefined") return null;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const { units, sps } = splitUnits(new Uint8Array(await res.arrayBuffer()));
  if (!sps || sps.length < 4 || !units.length || !units[0]!.key) return null;
  // avc1.PPCCLL from the SPS: profile, constraint flags, level.
  const codec = `avc1.${hex(sps[1]!)}${hex(sps[2]!)}${hex(sps[3]!)}`;
  const config: VideoDecoderConfig = { codec, optimizeForLatency: true };
  if (!(await VideoDecoder.isConfigSupported(config)).supported) return null;

  const count = units.length;
  const keyOf = new Int32Array(count);
  for (let i = 0, k = 0; i < count; i++) keyOf[i] = units[i]!.key ? (k = i) : k;
  const gopEnd = (k: number) => {
    let e = k + 1;
    while (e < count && !units[e]!.key) e++;
    return e - 1;
  };

  const frames = new Map<number, VideoFrame>();
  let target = 0;
  let dir = 1;
  let busy = false;
  let dead = false;
  let width = 0;
  let height = 0;
  const stats = { frames: 0, gops: 0, decodeMs: 0, misses: 0 };

  const decoder = new VideoDecoder({
    output: (f) => {
      const i = Math.round(f.timestamp);
      if (dead || frames.has(i)) return void f.close();
      frames.set(i, f);
      stats.frames++;
      width ||= f.displayWidth;
      height ||= f.displayHeight;
      if (i === target) onFrame(i);
    },
    error: () => {
      dead = true;
    },
  });
  decoder.configure(config);

  // Keep the frames near the wanted one (about two GOPs either side); close the rest to free GPU memory.
  const evict = () => {
    const keep = 30;
    for (const [i, f] of frames) {
      if (Math.abs(i - target) > keep) {
        f.close();
        frames.delete(i);
      }
    }
  };

  const decodeGop = async (k: number) => {
    const end = gopEnd(k);
    const t0 = performance.now();
    for (let i = k; i <= end; i++) {
      decoder.decode(new EncodedVideoChunk({ type: i === k ? "key" : "delta", timestamp: i, data: units[i]!.data }));
    }
    await decoder.flush();
    stats.gops++;
    stats.decodeMs += performance.now() - t0;
  };

  // One GOP in flight at a time. When it lands, go after the latest wanted frame, then read ahead one GOP.
  const pump = async () => {
    if (busy || dead) return;
    busy = true;
    try {
      let tried = -1;
      for (;;) {
        if (dead) break;
        evict();
        if (!frames.has(target)) {
          // A GOP that decoded but still lacks the frame is damaged: stop rather than loop on it.
          if (keyOf[target] === tried) break;
          tried = keyOf[target]!;
          await decodeGop(tried);
          continue;
        }
        const ahead = dir > 0 ? gopEnd(keyOf[target]!) + 1 : keyOf[target]! - 1;
        if (ahead >= 0 && ahead < count && !frames.has(ahead)) {
          await decodeGop(keyOf[ahead]!);
          continue;
        }
        break;
      }
    } catch {
      dead = true;
    } finally {
      busy = false;
    }
  };

  // Decode the opening GOP before handing the scrubber over, so the first paint is never blank.
  await decodeGop(0);
  if (dead) return null;

  return {
    count,
    stats,
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    want(i) {
      const n = Math.min(count - 1, Math.max(0, Math.round(i)));
      if (n !== target) dir = n > target ? 1 : -1;
      target = n;
      void pump();
    },
    draw(ctx, i) {
      let f = frames.get(i);
      let at = i;
      if (!f) {
        stats.misses++;
        // Still decoding: show the nearest frame we have rather than a blank or stale-far picture.
        let best = Infinity;
        for (const [j, g] of frames) {
          if (Math.abs(j - i) < best) {
            best = Math.abs(j - i);
            f = g;
            at = j;
          }
        }
      }
      if (!f) return -1;
      ctx.drawImage(f, 0, 0, ctx.canvas.width, ctx.canvas.height);
      return at;
    },
    dispose() {
      dead = true;
      for (const f of frames.values()) f.close();
      frames.clear();
      if (decoder.state !== "closed") decoder.close();
    },
  };
}
