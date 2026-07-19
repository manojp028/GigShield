import { proposeVault, acceptVault, rejectVault, depositVault } from '../services/vaultService.js';
import { sendNotification } from '../services/socketService.js';

/**
 * @desc    Propose a Vault (draft -> proposed)
 * @route   PATCH /api/vaults/:id/propose
 * @access  Private (Client only)
 */
export const proposeVaultHandler = async (req, res, next) => {
  try {
    // Role guard check (Never trust frontend role)
    if (req.user.role !== 'client') {
      return res.status(403).json({
        success: false,
        error: 'Only clients are authorized to propose vaults.',
      });
    }

    const result = await proposeVault(req.params.id, req.user._id);

    if (result.status !== 200) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
      });
    }

    const contract = result.data;

    // Send real-time notification to the designated freelancer
    sendNotification(contract.freelancer, 'contract_proposed', {
      contractId: contract._id,
      title: contract.title,
      message: `New contract proposal submitted by client: ${req.user.username}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Vault proposed successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Accept a proposed Vault (proposed -> accepted)
 * @route   PATCH /api/vaults/:id/accept
 * @access  Private (Freelancer only)
 */
export const acceptVaultHandler = async (req, res, next) => {
  try {
    // Role guard check
    if (req.user.role !== 'freelancer') {
      return res.status(403).json({
        success: false,
        error: 'Only freelancers are authorized to accept proposals.',
      });
    }

    const result = await acceptVault(req.params.id, req.user._id);

    if (result.status !== 200) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
      });
    }

    const contract = result.data;

    // Send real-time notification to client
    sendNotification(contract.client, 'contract_accepted', {
      contractId: contract._id,
      title: contract.title,
      message: `Contract proposal accepted by freelancer: ${req.user.username}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Vault proposal accepted successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reject a proposed Vault (proposed -> rejected)
 * @route   PATCH /api/vaults/:id/reject
 * @access  Private (Freelancer only)
 */
export const rejectVaultHandler = async (req, res, next) => {
  try {
    // Role guard check
    if (req.user.role !== 'freelancer') {
      return res.status(403).json({
        success: false,
        error: 'Only freelancers are authorized to reject proposals.',
      });
    }

    const result = await rejectVault(req.params.id, req.user._id);

    if (result.status !== 200) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
      });
    }

    const contract = result.data;

    // Send real-time notification to client
    sendNotification(contract.client, 'contract_rejected', {
      contractId: contract._id,
      title: contract.title,
      message: `Contract proposal rejected by freelancer: ${req.user.username}`,
    });

    return res.status(200).json({
      success: true,
      message: 'Vault proposal rejected successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Deposit funds to a vault (accepted -> active)
 * @route   PATCH /api/vaults/:id/deposit
 * @access  Private (Client only)
 */
export const depositVaultHandler = async (req, res, next) => {
  try {
    // Role guard check
    if (req.user.role !== 'client') {
      return res.status(403).json({
        success: false,
        error: 'Only clients are authorized to deposit funds.',
      });
    }

    const result = await depositVault(req.params.id, req.user._id);

    if (result.status !== 200) {
      return res.status(result.status).json({
        success: false,
        error: result.error,
      });
    }

    const contract = result.data;

    // Send real-time notification to freelancer
    sendNotification(contract.freelancer, 'contract_active', {
      contractId: contract._id,
      title: contract.title,
      message: `Contract proposal funded. Work is now active.`,
    });

    return res.status(200).json({
      success: true,
      message: 'Vault funded successfully.',
      data: contract,
    });
  } catch (error) {
    next(error);
  }
};
