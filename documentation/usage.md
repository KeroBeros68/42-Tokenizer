# 🧭 Usage

Everything can be done from a web browser, with MetaMask and Etherscan: no
code is needed.

## What is needed

- **A wallet**: the [MetaMask](https://metamask.io/) extension, on the
  **Sepolia** network. Its recovery phrase gives full control of the
  account: it is never shared or typed on a website.
- **Some Sepolia ETH**, from a free faucet: every transaction pays a fee
  (the gas) in ETH, never in FORGE. Reading is free.
- **The contract address**: `0x02901C1e4366cBE3e61e158036E4757DE038BC8e`.

## See FORGE in MetaMask

In MetaMask, **Import tokens**, then paste the contract address. The ticker
`FORGE` and the decimals `0` are read from the contract.

## Read the token

On [Etherscan](https://sepolia.etherscan.io/address/0x02901C1e4366cBE3e61e158036E4757DE038BC8e#readContract),
**Contract** tab, **Read Contract**:

| Function | Gives |
|---|---|
| `totalSupply` | FORGE in circulation |
| `cap` | the maximum supply, 1 000 000 |
| `balanceOf(account)` | FORGE held by an address |
| `owner` / `pendingOwner` | the owner, and the proposed owner if any |
| `allowance(owner, spender)` | what an address may still spend for another |

## Act on the token

On Etherscan, **Contract** tab, **Write Contract**, then **Connect to
Web3** with MetaMask. Before signing, check in MetaMask which account signs:
the contract only knows that address. All amounts are whole FORGE.

| Action | Function | Who | Result |
|---|---|---|---|
| Create FORGE | `mint(to, amount)` | owner (the multisig) | `to` gets `amount`, the supply goes up |
| Send FORGE | `transfer(to, value)` | holder | the supply does not change |
| Allow another address to spend | `approve(spender, value)` | holder | `spender` may use up to `value` |
| Spend for someone else | `transferFrom(from, to, value)` | approved address | the allowance goes down |
| Destroy FORGE | `burn(value)` | holder | balance and supply go down |
| Destroy for someone else | `burnFrom(account, value)` | approved address | the allowance goes down |

Sending FORGE also works from MetaMask directly: select FORGE, then **Send**.

The owner is the multisig, a contract: nobody calls `mint` on the token
directly. A signer proposes the mint on the multisig, a second approves it,
and the multisig calls `mint`. See [Multisig](multisig.md).

## Hand over ownership

When the owner is a wallet:

1. The owner calls `transferOwnership(newOwner)`: `pendingOwner` now shows
   the new address, and the owner keeps every right.
2. The new owner calls `acceptOwnership()` from its own wallet: it becomes
   the owner.

A wrong address can never accept, so a typo does not lose the token: the
owner simply proposes again. `renounceOwnership` always fails.

Since the owner is now the multisig, both steps go through proposals with
2 approvals: see [Multisig](multisig.md#change-of-owner-move-to-a-new-multisig).

## Check a transaction

Every transaction has a hash (`0x…`), shown by MetaMask. On Etherscan, its
page gives the status (Success or Fail) and, under **Token Transfers**, the
FORGE that moved:

| Transfer | Means |
|---|---|
| from `0x0000…0000` | a mint |
| to `0x0000…0000` | a burn |
| between two addresses | a transfer |

A failed transaction changes nothing, but its gas is still paid.

## Common errors

| Error | Cause |
|---|---|
| Insufficient funds | Not enough Sepolia ETH for the gas |
| `OwnableUnauthorizedAccount` | The signing account is not the owner (or not the pending owner): minting goes through the multisig |
| `NotASigner`, `NotEnoughApprovals`… | Errors of the multisig: see [Multisig](multisig.md#errors) |
| `ERC20ExceededCap` | The mint would take the supply above 1 000 000 |
| `ERC20InsufficientBalance` | Sending or burning more FORGE than held |
| `ERC20InsufficientAllowance` | Spending more than the allowance |
| `RenounceOwnershipDisabled` | `renounceOwnership` was called |
