import Dispute from '../models/Dispute.js';
import Vote from '../models/Vote.js';
import Contract from '../models/Contract.js';
import User from '../models/User.js';
import { sendNotification } from '../services/socketService.js';

// @desc    Raise a Dispute for a Milestone
// @route   POST /api/disputes
// @access  Private (Contract Client or Freelancer only)
export const createDispute = async (req, res, next) => {
  try {
    const { contractId, milestoneId, reason, description, evidenceUrl } = req.body;

    if (!contractId || !milestoneId || !reason || !description) {
      return res.status(400).json({
        success: false,
        error: 'Please provide all required fields: contractId, milestoneId, reason, description',
      });
    }

    const contract = await Contract.findById(contractId);
    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Security: Check if user is either client or freelancer on the contract
    const isClient = contract.client.toString() === req.user._id.toString();
    const isFreelancer = contract.freelancer.toString() === req.user._id.toString();
    if (!isClient && !isFreelancer) {
      return res.status(403).json({
        success: false,
        error: 'Only the client or freelancer associated with this contract can raise disputes.',
      });
    }

    // Security: Must be active or already disputed (to update/re-raise)
    const statusLower = (contract.status || '').toLowerCase();
    if (statusLower !== 'active' && statusLower !== 'disputed') {
      return res.status(400).json({
        success: false,
        error: `Cannot raise disputes for a contract in status: '${contract.status}'.`,
      });
    }

    // Find milestone in contract
    const milestone = contract.milestones.id(milestoneId);
    if (!milestone) {
      return res.status(404).json({
        success: false,
        error: 'Milestone not found in contract.',
      });
    }

    // Security: Milestone cannot be already approved
    if (milestone.status === 'approved') {
      return res.status(400).json({
        success: false,
        error: 'This milestone has already been approved and closed. Disputes are locked.',
      });
    }

    // Check if there is already an active (unresolved) dispute for this milestone
    const existingDispute = await Dispute.findOne({
      milestoneId,
      status: { $in: ['raised', 'voting'] },
    });
    if (existingDispute) {
      return res.status(400).json({
        success: false,
        error: 'An active dispute is already open for this milestone.',
      });
    }

    // --- FAIR JURY SELECTION ALGORITHM ---
    // Fetch all users with role: 'juror' who are NOT the client or freelancer of this contract
    let explicitJurors = await User.find({
      role: 'juror',
      _id: { $nin: [contract.client, contract.freelancer] }
    });

    let selectedJurors = [];
    if (explicitJurors.length >= 3) {
      // Pick 3 random explicit jurors
      selectedJurors = explicitJurors.sort(() => 0.5 - Math.random()).slice(0, 3);
    } else {
      // Use all available explicit jurors, then supplement with other eligible platform users (non-client/freelancer of contract)
      selectedJurors = [...explicitJurors];
      const excludedIds = [contract.client, contract.freelancer, ...explicitJurors.map(u => u._id)];
      const supplementalUsers = await User.find({
        _id: { $nin: excludedIds }
      });
      const needed = 3 - selectedJurors.length;
      const shuffledSupplemental = supplementalUsers.sort(() => 0.5 - Math.random());
      selectedJurors = [...selectedJurors, ...shuffledSupplemental.slice(0, Math.min(needed, shuffledSupplemental.length))];
    }

    if (selectedJurors.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No eligible jurors found on the platform to assign.',
      });
    }
    const assignedJurors = selectedJurors.map((u) => u._id);

    // Create the dispute record
    const dispute = new Dispute({
      contractId,
      milestoneId,
      raisedBy: req.user._id,
      reason,
      description,
      evidenceUrl: evidenceUrl || '',
      assignedJurors,
      status: 'voting', // Opens voting immediately since jurors are assigned
    });

    await dispute.save();

    // Transition contract and milestone states to 'disputed'
    contract.status = 'disputed';
    milestone.status = 'disputed';
    await contract.save();

    // Notify parties
    const notifyPayload = {
      disputeId: dispute._id,
      contractId,
      milestoneId,
      message: `Dispute raised on milestone "${milestone.title}" in contract "${contract.title}".`,
    };
    sendNotification(contract.client, 'dispute_created', notifyPayload);
    sendNotification(contract.freelancer, 'dispute_created', notifyPayload);

    // Notify jurors
    assignedJurors.forEach((jId) => {
      sendNotification(jId, 'juror_assigned', {
        disputeId: dispute._id,
        contractId,
        milestoneId,
        message: `You have been assigned as a juror for a dispute on contract "${contract.title}".`,
      });
    });

    res.status(201).json({
      success: true,
      message: 'Dispute raised successfully. Peer jury assigned and voting opened.',
      data: dispute,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all disputes involving the user (Client, Freelancer, or Assigned Juror)
// @route   GET /api/disputes
// @access  Private
export const getDisputes = async (req, res, next) => {
  try {
    const userId = req.user._id;

    if (req.user.role === 'juror') {
      return getAssignedDisputes(req, res, next);
    }

    // Find all contracts where the user is client or freelancer
    const userContracts = await Contract.find({
      $or: [{ client: userId }, { freelancer: userId }],
    }).select('_id');
    const contractIds = userContracts.map((c) => c._id);

    // Retrieve disputes associated with those contracts OR where user is assigned juror
    const disputes = await Dispute.find({
      $or: [
        { contractId: { $in: contractIds } },
        { assignedJurors: userId },
      ],
    })
      .populate('contractId', 'title client freelancer status')
      .populate('raisedBy', 'username email')
      .populate('assignedJurors', 'username email reputation')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: disputes.length,
      data: disputes,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get details of a specific Dispute by ID
// @route   GET /api/disputes/:id
// @access  Private (Contract client, Freelancer, or Assigned Juror only)
export const getDisputeById = async (req, res, next) => {
  try {
    const dispute = await Dispute.findById(req.params.id)
      .populate('contractId', 'title client freelancer status')
      .populate('raisedBy', 'username email')
      .populate('assignedJurors', 'username email reputation');

    if (!dispute) {
      return res.status(404).json({
        success: false,
        error: 'Dispute not found.',
      });
    }

    const contract = dispute.contractId;
    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Associated contract not found.',
      });
    }

    // Security: Check if caller is authorized (client, freelancer, or juror)
    const isClient = contract.client.toString() === req.user._id.toString();
    const isFreelancer = contract.freelancer.toString() === req.user._id.toString();
    const isAssignedJuror = dispute.assignedJurors.some((j) => (j._id ? j._id.toString() : j.toString()) === req.user._id.toString());
    // Any platform juror can view active (voting/raised/open) disputes — consistent with getAssignedDisputes query
    const isPlatformJurorViewingActiveDispute =
      req.user.role === 'juror' && ['voting', 'raised', 'open'].includes(dispute.status);

    if (!isClient && !isFreelancer && !isAssignedJuror && !isPlatformJurorViewingActiveDispute) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You are not authorized to view this dispute.',
      });
    }

    // Security: Vote Secrecy.
    // If the dispute is still in the 'voting' state, we mask individual votes to prevent collusion/leakage.
    let votes = [];
    if (dispute.status === 'resolved') {
      votes = await Vote.find({ disputeId: dispute._id }).populate('jurorId', 'username email');
    }

    res.status(200).json({
      success: true,
      data: {
        dispute,
        votes: dispute.status === 'resolved' ? votes : 'Votes are sealed until dispute is resolved.',
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get disputes assigned to the current logged-in Juror
// @route   GET /api/disputes/juror/assigned
// @access  Private (Juror only)
export const getAssignedDisputes = async (req, res, next) => {
  try {
    // Auto-heal any disputes that have empty assignedJurors
    const unassignedDisputes = await Dispute.find({
      $or: [{ assignedJurors: { $exists: false } }, { assignedJurors: { $size: 0 } }]
    });

    if (unassignedDisputes.length > 0) {
      for (const d of unassignedDisputes) {
        const contract = await Contract.findById(d.contractId);
        const excludeIds = contract ? [contract.client, contract.freelancer] : [];
        const eligible = await User.find({ _id: { $nin: excludeIds } });
        const explicitJurors = eligible.filter(u => u.role === 'juror');
        const pool = explicitJurors.length >= 3 ? explicitJurors : eligible;
        const shuffled = pool.sort(() => 0.5 - Math.random());
        d.assignedJurors = shuffled.slice(0, Math.min(3, shuffled.length)).map(u => u._id);
        await d.save();
      }
    }

    // Query disputes where user is in assignedJurors OR status is 'voting'/'raised'/'open' for juror roles
    const query = req.user.role === 'juror'
      ? { $or: [{ assignedJurors: req.user._id }, { status: { $in: ['voting', 'raised', 'open', 'OPEN'] } }] }
      : { assignedJurors: req.user._id };

    const disputes = await Dispute.find(query)
      .populate('contractId', 'title client freelancer status')
      .populate('raisedBy', 'username email')
      .populate('assignedJurors', 'username email reputation')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: disputes.length,
      data: disputes,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit a vote for a dispute
// @route   POST /api/disputes/:id/vote
// @access  Private (Assigned Jurors only)
export const voteDispute = async (req, res, next) => {
  try {
    const { vote, comments } = req.body;

    if (!vote || !['client', 'freelancer'].includes(vote)) {
      return res.status(400).json({
        success: false,
        error: 'Please cast a valid vote: client or freelancer.',
      });
    }

    const dispute = await Dispute.findById(req.params.id);
    if (!dispute) {
      return res.status(404).json({
        success: false,
        error: 'Dispute not found.',
      });
    }

    // Security: Validate dispute is in voting stage
    if (dispute.status !== 'voting') {
      return res.status(400).json({
        success: false,
        error: `Cannot vote. Dispute status is currently: ${dispute.status}`,
      });
    }

    // Security: Check if user is one of the originally assigned jurors
    const isAssigned = dispute.assignedJurors.some(
      (jId) => jId.toString() === req.user._id.toString()
    );

    if (!isAssigned) {
      return res.status(403).json({
        success: false,
        error: 'You are not one of the assigned jurors for this dispute.',
      });
    }

    // Security: Prevent duplicate voting
    const existingVote = await Vote.findOne({ disputeId: dispute._id, jurorId: req.user._id });
    if (existingVote) {
      return res.status(400).json({
        success: false,
        error: 'You have already voted on this dispute.',
      });
    }

    // Create the Vote
    const newVote = new Vote({
      disputeId: dispute._id,
      jurorId: req.user._id,
      vote,
      comments: comments || '',
    });

    await newVote.save();

    // Check if voting is now complete
    const totalVotesCast = await Vote.countDocuments({ disputeId: dispute._id });
    const totalAssigned = dispute.assignedJurors.length;

    if (totalVotesCast >= totalAssigned) {
      // --- AUTOMATIC RESOLUTION ENGINE ---
      const allVotes = await Vote.find({ disputeId: dispute._id });
      
      const clientVotesCount = allVotes.filter((v) => v.vote === 'client').length;
      const freelancerVotesCount = allVotes.filter((v) => v.vote === 'freelancer').length;

      let winner = 'draw';
      if (clientVotesCount > freelancerVotesCount) {
        winner = 'client';
      } else if (freelancerVotesCount > clientVotesCount) {
        winner = 'freelancer';
      }

      // Update dispute status
      dispute.status = 'resolved';
      dispute.finalDecision = winner;
      dispute.resolvedAt = new Date();
      await dispute.save();

      // Sync Contract and Milestone status based on final decision
      const contract = await Contract.findById(dispute.contractId);
      if (contract) {
        const milestone = contract.milestones.id(dispute.milestoneId);
        
        if (winner === 'client') {
          // Fund returned to client (Milestone is set to rejected/cancelled)
          if (milestone) {
            milestone.status = 'rejected';
            milestone.rejectedAt = new Date();
          }
          contract.status = 'active'; // Restores contract back to active
        } else if (winner === 'freelancer') {
          // Funds released to freelancer (Milestone approved)
          if (milestone) {
            milestone.status = 'approved';
            milestone.approvedAt = new Date();
          }
          
          // Verify if contract is now fully complete (all milestones approved)
          const allApproved = contract.milestones.every((m) => m.status === 'approved');
          contract.status = allApproved ? 'completed' : 'active';
        } else {
          // Draw fallback
          if (milestone) {
            milestone.status = 'pending'; // Restores back to pending review
          }
          contract.status = 'active';
        }
        await contract.save();
      }

      // --- REPUTATION AND CREDIBILITY REWARDS ENGINE ---
      // Update Freelancer reputation
      if (winner === 'client') {
        // Freelancer submitted sub-par work resulting in lost dispute
        const freelancer = await User.findById(contract.freelancer);
        if (freelancer) {
          freelancer.reputation = Math.max(0, freelancer.reputation - 15);
          await freelancer.save();
        }
      } else if (winner === 'freelancer') {
        // Freelancer successfully defended quality of work
        const freelancer = await User.findById(contract.freelancer);
        if (freelancer) {
          freelancer.reputation += 10;
          await freelancer.save();
        }
      }

      // Update Juror scores
      for (const singleVote of allVotes) {
        const isWithMajority = singleVote.vote === winner;
        const rewardAmount = isWithMajority ? 15 : -10;
        
        const juror = await User.findById(singleVote.jurorId);
        if (juror) {
          juror.reputation = Math.max(0, juror.reputation + rewardAmount);
          juror.jurorStats.disputesResolved += 1;
          if (isWithMajority) {
            juror.jurorStats.correctVotes += 1;
          }
          await juror.save();
        }
      }

      // Notify parties of final resolution
      const resolvePayload = {
        disputeId: dispute._id,
        winner,
        message: `Dispute has been resolved in favor of the ${winner}.`,
      };
      sendNotification(contract.client, 'dispute_resolved', resolvePayload);
      sendNotification(contract.freelancer, 'dispute_resolved', resolvePayload);
      dispute.assignedJurors.forEach((jurorId) => {
        sendNotification(jurorId, 'dispute_resolved', resolvePayload);
      });

      return res.status(200).json({
        success: true,
        message: `Vote recorded. Dispute has been resolved with decision in favor of: '${winner}'.`,
        data: newVote,
      });
    }

    // Notify parties that a vote has been cast (keep anonymized/details hidden)
    const contract = await Contract.findById(dispute.contractId);
    if (contract) {
      const voteProgressPayload = {
        disputeId: dispute._id,
        message: `A juror has cast their vote on the dispute for contract "${contract.title}".`,
      };
      sendNotification(contract.client, 'vote_completed', voteProgressPayload);
      sendNotification(contract.freelancer, 'vote_completed', voteProgressPayload);
    }

    res.status(201).json({
      success: true,
      message: 'Vote cast successfully. Awaiting other jurors.',
      data: newVote,
    });
  } catch (error) {
    next(error);
  }
};
