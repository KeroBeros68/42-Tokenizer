# 📖 Orbital Forge 42 — Documentation

## What FORGE is

FORGE is an ERC-20 token that represents the **reward points** of 42
Mulhouse. A point is given to a student by the owner of the token (`mint`),
can be passed to someone else (`transfer`), and is destroyed when it is
spent (`burn`). Points are whole, so the token has no decimals, and at most
one million can be in circulation at the same time.

| | |
|---|---|
| **Name** | Orbital Forge 42 |
| **Ticker** | FORGE |
| **Network** | Ethereum Sepolia testnet (chain id `11155111`) |
| **Contract address** | `0x02901C1e4366cBE3e61e158036E4757DE038BC8e` |
| **Decimals** | 0 |
| **Maximum supply** | 1 000 000 FORGE in circulation |
| **Owner** | The multisig `0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f`: 2 of 3 signers must agree |
| **Explorer** | [Sepolia Etherscan](https://sepolia.etherscan.io/address/0x02901C1e4366cBE3e61e158036E4757DE038BC8e) |

Only the address identifies the token: anyone can deploy another token
with the same name and ticker.

## Who can do what

| Action | Who |
|---|---|
| Create FORGE (`mint`) | The owner only, within the cap: the multisig, after 2 approvals |
| Send, approve, burn | Any holder, on their own FORGE |
| Spend for someone else (`transferFrom`, `burnFrom`) | An approved address, within the allowance |
| Hand over ownership | The owner proposes, the new owner accepts: each side needs 2 approvals if it is a multisig |
| Renounce ownership | Nobody: the token always keeps an owner |

The owner cannot take, freeze or burn the FORGE of a holder: the contract
has no such function.

## Contents

| Document | What it explains |
|---|---|
| [Usage](usage.md) | What is needed to use the token, and each action step by step, from a browser |
| [Contract reference](contract-reference.md) | How the token works: every function, event and error |
| [Multisig](multisig.md) | The owner of the token: how to mint or change the owner with 2 signatures, and its reference |
