import mongoose from 'mongoose';
import Contract from '../models/Contract.js';
import Dispute from '../models/Dispute.js';
import Vote from '../models/Vote.js';
import User from '../models/User.js';

// @desc    Get user-specific dashboard analytics
// @route   GET /api/analytics/dashboard
// @access  Private
export const getDashboardAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;

    if (role === 'client') {
      // 1. Get contract status counts
      const contracts = await Contract.find({ client: userId });
      const contractCounts = {
        total: contracts.length,
        draft: contracts.filter((c) => c.status.toLowerCase() === 'draft').length,
        proposed: contracts.filter((c) => ['proposed', 'PROPOSED'].includes(c.status)).length,
        active: contracts.filter((c) => c.status.toLowerCase() === 'active').length,
        completed: contracts.filter((c) => c.status.toLowerCase() === 'completed').length,
        cancelled: contracts.filter((c) => c.status.toLowerCase() === 'cancelled').length,
        disputed: contracts.filter((c) => c.status.toLowerCase() === 'disputed').length,
        accepted: contracts.filter((c) => c.status === 'ACCEPTED').length,
        rejected: contracts.filter((c) => ['rejected', 'REJECTED'].includes(c.status)).length,
      };

      // 2. Get total spending from approved milestones
      const spendingResult = await Contract.aggregate([
        { $match: { client: userId } },
        { $unwind: '$milestones' },
        { $match: { 'milestones.status': 'approved' } },
        { $group: { _id: null, totalSpent: { $sum: '$milestones.amount' } } },
      ]);
      const totalSpent = spendingResult[0]?.totalSpent || 0;

      // 3. Get monthly spending trends
      const monthlySpent = await Contract.aggregate([
        { $match: { client: userId } },
        { $unwind: '$milestones' },
        { $match: { 'milestones.status': 'approved' } },
        {
          $group: {
            _id: {
              year: { $year: '$milestones.approvedAt' },
              month: { $month: '$milestones.approvedAt' },
            },
            spent: { $sum: '$milestones.amount' },
          },
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } },
        { $limit: 12 },
      ]);

      // Format monthly spent data for charting
      const formattedMonthlySpent = monthlySpent.map((item) => ({
        month: `${item._id.year}-${String(item._id.month).padStart(2, '0')}`,
        amount: item.spent,
      })).reverse();

      // 4. Disputes raised/won/lost
      const disputesResult = await Dispute.aggregate([
        { $match: { raisedBy: userId } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            won: { $sum: { $cond: [{ $eq: ['$finalDecision', 'client'] }, 1, 0] } },
            lost: { $sum: { $cond: [{ $eq: ['$finalDecision', 'freelancer'] }, 1, 0] } },
            active: { $sum: { $cond: [{ $in: ['$status', ['raised', 'voting']] }, 1, 0] } },
          },
        },
      ]);

      const disputesStats = disputesResult[0] || { total: 0, won: 0, lost: 0, active: 0 };

      return res.status(200).json({
        success: true,
        data: {
          role,
          reputation: req.user.reputation,
          contractCounts,
          totalSpent,
          monthlySpending: formattedMonthlySpent,
          disputesStats,
        },
      });
    }

    if (role === 'freelancer') {
      // 1. Get contract status counts
      const contracts = await Contract.find({ freelancer: userId });
      const contractCounts = {
        total: contracts.length,
        proposed: contracts.filter((c) => ['proposed', 'PROPOSED'].includes(c.status)).length,
        active: contracts.filter((c) => c.status.toLowerCase() === 'active').length,
        completed: contracts.filter((c) => c.status.toLowerCase() === 'completed').length,
        cancelled: contracts.filter((c) => c.status.toLowerCase() === 'cancelled').length,
        disputed: contracts.filter((c) => c.status.toLowerCase() === 'disputed').length,
        accepted: contracts.filter((c) => c.status === 'ACCEPTED').length,
        rejected: contracts.filter((c) => ['rejected', 'REJECTED'].includes(c.status)).length,
      };

      // 2. Get total earnings from approved milestones
      const earningsResult = await Contract.aggregate([
        { $match: { freelancer: userId } },
        { $unwind: '$milestones' },
        { $match: { 'milestones.status': 'approved' } },
        { $group: { _id: null, totalEarned: { $sum: '$milestones.amount' } } },
      ]);
      const totalEarned = earningsResult[0]?.totalEarned || 0;

      // 3. Get monthly earnings trends
      const monthlyEarnings = await Contract.aggregate([
        { $match: { freelancer: userId } },
        { $unwind: '$milestones' },
        { $match: { 'milestones.status': 'approved' } },
        {
          $group: {
            _id: {
              year: { $year: '$milestones.approvedAt' },
              month: { $month: '$milestones.approvedAt' },
            },
            earned: { $sum: '$milestones.amount' },
          },
        },
        { $sort: { '_id.year': -1, '_id.month': -1 } },
        { $limit: 12 },
      ]);

      const formattedMonthlyEarnings = monthlyEarnings.map((item) => ({
        month: `${item._id.year}-${String(item._id.month).padStart(2, '0')}`,
        amount: item.earned,
      })).reverse();

      // 4. Disputes stats
      const contractIds = contracts.map((c) => c._id);
      const disputesResult = await Dispute.aggregate([
        { $match: { contractId: { $in: contractIds } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            won: { $sum: { $cond: [{ $eq: ['$finalDecision', 'freelancer'] }, 1, 0] } },
            lost: { $sum: { $cond: [{ $eq: ['$finalDecision', 'client'] }, 1, 0] } },
            active: { $sum: { $cond: [{ $in: ['$status', ['raised', 'voting']] }, 1, 0] } },
          },
        },
      ]);
      const disputesStats = disputesResult[0] || { total: 0, won: 0, lost: 0, active: 0 };

      return res.status(200).json({
        success: true,
        data: {
          role,
          reputation: req.user.reputation,
          contractCounts,
          totalEarned,
          monthlyEarnings: formattedMonthlyEarnings,
          disputesStats,
        },
      });
    }

    if (role === 'juror') {
      // 1. Get juror vote stats (correct vs incorrect votes)
      const voteStatsResult = await Vote.aggregate([
        { $match: { jurorId: userId } },
        {
          $lookup: {
            from: 'disputes',
            localField: 'disputeId',
            foreignField: '_id',
            as: 'dispute',
          },
        },
        { $unwind: '$dispute' },
        { $match: { 'dispute.status': 'resolved' } },
        {
          $group: {
            _id: null,
            totalVotes: { $sum: 1 },
            correctVotes: {
              $sum: {
                $cond: [{ $eq: ['$vote', '$dispute.finalDecision'] }, 1, 0],
              },
            },
          },
        },
      ]);

      const voteStats = voteStatsResult[0] || { totalVotes: 0, correctVotes: 0 };
      const credibilityScore =
        voteStats.totalVotes > 0
          ? Math.round((voteStats.correctVotes / voteStats.totalVotes) * 100)
          : 100;

      // 2. Get active dispute assignments
      const activeAssignmentsCount = await Dispute.countDocuments({
        assignedJurors: userId,
        status: 'voting',
      });

      return res.status(200).json({
        success: true,
        data: {
          role,
          reputation: req.user.reputation,
          credibilityScore,
          disputesResolved: voteStats.totalVotes,
          correctVotes: voteStats.correctVotes,
          activeAssignmentsCount,
        },
      });
    }

    // Role admin: can access both dashboard and specific admin endpoints.
    // If admin calls dashboard, return user summary.
    return res.status(200).json({
      success: true,
      data: {
        role,
        message: 'Admin user authenticated. Please request /api/analytics/admin for system metrics.',
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get system-wide platform statistics (Admin only)
// @route   GET /api/analytics/admin
// @access  Private (Admin only)
export const getAdminAnalytics = async (req, res, next) => {
  try {
    // 1. User breakdown
    const userBreakdown = await User.aggregate([
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]);
    const users = { client: 0, freelancer: 0, juror: 0, admin: 0 };
    userBreakdown.forEach((u) => {
      if (users[u._id] !== undefined) users[u._id] = u.count;
    });

    // 2. Contract breakdown (normalize mixed-case statuses from vault/contract workflows)
    const contractBreakdown = await Contract.aggregate([
      { $group: { _id: { $toLower: '$status' }, count: { $sum: 1 } } },
    ]);
    const contracts = { draft: 0, proposed: 0, active: 0, completed: 0, cancelled: 0, disputed: 0, rejected: 0, accepted: 0 };
    contractBreakdown.forEach((c) => {
      if (contracts[c._id] !== undefined) contracts[c._id] += c.count;
    });

    // 3. Platform volume (Total cash flow)
    const volumeResult = await Contract.aggregate([
      { $unwind: '$milestones' },
      { $match: { 'milestones.status': 'approved' } },
      { $group: { _id: null, totalVolume: { $sum: '$milestones.amount' } } },
    ]);
    const totalVolume = volumeResult[0]?.totalVolume || 0;

    // 4. Disputes count
    const disputesResolved = await Dispute.countDocuments({ status: 'resolved' });
    const disputesVoting = await Dispute.countDocuments({ status: 'voting' });
    const totalDisputes = disputesResolved + disputesVoting;

    // 5. Monthly volume flow
    const monthlyVolume = await Contract.aggregate([
      { $unwind: '$milestones' },
      { $match: { 'milestones.status': 'approved' } },
      {
        $group: {
          _id: {
            year: { $year: '$milestones.approvedAt' },
            month: { $month: '$milestones.approvedAt' },
          },
          volume: { $sum: '$milestones.amount' },
        },
      },
      { $sort: { '_id.year': -1, '_id.month': -1 } },
      { $limit: 12 },
    ]);

    const formattedMonthlyVolume = monthlyVolume.map((item) => ({
      month: `${item._id.year}-${String(item._id.month).padStart(2, '0')}`,
      amount: item.volume,
    })).reverse();

    // 6. Average contract value
    const avgContractResult = await Contract.aggregate([
      { $group: { _id: null, avgValue: { $avg: '$totalAmount' } } },
    ]);
    const averageContractValue = Math.round(avgContractResult[0]?.avgValue || 0);

    res.status(200).json({
      success: true,
      data: {
        users,
        contracts,
        totalVolume,
        disputes: {
          total: totalDisputes,
          active: disputesVoting,
          resolved: disputesResolved,
        },
        averageContractValue,
        monthlyVolume: formattedMonthlyVolume,
      },
    });
  } catch (error) {
    next(error);
  }
};
