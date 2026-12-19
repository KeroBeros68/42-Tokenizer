import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { network } from "hardhat";
import { isAddressEqual, zeroAddress } from "viem";

// One local blockchain for the whole file: loadFixture takes its snapshots on it
const { viem, networkHelpers } = await network.create();

// Maximum supply from the spec (README), deliberately not read from the
// contract's MAX_SUPPLY: the tests check the contract against the spec
const CAP = 1_000_000n;

/**
 * Deploys a fresh token owned by `owner`.
 * Run once by loadFixture, which then restores a snapshot of this state
 * before each test instead of deploying again.
 * Must stay a named function: loadFixture recognizes a fixture by its identity.
 */
async function deployTokenFixture() {
  // Test accounts already funded with ETH, named after their role
  const [owner, alice, bob] = await viem.getWalletClients();

  // Deploy the token, giving `owner` as the constructor's initialOwner
  const token = await viem.deployContract("OrbitalForge42", [
    owner.account.address,
  ]);

  return { token, owner, alice, bob };
}

describe("Deployment", () => {
  it("has the right name", async () => {
    // Pass the function itself (no parentheses): loadFixture decides when to run it
    const { token } = await networkHelpers.loadFixture(deployTokenFixture);

    // read.name() returns a Promise: await it to get the value
    assert.equal(await token.read.name(), "Orbital Forge 42");
  });

  it("has the right ticker", async () => {
    const { token } = await networkHelpers.loadFixture(deployTokenFixture);

    assert.equal(await token.read.symbol(), "FORGE");
  });

  it("has 0 decimals", async () => {
    const { token } = await networkHelpers.loadFixture(deployTokenFixture);

    // uint8 fits in a JS number, so viem returns a number (not a bigint)
    assert.equal(await token.read.decimals(), 0);
  });

  it("starts with a total supply of 0", async () => {
    const { token } = await networkHelpers.loadFixture(deployTokenFixture);

    // uint256 can exceed JS number precision, so viem returns a bigint
    assert.equal(await token.read.totalSupply(), 0n);
  });

  it("has a cap of 1,000,000", async () => {
    const { token } = await networkHelpers.loadFixture(deployTokenFixture);

    assert.equal(await token.read.cap(), CAP);
  });

  it("is owned by initialOwner", async () => {
    const { token, owner } = await networkHelpers.loadFixture(deployTokenFixture);

    // Addresses may differ in letter case (checksum): compare them as addresses
    assert.ok(isAddressEqual(await token.read.owner(), owner.account.address));
  });

  it("cannot be deployed with the zero address as owner", async () => {
    // `token` is only used for its ABI, which declares the expected custom error
    const { token } = await networkHelpers.loadFixture(deployTokenFixture);

    // No await on deployContract: the assertion awaits the promise and expects it to fail
    await viem.assertions.revertWithCustomError(
      viem.deployContract("OrbitalForge42", [zeroAddress]),
      token,
      "OwnableInvalidOwner",
    );
  });
});

