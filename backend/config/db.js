import mongoose from 'mongoose';
import User from '../models/User.js';

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);

    // Seed default testing accounts if they do not exist (production-grade test setup)
    const defaultUsers = [
      {
        username: 'client_node',
        email: 'client@test.com',
        password: 'password123',
        role: 'client',
        reputation: 100,
      },
      {
        username: 'freelancer_node',
        email: 'freelancer@test.com',
        password: 'password123',
        role: 'freelancer',
        reputation: 100,
      },
      {
        username: 'juror_node_1',
        email: 'juror1@test.com',
        password: 'password123',
        role: 'juror',
        reputation: 100,
      },
      {
        username: 'juror_node_2',
        email: 'juror2@test.com',
        password: 'password123',
        role: 'juror',
        reputation: 100,
      },
      {
        username: 'juror_node_3',
        email: 'juror3@test.com',
        password: 'password123',
        role: 'juror',
        reputation: 100,
      },
      {
        username: 'admin_node',
        email: 'admin@test.com',
        password: 'password123',
        role: 'admin',
        reputation: 100,
      }
    ];

    for (const u of defaultUsers) {
      const exists = await User.findOne({ email: u.email });
      if (!exists) {
        await User.create(u);
        console.log(`Seeded default user: ${u.email} (${u.role})`);
      }
    }
  } catch (error) {
    console.error(`Database Connection Error: ${error.message}`);
    process.exit(1); // Exit process with failure
  }
};

export default connectDB;
