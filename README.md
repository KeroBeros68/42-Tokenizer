*This project has been created as part of the 42 curriculum by kebertra.*

# 🪐 Orbital Forge 42

## 📝 Description

Orbital Forge 42 (**FORGE**) is an **ERC-20 token** used as the reward
points of 42 Mulhouse. Students earn FORGE by helping the school or taking
part in events, then **burn** them to get goodies. Only the owner of the
contract can create new FORGE, and never more than one million at a time.
That owner is not a single wallet but a **multisig contract**: creating
FORGE needs the approval of 2 of its 3 signers.

| | |
|---|---|
| **Name** | Orbital Forge 42 |
| **Ticker** | FORGE |
| **Standard** | ERC-20 |
| **Network** | Ethereum **Sepolia** testnet (chain id `11155111`) |
| **Contract address** | [`0x02901C1e4366cBE3e61e158036E4757DE038BC8e`](https://sepolia.etherscan.io/address/0x02901C1e4366cBE3e61e158036E4757DE038BC8e) |
| **Decimals** | 0: one FORGE is one point, it cannot be split |
| **Maximum supply** | 1 000 000 FORGE in circulation |
| **Owner** | The multisig [`0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f`](https://sepolia.etherscan.io/address/0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f) (2 of 3 signatures) |
| **Source code** | Both contracts verified on [Etherscan](https://sepolia.etherscan.io/address/0x02901C1e4366cBE3e61e158036E4757DE038BC8e#code), Blockscout and Sourcify |

The token is built on [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts/5.x/)
5.6.1, and the project uses Hardhat 3 with TypeScript and viem.

| Feature | What it does |
|---|---|
| **Capped mint** | `mint` creates FORGE for any address: owner only, and the supply can never go above 1 000 000 |
| **Burn** | Any holder destroys their own FORGE (`burn`), or the FORGE they were approved for (`burnFrom`) |
| **Two-step ownership** | The owner proposes a new owner, who must accept: a mistyped address can never take control |
| **No renouncing** | `renounceOwnership` always fails: the token can never be left without an owner |
| **Standard ERC-20** | `transfer`, `approve`, `transferFrom`, `allowance`, `balanceOf`, `totalSupply` |
| **Multisig owner** (bonus) | Every owner action (mint, change of owner) is proposed by a signer and executed only once 2 of the 3 signers approved it |
| **Unit tests** | 53 tests on a local blockchain: 25 for the token, 28 for the multisig |

## 📐 Theory

### 📒 A token is a ledger

A blockchain is a **ledger** shared by thousands of computers: anyone can
read it, and a line can only be added if it is signed by the owner of the
account. Ethereum lets programs, the **smart contracts**, live in this
ledger.

A token is such a program: it keeps a table `address → balance`. When Alice
sends 10 FORGE to Bob, nothing travels: the contract takes 10 from her line
and adds 10 to his. A **wallet** (MetaMask) does not hold any token either:
it holds the **private key** that signs Alice's transactions. Whoever has
the key controls the balance.

### ⛽ Native coin and gas

Every transaction makes the computers of the network work, and that work is
paid in **gas**, in the **native coin** of the network: ETH on Ethereum,
test ETH on Sepolia. FORGE cannot pay for gas. A student holding FORGE but
no ETH cannot send or burn them.

Sepolia is a **testnet**: it works exactly like Ethereum, but its ETH is
free (given by a faucet) and has no value. Deploying there costs nothing
real, and the contract is public, verifiable and usable by anyone.

### 🔑 Mint, burn and the cap

- `mint` **creates** FORGE: the total supply goes up.
- `burn` **destroys** FORGE: the total supply goes down.
- `transfer` **moves** FORGE: the total supply does not change.

The cap limits the FORGE **in circulation**, not the total ever minted:
when a student burns 10 FORGE for a goodie, 10 more can be minted later.

### ✍️ Allowances

`approve(spender, 50)` lets another address spend up to 50 of my FORGE with
`transferFrom` or `burnFrom`. It is how an application can take tokens on
my behalf, within a limit I chose. Every use lowers the allowance.

### 🤝 Multisig

A **multisig** ("multi-signature") is an account that acts only when
several keys agree. Here it is a smart contract: it is the owner of the
token, so the token obeys it, and it obeys only when 2 of its 3 signers
approved the same action. One stolen key is no longer enough to mint, and
one lost key does not block anything.

## 🧭 Choices and reasons

| Topic | Choice | Why |
|---|---|---|
| **Use** | Reward points of 42 Mulhouse | A concrete need: rewarding students who help the school, with a public and tamper-proof history |
| **Name** | Orbital Forge 42 / FORGE | The mecha and space theme of the campus; the name contains "42", as the subject asks |
| **Network** | Sepolia | A public Ethereum network with no real money at stake; Etherscan publishes and verifies the source code |
| **Library** | OpenZeppelin | Audited and widely used: rewriting standard security code only adds risk. Every inherited function can be explained |
| **Tools** | Hardhat 3, TypeScript, viem | Compile, test on a local blockchain and deploy with one tool, in a language already known |
| **Decimals** | 0 | Points are whole: half a point means nothing. The cap and every amount are whole tokens |
| **Supply** | Minted on demand by the owner | Rewards are given over time; nothing is created in advance |
| **Cap** | 1 000 000, constant `MAX_SUPPLY` | An estimate of about 1 000 students holding up to 1 000 FORGE each. The cap counts the FORGE in circulation: burned FORGE free room, so it is a limit on the points held at the same time, not on the points ever given. It limits the dilution of the points and is part of the identity of the token, so it cannot be changed |
| **Burn** | Open to every holder | Spending points means destroying them: a burn is public and can be checked on the explorer |
| **Transfers** | Allowed | The standard ERC-20 behavior: students can give points to each other |
| **Ownership** | `Ownable2Step` | With `Ownable`, a typo in `transferOwnership` gives the token to an address nobody controls, forever. With two steps, a wrong address can never accept |
| **Initial owner** | Given at deployment, without acceptance | `Ownable`'s constructor sets it directly; it is a deployment parameter, checked before deploying |
| **`renounceOwnership`** | Disabled, always reverts | Renouncing sets the owner to the zero address: nobody could ever mint again. An explicit error rather than an empty function, which would succeed while doing nothing |
| **Compiler** | Fixed `0.8.39` | The contract is deployed once: it is known exactly which compiler it was tested and verified with |
| **Secrets** | Hardhat keystore, no `.env` | The keystore is encrypted and stored outside the project: nothing secret can be committed by mistake |
| **Deployment parameter** | `initialOwner` has no default value | A forgotten parameter makes the deployment fail, instead of silently giving the token to the deploying account |

The choices of the multisig have their own table, in the next section.

## 🤝 Bonus: the multisig owner

`OrbitalForge42Multisig`, in [`code/contracts/OrbitalForge42Multisig.sol`](code/contracts/OrbitalForge42Multisig.sol),
deployed at [`0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f`](https://sepolia.etherscan.io/address/0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f#code).

### 🔄 Life of a proposal

```
 signer A                 signer B                 any signer
 proposeMint(to, 42)  ──▶ approve(id)          ──▶ execute(id)
 proposal created,        2 approvals:             multisig ──▶ token.mint(to, 42)
 1 approval (A)           threshold reached        proposal closed for good
```

1. A signer **proposes** an action. Proposing counts as their approval.
2. Another signer **approves** it. Any signer can **revoke** their own
   approval while the proposal is not executed.
3. Once 2 approvals are reached, any signer **executes** it: the multisig
   calls the token. For the token, the caller (`msg.sender`) is the
   multisig, its owner, so `onlyOwner` lets it through.

A proposal is executed at most once. If the call to the token fails (the
cap is reached, for example), the whole transaction is canceled and the
proposal stays open.

### 🧭 Choices and reasons

| Topic | Choice | Why |
|---|---|---|
| **Contract** | Written for this token, not a generic wallet | It can only do what the owner of FORGE needs: mint, and hand over ownership. A generic multisig (like Safe) can call any contract with any data, which is more power, more code and more to check |
| **Threshold** | 2 of 3, constant `THRESHOLD` | 1 of 3 would let a single malicious or stolen key do anything: the multisig would be useless. 3 of 3 would freeze the token as soon as one key is lost. 2 of 3 resists one stolen key **and** one lost key |
| **Actions** | Three functions: `proposeMint`, `proposeTransferOwnership`, `proposeAcceptOwnership` | Each one checks its own inputs (no zero address, no zero amount) before a proposal can even exist |
| **Proposing** | Counts as an approval | Whoever proposes an action agrees with it; one transaction is saved |
| **Signers** | Fixed at deployment, the deployer is not one of them | No function to add or remove a signer means no way to take over the multisig by changing its signers. The deploying key, which also deployed the token, keeps no power at all |
| **Changing signers** | Deploy a new multisig, then hand ownership over to it | The token's two-step ownership makes the migration safe: the old multisig proposes, the new one accepts, both with 2 signatures |
| **Votes** | One per signer and per proposal, revocable | A signer cannot reach the threshold alone by approving twice; a mistake can be withdrawn before execution |
| **Order in `execute`** | Checks, then effects, then the call to the token | `executed` is set before the external call: even a call coming back into the multisig would find the proposal closed (reentrancy) |
| **Errors** | Custom errors, with a parameter only when it helps | `NotEnoughApprovals(id, count)` tells on Etherscan why it failed, without reading the code |

### 👮 Who can do what on the multisig

| Action | Who |
|---|---|
| `proposeMint`, `proposeTransferOwnership`, `proposeAcceptOwnership` | A signer |
| `approve`, `revoke`, `execute` | A signer, on a proposal not executed yet |
| Read `signers`, `proposals`, `hasApproved`, `THRESHOLD`, `token` | Anyone |
| Add, remove or replace a signer, change the threshold | Nobody: deploy a new multisig |

### 🛡️ What the multisig prevents

- **One stolen key mints**: a thief with one key can propose, but nobody
  will approve, and `execute` fails with `NotEnoughApprovals`.
- **One signer votes twice**: `hasApproved` records every vote, a second
  one fails with `AlreadyApproved`.
- **A proposal executed twice**: `executed` closes it, a second `execute`
  fails with `ProposalAlreadyExecuted`.
- **An invalid setup**: the constructor rejects the zero address as token
  or signer, and a signer given twice (`DuplicateSigner`), which would
  make 2 of 3 a 1 of 2.
- **A useless acceptance**: `proposeAcceptOwnership` fails with
  `NotPendingOwner` unless the token really offered its ownership to this
  multisig.

## 🏗️ Architecture

### 🧬 The contracts

```
OrbitalForge42                      OrbitalForge42Multisig
 ├── Ownable2Step   ◀── owner ────── token, signers[3], THRESHOLD = 2
 │    └── Ownable                    proposals, hasApproved
 ├── ERC20
 ├── ERC20Burnable
 └── ERC20Capped
```

The token itself only adds a few lines to OpenZeppelin:

| Code | Role |
|---|---|
| `constructor(initialOwner)` | Sets the owner, the name, the ticker and the cap. The supply starts at 0 |
| `decimals()` | Returns 0 instead of the default 18 |
| `mint(to, amount)` | `onlyOwner`, the only way to create FORGE |
| `_update(...)` | Required by Solidity, since `ERC20` and `ERC20Capped` both define it: runs the transfer, then checks the cap |
| `renounceOwnership()` | Always reverts with `RenounceOwnershipDisabled` |

The multisig inherits nothing: it only knows the token, through its
address, and calls `mint`, `transferOwnership` and `acceptOwnership` on it.

### 📁 Repository layout

```
.
├── README.md
├── code/
│   └── contracts/
│       ├── OrbitalForge42.sol             # the token
│       └── OrbitalForge42Multisig.sol     # the multisig owner (bonus)
├── test/
│   ├── OrbitalForge42.ts                  # 25 unit tests of the token
│   └── OrbitalForge42Multisig.ts          # 28 unit tests of the multisig
├── deployment/
│   └── ignition/
│       ├── modules/
│       │   ├── OrbitalForge42.ts          # how to deploy the token
│       │   └── OrbitalForge42Multisig.ts  # how to deploy the multisig
│       ├── parameters/
│       │   ├── local.json                 # owner and signers on the local network
│       │   └── sepolia.json               # owner and signers on Sepolia
│       └── deployments/
│           └── chain-11155111/            # journal of the Sepolia deployments
├── documentation/                         # how to use the token and the multisig
└── hardhat.config.ts                      # compiler, networks, paths, verification
```

## 🔐 Security

### 👮 Who can do what on the token

| Action | Who |
|---|---|
| `mint` | The owner only: the multisig, after 2 approvals |
| `transferOwnership` | The owner only: proposes a new owner |
| `acceptOwnership` | The proposed owner only |
| `renounceOwnership` | Nobody |
| `transfer`, `approve`, `burn` | Any holder, on their own FORGE |
| `transferFrom`, `burnFrom` | An approved spender, within the allowance |

The owner has **one** privilege, minting, and it is limited by the cap. The
owner cannot take, freeze or burn the FORGE of a student, cannot change the
cap, and cannot stop transfers: the contract has no such function, and it
cannot be changed once deployed.

### 🛡️ Mistakes prevented

- **Minting by anyone**: `mint` is `onlyOwner`, and `_mint` has no access
  check of its own: it is internal, so `mint` is its only entry point.
- **Unlimited minting**: `ERC20Capped` checks the supply after every mint;
  if it goes over the cap, the whole transaction is canceled.
- **Lost ownership**: no renouncing, and a transfer of ownership must be
  accepted by the new owner.
- **Leaked keys**: the private key and the RPC URL live in the encrypted
  Hardhat keystore, never in the repository. The deploying wallet is
  dedicated to this project and holds no real money.
- **Single key**: the owner is the multisig, so no key can mint alone. The
  deploying wallet, the first owner, lost every right once the multisig
  accepted the ownership.

## 🚀 Instructions

### ✅ Prerequisites

- Node.js 22 or newer and npm
- For Sepolia only: a wallet with some test ETH (from a faucet), an RPC URL
  (Alchemy, for example) and an Etherscan API key

```bash
npm install
```

### 🔨 Compile and test

```bash
npx hardhat compile
npx hardhat test
```

53 tests, run on a local blockchain reset before each test:

| Group | What is checked |
|---|---|
| **Deployment** | Name, ticker, 0 decimals, empty supply, cap, owner; deploying with the zero address as owner fails |
| **Mint** | The owner mints; anyone else gets `OwnableUnauthorizedAccount` |
| **Cap** | Minting up to the cap works; one more FORGE gets `ERC20ExceededCap`, even in two mints |
| **Burn** | Burning lowers the balance and the supply; burning more than the balance fails; burning frees room under the cap; `burnFrom` needs an allowance and lowers it |
| **Transfer** | A transfer keeps the supply; more than the balance fails; `transferFrom` within the allowance works and lowers it; above it fails |
| **Ownership** | Nobody can renounce; the two-step transfer works; the proposed owner cannot mint before accepting; a stranger cannot accept |
| **Multisig deployment** | Token, signers and threshold are stored; a zero token, a zero signer or a duplicated signer is rejected |
| **Ownership handover** | The multisig becomes the owner with 2 approvals; accepting cannot be proposed before the token offered the ownership; one approval does not execute |
| **Multisig mint** | 2 approvals mint; the former owner can no longer mint directly; a non-signer cannot propose; zero address and zero amount are rejected; a mint refused by the token (cap) leaves the proposal open |
| **Approvals** | Proposing counts as the first approval; no double vote; no second execution; no vote on a missing proposal or from a non-signer |
| **Revocation** | A revoked approval no longer counts; revoking without having approved fails; an executed proposal cannot be revoked |
| **Events** | Creation, approval, revocation and execution emit their events with the right arguments |
| **Migration** | The multisig hands ownership over to a new multisig, which accepts with its own signers; the zero address is rejected as new owner |

The tests were also checked by putting bugs back on purpose in the
multisig (no threshold check, no vote counting, a copy instead of the
stored proposal, a double vote allowed…): each bug makes at least one test
fail.

### 🌍 Deploy

The secrets are stored once, encrypted, in the Hardhat keystore:

```bash
npx hardhat keystore set SEPOLIA_RPC_URL
npx hardhat keystore set SEPOLIA_PRIVATE_KEY
npx hardhat keystore set ETHERSCAN_API_KEY
```

The initial owner of the token and the three signers of the multisig are
parameters, set in one file per network. On the local network, the token
then the multisig:

```bash
npx hardhat ignition deploy deployment/ignition/modules/OrbitalForge42Multisig.ts \
    --parameters deployment/ignition/parameters/local.json
```

On Sepolia, the token was deployed first, then verified:

```bash
npx hardhat ignition deploy deployment/ignition/modules/OrbitalForge42.ts \
    --network sepolia --parameters deployment/ignition/parameters/sepolia.json

npx hardhat verify --network sepolia \
    0x02901C1e4366cBE3e61e158036E4757DE038BC8e \
    0xE4ddd5E954EF6a4d292663f0F9Df33650d481220
```

Then the multisig, verified in the same command:

```bash
npx hardhat ignition deploy deployment/ignition/modules/OrbitalForge42Multisig.ts \
    --network sepolia --parameters deployment/ignition/parameters/sepolia.json --verify
```

The multisig module reuses the token module. Ignition keeps a journal of
each deployment in `deployment/ignition/deployments/`: it finds the token
already deployed and only deploys the multisig, with the token's address.

The handover of ownership is done by hand, on Etherscan, so that every
step is checked before signing:

1. The current owner calls `transferOwnership(<multisig address>)` on the
   token.
2. A signer calls `proposeAcceptOwnership()` on the multisig.
3. A second signer calls `approve(<proposal id>)`.
4. A signer calls `execute(<proposal id>)`: the multisig accepts, and
   `owner()` of the token now shows its address.

### 🔎 Use it on Etherscan

No code is needed: open the
[token on Etherscan](https://sepolia.etherscan.io/address/0x02901C1e4366cBE3e61e158036E4757DE038BC8e#code)
or the [multisig](https://sepolia.etherscan.io/address/0xD534AE14Ac59b11d9216eBE0663F93f1e5F45A5f#code),
then:

- **Read Contract**: `name`, `symbol`, `totalSupply`, `cap`, `owner`,
  `balanceOf(address)` on the token; `signers`, `proposals`, `hasApproved`
  on the multisig.
- **Write Contract**: connect MetaMask with **Connect to Web3**, then call
  `transfer`, `burn`… on the token, or `proposeMint`, `approve`, `execute`
  on the multisig if the account is a signer. Amounts are whole FORGE:
  `10` means 10 FORGE.

The [documentation](documentation/README.md) explains each action step by
step.

### 🎬 Demonstration on Sepolia

The token, while the deploying wallet `0xE4ddd5E9…` was its owner:

| Step | Transaction | Result |
|---|---|---|
| Deployment | [`0x4ac91f2c…`](https://sepolia.etherscan.io/tx/0x4ac91f2cff05cd5508117e37bfb906de13bed5be80b88d836b5a645e59a44fc4) | Token created, supply 0 |
| Owner mints 10 FORGE | [`0x120ad176…`](https://sepolia.etherscan.io/tx/0x120ad176dc6216707bac503380206079bc8e879802d185fba817b3d8db08ee0f) | Supply 10 |
| Owner sends 3 FORGE to a second account (`0x2CFA172d…`) | [`0x27dc1633…`](https://sepolia.etherscan.io/tx/0x27dc16333d13f71cdcda3fba513b166fb9109e22e90b34a032651facb88f464e) | Owner 7, second account 3, supply 10 |
| Owner burns 2 FORGE | [`0xbf72d433…`](https://sepolia.etherscan.io/tx/0xbf72d4338801f2775e37abcce155507c0a9ddd0443d99bec14efcd5bd9a462dc) | Owner 5, supply 8 |
| Owner mints 2 FORGE to the second account | [`0x825ca02b…`](https://sepolia.etherscan.io/tx/0x825ca02bf8b1137732d0e13f0d6a6f1ce9a114bfafebbc797a8fd4c6478fb34a) | Owner 5, second account 5, supply 10 |
| Second account tries to mint | [`0x44557eaa…`](https://sepolia.etherscan.io/tx/0x44557eaa05bc0aa82ee03f2f931f28a5a7cb3fba608464aded36d111558c82b5) | Fails: `OwnableUnauthorizedAccount`, nothing minted, the gas is still paid |

The multisig, with the signers `0x2CFA172d…` (A), `0x7af06926…` (B) and
`0x1ffa15cB…` (C):

| Step | Transaction | Result |
|---|---|---|
| Multisig deployment | [`0x17e6b4c9…`](https://sepolia.etherscan.io/tx/0x17e6b4c91aff920e5c37aa44655c0adafe5a6ed89e57106ed25928c702845976) | Multisig created for the token, threshold 2 |
| Owner offers the ownership to the multisig | [`0xd404267b…`](https://sepolia.etherscan.io/tx/0xd404267bfe8c9978830cf8c7b17734b7ba97acf9e95608acb0c367be1945050b) | `pendingOwner` is the multisig, the owner keeps its rights |
| A proposes to accept (proposal 0) | [`0xaa224eb1…`](https://sepolia.etherscan.io/tx/0xaa224eb163b5e331eb7411e5483e378aa4b876014449704f9687e9bacd6570b9) | 1 approval |
| B approves proposal 0 | [`0xd3750b59…`](https://sepolia.etherscan.io/tx/0xd3750b596874568e003461ecf6c3800499c7988fb7df6bb323ffc2a865bd0c87) | 2 approvals |
| B executes proposal 0 | [`0xfb4fd40a…`](https://sepolia.etherscan.io/tx/0xfb4fd40a37d824b6ce89fc7b2992d23f2e43658674e0b2e4f1fde9d96755f808) | The multisig is the owner of the token |
| The old owner tries to mint 100 FORGE | [`0x97b491a2…`](https://sepolia.etherscan.io/tx/0x97b491a2242c0d2748b7ab3ad77c9b9b761db3a88641a14cc71c3e0fcdd78bb7) | Fails: `OwnableUnauthorizedAccount`, it has no right left |
| A proposes to mint 100 FORGE to the old owner (proposal 1) | [`0xb81b96d5…`](https://sepolia.etherscan.io/tx/0xb81b96d5a50d880962d980263566bd15f125495dc2b6121dc5e9034d38e0c4c8) | 1 approval |
| B approves proposal 1 | [`0xc5c8ed8b…`](https://sepolia.etherscan.io/tx/0xc5c8ed8b8b2af3ed3c52c925f24286ac48fa643b44f4ec59332e1f03788902c3) | 2 approvals |
| B executes proposal 1 | [`0x15fb6192…`](https://sepolia.etherscan.io/tx/0x15fb61929e1cff8853a730e8fcf9625aed655f1991184fc80d47bcd5341a5c02) | The same mint that just failed now succeeds: supply 110 |
| A proposes to mint 45 FORGE (proposal 2) | [`0xb1d797bb…`](https://sepolia.etherscan.io/tx/0xb1d797bbf0f85ab6054bedea874ceaa88d0c035a15307a405c9f716e78a514ba) | 1 approval |
| A executes proposal 2 alone | [`0x47940071…`](https://sepolia.etherscan.io/tx/0x47940071ca9e11980d79594c7ec85ae62a03912425309c7ded03bd0521e65a59) | Fails: `NotEnoughApprovals(2, 1)`, supply still 110 |

Several of these transactions were sent from MetaMask smart accounts
(EIP-7702): Etherscan shows them as a call to a MetaMask contract, which
then called the token or the multisig. The events emitted by the two
contracts are the proof of what happened: `Transfer` from and to
`0x0000…0000` for the mints and the burn, `ProposalCreated`,
`ProposalApproved` and `ProposalExecuted` for the multisig.

## ⚠️ Known limitations

- **Gas**: a student needs test ETH to send or burn FORGE, and every
  signer needs some to propose, approve or execute.
- **Transfers are free**: holding FORGE does not prove they were earned; a
  student could sell their points.
- **Immutable contracts**: a bug cannot be fixed; a new token would have to
  be deployed at a new address. A bug in the multisig can be escaped by
  moving the ownership to a new multisig, as long as 2 signers agree.
- **The ticker is not unique**: anyone can deploy another token named FORGE.
  Only the contract address identifies this one.
- **A cap without margin**: 1 000 students × 1 000 FORGE is exactly the
  cap. If more FORGE are held than expected, the owner cannot mint again
  until some are burned; the cap cannot be raised without a new token.
- **Proposals never expire**: a proposal cannot be refused or canceled.
  Revoking only removes approvals, and a proposal forgotten for months can
  still be approved and executed later. Proposal 2 of the demonstration is
  such a proposal. A real multisig (Safe, for example) uses a nonce so that
  executing a newer proposal invalidates the older ones.
- **Two lost keys freeze the token**: with 2 of 3, losing two keys means no
  proposal can ever reach the threshold, and nobody can mint or move the
  ownership again.
- **Demonstration signers**: the three signers on Sepolia are three
  accounts of the same MetaMask, on the same computer. It shows how the
  contract works but protects nothing: in real use, each key belongs to a
  different person, on a different device.

## 📚 Resources

### 🔗 References

- [ethereum.org — ERC-20 token standard](https://ethereum.org/en/developers/docs/standards/tokens/erc-20/)
- [EIP-20](https://eips.ethereum.org/EIPS/eip-20) — the standard itself.
- [ethereum.org — Gas and fees](https://ethereum.org/en/developers/docs/gas/)
- [OpenZeppelin — ERC-20](https://docs.openzeppelin.com/contracts/5.x/erc20)
- [OpenZeppelin — Access control](https://docs.openzeppelin.com/contracts/5.x/access-control)
  — `Ownable` and `Ownable2Step`.
- [Solidity documentation](https://docs.soliditylang.org/) — and its
  [security considerations](https://docs.soliditylang.org/en/latest/security-considerations.html)
  (Checks-Effects-Interactions, reentrancy).
- [Solidity by Example — Multi-Sig Wallet](https://solidity-by-example.org/app/multi-sig-wallet/)
- [Safe documentation](https://docs.safe.global/) — the most used multisig
  on Ethereum.
- [EIP-7702](https://eips.ethereum.org/EIPS/eip-7702) — smart accounts, used
  by MetaMask.
- [Hardhat 3 documentation](https://hardhat.org/docs) — tests, Ignition,
  keystore, verification.
- [viem documentation](https://viem.sh/)
- [Sepolia Etherscan](https://sepolia.etherscan.io/)

### 🧠 AI Usage Disclosure

Claude Code (Anthropic) was used as a **mentor** on this project: it
explained the concepts (blockchains, ERC-20, gas, allowances, Solidity
visibility and inheritance, OpenZeppelin, multisig design, Hardhat tests
and Ignition, key management, EIP-7702), reviewed the code and pointed out
bugs, which were then fixed by the author. The choices of the token and of
the multisig, the token contract, most of its tests and the token's
deployment module were written by the author.

At the author's explicit request, it also wrote the NatSpec comments, some
fixes of the contracts and of the tests, the constructor and parts of the
multisig, most of the multisig tests, the fixed multisig deployment
module, the deployment parameter files, the documentation and this README.
It also decoded the demonstration transactions on Sepolia. Every change was read, tested and can be explained
by the author. All final decisions, and responsibility for the code, remain
with the author.
