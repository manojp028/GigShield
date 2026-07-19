import fs from 'fs';
import path from 'path';
import Deliverable from '../models/Deliverable.js';
import Contract from '../models/Contract.js';
import { sendNotification } from '../services/socketService.js';

// Helper to delete a file from disk in case of DB insertion errors (prevent orphan files)
const cleanupLocalFile = async (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      await fs.promises.unlink(filePath);
    }
  } catch (error) {
    console.error(`Failed to delete orphaned file at ${filePath}:`, error.message);
  }
};

// @desc    Upload a Deliverable for a Milestone
// @route   POST /api/deliverables
// @access  Private (Freelancer only)
export const uploadDeliverable = async (req, res, next) => {
  let fileUploadedPath = null;
  try {
    const { contractId, milestoneId, notes } = req.body;

    // 1. Check if file is present
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Please upload a deliverable file.',
      });
    }

    fileUploadedPath = req.file.path;

    // 2. Validate input parameters
    if (!contractId || !milestoneId) {
      await cleanupLocalFile(fileUploadedPath);
      return res.status(400).json({
        success: false,
        error: 'Please provide both contractId and milestoneId.',
      });
    }

    // 3. Find contract and authorize
    const contract = await Contract.findById(contractId);
    if (!contract) {
      await cleanupLocalFile(fileUploadedPath);
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    // Security: Validate current user is the designated freelancer of the contract
    if (contract.freelancer.toString() !== req.user._id.toString()) {
      await cleanupLocalFile(fileUploadedPath);
      return res.status(403).json({
        success: false,
        error: 'Only the designated freelancer for this contract can upload deliverables.',
      });
    }

    // Security: Contract must be active to receive deliverables
    if (contract.status !== 'active' && contract.status !== 'ACTIVE') {
      await cleanupLocalFile(fileUploadedPath);
      return res.status(400).json({
        success: false,
        error: `Cannot submit deliverables for a contract in '${contract.status}' status. It must be 'active'.`,
      });
    }

    // 4. Find the specific milestone in the contract
    const milestone = contract.milestones.id(milestoneId);
    if (!milestone) {
      await cleanupLocalFile(fileUploadedPath);
      return res.status(404).json({
        success: false,
        error: 'Milestone not found in the associated contract.',
      });
    }

    // Security: Cannot upload deliverables if milestone is already approved
    if (milestone.status === 'approved') {
      await cleanupLocalFile(fileUploadedPath);
      return res.status(400).json({
        success: false,
        error: 'This milestone is already approved and completed. Submissions are locked.',
      });
    }

    // 5. Versioning check: Query DB for the highest version currently submitted for this milestone
    const latestSubmission = await Deliverable.findOne({ contractId, milestoneId })
      .sort({ version: -1 })
      .select('version');

    const nextVersion = latestSubmission ? latestSubmission.version + 1 : 1;

    // 6. Create Deliverable record
    const deliverable = new Deliverable({
      contractId,
      milestoneId,
      freelancerId: req.user._id,
      fileUrl: req.file.path,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileSize: req.file.size,
      version: nextVersion,
      notes: notes || '',
      status: 'uploaded',
    });

    await deliverable.save();

    // 7. Update corresponding milestone status inside the contract
    milestone.status = 'submitted';
    milestone.submittedAt = new Date();
    if (notes) {
      milestone.submissionNotes = notes;
    }
    await contract.save();

    // Notify client
    sendNotification(contract.client, 'deliverable_uploaded', {
      contractId: contract._id,
      milestoneId: milestone._id,
      deliverableId: deliverable._id,
      fileName: deliverable.fileName,
      message: `New deliverable uploaded for milestone: ${milestone.title}`,
    });

    res.status(201).json({
      success: true,
      message: `Deliverable version ${nextVersion} uploaded successfully.`,
      data: deliverable,
    });
  } catch (error) {
    if (fileUploadedPath) {
      await cleanupLocalFile(fileUploadedPath);
    }
    next(error);
  }
};

