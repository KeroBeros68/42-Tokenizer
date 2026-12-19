// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Capped} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Capped.sol";
import {ERC20Burnable} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title Orbital Forge 42 (FORGE)
/// @notice Reward points of 42 Mulhouse. Students earn FORGE by helping the
///         school or taking part in events, then burn them to get goodies.
/// @dev ERC-20 token built on OpenZeppelin:
///      - Ownable2Step:  only the owner can mint (the multisig in the bonus part).
///                       Ownership changes in two steps: the owner proposes a new
///                       owner (`transferOwnership`), who must accept it
///                       (`acceptOwnership`). A wrong address can never accept,
///                       so the current owner keeps control and can propose again.
///      - ERC20Capped:   the circulating supply can never exceed MAX_SUPPLY.
///      - ERC20Burnable: any holder can burn their own tokens (`burn`), or
///                       tokens they were approved for (`burnFrom`).
///      Burning frees room under the cap: the cap limits the tokens in
///      circulation, not the total ever minted.
///      Transfers and approvals follow the standard ERC-20 behavior.
///      renounceOwnership is disabled: the token must always have an owner able to mint.
contract OrbitalForge42 is Ownable2Step, ERC20, ERC20Burnable, ERC20Capped {
    /// @notice Raised by `renounceOwnership`, which is disabled on this token.
    error RenounceOwnershipDisabled();

    /// @notice Maximum number of FORGE that can be in circulation at the same time.
    /// @dev Expressed in the smallest unit, which is a whole token since decimals() is 0.
    uint256 public constant MAX_SUPPLY = 1_000_000;

    /// @notice Deploys the token with no supply: every FORGE is created later by `mint`.
    /// @param initialOwner Address allowed to mint. It becomes the owner directly,
    ///        without having to accept. It can be changed later in two steps
    ///        (`transferOwnership`, then `acceptOwnership` by the new owner), for
    ///        example to hand it over to a multisig.
    /// @dev Reverts with `OwnableInvalidOwner` if `initialOwner` is the zero address.
    ///      Ownable2Step has no constructor of its own: the initial owner is still
    ///      given to Ownable's constructor.
    constructor(address initialOwner)
        Ownable(initialOwner)
        ERC20("Orbital Forge 42", "FORGE")
        ERC20Capped(MAX_SUPPLY)
    {}

    /// @notice Number of decimals used to display amounts: 0, points cannot be split.
    /// @dev Overrides the default of 18. `pure` instead of `view` because the value
    ///      is hard-coded and reads no state.
    /// @return Always 0.
    function decimals() public pure override returns (uint8) {
        return 0;
    }

    /// @notice Creates `amount` FORGE and sends them to `to`.
    /// @dev Only callable by the owner. `_mint` is internal and performs no access
    ///      check itself: this function is the only entry point to create tokens.
    ///      Reverts with:
    ///      - `OwnableUnauthorizedAccount` if the caller is not the owner;
    ///      - `ERC20InvalidReceiver` if `to` is the zero address;
    ///      - `ERC20ExceededCap` if the new total supply would exceed MAX_SUPPLY.
    /// @param to Address receiving the new tokens.
    /// @param amount Number of FORGE to create.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }

    /// @dev Required by Solidity: both ERC20 and ERC20Capped define `_update`.
    ///      `super` follows the inheritance chain: ERC20Capped._update runs
    ///      ERC20._update (balances, supply, Transfer event), then checks the cap
    ///      on mints. Nothing is added here.
    function _update(address from, address to, uint256 value)
        internal
        override(ERC20, ERC20Capped)
    {
        super._update(from, to, value);
    }

    /// @notice Disabled: always reverts, for every caller, the owner included.
    /// @dev Ownable's version would set the owner to the zero address, making `mint`
    ///      impossible forever, after a mistake or with a stolen key. Ownership can
    ///      still be handed over in two steps (`transferOwnership`, then
    ///      `acceptOwnership`).
    ///      No `onlyOwner`: the rule is simply "always reverts with this error".
    ///      `pure` because it reads no state, which is stricter than the overridden
    ///      function and therefore allowed.
    function renounceOwnership() public pure override {
        revert RenounceOwnershipDisabled();
    }
}
