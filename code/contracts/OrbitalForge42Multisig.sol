// SPDX-License-Identifier: MIT
pragma solidity 0.8.39;

import {OrbitalForge42} from "./OrbitalForge42.sol";

/// @title Orbital Forge 42 multisig
/// @notice Owner of the FORGE token: an action on the token needs the
///         approval of 2 signers out of 3.
/// @dev Specialized multisig: it can only mint FORGE and hand over the
///      ownership of the token, never call any other contract.
///      Life of a proposal: a signer proposes an action, the signers approve
///      it, and once THRESHOLD approvals are reached a signer executes it.
///      The token and the signers are fixed at deployment. To change the
///      signers (after a lost key, for example), a new multisig is deployed
///      and this one proposes TransferOwnership towards it; the new multisig
///      then proposes AcceptOwnership.
contract OrbitalForge42Multisig {
    /// @notice The actions a proposal can ask for, one per owner function of the token.
    enum ActionType {
        Mint,               // token.mint(to, amount)
        TransferOwnership,  // token.transferOwnership(to)
        AcceptOwnership     // token.acceptOwnership()
    }

    /// @notice An action waiting for approvals, or already executed.
    /// @dev Field order packs `to`, `approvalCount`, `action` and `executed`
    ///      into one storage slot of 32 bytes: 2 slots per proposal instead of 5.
    struct Proposal {
        uint256 amount;        // FORGE to mint; unused by the other actions
        address to;            // receiver of the mint, or proposed new owner
        uint8 approvalCount;   // number of signers who approved
        ActionType action;     // what to call on the token
        bool executed;         // true once executed: a proposal runs only once
    }

    /// @notice The token controlled by this multisig, fixed at deployment.
    OrbitalForge42 public immutable token;

    /// @notice Number of approvals needed to execute a proposal.
    /// @dev 2 out of 3: one lost key does not block the multisig, one stolen
    ///      key or one dishonest signer cannot act alone.
    uint8 public constant THRESHOLD = 2;

    /// @notice The three signers, fixed at deployment: used to list them.
    address[3] public signers;

    /// @notice Whether an address is a signer: used to check the caller in one read.
    mapping(address => bool) public isSigner;

    /// @notice Every proposal ever made; the id of a proposal is its index.
    Proposal[] public proposals;

    /// @notice Whether a signer approved a proposal: proposal id => signer => approved.
    /// @dev Prevents a signer from approving twice, and lets them revoke only
    ///      their own approval.
    mapping(uint256 => mapping(address => bool)) public hasApproved;

    /// @notice Raised by the constructor when the token address is the zero address.
    error InvalidTokenAddress();

    /// @notice Raised by the constructor when a signer is the zero address.
    error InvalidSigner();

    /// @notice Raised by the constructor when the same address is given twice as a signer.
    /// @param signer The address given more than once.
    error DuplicateSigner(address signer);

    /// @notice Raised when the caller is not one of the three signers.
    /// @param caller The address that made the call.
    error NotASigner(address caller);

    /// @notice Raised when a proposal gives the zero address as receiver or new owner.
    error InvalidRecipient();

    /// @notice Raised when a mint proposal asks for 0 FORGE.
    error InvalidAmount();

    /// @notice Raised when accepting the ownership is proposed while the token
    ///         has not proposed this multisig as its new owner.
    error NotPendingOwner();

    /// @notice Raised when no proposal has this id.
    /// @param proposalId The id given.
    error ProposalNotFound(uint256 proposalId);

    /// @notice Raised when a proposal was already executed: it cannot change anymore.
    /// @param proposalId The id given.
    error ProposalAlreadyExecuted(uint256 proposalId);

    /// @notice Raised when a signer approves a proposal they already approved.
    /// @param proposalId The id given.
    error AlreadyApproved(uint256 proposalId);

    /// @notice Raised when a signer revokes an approval they never gave.
    /// @param proposalId The id given.
    error NotApproved(uint256 proposalId);

    /// @notice Raised when a proposal is executed before reaching THRESHOLD approvals.
    /// @param proposalId The id given.
    /// @param approvalCount The approvals it has so far.
    error NotEnoughApprovals(uint256 proposalId, uint8 approvalCount);

    /// @notice Restricts a function to the three signers.
    /// @dev The multisig equivalent of `onlyOwner`: checks `msg.sender`, the
    ///      direct caller, against `isSigner`.
    modifier onlySigner() {
        if (!isSigner[msg.sender]) revert NotASigner(msg.sender);
        _;
    }

    /// @notice Restricts a function to a proposal that exists and was not executed yet.
    /// @dev Shared by `approve`, `revoke` and `execute`. Ids go from 0 to
    ///      `proposals.length - 1`, hence `>=`.
    /// @param proposalId Id of the proposal.
    modifier onlyPendingProposal(uint256 proposalId) {
        if (proposalId >= proposals.length) revert ProposalNotFound(proposalId);
        if (proposals[proposalId].executed) revert ProposalAlreadyExecuted(proposalId);
        _;
    }

    /// @notice A signer proposed an action; their proposal counts as the first approval.
    /// @param proposalId Id of the new proposal, to give to the other signers.
    /// @param proposer The signer who proposed it.
    /// @param action What to call on the token.
    /// @param to Receiver of the mint, or proposed new owner; zero for AcceptOwnership.
    /// @param amount FORGE to mint; zero for the other actions.
    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        ActionType action,
        address to,
        uint256 amount
    );

    /// @notice A signer approved a proposal.
    /// @param proposalId Id of the approved proposal.
    /// @param signer The signer who approved it.
    event ProposalApproved(uint256 indexed proposalId, address indexed signer);

    /// @notice A signer withdrew their approval before execution.
    /// @param proposalId Id of the proposal.
    /// @param signer The signer who revoked their approval.
    event ApprovalRevoked(uint256 indexed proposalId, address indexed signer);

    /// @notice A proposal reached the threshold and was executed on the token.
    /// @param proposalId Id of the executed proposal.
    /// @param executor The signer who executed it.
    event ProposalExecuted(uint256 indexed proposalId, address indexed executor);

    /// @notice Deploys the multisig for `tokenAddress`, with three signers.
    /// @param tokenAddress Address of the deployed OrbitalForge42 token.
    /// @param initialSigners The three signers, all different and none the zero address.
    /// @dev The multisig is not the owner yet: the current owner of the token
    ///      must call `transferOwnership` towards it, then the multisig
    ///      executes an AcceptOwnership proposal.
    ///      A zero address signer could never approve, leaving only two real
    ///      signers; a duplicate would let one person count twice. Both would
    ///      break the 2 out of 3 rule forever, since signers cannot be changed.
    constructor(address tokenAddress, address[3] memory initialSigners) {
        if (tokenAddress == address(0)) revert InvalidTokenAddress();
        token = OrbitalForge42(tokenAddress);

        for (uint256 i = 0; i < initialSigners.length; i++) {
            address signer = initialSigners[i];
            if (signer == address(0)) revert InvalidSigner();
            // isSigner is still false for an address not seen yet in the loop.
            if (isSigner[signer]) revert DuplicateSigner(signer);
            isSigner[signer] = true;
        }
        signers = initialSigners;
    }

    /// @notice Records a new proposal, approved by its proposer.
    /// @dev Shared by the three `propose…` functions, which check their own
    ///      arguments first. `private`: nothing else may create a proposal,
    ///      not even a contract inheriting from this one. `msg.sender` is still
    ///      the signer who called the public function: an internal call is not
    ///      a new call.
    /// @param action What to call on the token.
    /// @param to Receiver of the mint, or proposed new owner; zero for AcceptOwnership.
    /// @param amount FORGE to mint; zero for the other actions.
    /// @return proposalId Id of the new proposal: its index in `proposals`,
    ///         which is the length of the array before the push.
    function _createProposal(ActionType action, address to, uint256 amount)
        private
        returns (uint256 proposalId)
    {
        proposalId = proposals.length;

        // Named fields: a later change of the field order cannot mix the values up.
        proposals.push(Proposal({
            amount: amount,
            to: to,
            approvalCount: 1,
            action: action,
            executed: false
        }));
        hasApproved[proposalId][msg.sender] = true;

        emit ProposalCreated(proposalId, msg.sender, action, to, amount);
    }

    /// @notice Proposes to mint `amount` FORGE for `to`. Counts as the caller's approval.
    /// @dev Arguments are checked now rather than at execution: a proposal the
    ///      token would refuse must not cost the other signers an approval.
    ///      The cap is not checked here: the supply may change before execution,
    ///      so the token checks it when the mint actually happens.
    /// @param to Address receiving the new FORGE.
    /// @param amount Number of FORGE to mint, at least 1.
    /// @return proposalId Id of the new proposal, to give to the other signers.
    function proposeMint(address to, uint256 amount)
        external
        onlySigner
        returns (uint256 proposalId)
    {
        if (to == address(0)) revert InvalidRecipient();
        if (amount == 0) revert InvalidAmount();

        proposalId = _createProposal(ActionType.Mint, to, amount);
    }

    /// @notice Proposes to hand over the ownership of the token to `newOwner`,
    ///         a new multisig for example. Counts as the caller's approval.
    /// @dev Once executed, `newOwner` still has to call `acceptOwnership` on the
    ///      token: until then, this multisig stays the owner.
    ///      The zero address is refused. In Ownable2Step it would not burn the
    ///      ownership but cancel a pending transfer; a pending transfer can
    ///      still be replaced by proposing another address.
    /// @param newOwner Address proposed as the next owner of the token.
    /// @return proposalId Id of the new proposal, to give to the other signers.
    function proposeTransferOwnership(address newOwner)
        external
        onlySigner
        returns (uint256 proposalId)
    {
        if (newOwner == address(0)) revert InvalidRecipient();

        proposalId = _createProposal(ActionType.TransferOwnership, newOwner, 0);
    }

    /// @notice Proposes to accept the ownership of the token, after its current
    ///         owner called `transferOwnership` towards this multisig.
    ///         Counts as the caller's approval.
    /// @dev Checked now for the same reason as the mint arguments: a proposal
    ///      the token would refuse must not cost the other signers an approval.
    ///      The token checks it again at execution.
    /// @return proposalId Id of the new proposal, to give to the other signers.
    function proposeAcceptOwnership()
        external
        onlySigner
        returns (uint256 proposalId)
    {
        if (token.pendingOwner() != address(this)) revert NotPendingOwner();

        // No receiver and no amount: the action only concerns this multisig.
        proposalId = _createProposal(ActionType.AcceptOwnership, address(0), 0);
    }

    /// @notice Approves a proposal. Once THRESHOLD approvals are reached, any
    ///         signer can execute it.
    /// @dev `hasApproved` is checked, not only the count: the count alone does
    ///      not say who approved, so one signer could reach the threshold alone.
    /// @param proposalId Id of the proposal to approve.
    function approve(uint256 proposalId)
        external
        onlySigner
        onlyPendingProposal(proposalId)
    {
        if (hasApproved[proposalId][msg.sender]) revert AlreadyApproved(proposalId);

        hasApproved[proposalId][msg.sender] = true;
        proposals[proposalId].approvalCount += 1;

        emit ProposalApproved(proposalId, msg.sender);
    }

    /// @notice Withdraws the caller's approval of a proposal, before it is executed.
    /// @dev The proposer can revoke too: the proposal then simply waits with
    ///      fewer approvals. A proposal is never deleted nor refused: without
    ///      enough approvals, it stays pending and has no effect.
    /// @param proposalId Id of the proposal.
    function revoke(uint256 proposalId)
        external
        onlySigner
        onlyPendingProposal(proposalId)
    {
        if (!hasApproved[proposalId][msg.sender]) revert NotApproved(proposalId);

        hasApproved[proposalId][msg.sender] = false;
        proposals[proposalId].approvalCount -= 1;

        emit ApprovalRevoked(proposalId, msg.sender);
    }

    /// @notice Executes a proposal that reached THRESHOLD approvals: calls the
    ///         token on behalf of the multisig, which is its owner.
    /// @dev Follows Checks-Effects-Interactions: the proposal is marked as
    ///      executed before the token is called, so that a call back into
    ///      `execute` during the call would find it closed. If the token
    ///      reverts (cap exceeded, not the owner…), the whole transaction is
    ///      canceled, `executed` included: the proposal can be executed later.
    /// @param proposalId Id of the proposal to execute.
    function execute(uint256 proposalId)
        external
        onlySigner
        onlyPendingProposal(proposalId)
    {
        // A reference to the stored proposal, not a copy: writing to it
        // changes the storage.
        Proposal storage proposal = proposals[proposalId];

        // Checks
        if (proposal.approvalCount < THRESHOLD) {
            revert NotEnoughApprovals(proposalId, proposal.approvalCount);
        }

        // Effects
        proposal.executed = true;
        emit ProposalExecuted(proposalId, msg.sender);

        // Interactions: msg.sender for the token is this multisig, its owner.
        if (proposal.action == ActionType.Mint) {
            token.mint(proposal.to, proposal.amount);
        } else if (proposal.action == ActionType.TransferOwnership) {
            token.transferOwnership(proposal.to);
        } else {
            token.acceptOwnership();
        }
    }
}
