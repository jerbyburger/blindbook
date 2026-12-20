// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// @notice Chainlink price feed interface (AggregatorV3).
interface IAggregatorV3 {
    function decimals() external view returns (uint8);

    function latestRoundData()
        external
        view
        returns (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound);
}

/// @title Encryptic
/// @notice Sealed-batch order book that crosses orders at the Chainlink midpoint price.
///
/// While a round is open, nobody can read an order: the chain only holds
///   - a commitment: keccak256(abi.encode(trader, isBuy, size, limitPrice, salt)), and
///   - the order sealed with ML-KEM-768 (post-quantum, FIPS 203) + AES-256-GCM to the
///     settlement key published in `sealKey`.
/// After the round closes, the settlement service (or the trader, who keeps the salt)
/// reveals each order; the contract checks it against its commitment, then matches
/// all revealed orders at one price, first come first served.
///
/// Liveness: if an order is never revealed, it is simply skipped once the reveal window
/// ends. Orders never lock funds, so balances can always be withdrawn.
contract Encryptic is Ownable {
    using SafeERC20 for IERC20;

    enum Phase {
        Open,
        Reveal,
        Settled
    }

    struct Epoch {
        uint64 endTime;
        uint64 revealDeadline;
        uint128 price; // USD per 1 base token, 8 decimals (Chainlink scale)
        Phase phase;
        uint32 liveOrders; // placed minus cancelled
        uint32 revealed;
    }

    struct Order {
        address trader;
        bytes32 commitment; // zero once cancelled
        bool revealed;
        bool isBuy;
        uint128 size; // base token units
        uint128 limitPrice; // 8 decimals
        uint128 filled;
    }

    uint32 public constant MAX_ORDERS_PER_EPOCH = 32;
    uint256 public constant MAX_SEALED_BYTES = 2048;
    uint256 public constant PRICE_SCALE = 1e8;
    uint256 public constant MAX_PRICE_AGE = 1 hours;

    IERC20 public immutable base;
    IERC20 public immutable quote;
    IAggregatorV3 public immutable priceFeed;
    uint64 public immutable epochDuration;
    uint64 public immutable revealWindow;

    /// @notice ML-KEM-768 public key that orders are sealed to.
    bytes public sealKey;

    uint256 public currentEpoch;
    mapping(uint256 epochId => Epoch) public epochs;
    mapping(uint256 epochId => Order[]) private _orders;
    mapping(uint256 epochId => bytes[]) private _sealed;
    /// @notice Index of a trader's order in an epoch, plus one (0 = none).
    mapping(uint256 epochId => mapping(address trader => uint256)) public orderIndexPlusOne;

    mapping(address trader => uint256) public baseBalance;
    mapping(address trader => uint256) public quoteBalance;

    event SealKeyUpdated(bytes32 keyHash);
    event Deposited(address indexed trader, bool isBase, uint256 amount);
    event Withdrawn(address indexed trader, bool isBase, uint256 amount);
    event OrderPlaced(uint256 indexed epochId, address indexed trader, uint256 index);
    event OrderCancelled(uint256 indexed epochId, address indexed trader, uint256 index);
    event EpochClosed(uint256 indexed epochId, uint256 price, uint64 revealDeadline);
    event OrderRevealed(uint256 indexed epochId, uint256 index);
    event Filled(uint256 indexed epochId, address indexed trader, bool isBuy, uint256 size, uint256 notional);
    event EpochSettled(uint256 indexed epochId, uint256 price, uint256 matchedSize);
    event EpochOpened(uint256 indexed epochId, uint64 endTime);

    error EpochNotOpen();
    error EpochStillRunning();
    error EpochFull();
    error AlreadyOrdered();
    error NotYourOrder();
    error NotRevealPhase();
    error RevealStillRunning();
    error NoSealKey();
    error SealedTooLarge();
    error BadPrice();
    error StalePrice();
    error BadFeed();
    error InsufficientBalance();
    error LengthMismatch();
    error ZeroAmount();

    constructor(
        IERC20 base_,
        IERC20 quote_,
        IAggregatorV3 priceFeed_,
        uint64 epochDuration_,
        uint64 revealWindow_,
        bytes memory sealKey_
    ) Ownable(msg.sender) {
        if (priceFeed_.decimals() != 8) revert BadFeed();
        base = base_;
        quote = quote_;
        priceFeed = priceFeed_;
        epochDuration = epochDuration_;
        revealWindow = revealWindow_;
        if (sealKey_.length > 0) _setSealKey(sealKey_);
        _openEpoch(0);
    }

    // ============================================================ admin

    /// @notice Rotate the settlement key. Orders already sealed to the old key can still
    ///         be revealed by their traders.
    function setSealKey(bytes calldata key) external onlyOwner {
        _setSealKey(key);
    }

    function _setSealKey(bytes memory key) internal {
        sealKey = key;
        emit SealKeyUpdated(keccak256(key));
    }

    // ========================================================= balances

    function deposit(bool isBase, uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        (isBase ? base : quote).safeTransferFrom(msg.sender, address(this), amount);
        if (isBase) baseBalance[msg.sender] += amount;
        else quoteBalance[msg.sender] += amount;
        emit Deposited(msg.sender, isBase, amount);
    }

    function withdraw(bool isBase, uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        if (isBase) {
            if (baseBalance[msg.sender] < amount) revert InsufficientBalance();
            baseBalance[msg.sender] -= amount;
        } else {
            if (quoteBalance[msg.sender] < amount) revert InsufficientBalance();
            quoteBalance[msg.sender] -= amount;
        }
        (isBase ? base : quote).safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, isBase, amount);
    }

    // =========================================================== orders

    /// @param commitment keccak256(abi.encode(trader, isBuy, size, limitPrice, salt)), salt random per order
    /// @param sealedOrder the order sealed to `sealKey` (ML-KEM-768 ciphertext || AES-GCM payload)
    function placeOrder(bytes32 commitment, bytes calldata sealedOrder) external returns (uint256 index) {
        if (sealKey.length == 0) revert NoSealKey();
        if (sealedOrder.length > MAX_SEALED_BYTES) revert SealedTooLarge();
        uint256 id = currentEpoch;
        Epoch storage e = epochs[id];
        // An expired round with no live orders rolls over here, so nobody has to pay to close it.
        if (e.phase == Phase.Open && block.timestamp >= e.endTime && e.liveOrders == 0) {
            emit EpochClosed(id, 0, uint64(block.timestamp));
            _finish(id, 0);
            id = currentEpoch;
            e = epochs[id];
        }
        if (e.phase != Phase.Open || block.timestamp >= e.endTime) revert EpochNotOpen();
        if (orderIndexPlusOne[id][msg.sender] != 0) revert AlreadyOrdered();
        if (_orders[id].length >= MAX_ORDERS_PER_EPOCH) revert EpochFull();

        index = _orders[id].length;
        Order storage o = _orders[id].push();
        o.trader = msg.sender;
        o.commitment = commitment;
        _sealed[id].push(sealedOrder);
        orderIndexPlusOne[id][msg.sender] = index + 1;
        e.liveOrders += 1;
        emit OrderPlaced(id, msg.sender, index);
    }

    function cancelOrder() external {
        uint256 id = currentEpoch;
        Epoch storage e = epochs[id];
        if (e.phase != Phase.Open || block.timestamp >= e.endTime) revert EpochNotOpen();
        uint256 plusOne = orderIndexPlusOne[id][msg.sender];
        if (plusOne == 0) revert NotYourOrder();
        Order storage o = _orders[id][plusOne - 1];
        if (o.commitment == bytes32(0)) revert NotYourOrder();
        o.commitment = bytes32(0);
        e.liveOrders -= 1;
        emit OrderCancelled(id, msg.sender, plusOne - 1);
    }

    // ==================================================== close / reveal / settle

    /// @notice Anyone may close the round once its time is up. Snapshots the Chainlink price.
    function close() external {
        uint256 id = currentEpoch;
        Epoch storage e = epochs[id];
        if (e.phase != Phase.Open) revert EpochNotOpen();
        if (block.timestamp < e.endTime) revert EpochStillRunning();

        uint256 p = _readPrice();
        e.price = uint128(p);
        if (e.liveOrders == 0) {
            emit EpochClosed(id, p, uint64(block.timestamp));
            _finish(id, 0);
            return;
        }
        e.phase = Phase.Reveal;
        e.revealDeadline = uint64(block.timestamp) + revealWindow;
        emit EpochClosed(id, p, e.revealDeadline);
    }

    /// @notice Reveal orders of a closed round. Entries that do not match their commitment,
    ///         were cancelled, or are already revealed are skipped, so one bad entry cannot
    ///         block a batch.
    function reveal(
        uint256 epochId,
        uint256[] calldata indices,
        bool[] calldata isBuy,
        uint128[] calldata size,
        uint128[] calldata limitPrice,
        bytes32[] calldata salt
    ) external {
        uint256 n = indices.length;
        if (isBuy.length != n || size.length != n || limitPrice.length != n || salt.length != n) {
            revert LengthMismatch();
        }
        Epoch storage e = epochs[epochId];
        if (e.phase != Phase.Reveal) revert NotRevealPhase();
        Order[] storage list = _orders[epochId];

        for (uint256 k; k < n; ++k) {
            uint256 i = indices[k];
            if (i >= list.length) continue;
            Order storage o = list[i];
            if (o.revealed || o.commitment == bytes32(0)) continue;
            bytes32 h = keccak256(abi.encode(o.trader, isBuy[k], size[k], limitPrice[k], salt[k]));
            if (h != o.commitment) continue;
            o.revealed = true;
            o.isBuy = isBuy[k];
            o.size = size[k];
            o.limitPrice = limitPrice[k];
            e.revealed += 1;
            emit OrderRevealed(epochId, i);
        }
    }

    /// @notice Match every revealed order at the round's price. Callable once all live orders
    ///         are revealed, or by anyone after the reveal window.
    function settle(uint256 epochId) external {
        Epoch storage e = epochs[epochId];
        if (e.phase != Phase.Reveal) revert NotRevealPhase();
        if (e.revealed < e.liveOrders && block.timestamp < e.revealDeadline) revert RevealStillRunning();

        Order[] storage list = _orders[epochId];
        uint256 n = list.length;
        uint256 p = e.price;
        uint256[] memory eligible = new uint256[](n);
        uint256 totalBuy;
        uint256 totalSell;

        for (uint256 i; i < n; ++i) {
            Order storage o = list[i];
            if (!o.revealed || o.size == 0) continue;
            if (o.isBuy) {
                if (o.limitPrice < p) continue;
                if (quoteBalance[o.trader] < _ceilNotional(o.size, p)) continue;
                eligible[i] = o.size;
                totalBuy += o.size;
            } else {
                if (o.limitPrice > p) continue;
                if (baseBalance[o.trader] < o.size) continue;
                eligible[i] = o.size;
                totalSell += o.size;
            }
        }

        uint256 matched = totalBuy < totalSell ? totalBuy : totalSell;
        uint256 remBuy = matched;
        uint256 remSell = matched;

        for (uint256 i; i < n && (remBuy > 0 || remSell > 0); ++i) {
            if (eligible[i] == 0) continue;
            Order storage o = list[i];
            address t = o.trader;
            if (o.isBuy) {
                uint256 fill = eligible[i] < remBuy ? eligible[i] : remBuy;
                if (fill == 0) continue;
                remBuy -= fill;
                uint256 cost = _ceilNotional(fill, p); // buyers round up
                quoteBalance[t] -= cost;
                baseBalance[t] += fill;
                o.filled = uint128(fill);
                emit Filled(epochId, t, true, fill, cost);
            } else {
                uint256 fill = eligible[i] < remSell ? eligible[i] : remSell;
                if (fill == 0) continue;
                remSell -= fill;
                uint256 proceeds = (fill * p) / PRICE_SCALE; // sellers round down
                baseBalance[t] -= fill;
                quoteBalance[t] += proceeds;
                o.filled = uint128(fill);
                emit Filled(epochId, t, false, fill, proceeds);
            }
        }

        _finish(epochId, matched);
    }

    // ============================================================ views

    function orderCount(uint256 epochId) external view returns (uint256) {
        return _orders[epochId].length;
    }

    function orderAt(uint256 epochId, uint256 index) external view returns (Order memory) {
        return _orders[epochId][index];
    }

    function sealedOrderAt(uint256 epochId, uint256 index) external view returns (bytes memory) {
        return _sealed[epochId][index];
    }

    /// @notice Latest Chainlink price, 8 decimals.
    function currentPrice() external view returns (uint256) {
        return _readPrice();
    }

    // ========================================================= internal

    function _readPrice() internal view returns (uint256) {
        (, int256 answer, , uint256 updatedAt, ) = priceFeed.latestRoundData();
        if (answer <= 0) revert BadPrice();
        if (block.timestamp > updatedAt + MAX_PRICE_AGE) revert StalePrice();
        return uint256(answer);
    }

    function _ceilNotional(uint256 size, uint256 p) internal pure returns (uint256) {
        return (size * p + PRICE_SCALE - 1) / PRICE_SCALE;
    }

    function _finish(uint256 id, uint256 matched) internal {
        Epoch storage e = epochs[id];
        e.phase = Phase.Settled;
        emit EpochSettled(id, e.price, matched);
        _openEpoch(id + 1);
    }

    function _openEpoch(uint256 id) internal {
        currentEpoch = id;
        uint64 end = uint64(block.timestamp) + epochDuration;
        epochs[id].endTime = end;
        emit EpochOpened(id, end);
    }
}
