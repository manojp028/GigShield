import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Dispute from './models/Dispute.js';
import User from './models/User.js';
import Contract from './models/Contract.js';

dotenv.config();

const runInspection = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://admin:qwerty@localhost:27017/gigshield?authSource=admin');
    
    console.log('========== 1. LATEST DISPUTE DOCUMENT IN MONGODB ==========');
    const latestDispute = await Dispute.findOne({}).sort({ createdAt: -1 });
    if (!latestDispute) {
      console.log('No disputes found in database!');
    } else {
      console.log(JSON.stringify(latestDispute.toObject(), null, 2));
    }

    console.log('\n========== 2. ALL JUROR USERS IN MONGODB ==========');
    const jurors = await User.find({ role: 'juror' });
    console.log(jurors.map(j => ({ _id: j._id.toString(), username: j.username, email: j.email, role: j.role })));

    if (latestDispute) {
      console.log('\n========== 3. ASSIGNED JURORS IN LATEST DISPUTE ==========');
      console.log('Assigned Jurors ObjectIds:', latestDispute.assignedJurors);
      
      console.log('\n========== 4. CHECK QUERY DISPUTE.FIND({ assignedJurors: juror._id }) ==========');
      for (const juror of jurors) {
        const matched = await Dispute.find({ assignedJurors: juror._id });
        console.log(`Juror: ${juror.username} (${juror._id.toString()}) => Matched Disputes Count: ${matched.length}`);
      }
    }

    await mongoose.connection.close();
  } catch (err) {
    console.error('Inspection error:', err);
  }
};

runInspection();
