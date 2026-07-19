import Contract from '../models/Contract.js';

/**
 * Service to propose an escrow vault (draft -> proposed)
 */
export const proposeVault = async (vaultId, userId) => {
  const contract = await Contract.findById(vaultId);

  if (!contract) {
    return {
      status: 404,
      error: 'Vault not found.',
    };
  }

  // Ownership validation: must be the client who created the draft
  if (contract.client.toString() !== userId.toString()) {
    return {
      status: 403,
      error: 'Only the client who created this draft can propose it.',
    };
  }

  // State machine check: must be in draft stage
  const currentStatus = (contract.status || '').toUpperCase();
  if (currentStatus !== 'DRAFT') {
    return {
      status: 400,
      error: `Cannot propose vault in status: ${contract.status}. It must be in 'DRAFT' status.`,
    };
  }

  // Update status to uppercase PROPOSED
  contract.status = 'PROPOSED';
  await contract.save();

  return {
    status: 200,
    data: contract,
  };
};

/**
 * Service to accept a proposed vault (proposed -> accepted)
 */
export const acceptVault = async (vaultId, userId) => {
  const contract = await Contract.findById(vaultId);

  if (!contract) {
    return {
      status: 404,
      error: 'Vault not found.',
    };
  }

  // Ownership validation: must be the designated freelancer
  if (contract.freelancer.toString() !== userId.toString()) {
    return {
      status: 403,
      error: 'Only the designated freelancer can accept this proposal.',
    };
  }

  // State machine check: must be in proposed stage
  const currentStatus = (contract.status || '').toUpperCase();
  if (currentStatus !== 'PROPOSED') {
    return {
      status: 400,
      error: `Cannot accept vault in status: ${contract.status}. It must be in 'PROPOSED' status.`,
    };
  }

  // Update status to uppercase ACCEPTED
  contract.status = 'ACCEPTED';
  await contract.save();

  return {
    status: 200,
    data: contract,
  };
};

/**
 * Service to reject a proposed vault (proposed -> rejected)
 */
export const rejectVault = async (vaultId, userId) => {
  const contract = await Contract.findById(vaultId);

  if (!contract) {
    return {
      status: 404,
      error: 'Vault not found.',
    };
  }

  // Ownership validation: must be the designated freelancer
  if (contract.freelancer.toString() !== userId.toString()) {
    return {
      status: 403,
      error: 'Only the designated freelancer can reject this proposal.',
    };
  }

  // State machine check: must be in proposed stage
  const currentStatus = (contract.status || '').toUpperCase();
  if (currentStatus !== 'PROPOSED') {
    return {
      status: 400,
      error: `Cannot reject vault in status: ${contract.status}. It must be in 'PROPOSED' status.`,
    };
  }

  // Update status to uppercase REJECTED
  contract.status = 'REJECTED';
  await contract.save();

  return {
    status: 200,
    data: contract,
  };
};

/**
 * Service to fund/deposit an accepted vault (accepted -> active)
 */
export const depositVault = async (vaultId, userId) => {
  const contract = await Contract.findById(vaultId);

  if (!contract) {
    return {
      status: 404,
      error: 'Vault not found.',
    };
  }

  // Ownership validation: must be the client
  if (contract.client.toString() !== userId.toString()) {
    return {
      status: 403,
      error: 'Only the client who created this vault can fund it.',
    };
  }

  // State machine check: must be in ACCEPTED stage
  const currentStatus = (contract.status || '').toUpperCase();
  if (currentStatus !== 'ACCEPTED') {
    return {
      status: 400,
      error: `Cannot deposit funds for a vault in status: ${contract.status}. It must be in 'ACCEPTED' status.`,
    };
  }

  // Update status to active
  contract.status = 'active';
  await contract.save();

  return {
    status: 200,
    data: contract,
  };
};