describe("Mint", () => {
  it("lets the owner mint tokens to an account", async () => {
    const { token, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    assert.equal(await token.read.totalSupply(), 100n);
    assert.equal(await token.read.balanceOf([alice.account.address]), 100n);
  });

  it("does not let a non-owner mint", async () => {
    const { token, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    // bob tries to mint tokens to himself, sending the transaction from his account
    await viem.assertions.revertWithCustomError(
      token.write.mint([bob.account.address, 100n], {
        account: bob.account.address,
      }),
      token,
      "OwnableUnauthorizedAccount",
    );

    assert.equal(await token.read.totalSupply(), 0n);
  });
});

describe("Cap", () => {
  it("allows minting up to the cap", async () => {
    const { token, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, CAP]);

    assert.equal(await token.read.totalSupply(), CAP);
  });

  it("rejects a mint beyond the cap", async () => {
    const { token, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    // Fill the supply up to the cap, then try to mint a single extra token
    await token.write.mint([alice.account.address, CAP]);

    await viem.assertions.revertWithCustomError(
      token.write.mint([alice.account.address, 1n]),
      token,
      "ERC20ExceededCap",
    );

    // The rejected mint changed nothing
    assert.equal(await token.read.totalSupply(), CAP);
  });
});

describe("Burn", () => {
  it("lets a holder burn their own tokens", async () => {
    const { token, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    // alice burns her own tokens, so the transaction is sent from her account
    await token.write.burn([30n], { account: alice.account.address });

    assert.equal(await token.read.balanceOf([alice.account.address]), 70n);
    assert.equal(await token.read.totalSupply(), 70n);
  });

  it("rejects burning more than the balance", async () => {
    const { token, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    await viem.assertions.revertWithCustomError(
      token.write.burn([101n], { account: alice.account.address }),
      token,
      "ERC20InsufficientBalance",
    );

    // The rejected burn changed nothing
    assert.equal(await token.read.balanceOf([alice.account.address]), 100n);
    assert.equal(await token.read.totalSupply(), 100n);
  });

  it("frees room under the cap", async () => {
    const { token, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    // Fill the supply up to the cap: no more mint is possible at this point
    await token.write.mint([alice.account.address, CAP]);

    // alice burns 10 tokens, which brings the supply back under the cap
    await token.write.burn([10n], { account: alice.account.address });

    // The owner can mint those 10 tokens again without exceeding the cap
    await token.write.mint([alice.account.address, 10n]);

    assert.equal(await token.read.totalSupply(), CAP);
  });

  it("does not let anyone burn another holder's tokens without allowance", async () => {
    const { token, alice, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    // bob tries to burn alice's tokens, but she never approved him
    await viem.assertions.revertWithCustomError(
      token.write.burnFrom([alice.account.address, 30n], {
        account: bob.account.address,
      }),
      token,
      "ERC20InsufficientAllowance",
    );

    // The rejected burn changed nothing
    assert.equal(await token.read.balanceOf([alice.account.address]), 100n);
    assert.equal(await token.read.totalSupply(), 100n);
  });

  it("lets an approved spender burn within the allowance", async () => {
    const { token, alice, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    // alice allows bob to spend up to 50 of her tokens
    await alice.token.approve({
      amount: 50n,
      spender: bob.account.address,
      token: token.address,
    });

    // bob burns 30 of alice's tokens: burnFrom uses the allowance like transferFrom
    await token.write.burnFrom([alice.account.address, 30n], {
      account: bob.account.address,
    });

    assert.equal(await token.read.balanceOf([alice.account.address]), 70n);
    assert.equal(await token.read.totalSupply(), 70n);
    // The allowance is consumed by the amount burned: 50 - 30
    assert.equal(
      await token.read.allowance([alice.account.address, bob.account.address]),
      20n,
    );
  });
});

describe("Transfer", () => {
  it("transfers tokens between accounts without changing the supply", async () => {
    const { token, alice, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    // viem's generic ERC-20 helper: alice sends 30 FORGE to bob from her account
    await alice.token.transfer({
      amount: 30n,
      to: bob.account.address,
      token: token.address,
    });

    assert.equal(await token.read.totalSupply(), 100n);
    assert.equal(await token.read.balanceOf([alice.account.address]), 70n);
    assert.equal(await token.read.balanceOf([bob.account.address]), 30n);
  });

  it("rejects a transfer above the balance", async () => {
    const { token, alice, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    await viem.assertions.revertWithCustomError(
      alice.token.transfer({
        amount: 110n,
        to: bob.account.address,
        token: token.address,
      }),
      token,
      "ERC20InsufficientBalance",
    );

    // The rejected transfer changed nothing
    assert.equal(await token.read.totalSupply(), 100n);
    assert.equal(await token.read.balanceOf([alice.account.address]), 100n);
    assert.equal(await token.read.balanceOf([bob.account.address]), 0n);
  });

  it("lets an approved spender transfer within the allowance", async () => {
    const { token, alice, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    // alice allows bob to spend up to 50 of her tokens
    await alice.token.approve({
      amount: 50n,
      spender: bob.account.address,
      token: token.address,
    });

    // bob sends the transaction: with `from`, viem calls transferFrom,
    // so the contract checks the (alice, bob) allowance with msg.sender = bob
    await bob.token.transfer({
      amount: 30n,
      from: alice.account.address,
      to: bob.account.address,
      token: token.address,
    });

    assert.equal(await token.read.balanceOf([alice.account.address]), 70n);
    assert.equal(await token.read.balanceOf([bob.account.address]), 30n);
    // The allowance is consumed by the amount spent: 50 - 30
    assert.equal(
      await token.read.allowance([alice.account.address, bob.account.address]),
      20n,
    );
  });

  it("rejects a transfer above the allowance", async () => {
    const { token, alice, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.mint([alice.account.address, 100n]);

    // alice allows bob to spend up to 50 of her tokens
    await alice.token.approve({
      amount: 50n,
      spender: bob.account.address,
      token: token.address,
    });

    // bob tries to take 60: alice has enough tokens, but the allowance is too low
    await viem.assertions.revertWithCustomError(
      bob.token.transfer({
        amount: 60n,
        from: alice.account.address,
        to: bob.account.address,
        token: token.address,
      }),
      token,
      "ERC20InsufficientAllowance",
    );

    // The rejected transfer changed nothing, and the allowance is untouched
    assert.equal(await token.read.balanceOf([alice.account.address]), 100n);
    assert.equal(await token.read.balanceOf([bob.account.address]), 0n);
    assert.equal(
      await token.read.allowance([alice.account.address, bob.account.address]),
      50n,
    );
  });
});

describe("Ownership", () => {
  it("does not let the owner renounce ownership", async () => {
    const { token, owner } = await networkHelpers.loadFixture(deployTokenFixture);

    // renounceOwnership is `pure`, so viem exposes it under `read` (a call, not a
    // transaction). Called from the owner (default account): even the owner cannot renounce
    await viem.assertions.revertWithCustomError(
      token.read.renounceOwnership(),
      token,
      "RenounceOwnershipDisabled",
    );

    // The owner did not change, so minting is still possible
    assert.ok(isAddressEqual(await token.read.owner(), owner.account.address));
  });

  it("does not let a non-owner renounce ownership either", async () => {
    const { token, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    // Without onlyOwner, a stranger gets the same error as the owner
    await viem.assertions.revertWithCustomError(
      token.read.renounceOwnership({ account: bob.account.address }),
      token,
      "RenounceOwnershipDisabled",
    );
  });

  it("transfers ownership in two steps: transfer, then accept", async () => {
    const { token, owner, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    // Step 1: the current owner (default account) proposes alice as the new owner
    await token.write.transferOwnership([alice.account.address]);

    // alice is only pending: the owner has not changed yet
    assert.ok(isAddressEqual(await token.read.pendingOwner(), alice.account.address));
    assert.ok(isAddressEqual(await token.read.owner(), owner.account.address));

    // Step 2: alice accepts, from her own account
    await token.write.acceptOwnership({ account: alice.account.address });

    // alice is now the owner, and nobody is pending anymore
    assert.ok(isAddressEqual(await token.read.owner(), alice.account.address));
    assert.ok(isAddressEqual(await token.read.pendingOwner(), zeroAddress));

    // The new owner can mint
    await token.write.mint([alice.account.address, 20n], {
      account: alice.account.address,
    });

    // The former owner lost the right to mint
    await viem.assertions.revertWithCustomError(
      token.write.mint([alice.account.address, 20n], {
        account: owner.account.address,
      }),
      token,
      "OwnableUnauthorizedAccount",
    );

    // Only alice's mint went through
    assert.equal(await token.read.totalSupply(), 20n);
  });

  it("does not let the pending owner mint before accepting", async () => {
    const { token, alice } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.transferOwnership([alice.account.address]);

    // Being pending gives no right: alice is not the owner until she accepts
    await viem.assertions.revertWithCustomError(
      token.write.mint([alice.account.address, 20n], {
        account: alice.account.address,
      }),
      token,
      "OwnableUnauthorizedAccount",
    );

    assert.equal(await token.read.totalSupply(), 0n);
  });

  it("does not let anyone but the pending owner accept", async () => {
    const { token, owner, alice, bob } = await networkHelpers.loadFixture(deployTokenFixture);

    await token.write.transferOwnership([alice.account.address]);

    // bob tries to take ownership in alice's place
    await viem.assertions.revertWithCustomError(
      token.write.acceptOwnership({ account: bob.account.address }),
      token,
      "OwnableUnauthorizedAccount",
    );

    // Nothing changed: same owner, alice still pending
    assert.ok(isAddressEqual(await token.read.owner(), owner.account.address));
    assert.ok(isAddressEqual(await token.read.pendingOwner(), alice.account.address));
  });
});
