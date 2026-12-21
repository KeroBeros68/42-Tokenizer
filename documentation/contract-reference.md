# 📜 Contract reference

`OrbitalForge42`, in [`code/contracts/OrbitalForge42.sol`](../code/contracts/OrbitalForge42.sol),
compiled with Solidity `0.8.39` (optimizer on, 200 runs) and built on
OpenZeppelin Contracts 5.6.1:

```
OrbitalForge42 is Ownable2Step, ERC20, ERC20Burnable, ERC20Capped
```

All amounts are whole FORGE, since `decimals()` is 0.

The owner of the deployed token is the multisig: the functions marked
"owner" below are called by it, after 2 approvals. Its own functions are
in [Multisig](multisig.md), section Reference.

## 👁️ Read functions

Free to call, no transaction needed.

| Function | Returns |
|---|---|
| `name()` | `"Orbital Forge 42"` |
| `symbol()` | `"FORGE"` |
| `decimals()` | `0` |
| `totalSupply()` | FORGE in circulation |
| `cap()` | `1000000`, the maximum supply |
| `MAX_SUPPLY()` | `1000000`, the constant given to the cap |
| `balanceOf(account)` | FORGE held by `account` |
| `allowance(owner, spender)` | FORGE that `spender` may still spend for `owner` |
| `owner()` | the current owner |
| `pendingOwner()` | the proposed owner, or `0x0000…0000` if none |
| `renounceOwnership()` | always reverts with `RenounceOwnershipDisabled` |

`renounceOwnership` is `pure`, so tools list it among the read functions.

## ✍️ Write functions

Each is a transaction: signed, and paid in gas.

| Function | Who | Effect | Reverts with |
|---|---|---|---|
| `mint(to, amount)` | owner | Creates `amount` FORGE for `to` | `OwnableUnauthorizedAccount`, `ERC20InvalidReceiver`, `ERC20ExceededCap` |
| `transfer(to, value)` | any holder | Moves `value` FORGE to `to` | `ERC20InsufficientBalance`, `ERC20InvalidReceiver` |
| `approve(spender, value)` | any holder | Lets `spender` spend up to `value` of the caller's FORGE | `ERC20InvalidSpender` |
| `transferFrom(from, to, value)` | approved spender | Moves `value` FORGE from `from` to `to`, lowers the allowance | `ERC20InsufficientAllowance`, `ERC20InsufficientBalance` |
| `burn(value)` | any holder | Destroys `value` of the caller's FORGE | `ERC20InsufficientBalance` |
| `burnFrom(account, value)` | approved spender | Destroys `value` FORGE of `account`, lowers the allowance | `ERC20InsufficientAllowance`, `ERC20InsufficientBalance` |
| `transferOwnership(newOwner)` | owner | Proposes `newOwner` | `OwnableUnauthorizedAccount` |
| `acceptOwnership()` | pending owner | Becomes the owner | `OwnableUnauthorizedAccount` |

An allowance set to the maximum `uint256` is never lowered: it is unlimited.

## 📣 Events

| Event | Emitted by |
|---|---|
| `Transfer(from, to, value)` | `transfer`, `transferFrom`; `mint` with `from` = `0x0000…0000`; `burn`, `burnFrom` with `to` = `0x0000…0000` |
| `Approval(owner, spender, value)` | `approve` |
| `OwnershipTransferStarted(previousOwner, newOwner)` | `transferOwnership` |
| `OwnershipTransferred(previousOwner, newOwner)` | the deployment, `acceptOwnership` |

## 🚨 Errors

| Error | Meaning |
|---|---|
| `OwnableUnauthorizedAccount(account)` | `account` is not allowed: not the owner, or not the pending owner |
| `OwnableInvalidOwner(owner)` | Deployment with the zero address as owner |
| `RenounceOwnershipDisabled()` | `renounceOwnership` was called |
| `ERC20ExceededCap(increasedSupply, cap)` | The mint would take the supply above the cap |
| `ERC20InsufficientBalance(sender, balance, needed)` | Not enough FORGE |
| `ERC20InsufficientAllowance(spender, allowance, needed)` | The allowance is too small |
| `ERC20InvalidReceiver(receiver)` | Sending or minting to the zero address; burning is the only way to it |
| `ERC20InvalidSender(sender)` | Sending from the zero address |
| `ERC20InvalidSpender(spender)` | Approving the zero address |
