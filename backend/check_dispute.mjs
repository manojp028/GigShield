import dotenv from 'dotenv';
dotenv.config();
import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGO_URI);

const Dispute = (await import('./models/Dispute.js')).default;
const Vote = (await import('./models/Vote.js')).default;

const disputes = await Dispute.find({}).sort({ createdAt: -1 }).limit(5);
console.log(`Found ${disputes.length} disputes total\n`);

for (const d of disputes) {
  const votes = await Vote.find({ disputeId: d._id });
  console.log('==============================');
  console.log('Dispute ID   :', d._id);
  console.log('Status       :', d.status);
  console.log('AssignedJurors:', d.assignedJurors.length, '->', JSON.stringify(d.assignedJurors));
  console.log('Votes cast   :', votes.length);
  console.log('FinalDecision:', d.finalDecision || 'none');
  votes.forEach((v) => console.log('  vote by', v.jurorId.toString(), '->', v.vote));
}

process.exit(0);