// @desc    Download / Stream a Deliverable file securely
// @route   GET /api/deliverables/:id/download
// @access  Private (Contract Client and Freelancer only)
export const getDeliverableFile = async (req, res, next) => {
  try {
    const deliverable = await Deliverable.findById(req.params.id);
    if (!deliverable) {
      return res.status(404).json({
        success: false,
        error: 'Deliverable not found.',
      });
    }

    // Fetch parent contract to validate permissions
    const contract = await Contract.findById(deliverable.contractId);
    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Associated contract not found.',
      });
    }

    // Security: Check resource ownership (IDOR Prevention)
    const isClient = contract.client.toString() === req.user._id.toString();
    const isFreelancer = contract.freelancer.toString() === req.user._id.toString();

    if (!isClient && !isFreelancer) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You are not authorized to access this deliverable.',
      });
    }

    // Resolve path and sanitize to prevent path traversal
    const baseUploadPath = path.resolve('uploads/deliverables') + path.sep;
    const resolvedPath = path.resolve(deliverable.fileUrl);

    if (!resolvedPath.startsWith(baseUploadPath)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid file path request.',
      });
    }

    // Check if file physically exists on disk
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({
        success: false,
        error: 'Physical file not found on disk.',
      });
    }

    // Stream the file securely
    res.setHeader('Content-Type', deliverable.fileType);
    res.setHeader('Content-Disposition', `attachment; filename="${deliverable.fileName}"`);
    res.sendFile(resolvedPath);
  } catch (error) {
    next(error);
  }
};

