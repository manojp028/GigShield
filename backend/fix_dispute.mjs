/**
 * fix_dispute.mjs
 * One-time script to resolve the stuck dispute:
 *  - Trims assignedJurors to only the 3 who actually voted
 *  - Tallies votes and resolves the dispute
 *  - Updates contract + milestone accordingly
 */
import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGO_URI);
console.log('Connected to MongoDB');

const Dispute = (await import('./models/Dispute.js')).default;
const Vote    = (await import('./models/Vote.js')).default;
const Contract = (await import('./models/Contract.js')).default;
const User    = (await import('./models/User.js')).default;

const disputes = await Dispute.find({ status: 'voting' });
console.log(`Found ${disputes.length} dispute(s) still in voting status\n`);

for (const dispute of disputes) {
  const votes = await Vote.find({ disputeId: dispute._id });
  console.log(`Dispute ${dispute._id}: ${dispute.assignedJurors.length} assigned, ${votes.length} votes cast`);

  if (votes.length === 0) {
    console.log('  No votes yet — skipping\n');
    continue;
  }

  // Trim assignedJurors to exactly those who voted
  const voterIds = votes.map((v) => v.jurorId.toString());
  dispute.assignedJurors = voterIds.map((id) => new mongoose.Types.ObjectId(id));
  console.log(`  Trimmed assignedJurors to ${dispute.assignedJurors.length} actual voters`);

  // Tally votes
  const clientVotes     = votes.filter((v) => v.vote === 'client').length;
  const freelancerVotes = votes.filter((v) => v.vote === 'freelancer').length;
  let winner = 'draw';
  if (clientVotes > freelancerVotes) winner = 'client';
  else if (freelancerVotes > clientVotes) winner = 'freelancer';

  console.log(`  Tally — client: ${clientVotes}, freelancer: ${freelancerVotes} → winner: ${winner}`);

  // Resolve dispute
  dispute.status       = 'resolved';
  dispute.finalDecision = winner;
  dispute.resolvedAt   = new Date();
  await dispute.save();
  console.log(`  Dispute marked RESOLVED`);

  // Update contract + milestone
  const contract = await Contract.findById(dispute.contractId);
  if (contract) {
    const milestone = contract.milestones.id(dispute.milestoneId);
    if (winner === 'client') {
      if (milestone) { milestone.status = 'rejected'; milestone.rejectedAt = new Date(); }
      contract.status = 'active';
    } else if (winner === 'freelancer') {
      if (milestone) { milestone.status = 'approved'; milestone.approvedAt = new Date(); }
      const allApproved = contract.milestones.every((m) => m.status === 'approved');
      contract.status = allApproved ? 'completed' : 'active';
    } else {
      if (milestone) { milestone.status = 'pending'; }
      contract.status = 'active';
    }
    await contract.save();
    console.log(`  Contract status → ${contract.status}, Milestone status → ${milestone?.status}`);
  }

  // Update reputations
  if (winner !== 'draw') {
    const contractDoc = await Contract.findById(dispute.contractId);
    if (contractDoc) {
      const freelancer = await User.findById(contractDoc.freelancer);
      if (freelancer) {
        freelancer.reputation = winner === 'client'
          ? Math.max(0, freelancer.reputation - 15)
          : freelancer.reputation + 10;
        await freelancer.save();
        console.log(`  Freelancer reputation updated → ${freelancer.reputation}`);
      }
    }
  }

  for (const v of votes) {
    const juror = await User.findById(v.jurorId);
    if (juror) {
      const isWithMajority = v.vote === winner;
      juror.reputation = Math.max(0, juror.reputation + (isWithMajority ? 15 : -10));
      juror.jurorStats.disputesResolved += 1;
      if (isWithMajority) juror.jurorStats.correctVotes += 1;
      await juror.save();
      console.log(`  Juror ${juror.username} reputation → ${juror.reputation} (${isWithMajority ? '+15' : '-10'})`);
    }
  }

  console.log(`  ✅ Dispute resolved!\n`);
}

process.exit(0);
