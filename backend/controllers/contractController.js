import Contract from '../models/Contract.js';
import User from '../models/User.js';
import { sendNotification } from '../services/socketService.js';

// @desc    Create a new Contract (Draft)
// @route   POST /api/contracts
// @access  Private (Client only)
export const createContract = async (req, res, next) => {
  try {
    // 1. Role verification
    if (req.user.role !== 'client') {
      return res.status(403).json({
        success: false,
        error: 'Only clients are authorized to create contracts.',
      });
    }

    const { freelancer, title, description, totalAmount, milestones } = req.body;

    // 2. Validate required fields
    if (!freelancer || !title || !description || !totalAmount) {
      return res.status(400).json({
        success: false,
        error: 'Please provide all required fields: freelancer, title, description, totalAmount',
      });
    }

    // 3. Verify freelancer exists and holds the freelancer role
    const freelancerUser = await User.findById(freelancer);
    if (!freelancerUser) {
      return res.status(404).json({
        success: false,
        error: 'The assigned freelancer user was not found.',
      });
    }

    if (freelancerUser.role !== 'freelancer') {
      return res.status(400).json({
        success: false,
        error: 'The assigned user does not hold the freelancer role.',
      });
    }

    // 4. Create contract in 'draft' status
    const contract = new Contract({
      client: req.user._id,
      freelancer,
      title,
      description,
      totalAmount,
      milestones: milestones || [],
      status: 'draft',
    });

    await contract.save();

    res.status(201).json({
      success: true,
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all Contracts for current user (Client or Freelancer)
// @route   GET /api/contracts
// @access  Private
export const getContracts = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Find contracts where user is either client or freelancer
    const contracts = await Contract.find({
      $or: [{ client: userId }, { freelancer: userId }],
    })
      .populate('client', 'username email reputation')
      .populate('freelancer', 'username email reputation')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: contracts.length,
      data: contracts,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Contract details by ID
// @route   GET /api/contracts/:id
// @access  Private
export const getContractById = async (req, res, next) => {
  try {
    const contract = await Contract.findById(req.params.id)
      .populate('client', 'username email reputation')
      .populate('freelancer', 'username email reputation');

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Authorization: User must be either the client or freelancer
    const isClient = contract.client._id.toString() === req.user._id.toString();
    const isFreelancer = contract.freelancer._id.toString() === req.user._id.toString();

    if (!isClient && !isFreelancer) {
      return res.status(403).json({
        success: false,
        error: 'You are not authorized to view this contract.',
      });
    }

    res.status(200).json({
      success: true,
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Propose a Contract (draft -> proposed)
// @route   PUT /api/contracts/:id/propose
// @access  Private (Client only)
export const proposeContract = async (req, res, next) => {
  try {
    const contract = await Contract.findById(req.params.id);

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Ownership check: must be the client of the contract
    if (contract.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the client who created this draft can propose it.',
      });
    }

    // State machine: must be in draft status
    if (contract.status !== 'draft') {
      return res.status(400).json({
        success: false,
        error: `Cannot propose contract in status: ${contract.status}. It must be in 'draft' status.`,
      });
    }

    // Allow updating contract content/milestones during proposal if supplied
    const { title, description, totalAmount, milestones } = req.body;
    if (title) contract.title = title;
    if (description) contract.description = description;
    if (totalAmount) contract.totalAmount = totalAmount;
    if (milestones) contract.milestones = milestones;

    // Transition status
    contract.status = 'proposed';

    // Save will trigger the Mongoose validation (milestone sum validation, etc.)
    await contract.save();

    // Notify freelancer
    sendNotification(contract.freelancer, 'contract_proposed', {
      contractId: contract._id,
      title: contract.title,
      message: `New contract proposed by client: ${req.user.username}`,
    });

    res.status(200).json({
      success: true,
      message: 'Contract proposed successfully to the freelancer.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Accept proposed Contract (proposed -> active)
// @route   PUT /api/contracts/:id/accept
// @access  Private (Freelancer only)
export const acceptContract = async (req, res, next) => {
  try {
    const contract = await Contract.findById(req.params.id);

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Ownership check: must be the designated freelancer
    if (contract.freelancer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the designated freelancer can accept this contract.',
      });
    }

    // State machine: must be in proposed status
    if (contract.status !== 'proposed') {
      return res.status(400).json({
        success: false,
        error: `Cannot accept contract in status: ${contract.status}. It must be in 'proposed' status.`,
      });
    }

    // Transition status to active
    contract.status = 'active';
    await contract.save();

    // Notify client
    sendNotification(contract.client, 'contract_accepted', {
      contractId: contract._id,
      title: contract.title,
      message: `Contract accepted by freelancer: ${req.user.username}`,
    });

    res.status(200).json({
      success: true,
      message: 'Contract accepted. Work is now active.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject proposed Contract (proposed -> cancelled)
// @route   PUT /api/contracts/:id/reject
// @access  Private (Freelancer only)
export const rejectContract = async (req, res, next) => {
  try {
    const contract = await Contract.findById(req.params.id);

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Ownership check: must be the designated freelancer
    if (contract.freelancer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the designated freelancer can reject this contract.',
      });
    }

    // State machine: must be in proposed status
    if (contract.status !== 'proposed') {
      return res.status(400).json({
        success: false,
        error: `Cannot reject contract in status: ${contract.status}. It must be in 'proposed' status.`,
      });
    }

    // Transition status to rejected
    contract.status = 'rejected';
    await contract.save();

    // Notify client
    sendNotification(contract.client, 'contract_rejected', {
      contractId: contract._id,
      title: contract.title,
      message: `Contract proposal rejected by freelancer: ${req.user.username}`,
    });

    res.status(200).json({
      success: true,
      message: 'Contract rejected and status set to rejected.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel Contract (draft/proposed -> cancelled)
// @route   PUT /api/contracts/:id/cancel
// @access  Private (Client only for draft/proposed, or Freelancer if proposed)
export const cancelContract = async (req, res, next) => {
  try {
    const contract = await Contract.findById(req.params.id);

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    const isClient = contract.client.toString() === req.user._id.toString();
    const isFreelancer = contract.freelancer.toString() === req.user._id.toString();

    // If draft: only client can cancel
    if (contract.status === 'draft') {
      if (!isClient) {
        return res.status(403).json({
          success: false,
          error: 'Only the client can cancel a draft contract.',
        });
      }
    } 
    // If proposed: client can cancel (withdraw) or freelancer can reject/cancel
    else if (contract.status === 'proposed') {
      if (!isClient && !isFreelancer) {
        return res.status(403).json({
          success: false,
          error: 'Not authorized to cancel this proposed contract.',
        });
      }
    } 
    // If active or later: cannot be cancelled unilaterally
    else {
      return res.status(400).json({
        success: false,
        error: `Cannot cancel contract in status: ${contract.status}. Active or completed contracts cannot be cancelled directly.`,
      });
    }

    // Transition status to cancelled
    contract.status = 'cancelled';
    await contract.save();

    // Notify other party
    const notifyRecipient = req.user._id.toString() === contract.client.toString() ? contract.freelancer : contract.client;
    sendNotification(notifyRecipient, 'contract_cancelled', {
      contractId: contract._id,
      title: contract.title,
      message: `Contract cancelled by user: ${req.user.username}`,
    });

    res.status(200).json({
      success: true,
      message: 'Contract cancelled successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Submit a Milestone (pending -> submitted)
// @route   PUT /api/contracts/:id/milestones/:milestoneId/submit
// @access  Private (Freelancer only)
export const submitMilestone = async (req, res, next) => {
  try {
    const { submissionNotes } = req.body;
    const contract = await Contract.findById(req.params.id);

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Ownership check: must be the freelancer
    if (contract.freelancer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the assigned freelancer can submit work for milestones.',
      });
    }

    // State machine check: contract must be active
    if (contract.status !== 'active') {
      return res.status(400).json({
        success: false,
        error: `Cannot submit milestones for a contract that is '${contract.status}'. It must be 'active'.`,
      });
    }

    // Find the embedded milestone
    const milestone = contract.milestones.id(req.params.milestoneId);
    if (!milestone) {
      return res.status(404).json({
        success: false,
        error: 'Milestone not found.',
      });
    }

    // Milestone state check: cannot be approved already
    if (milestone.status === 'approved') {
      return res.status(400).json({
        success: false,
        error: 'Milestone is already approved and closed.',
      });
    }

    // Transition status to submitted
    milestone.status = 'submitted';
    milestone.submittedAt = new Date();
    if (submissionNotes) {
      milestone.submissionNotes = submissionNotes;
    }

    await contract.save();

    // Notify client
    sendNotification(contract.client, 'milestone_submitted', {
      contractId: contract._id,
      milestoneId: milestone._id,
      title: contract.title,
      message: `Milestone "${milestone.title}" submitted by freelancer.`,
    });

    res.status(200).json({
      success: true,
      message: 'Milestone work submitted successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve a Milestone (submitted/pending -> approved)
// @route   PUT /api/contracts/:id/milestones/:milestoneId/approve
// @access  Private (Client only)
export const approveMilestone = async (req, res, next) => {
  try {
    const contract = await Contract.findById(req.params.id);

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Ownership check: must be the client
    if (contract.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the client who created the contract can approve milestones.',
      });
    }

    // State machine check: contract must be active
    if (contract.status !== 'active') {
      return res.status(400).json({
        success: false,
        error: `Cannot approve milestones for a contract that is '${contract.status}'. It must be 'active'.`,
      });
    }

    // Find the embedded milestone
    const milestone = contract.milestones.id(req.params.milestoneId);
    if (!milestone) {
      return res.status(404).json({
        success: false,
        error: 'Milestone not found.',
      });
    }

    // Milestone state check: must be in submitted status
    if (milestone.status !== 'submitted') {
      return res.status(400).json({
        success: false,
        error: 'Only milestones in "submitted" status can be approved.',
      });
    }

    // Transition status to approved
    milestone.status = 'approved';
    milestone.approvedAt = new Date();

    // Check if ALL milestones are approved
    const allApproved = contract.milestones.every((m) => m.status === 'approved');
    if (allApproved) {
      contract.status = 'completed';
    }

    await contract.save();

    // Notify freelancer
    sendNotification(contract.freelancer, 'milestone_approved', {
      contractId: contract._id,
      milestoneId: milestone._id,
      title: contract.title,
      message: `Milestone "${milestone.title}" approved by client.`,
    });

    res.status(200).json({
      success: true,
      message: allApproved 
        ? 'Milestone approved. All milestones completed. Contract is now completed!' 
        : 'Milestone approved successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject a Milestone (submitted -> rejected)
// @route   PUT /api/contracts/:id/milestones/:milestoneId/reject
// @access  Private (Client only)
export const rejectMilestone = async (req, res, next) => {
  try {
    const contract = await Contract.findById(req.params.id);

    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Ownership check: must be the client
    if (contract.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the client who created the contract can reject milestones.',
      });
    }

    // State machine check: contract must be active
    if (contract.status !== 'active') {
      return res.status(400).json({
        success: false,
        error: `Cannot reject milestones for a contract that is '${contract.status}'. It must be 'active'.`,
      });
    }

    // Find the embedded milestone
    const milestone = contract.milestones.id(req.params.milestoneId);
    if (!milestone) {
      return res.status(404).json({
        success: false,
        error: 'Milestone not found.',
      });
    }

    // Milestone state check: must be in submitted status
    if (milestone.status !== 'submitted') {
      return res.status(400).json({
        success: false,
        error: 'Only milestones in "submitted" status can be rejected.',
      });
    }

    // Transition status to rejected
    milestone.status = 'rejected';
    milestone.rejectedAt = new Date();

    await contract.save();

    // Notify freelancer
    sendNotification(contract.freelancer, 'milestone_rejected', {
      contractId: contract._id,
      milestoneId: milestone._id,
      title: contract.title,
      message: `Milestone "${milestone.title}" rejected by client.`,
    });

    res.status(200).json({
      success: true,
      message: 'Milestone work rejected successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

