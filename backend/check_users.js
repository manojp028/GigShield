import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from './models/User.js';

dotenv.config();

const check = async () => {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/gigshield');
  const users = await User.find({});
  console.log('All Users in DB:', JSON.stringify(users, null, 2));
  await mongoose.connection.close();
};

check().catch(err => {
  console.error(err);
  process.exit(1);
});
