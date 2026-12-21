import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { network } from "hardhat";
import { isAddressEqual, zeroAddress } from "viem";

// One local blockchain for the whole file: loadFixture takes its snapshots on it
const { viem, networkHelpers } = await network.create();

/**
 * Deploys a token owned by `deployer`, and a multisig for it with three
 * signers. The multisig is NOT the owner of the token yet: the tests of the
 * handover start from here.
 * `deployer` is not a signer: alone, it must not be able to act through the
 * multisig. `stranger` is neither owner nor signer.
 */
async function deployMultisigFixture() {
  // Test accounts already funded with ETH, named after their role
  const [deployer, alice, bob, carol, stranger] =
    await viem.getWalletClients();

  // The token, owned by `deployer` like on Sepolia before the bonus
  const token = await viem.deployContract("OrbitalForge42", [
    deployer.account.address,
  ]);

  const multisig = await viem.deployContract("OrbitalForge42Multisig", [
    token.address,
    [alice.account.address, bob.account.address, carol.account.address],
  ]);

  return { token, multisig, deployer, alice, bob, carol, stranger };
}

/**
 * Same as deployMultisigFixture, then hands the ownership of the token over to
 * the multisig: `deployer` proposes it, and the multisig accepts it through a
 * proposal of alice approved by bob.
 * Used by the tests of mint and migration, which need a multisig owner.
 */
async function multisigOwnerFixture() {
  // Called directly, not through loadFixture: a fixture builds on another one
  const fixture = await deployMultisigFixture();
  const { token, multisig, deployer, alice, bob } = fixture;

  // Step 1, on the token: the current owner proposes the multisig
  await token.write.transferOwnership([multisig.address], {
    account: deployer.account,
  });

  // Step 2, on the multisig: proposal 0 by alice, approved by bob, executed
  await multisig.write.proposeAcceptOwnership({ account: alice.account });
  await multisig.write.approve([0n], { account: bob.account });
  await multisig.write.execute([0n], { account: alice.account });

  return fixture;
}

describe("Multisig deployment", () => {
  it("controls the right token", async () => {
    const { token, multisig } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    // read.token() with parentheses: a call, which returns a Promise.
    // isAddressEqual: addresses may differ in case (checksum), not in value
    assert.ok(isAddressEqual(await multisig.read.token(), token.address));
  });

  it("has the three signers", async () => {
    const { multisig, alice, bob, carol, stranger } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    // The public array getter takes the index, as a bigint
    assert.ok(isAddressEqual(await multisig.read.signers([0n]), alice.account.address));
    assert.ok(isAddressEqual(await multisig.read.signers([1n]), bob.account.address));
    assert.ok(isAddressEqual(await multisig.read.signers([2n]), carol.account.address));

    assert.equal(await multisig.read.isSigner([alice.account.address]), true);
    assert.equal(await multisig.read.isSigner([stranger.account.address]), false);
  });

  it("needs 2 approvals", async () => {
    const { multisig } = await networkHelpers.loadFixture(deployMultisigFixture);

    // uint8 is returned as a number by viem, not a bigint
    assert.equal(await multisig.read.THRESHOLD(), 2);
  });

  it("is not the owner of the token yet", async () => {
    const { token, deployer } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    assert.ok(isAddressEqual(await token.read.owner(), deployer.account.address));
  });

  it("cannot be deployed with the zero address as token", async () => {
    const { multisig, alice, bob, carol } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    // No await on deployContract: the assertion awaits the promise and expects
    // it to fail. `multisig` is only used for its ABI, which declares the error
    await viem.assertions.revertWithCustomError(
      viem.deployContract("OrbitalForge42Multisig", [
        zeroAddress,
        [alice.account.address, bob.account.address, carol.account.address],
      ]),
      multisig,
      "InvalidTokenAddress",
    );
  });

  it("cannot be deployed with the zero address as a signer", async () => {
    const { token, multisig, alice, bob } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    // Only one invalid signer, the others valid: only this rule can fail
    await viem.assertions.revertWithCustomError(
      viem.deployContract("OrbitalForge42Multisig", [
        token.address,
        [alice.account.address, bob.account.address, zeroAddress],
      ]),
      multisig,
      "InvalidSigner",
    );
  });

  it("cannot be deployed with the same signer twice", async () => {
    const { token, multisig, alice, bob } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    // The error names the duplicate: check it is bob
    await viem.assertions.revertWithCustomErrorWithArgs(
      viem.deployContract("OrbitalForge42Multisig", [
        token.address,
        [alice.account.address, bob.account.address, bob.account.address],
      ]),
      multisig,
      "DuplicateSigner",
      [bob.account.address],
    );
  });
});