// @desc    Get submission history for a Milestone
// @route   GET /api/deliverables/history/:contractId/:milestoneId
// @access  Private (Contract Client and Freelancer only)
export const getSubmissionHistory = async (req, res, next) => {
  try {
    const { contractId, milestoneId } = req.params;

    // Validate contract ownership
    const contract = await Contract.findById(contractId);
    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Contract not found.',
      });
    }

    const isClient = contract.client.toString() === req.user._id.toString();
    const isFreelancer = contract.freelancer.toString() === req.user._id.toString();

    if (!isClient && !isFreelancer) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You are not authorized to view the history for this contract.',
      });
    }

    // Fetch history sorted by version descending
    const history = await Deliverable.find({ contractId, milestoneId })
      .sort({ version: -1 })
      .populate('freelancerId', 'username email');

    res.status(200).json({
      success: true,
      count: history.length,
      data: history,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve a Deliverable (Client only)
// @route   PUT /api/deliverables/:id/approve
// @access  Private (Client only)
export const approveDeliverable = async (req, res, next) => {
  try {
    const deliverable = await Deliverable.findById(req.params.id);
    if (!deliverable) {
      return res.status(404).json({
        success: false,
        error: 'Deliverable not found.',
      });
    }

    // Retrieve contract to verify client ownership and active status
    const contract = await Contract.findById(deliverable.contractId);
    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Associated contract not found.',
      });
    }

    // Security: Only the client of the contract can approve submissions
    if (contract.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the client who created the contract can approve deliverables.',
      });
    }

    // Security: Contract must be active to process milestones
    if (contract.status !== 'active' && contract.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        error: 'Cannot approve deliverables for a non-active contract.',
      });
    }

    // State check: Ensure deliverable is in 'uploaded' status (i.e. pending approval)
    if (deliverable.status !== 'uploaded') {
      return res.status(400).json({
        success: false,
        error: `This deliverable cannot be approved because its current status is: '${deliverable.status}'.`,
      });
    }

    // Update deliverable status to approved
    deliverable.status = 'approved';
    deliverable.reviewedAt = new Date();
    await deliverable.save();

    // Sync with parent Contract milestone
    const milestone = contract.milestones.id(deliverable.milestoneId);
    if (milestone) {
      milestone.status = 'approved';
      milestone.approvedAt = new Date();

      // Check if all milestones are approved. If so, auto-complete contract.
      const allApproved = contract.milestones.every((m) => m.status === 'approved');
      if (allApproved) {
        contract.status = 'completed';
      }
      await contract.save();
    }

    // Notify freelancer
    sendNotification(contract.freelancer, 'deliverable_approved', {
      contractId: contract._id,
      milestoneId: deliverable.milestoneId,
      deliverableId: deliverable._id,
      message: `Deliverable version ${deliverable.version} was approved.`,
    });

    res.status(200).json({
      success: true,
      message: 'Deliverable approved successfully.',
      data: deliverable,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject a Deliverable (Client only)
// @route   PUT /api/deliverables/:id/reject
// @access  Private (Client only)
export const rejectDeliverable = async (req, res, next) => {
  try {
    const { feedback } = req.body;

    // Validate feedback presence
    if (!feedback || feedback.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Please provide rejection feedback for the freelancer.',
      });
    }

    const deliverable = await Deliverable.findById(req.params.id);
    if (!deliverable) {
      return res.status(404).json({
        success: false,
        error: 'Deliverable not found.',
      });
    }

    // Retrieve contract to verify client ownership
    const contract = await Contract.findById(deliverable.contractId);
    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Associated contract not found.',
      });
    }

    // Security: Only the client can reject deliverables
    if (contract.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Only the client who created the contract can reject deliverables.',
      });
    }

    // Security: Contract must be active
    if (contract.status !== 'active' && contract.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        error: 'Cannot reject deliverables for a non-active contract.',
      });
    }

    // State check: Ensure deliverable is in 'uploaded' status
    if (deliverable.status !== 'uploaded') {
      return res.status(400).json({
        success: false,
        error: `This deliverable cannot be rejected because its current status is: '${deliverable.status}'.`,
      });
    }

    // Update deliverable status to rejected
    deliverable.status = 'rejected';
    deliverable.feedback = feedback;
    deliverable.reviewedAt = new Date();
    await deliverable.save();

    // Sync with parent Contract milestone
    const milestone = contract.milestones.id(deliverable.milestoneId);
    if (milestone) {
      milestone.status = 'rejected';
      milestone.rejectedAt = new Date();
      milestone.submissionNotes = `Rejected: ${feedback}`;
      await contract.save();
    }

    // Notify freelancer
    sendNotification(contract.freelancer, 'deliverable_rejected', {
      contractId: contract._id,
      milestoneId: deliverable.milestoneId,
      deliverableId: deliverable._id,
      feedback: feedback,
      message: `Deliverable version ${deliverable.version} was rejected: ${feedback}`,
    });

    res.status(200).json({
      success: true,
      message: 'Deliverable rejected successfully with feedback.',
      data: deliverable,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all deliverables for current user (Client or Freelancer)
// @route   GET /api/deliverables
// @access  Private
export const getDeliverables = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Find contracts where user is either client or freelancer
    const userContracts = await Contract.find({
      $or: [{ client: userId }, { freelancer: userId }],
    }).select('_id');

    const contractIds = userContracts.map((c) => c._id);

    // Find deliverables associated with these contracts
    const deliverables = await Deliverable.find({
      contractId: { $in: contractIds },
    })
      .populate('contractId', 'title client freelancer')
      .populate('freelancerId', 'username email reputation')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: deliverables.length,
      data: deliverables,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single Deliverable by ID
// @route   GET /api/deliverables/:id
// @access  Private (Contract Client and Freelancer only)
export const getDeliverableById = async (req, res, next) => {
  try {
    const deliverable = await Deliverable.findById(req.params.id)
      .populate('contractId', 'title client freelancer')
      .populate('freelancerId', 'username email reputation');

    if (!deliverable) {
      return res.status(404).json({
        success: false,
        error: 'Deliverable not found.',
      });
    }

    const contract = deliverable.contractId;
    if (!contract) {
      return res.status(404).json({
        success: false,
        error: 'Associated contract not found.',
      });
    }

    const isClient = contract.client.toString() === req.user._id.toString();
    const isFreelancer = contract.freelancer.toString() === req.user._id.toString();

    if (!isClient && !isFreelancer) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You are not authorized to view this deliverable.',
      });
    }

    res.status(200).json({
      success: true,
      data: deliverable,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a Deliverable (Freelancer only)
// @route   DELETE /api/deliverables/:id
// @access  Private (Freelancer only)
export const deleteDeliverable = async (req, res, next) => {
  try {
    const deliverable = await Deliverable.findById(req.params.id);
    if (!deliverable) {
      return res.status(404).json({
        success: false,
        error: 'Deliverable not found.',
      });
    }

    // Security: Only the uploader (freelancerId) can delete their submission
    if (deliverable.freelancerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. You can only delete your own submissions.',
      });
    }

    // Security: Cannot delete if already approved
    if (deliverable.status === 'approved') {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete an approved deliverable.',
      });
    }

    // Physically delete local file
    const resolvedPath = path.resolve(deliverable.fileUrl);
    await cleanupLocalFile(resolvedPath);

    // Remove DB document
    await Deliverable.deleteOne({ _id: deliverable._id });

    // Sync with parent Contract milestone status
    const remainingSubmissions = await Deliverable.find({
      contractId: deliverable.contractId,
      milestoneId: deliverable.milestoneId
    }).sort({ version: -1 });

    const contract = await Contract.findById(deliverable.contractId);
    if (contract) {
      const milestone = contract.milestones.id(deliverable.milestoneId);
      if (milestone) {
        if (remainingSubmissions.length > 0) {
          const latest = remainingSubmissions[0];
          milestone.status = latest.status === 'uploaded' ? 'submitted' : latest.status;
          milestone.submittedAt = latest.createdAt;
          milestone.submissionNotes = latest.notes;
        } else {
          milestone.status = 'pending';
          milestone.submittedAt = undefined;
          milestone.submissionNotes = undefined;
        }
        await contract.save();
      }
    }

    res.status(200).json({
      success: true,
      message: 'Deliverable deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};


