# 🤝 The multisig owner

The owner of FORGE is not a person but a contract,
`OrbitalForge42Multisig`, in [`code/contracts/OrbitalForge42Multisig.sol`](../code/contracts/OrbitalForge42Multisig.sol).
It has three signers and acts only when 2 of them agree.

| | |
|---|---|
| **Address** | `0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f` |
| **Explorer** | [Sepolia Etherscan](https://sepolia.etherscan.io/address/0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f#code) |
| **Token** | `0x02901C1e4366cBE3e61e158036E4757DE038BC8e` |
| **Signers** | `0x2CFA172d4EccA8097F4039D8D8add7CBf573a3e5`, `0x7af06926DD5824607e5aAEB6E9d563C9D7547879`, `0x1ffa15cBdE740f046D52BCC46d3a56091E678181` |
| **Threshold** | 2 approvals |

The signers and the threshold are fixed: no function can change them.

## 🔄 How an action is made

Every action of the owner goes through a **proposal**, identified by a
number (`0`, `1`, `2`…, in order of creation):

1. **Propose**: a signer creates the proposal. Their approval is counted
   at once.
2. **Approve**: a second signer approves it. The proposal now has 2
   approvals.
3. **Execute**: any signer executes it. The multisig calls the token, and
   the proposal is closed for good.

Each step is a transaction from a different account, so each signer needs
some Sepolia ETH for the gas.

## ✍️ Step by step, on Etherscan

On the [multisig page](https://sepolia.etherscan.io/address/0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f#writeContract),
**Contract** tab, **Write Contract**, then **Connect to Web3** with the
MetaMask account of a signer. Before signing, check in MetaMask which
account is active: the multisig only knows that address.

### Create FORGE

1. Signer A: `proposeMint(to, amount)`, with a whole number of FORGE. The
   transaction emits `ProposalCreated`, whose `proposalId` is the number of
   the new proposal.
2. Signer B: `approve(proposalId)`.
3. Signer A or B: `execute(proposalId)`. On the token, `totalSupply` and
   `balanceOf(to)` go up by `amount`.

### Change of owner: move to a new multisig

The signers cannot be changed, so replacing a signer (a lost key, someone
who leaves) means deploying a new multisig and giving it the token:

1. The current multisig offers the ownership: a signer calls
   `proposeTransferOwnership(newMultisig)`, a second approves, one
   executes. On the token, `pendingOwner` now shows the new multisig; the
   current one keeps every right until the new one accepts.
2. The new multisig accepts: one of **its** signers calls
   `proposeAcceptOwnership()`, a second approves, one executes. On the
   token, `owner` now shows the new multisig.

A pending offer can be replaced by executing another
`proposeTransferOwnership`. The zero address is refused: it would only
cancel the offer.

### Withdraw an approval

While a proposal is not executed, a signer can call `revoke(proposalId)`
to remove their own approval. A proposal cannot be deleted: one that
nobody wants simply stays below the threshold.

## 👁️ Read the multisig

On the multisig page, **Read Contract**, free:

| Function | Gives |
|---|---|
| `token` | the address of the token it owns |
| `THRESHOLD` | `2` |
| `signers(i)` | the signer number `i`, from 0 to 2 |
| `isSigner(account)` | whether `account` is a signer |
| `proposals(id)` | the proposal `id`: `amount`, `to`, `approvalCount`, `action`, `executed` |
| `hasApproved(id, account)` | whether `account` approved the proposal `id` |

In `proposals`, `action` is a number: `0` mint, `1` transfer of ownership,
`2` acceptance of ownership. For an acceptance, `to` and `amount` are 0.

## 📜 Reference

### Write functions

| Function | Effect | Reverts with |
|---|---|---|
| `proposeMint(to, amount)` | Proposes to mint `amount` FORGE to `to`; returns the proposal id | `NotASigner`, `InvalidRecipient`, `InvalidAmount` |
| `proposeTransferOwnership(newOwner)` | Proposes to offer the token's ownership to `newOwner` | `NotASigner`, `InvalidRecipient` |
| `proposeAcceptOwnership()` | Proposes to accept the token's ownership | `NotASigner`, `NotPendingOwner` |
| `approve(proposalId)` | Adds the caller's approval | `NotASigner`, `ProposalNotFound`, `ProposalAlreadyExecuted`, `AlreadyApproved` |
| `revoke(proposalId)` | Removes the caller's approval | `NotASigner`, `ProposalNotFound`, `ProposalAlreadyExecuted`, `NotApproved` |
| `execute(proposalId)` | Calls the token, closes the proposal | `NotASigner`, `ProposalNotFound`, `ProposalAlreadyExecuted`, `NotEnoughApprovals`, or the token's own error |

Every write function is for signers only.

### Events

| Event | Emitted by |
|---|---|
| `ProposalCreated(proposalId, proposer, action, to, amount)` | the three `propose…` functions |
| `ProposalApproved(proposalId, signer)` | `approve` |
| `ApprovalRevoked(proposalId, signer)` | `revoke` |
| `ProposalExecuted(proposalId, executor)` | `execute`, together with the token's own event (`Transfer` from `0x0000…0000` for a mint, `OwnershipTransferStarted` or `OwnershipTransferred`) |

### Errors

| Error | Meaning |
|---|---|
| `NotASigner(caller)` | `caller` is not one of the three signers |
| `InvalidRecipient()` | The zero address was given as receiver or new owner |
| `InvalidAmount()` | A mint of 0 FORGE |
| `NotPendingOwner()` | The token has not offered its ownership to this multisig |
| `ProposalNotFound(proposalId)` | No proposal has this id yet |
| `ProposalAlreadyExecuted(proposalId)` | The proposal is closed |
| `AlreadyApproved(proposalId)` | The caller already approved it (the proposer counts as approving) |
| `NotApproved(proposalId)` | The caller has no approval to revoke |
| `NotEnoughApprovals(proposalId, approvalCount)` | Fewer than 2 approvals |
| `InvalidTokenAddress()`, `InvalidSigner()`, `DuplicateSigner(signer)` | At deployment: zero token, zero signer, or a signer given twice |

If `execute` fails because of the token (`ERC20ExceededCap`, for
example), the whole transaction is canceled: the proposal stays open and
can be executed later.
