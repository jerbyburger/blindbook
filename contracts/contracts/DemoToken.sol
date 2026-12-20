// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @notice Free demo token for BlindBook. Anyone can claim `faucetAmount` once per hour.
contract DemoToken is ERC20 {
    uint256 public immutable faucetAmount;
    uint256 public constant FAUCET_COOLDOWN = 1 hours;
    mapping(address account => uint256) public lastClaim;

    error FaucetCooldown(uint256 availableAt);

    constructor(string memory name_, string memory symbol_, uint256 faucetAmount_) ERC20(name_, symbol_) {
        faucetAmount = faucetAmount_;
    }

    function faucet() external {
        uint256 next = lastClaim[msg.sender] + FAUCET_COOLDOWN;
        if (lastClaim[msg.sender] != 0 && block.timestamp < next) revert FaucetCooldown(next);
        lastClaim[msg.sender] = block.timestamp;
        _mint(msg.sender, faucetAmount);
    }
}