describe("Ownership handover", () => {
  it("makes the multisig the owner of the token", async () => {
    const { token, multisig } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    assert.ok(isAddressEqual(await token.read.owner(), multisig.address));
  });

  it("rejects accepting before the token proposed the multisig", async () => {
    // deployMultisigFixture: the deployer has not called transferOwnership yet
    const { multisig, alice } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    await viem.assertions.revertWithCustomError(
      multisig.write.proposeAcceptOwnership({ account: alice.account }),
      multisig,
      "NotPendingOwner",
    );
  });

  it("does not execute a proposal with a single approval", async () => {
    const { token, multisig, deployer, alice } =
      await networkHelpers.loadFixture(deployMultisigFixture);

    // The token proposes the multisig, alice proposes to accept (proposal 0):
    // her proposal counts as the only approval
    await token.write.transferOwnership([multisig.address], {
      account: deployer.account,
    });
    await multisig.write.proposeAcceptOwnership({ account: alice.account });

    // The error gives the proposal and its approvals: proposal 0, 1 approval
    // (uint8, so a number)
    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.execute([0n], { account: alice.account }),
      multisig,
      "NotEnoughApprovals",
      [0n, 1],
    );

    // Nothing happened: the deployer is still the owner
    assert.ok(isAddressEqual(await token.read.owner(), deployer.account.address));
  });
});

describe("Multisig mint", () => {
  it("mints once two signers agreed", async () => {
    const { token, multisig, alice, bob, carol, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    // Proposal 0 was the acceptance of the ownership: this mint is proposal 1
    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });
    await multisig.write.approve([1n], { account: bob.account });
    // Any signer can execute, not only the proposer or the approver
    await multisig.write.execute([1n], { account: carol.account });

    assert.equal(await token.read.balanceOf([stranger.account.address]), 100n);
  });

  it("does not let the former owner mint directly anymore", async () => {
    const { token, deployer } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    // The error names the caller that was refused: the deployer
    await viem.assertions.revertWithCustomErrorWithArgs(
      token.write.mint([deployer.account.address, 100n], {
        account: deployer.account,
      }),
      token,
      "OwnableUnauthorizedAccount",
      [deployer.account.address],
    );
  });

  it("does not let a stranger propose", async () => {
    const { multisig, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.proposeMint([stranger.account.address, 100n], {
        account: stranger.account,
      }),
      multisig,
      "NotASigner",
      [stranger.account.address],
    );
  });

  it("rejects a mint proposal to the zero address", async () => {
    const { multisig, alice } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await viem.assertions.revertWithCustomError(
      multisig.write.proposeMint([zeroAddress, 100n], { account: alice.account }),
      multisig,
      "InvalidRecipient",
    );
  });

  it("rejects a mint proposal of 0 FORGE", async () => {
    const { multisig, alice, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await viem.assertions.revertWithCustomError(
      multisig.write.proposeMint([stranger.account.address, 0n], {
        account: alice.account,
      }),
      multisig,
      "InvalidAmount",
    );
  });

  it("keeps the proposal open when the token refuses the mint", async () => {
    const { token, multisig, alice, bob, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    // 1 FORGE above the cap: the token reverts during execute
    await multisig.write.proposeMint([stranger.account.address, 1_000_001n], {
      account: alice.account,
    });
    await multisig.write.approve([1n], { account: bob.account });

    // The token's error comes through the multisig: `token` holds its ABI
    await viem.assertions.revertWithCustomError(
      multisig.write.execute([1n], { account: alice.account }),
      token,
      "ERC20ExceededCap",
    );

    // The revert canceled `executed = true` too. The getter of a struct in an
    // array returns its fields in order: amount, to, approvalCount, action,
    // executed
    const [, , , , executed] = await multisig.read.proposals([1n]);
    assert.equal(executed, false);
  });
});

describe("Multisig approvals", () => {
  it("counts the proposer as the first approval", async () => {
    const { multisig, alice, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });

    const [, , approvalCount] = await multisig.read.proposals([1n]);
    assert.equal(approvalCount, 1);
    assert.equal(await multisig.read.hasApproved([1n, alice.account.address]), true);
  });

  it("does not let a signer approve twice", async () => {
    const { multisig, alice, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });

    // Alice already approved by proposing: a second approval would let her
    // reach the threshold alone
    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.approve([1n], { account: alice.account }),
      multisig,
      "AlreadyApproved",
      [1n],
    );
  });

  it("does not execute a proposal twice", async () => {
    const { token, multisig, alice, bob, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });
    await multisig.write.approve([1n], { account: bob.account });
    await multisig.write.execute([1n], { account: alice.account });

    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.execute([1n], { account: bob.account }),
      multisig,
      "ProposalAlreadyExecuted",
      [1n],
    );
    // Minted once only
    assert.equal(await token.read.balanceOf([stranger.account.address]), 100n);
  });

  it("rejects an id with no proposal", async () => {
    const { multisig, alice } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    // Only proposal 0 exists: 1 is the first id past the end
    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.approve([1n], { account: alice.account }),
      multisig,
      "ProposalNotFound",
      [1n],
    );
  });

  it("does not let a stranger approve", async () => {
    const { multisig, alice, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });

    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.approve([1n], { account: stranger.account }),
      multisig,
      "NotASigner",
      [stranger.account.address],
    );
  });
});

