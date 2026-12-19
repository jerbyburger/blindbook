// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title ConfidentialToken
/// @notice Minimal token whose balances and transfer amounts are FHE-encrypted
///         (same shape as ERC-7984, trimmed for the dark pool demo).
/// @dev Testnet only: anyone can mint from the faucet. Transfers never revert on
///      insufficient balance: they move 0 instead, so a failed transfer leaks nothing.
contract ConfidentialToken is ZamaBscConfig {
    string public name;
    string public symbol;
    uint8 public immutable decimals;
    uint64 public immutable faucetAmount;

    mapping(address account => euint64) private _balances;
    mapping(address holder => mapping(address operator => bool)) public isOperator;

    event Transfer(address indexed from, address indexed to);
    event OperatorSet(address indexed holder, address indexed operator, bool approved);

    error NotOperator();
    error HandleNotAllowed();

    constructor(string memory name_, string memory symbol_, uint8 decimals_, uint64 faucetAmount_) {
        name = name_;
        symbol = symbol_;
        decimals = decimals_;
        faucetAmount = faucetAmount_;
    }

    function confidentialBalanceOf(address account) external view returns (euint64) {
        return _balances[account];
    }

    /// @notice Testnet faucet. The minted amount is public; balances stay encrypted.
    function faucet() external {
        _credit(msg.sender, FHE.asEuint64(faucetAmount));
        emit Transfer(address(0), msg.sender);
    }

    function setOperator(address operator, bool approved) external {
        isOperator[msg.sender][operator] = approved;
        emit OperatorSet(msg.sender, operator, approved);
    }

    /// @notice Transfer an encrypted amount supplied by the caller (from the browser SDK).
    function confidentialTransfer(
        address to,
        externalEuint64 encryptedAmount,
        bytes calldata inputProof
    ) external returns (euint64) {
        return _transfer(msg.sender, to, FHE.fromExternal(encryptedAmount, inputProof));
    }

    /// @notice Transfer an amount handle the caller already has access to (contract-to-contract).
    function confidentialTransfer(address to, euint64 amount) external returns (euint64) {
        if (!FHE.isSenderAllowed(amount)) revert HandleNotAllowed();
        return _transfer(msg.sender, to, amount);
    }

    /// @notice Operator pull, used by the dark pool for deposits.
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64) {
        if (!isOperator[from][msg.sender]) revert NotOperator();
        if (!FHE.isSenderAllowed(amount)) revert HandleNotAllowed();
        return _transfer(from, to, amount);
    }

    function _transfer(address from, address to, euint64 amount) internal returns (euint64 moved) {
        euint64 fromBal = _balances[from];
        if (!FHE.isInitialized(fromBal)) fromBal = FHE.asEuint64(0);

        // moved = amount if the sender can afford it, else 0.
        moved = FHE.select(FHE.le(amount, fromBal), amount, FHE.asEuint64(0));

        _balances[from] = FHE.sub(fromBal, moved);
        FHE.allowThis(_balances[from]);
        FHE.allow(_balances[from], from);

        _credit(to, moved);

        FHE.allowThis(moved);
        FHE.allow(moved, msg.sender);
        emit Transfer(from, to);
    }

    function _credit(address to, euint64 amount) internal {
        euint64 bal = _balances[to];
        _balances[to] = FHE.isInitialized(bal) ? FHE.add(bal, amount) : amount;
        FHE.allowThis(_balances[to]);
        FHE.allow(_balances[to], to);
    }
}
