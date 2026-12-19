// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Reference price for the batch cross: quote base-units per 1 base base-unit.
interface IPriceOracle {
    function midPrice() external view returns (uint64);
}

/// @title MockPriceOracle
/// @notice Owner-set price for testnet demos. Swap for a Chainlink adapter later.
contract MockPriceOracle is IPriceOracle {
    address public owner;
    uint64 private _price;

    event PriceSet(uint64 price);

    error NotOwner();

    constructor(uint64 initialPrice) {
        owner = msg.sender;
        _price = initialPrice;
        emit PriceSet(initialPrice);
    }

    function setPrice(uint64 price) external {
        if (msg.sender != owner) revert NotOwner();
        _price = price;
        emit PriceSet(price);
    }

    function midPrice() external view returns (uint64) {
        return _price;
    }
}
