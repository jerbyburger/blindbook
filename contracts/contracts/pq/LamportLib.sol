// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title LamportLib
/// @notice Verifies Lamport one-time signatures. These are hash-based, so their
///         security rests only on SHA-256 preimage resistance. Shor's algorithm,
///         which breaks secp256k1 ECDSA, does not apply. Grover's search only
///         halves the effective security, leaving about 128 bits.
/// @dev Key layout: 256 secret pairs s[i][0], s[i][1]. Public key p[i][b] = sha256(s[i][b]).
///      The contract stores only a 32-byte commitment:
///      sha256(p[0][0] || p[0][1] || ... || p[255][0] || p[255][1]).
///      To sign a 32-byte digest, take bit i (most significant bit first) and reveal
///      s[i][bit_i] for every i. The signer also supplies the opposite half,
///      p[i][1 - bit_i], so the verifier can rebuild the full public key and check
///      it against the commitment. Each key must sign exactly once.
library LamportLib {
    uint256 internal constant BITS = 256;

    function verify(
        bytes32 digest,
        bytes32[256] calldata revealed,
        bytes32[256] calldata otherHalf,
        bytes32 commitment
    ) internal pure returns (bool) {
        bytes memory packed = new bytes(BITS * 64);
        uint256 d = uint256(digest);
        for (uint256 i = 0; i < BITS; ++i) {
            uint256 bit = (d >> (255 - i)) & 1;
            bytes32 h = sha256(abi.encodePacked(revealed[i]));
            bytes32 p0 = bit == 0 ? h : otherHalf[i];
            bytes32 p1 = bit == 0 ? otherHalf[i] : h;
            assembly {
                let ptr := add(add(packed, 32), mul(i, 64))
                mstore(ptr, p0)
                mstore(add(ptr, 32), p1)
            }
        }
        return sha256(packed) == commitment;
    }
}
