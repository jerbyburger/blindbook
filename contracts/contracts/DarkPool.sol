// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, ebool, euint64, externalEbool, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

import {ConfidentialToken} from "./ConfidentialToken.sol";
import {IPriceOracle} from "./oracle/MockPriceOracle.sol";
import {LamportLib} from "./pq/LamportLib.sol";

/// @title DarkPool
/// @notice Sealed batch auction that crosses encrypted orders at an oracle midpoint,
///         the way TradFi dark pools cross at the NBBO mid.
///
/// What stays encrypted (TFHE, lattice-based, believed post-quantum):
///   order side, order size, limit price, every balance, every fill.
/// What is public:
///   that an address placed an order in an epoch, the epoch's reference price,
///   deposit/withdraw events (not amounts).
///
/// Flow per epoch:
///   1. Open:   traders submit one encrypted order each (side, size, limit).
///   2. close(): after `epochEnd`, anyone snapshots the oracle price.
///   3. settleStep(): pass 1 checks each order's limit and funds and sums the
///      eligible buy and sell volume; then matched = min(buys, sells);
///      pass 2 fills orders first-come-first-served up to `matched` and moves
///      balances. Steps are chunked so each tx stays under the FHE gas (HCU) cap.
///
/// Post-quantum mode: a trader can register a Lamport (hash-based) key. After
/// that, withdrawals also need a one-time Lamport signature, so a future
/// quantum attacker who recovers the wallet's ECDSA key still cannot withdraw.
contract DarkPool is ZamaBscConfig {
    // ---------------------------------------------------------------- types
    enum Phase {
        Open,
        Pass1,
        Pass2,
        Settled
    }

    struct Order {
        address trader;
        ebool isBuy;
        euint64 size;
        euint64 limitPrice;
        euint64 eligible; // size if limit and funds checks passed, else 0
        euint64 filled;
    }

    struct Epoch {
        uint64 endTime;
        uint64 price; // quote base-units per 1 base base-unit
        Phase phase;
        uint32 cursor;
        euint64 totalBuy;
        euint64 totalSell;
        euint64 remBuy;
        euint64 remSell;
    }

    // ------------------------------------------------------------ constants
    uint32 public constant MAX_ORDERS_PER_EPOCH = 32;
    uint64 public constant MAX_ORDER_SIZE = 1e9; // keeps size * price inside uint64
    uint64 public constant MAX_PRICE = 1e10;

    // --------------------------------------------------------------- state
    ConfidentialToken public immutable base;
    ConfidentialToken public immutable quote;
    IPriceOracle public immutable oracle;
    uint64 public immutable epochDuration;

    uint256 public currentEpoch;
    mapping(uint256 epochId => Epoch) public epochs;
    mapping(uint256 epochId => Order[]) private _orders;
    mapping(uint256 epochId => mapping(address trader => bool)) public hasOrder;
    /// @notice Last epoch a trader placed an order in (+1, so 0 means never).
    mapping(address trader => uint256) public lastOrderEpochPlusOne;

    mapping(address trader => euint64) private _baseBal;
    mapping(address trader => euint64) private _quoteBal;

    // post-quantum guard
    mapping(address trader => bytes32) public pqCommitment;
    mapping(address trader => uint256) public pqNonce;

    // -------------------------------------------------------------- events
    event Deposited(address indexed trader, bool isBase);
    event Withdrawn(address indexed trader, bool isBase);
    event OrderPlaced(uint256 indexed epochId, address indexed trader, uint256 index);
    event OrderCancelled(uint256 indexed epochId, address indexed trader, uint256 index);
    event EpochClosed(uint256 indexed epochId, uint64 price);
    event EpochSettled(uint256 indexed epochId);
    event PQKeyRegistered(address indexed trader, bytes32 commitment);

    // -------------------------------------------------------------- errors
    error EpochNotOpen();
    error EpochStillRunning();
    error EpochFull();
    error AlreadyOrdered();
    error NotYourOrder();
    error NothingToSettle();
    error PriceOutOfRange();
    error OrdersPending();
    error PQModeOn();
    error PQModeOff();
    error BadPQSignature();

    constructor(ConfidentialToken base_, ConfidentialToken quote_, IPriceOracle oracle_, uint64 epochDuration_) {
        base = base_;
        quote = quote_;
        oracle = oracle_;
        epochDuration = epochDuration_;
        _openEpoch(0);
    }

    // ============================================================ balances

    /// @notice Pull an encrypted amount from the token into the pool.
    ///         Requires `token.setOperator(pool, true)` first.
    function deposit(bool isBase, externalEuint64 encryptedAmount, bytes calldata inputProof) external {
        ConfidentialToken token = isBase ? base : quote;
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        FHE.allowTransient(amount, address(token));
        euint64 moved = token.confidentialTransferFrom(msg.sender, address(this), amount);
        _setBal(msg.sender, isBase, FHE.add(_bal(msg.sender, isBase), moved));
        emit Deposited(msg.sender, isBase);
    }

    /// @notice Withdraw (only when PQ mode is off). Moves min-or-zero like the token.
    function withdraw(bool isBase, externalEuint64 encryptedAmount, bytes calldata inputProof) external {
        if (pqCommitment[msg.sender] != bytes32(0)) revert PQModeOn();
        _withdraw(isBase, FHE.fromExternal(encryptedAmount, inputProof));
    }

    function confidentialBalances(address trader) external view returns (euint64 baseBal, euint64 quoteBal) {
        return (_baseBal[trader], _quoteBal[trader]);
    }

    // ============================================================== orders

    /// @notice Place one encrypted order in the current epoch.
    /// @param encIsBuy   true = buy base with quote, false = sell base for quote
    /// @param encSize    base units
    /// @param encLimit   buy: max price you accept; sell: min price you accept
    function placeOrder(
        externalEbool encIsBuy,
        externalEuint64 encSize,
        externalEuint64 encLimit,
        bytes calldata inputProof
    ) external returns (uint256 index) {
        uint256 id = currentEpoch;
        Epoch storage e = epochs[id];
        if (e.phase != Phase.Open || block.timestamp >= e.endTime) revert EpochNotOpen();
        if (hasOrder[id][msg.sender]) revert AlreadyOrdered();
        if (_orders[id].length >= MAX_ORDERS_PER_EPOCH) revert EpochFull();

        Order memory o;
        o.trader = msg.sender;
        o.isBuy = FHE.fromExternal(encIsBuy, inputProof);
        o.size = FHE.fromExternal(encSize, inputProof);
        o.limitPrice = FHE.fromExternal(encLimit, inputProof);
        // Oversized orders silently become size 0 (no revert, no leak).
        o.size = FHE.select(FHE.le(o.size, MAX_ORDER_SIZE), o.size, FHE.asEuint64(0));

        FHE.allowThis(o.isBuy);
        FHE.allowThis(o.size);
        FHE.allowThis(o.limitPrice);
        FHE.allow(o.isBuy, msg.sender);
        FHE.allow(o.size, msg.sender);
        FHE.allow(o.limitPrice, msg.sender);

        index = _orders[id].length;
        _orders[id].push(o);
        hasOrder[id][msg.sender] = true;
        lastOrderEpochPlusOne[msg.sender] = id + 1;
        emit OrderPlaced(id, msg.sender, index);
    }

    /// @notice Cancel while the epoch is still open (zeroes the size).
    function cancelOrder(uint256 index) external {
        uint256 id = currentEpoch;
        Epoch storage e = epochs[id];
        if (e.phase != Phase.Open || block.timestamp >= e.endTime) revert EpochNotOpen();
        Order storage o = _orders[id][index];
        if (o.trader != msg.sender) revert NotYourOrder();
        o.size = FHE.asEuint64(0);
        FHE.allowThis(o.size);
        FHE.allow(o.size, msg.sender);
        emit OrderCancelled(id, msg.sender, index);
    }

    function orderCount(uint256 epochId) external view returns (uint256) {
        return _orders[epochId].length;
    }

    function orderAt(
        uint256 epochId,
        uint256 index
    ) external view returns (address trader, ebool isBuy, euint64 size, euint64 limitPrice, euint64 filled) {
        Order storage o = _orders[epochId][index];
        return (o.trader, o.isBuy, o.size, o.limitPrice, o.filled);
    }

    // ========================================================== settlement

    /// @notice Close the running epoch and snapshot the oracle midpoint.
    ///         An empty epoch is settled immediately and the next one opens.
    function close() external {
        uint256 id = currentEpoch;
        Epoch storage e = epochs[id];
        if (e.phase != Phase.Open) revert EpochNotOpen();
        if (block.timestamp < e.endTime) revert EpochStillRunning();

        uint64 p = oracle.midPrice();
        if (p == 0 || p > MAX_PRICE) revert PriceOutOfRange();
        e.price = p;
        emit EpochClosed(id, p);

        if (_orders[id].length == 0) {
            _finish(id);
            return;
        }
        e.phase = Phase.Pass1;
        e.totalBuy = FHE.asEuint64(0);
        e.totalSell = FHE.asEuint64(0);
        FHE.allowThis(e.totalBuy);
        FHE.allowThis(e.totalSell);
    }

    /// @notice Process up to `maxOrders` orders of the closing epoch. Anyone can call.
    /// @return done true once the epoch is fully settled
    function settleStep(uint256 epochId, uint32 maxOrders) external returns (bool done) {
        Epoch storage e = epochs[epochId];
        Order[] storage list = _orders[epochId];
        uint32 n = uint32(list.length);

        if (e.phase == Phase.Pass1) {
            uint32 end = _min32(e.cursor + maxOrders, n);
            for (uint32 i = e.cursor; i < end; ++i) _pass1(e, list[i]);
            e.cursor = end;
            if (end == n) {
                euint64 matched = FHE.min(e.totalBuy, e.totalSell);
                e.remBuy = matched;
                e.remSell = matched;
                FHE.allowThis(e.remBuy);
                FHE.allowThis(e.remSell);
                e.phase = Phase.Pass2;
                e.cursor = 0;
            }
            return false;
        }
        if (e.phase == Phase.Pass2) {
            uint32 end = _min32(e.cursor + maxOrders, n);
            for (uint32 i = e.cursor; i < end; ++i) _pass2(e, list[i]);
            e.cursor = end;
            if (end == n) {
                _finish(epochId);
                return true;
            }
            return false;
        }
        revert NothingToSettle();
    }

    /// Pass 1: is the order inside its limit and funded? Add it to its side's total.
    function _pass1(Epoch storage e, Order storage o) internal {
        uint64 p = e.price;
        ebool isBuy = o.isBuy;

        // buy needs mid <= limit, sell needs mid >= limit
        ebool priceOk = FHE.select(isBuy, FHE.ge(o.limitPrice, p), FHE.le(o.limitPrice, p));

        euint64 cost = FHE.mul(o.size, p);
        ebool fundsOk = FHE.select(
            isBuy,
            FHE.le(cost, _balOrZero(o.trader, false)),
            FHE.le(o.size, _balOrZero(o.trader, true))
        );

        euint64 zero = FHE.asEuint64(0);
        o.eligible = FHE.select(FHE.and(priceOk, fundsOk), o.size, zero);
        FHE.allowThis(o.eligible);

        e.totalBuy = FHE.add(e.totalBuy, FHE.select(isBuy, o.eligible, zero));
        e.totalSell = FHE.add(e.totalSell, FHE.select(isBuy, zero, o.eligible));
        FHE.allowThis(e.totalBuy);
        FHE.allowThis(e.totalSell);
    }

    /// Pass 2: fill first-come-first-served up to the matched volume and move balances.
    function _pass2(Epoch storage e, Order storage o) internal {
        ebool isBuy = o.isBuy;
        euint64 fill = FHE.min(o.eligible, FHE.select(isBuy, e.remBuy, e.remSell));

        e.remBuy = FHE.select(isBuy, FHE.sub(e.remBuy, fill), e.remBuy);
        e.remSell = FHE.select(isBuy, e.remSell, FHE.sub(e.remSell, fill));
        FHE.allowThis(e.remBuy);
        FHE.allowThis(e.remSell);

        euint64 notional = FHE.mul(fill, e.price);
        address t = o.trader;
        euint64 b = _balOrZero(t, true);
        euint64 q = _balOrZero(t, false);
        // Both branches are computed for every order, so the side never leaks.
        _setBal(t, true, FHE.select(isBuy, FHE.add(b, fill), FHE.sub(b, fill)));
        _setBal(t, false, FHE.select(isBuy, FHE.sub(q, notional), FHE.add(q, notional)));

        o.filled = fill;
        FHE.allowThis(o.filled);
        FHE.allow(o.filled, t);
    }

    function _finish(uint256 id) internal {
        epochs[id].phase = Phase.Settled;
        emit EpochSettled(id);
        _openEpoch(id + 1);
    }

    function _openEpoch(uint256 id) internal {
        currentEpoch = id;
        epochs[id].endTime = uint64(block.timestamp) + epochDuration;
        epochs[id].phase = Phase.Open;
    }

    // ===================================================== post-quantum mode

    /// @notice Turn on PQ mode by committing to a Lamport public key.
    ///         One-way: once on, every withdrawal needs a Lamport signature.
    function registerPQKey(bytes32 commitment) external {
        if (pqCommitment[msg.sender] != bytes32(0)) revert PQModeOn();
        pqCommitment[msg.sender] = commitment;
        emit PQKeyRegistered(msg.sender, commitment);
    }

    /// @notice What the trader signs with their Lamport key for a PQ withdrawal.
    function pqWithdrawDigest(
        address trader,
        bool isBase,
        externalEuint64 encryptedAmount,
        bytes32 nextCommitment
    ) public view returns (bytes32) {
        return
            sha256(
                abi.encode(
                    block.chainid,
                    address(this),
                    trader,
                    pqNonce[trader],
                    isBase,
                    externalEuint64.unwrap(encryptedAmount),
                    nextCommitment
                )
            );
    }

    /// @notice Withdraw in PQ mode. Each signature burns the key; `nextCommitment` rotates it.
    function withdrawPQ(
        bool isBase,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        bytes32 nextCommitment,
        bytes32[256] calldata revealed,
        bytes32[256] calldata otherHalf
    ) external {
        bytes32 commitment = pqCommitment[msg.sender];
        if (commitment == bytes32(0)) revert PQModeOff();
        bytes32 digest = pqWithdrawDigest(msg.sender, isBase, encryptedAmount, nextCommitment);
        if (!LamportLib.verify(digest, revealed, otherHalf, commitment)) revert BadPQSignature();
        pqNonce[msg.sender] += 1;
        pqCommitment[msg.sender] = nextCommitment;
        _withdraw(isBase, FHE.fromExternal(encryptedAmount, inputProof));
    }

    // ============================================================= helpers

    function _withdraw(bool isBase, euint64 amount) internal {
        uint256 last = lastOrderEpochPlusOne[msg.sender];
        if (last != 0 && epochs[last - 1].phase != Phase.Settled) revert OrdersPending();

        ConfidentialToken token = isBase ? base : quote;
        euint64 bal = _balOrZero(msg.sender, isBase);
        euint64 out = FHE.select(FHE.le(amount, bal), amount, FHE.asEuint64(0));
        _setBal(msg.sender, isBase, FHE.sub(bal, out));

        FHE.allowTransient(out, address(token));
        token.confidentialTransfer(msg.sender, out);
        emit Withdrawn(msg.sender, isBase);
    }

    function _bal(address t, bool isBase) internal returns (euint64) {
        return _balOrZero(t, isBase);
    }

    function _balOrZero(address t, bool isBase) internal returns (euint64 v) {
        v = isBase ? _baseBal[t] : _quoteBal[t];
        if (!FHE.isInitialized(v)) v = FHE.asEuint64(0);
    }

    function _setBal(address t, bool isBase, euint64 v) internal {
        if (isBase) _baseBal[t] = v;
        else _quoteBal[t] = v;
        FHE.allowThis(v);
        FHE.allow(v, t);
    }

    function _min32(uint32 a, uint32 b) private pure returns (uint32) {
        return a < b ? a : b;
    }
}