describe("Multisig revocation", () => {
  it("removes an approval, so the threshold is lost", async () => {
    const { multisig, alice, bob, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });
    await multisig.write.approve([1n], { account: bob.account });
    await multisig.write.revoke([1n], { account: bob.account });

    assert.equal(await multisig.read.hasApproved([1n, bob.account.address]), false);
    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.execute([1n], { account: alice.account }),
      multisig,
      "NotEnoughApprovals",
      [1n, 1],
    );
  });

  it("does not let a signer revoke an approval they never gave", async () => {
    const { multisig, alice, carol, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });

    // Without this check, carol would lower the count of alice's approval
    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.revoke([1n], { account: carol.account }),
      multisig,
      "NotApproved",
      [1n],
    );
  });

  it("does not let a signer revoke after execution", async () => {
    const { multisig, alice, bob, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });
    await multisig.write.approve([1n], { account: bob.account });
    await multisig.write.execute([1n], { account: alice.account });

    await viem.assertions.revertWithCustomErrorWithArgs(
      multisig.write.revoke([1n], { account: bob.account }),
      multisig,
      "ProposalAlreadyExecuted",
      [1n],
    );
  });
});

describe("Multisig events", () => {
  it("announces a new proposal", async () => {
    const { multisig, alice, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    // ActionType.Mint is 0: an enum is a small integer in the ABI
    await viem.assertions.emitWithArgs(
      multisig.write.proposeMint([stranger.account.address, 100n], {
        account: alice.account,
      }),
      multisig,
      "ProposalCreated",
      [1n, alice.account.address, 0, stranger.account.address, 100n],
    );
  });

  it("announces approvals, revocations and executions", async () => {
    const { multisig, alice, bob, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await multisig.write.proposeMint([stranger.account.address, 100n], {
      account: alice.account,
    });

    await viem.assertions.emitWithArgs(
      multisig.write.approve([1n], { account: bob.account }),
      multisig,
      "ProposalApproved",
      [1n, bob.account.address],
    );
    await viem.assertions.emitWithArgs(
      multisig.write.revoke([1n], { account: bob.account }),
      multisig,
      "ApprovalRevoked",
      [1n, bob.account.address],
    );
    await multisig.write.approve([1n], { account: bob.account });
    await viem.assertions.emitWithArgs(
      multisig.write.execute([1n], { account: bob.account }),
      multisig,
      "ProposalExecuted",
      [1n, bob.account.address],
    );
  });
});

describe("Multisig migration", () => {
  it("hands the token over to a new multisig", async () => {
    const { token, multisig, alice, bob, carol, stranger } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    // A new multisig, where stranger replaces carol (after a lost key, say)
    const newMultisig = await viem.deployContract("OrbitalForge42Multisig", [
      token.address,
      [alice.account.address, bob.account.address, stranger.account.address],
    ]);

    // The old multisig proposes the new one as owner (proposal 1)
    await multisig.write.proposeTransferOwnership([newMultisig.address], {
      account: alice.account,
    });
    await multisig.write.approve([1n], { account: carol.account });
    await multisig.write.execute([1n], { account: alice.account });

    // Two steps: until the new multisig accepts, the old one is still owner
    assert.ok(isAddressEqual(await token.read.owner(), multisig.address));
    assert.ok(isAddressEqual(await token.read.pendingOwner(), newMultisig.address));

    // The new multisig accepts, with its own signers (its proposal 0)
    await newMultisig.write.proposeAcceptOwnership({ account: stranger.account });
    await newMultisig.write.approve([0n], { account: bob.account });
    await newMultisig.write.execute([0n], { account: stranger.account });

    assert.ok(isAddressEqual(await token.read.owner(), newMultisig.address));
  });

  it("rejects the zero address as new owner", async () => {
    const { multisig, alice } =
      await networkHelpers.loadFixture(multisigOwnerFixture);

    await viem.assertions.revertWithCustomError(
      multisig.write.proposeTransferOwnership([zeroAddress], {
        account: alice.account,
      }),
      multisig,
      "InvalidRecipient",
    );
  });
});
