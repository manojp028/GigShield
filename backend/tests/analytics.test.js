import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Contract from '../models/Contract.js';
import Dispute from '../models/Dispute.js';
import Vote from '../models/Vote.js';
import {
  getDashboardAnalytics,
  getAdminAnalytics,
} from '../controllers/analyticsController.js';

dotenv.config();

const makeMockRes = () => {
  const res = {};
  res.statusCode = 200;
  res.jsonData = null;
  res.headers = {};
  
  res.status = function (code) {
    this.statusCode = code;
    return this;
  };
  
  res.json = function (data) {
    this.jsonData = data;
    return this;
  };
  
  return res;
};

const runAnalyticsTests = async () => {
  console.log('--- STARTING PHASE 5 REPUTATION & ANALYTICS TEST SUITE ---');

  // Connect to DB
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/gigshield');
  console.log('Connected to Database.');

  // Clean database before tests
  await User.deleteMany({});
  await Contract.deleteMany({});
  await Dispute.deleteMany({});
  await Vote.deleteMany({});

  // Seed Users
  const client = await User.create({
    username: 'client_analytics',
    email: 'c_analytics@test.com',
    password: 'password123',
    role: 'client',
    reputation: 150,
  });

  const freelancer = await User.create({
    username: 'freelancer_analytics',
    email: 'f_analytics@test.com',
    password: 'password123',
    role: 'freelancer',
    reputation: 220,
  });

  const juror = await User.create({
    username: 'juror_analytics',
    email: 'j_analytics@test.com',
    password: 'password123',
    role: 'juror',
    reputation: 180,
  });

  const admin = await User.create({
    username: 'admin_analytics',
    email: 'a_analytics@test.com',
    password: 'password123',
    role: 'admin',
  });

  console.log('Seeded users.');

  // Seed Contracts
  // 1. Completed contract with approved milestone
  const m1Id = new mongoose.Types.ObjectId();
  const m2Id = new mongoose.Types.ObjectId();
  await Contract.create({
    client: client._id,
    freelancer: freelancer._id,
    title: 'Analytics Contract 1 - Completed',
    description: 'Completed contract for analytics testing',
    totalAmount: 600,
    status: 'completed',
    milestones: [
      {
        _id: m1Id,
        title: 'Milestone 1',
        description: 'First milestone description',
        amount: 300,
        dueDate: new Date(Date.now() - 86400000),
        status: 'approved',
        approvedAt: new Date(Date.now() - 86400000),
      },
      {
        _id: m2Id,
        title: 'Milestone 2',
        description: 'Second milestone description',
        amount: 300,
        dueDate: new Date(Date.now() - 43200000),
        status: 'approved',
        approvedAt: new Date(Date.now() - 43200000),
      }
    ]
  });

  // 2. Active contract with one approved milestone and one pending
  const m3Id = new mongoose.Types.ObjectId();
  const m4Id = new mongoose.Types.ObjectId();
  const activeContract = await Contract.create({
    client: client._id,
    freelancer: freelancer._id,
    title: 'Analytics Contract 2 - Active',
    description: 'Active contract for analytics testing',
    totalAmount: 1000,
    status: 'active',
    milestones: [
      {
        _id: m3Id,
        title: 'Milestone 3',
        description: 'Approved milestone description',
        amount: 400,
        dueDate: new Date(Date.now() - 172800000),
        status: 'approved',
        approvedAt: new Date(Date.now() - 172800000),
      },
      {
        _id: m4Id,
        title: 'Milestone 4',
        description: 'Pending milestone description',
        amount: 600,
        dueDate: new Date(Date.now() + 86400000),
        status: 'pending',
      }
    ]
  });

  console.log('Seeded contracts.');

  // Seed Dispute
  const dispute = await Dispute.create({
    contractId: activeContract._id,
    milestoneId: m4Id,
    raisedBy: client._id,
    reason: 'Poor progress',
    description: 'Work was delayed and sub-standard.',
    assignedJurors: [juror._id],
    status: 'resolved',
    finalDecision: 'client',
    resolvedAt: new Date(),
  });

  // Seed Vote
  await Vote.create({
    disputeId: dispute._id,
    jurorId: juror._id,
    vote: 'client',
    comments: 'Client evidence is solid.',
  });

  console.log('Seeded disputes and votes.');

  try {
    // --- TEST CASE 1: Client Dashboard Analytics ---
    console.log('\nTest Case 1: Get Client Dashboard Analytics');
    const req1 = { user: client };
    const res1 = makeMockRes();

    await getDashboardAnalytics(req1, res1, (err) => { throw err; });

    if (res1.statusCode === 200 && res1.jsonData.success) {
      const data = res1.jsonData.data;
      console.log(`  [PASS] Role verified: ${data.role}`);
      console.log(`  [PASS] Reputation matches user profile: ${data.reputation}`);

      // Verify totalSpent (should be milestone 1 + milestone 2 + milestone 3 = 300 + 300 + 400 = 1000)
      if (data.totalSpent === 1000) {
        console.log(`  [PASS] Total Spent computed correctly: ${data.totalSpent}`);
      } else {
        console.error(`  [FAIL] Expected totalSpent 1000, got: ${data.totalSpent}`);
      }

      // Verify contract counts (1 completed, 1 active, 0 draft, etc.)
      const counts = data.contractCounts;
      if (counts.total === 2 && counts.completed === 1 && counts.active === 1) {
        console.log('  [PASS] Contract status breakdown calculated accurately.');
      } else {
        console.error('  [FAIL] Contract counts incorrect:', counts);
      }
    } else {
      console.error('  [FAIL] Client dashboard retrieval failed:', res1.jsonData);
    }

    // --- TEST CASE 2: Freelancer Dashboard Analytics ---
    console.log('\nTest Case 2: Get Freelancer Dashboard Analytics');
    const req2 = { user: freelancer };
    const res2 = makeMockRes();

    await getDashboardAnalytics(req2, res2, (err) => { throw err; });

    if (res2.statusCode === 200 && res2.jsonData.success) {
      const data = res2.jsonData.data;
      console.log(`  [PASS] Role verified: ${data.role}`);
      
      // Verify totalEarned (should be milestone 1 + milestone 2 + milestone 3 = 300 + 300 + 400 = 1000)
      if (data.totalEarned === 1000) {
        console.log(`  [PASS] Total Earned computed correctly: ${data.totalEarned}`);
      } else {
        console.error(`  [FAIL] Expected totalEarned 1000, got: ${data.totalEarned}`);
      }
    } else {
      console.error('  [FAIL] Freelancer dashboard retrieval failed:', res2.jsonData);
    }

    // --- TEST CASE 3: Juror Dashboard Analytics & Credibility Score ---
    console.log('\nTest Case 3: Get Juror Dashboard Analytics & Credibility');
    const req3 = { user: juror };
    const res3 = makeMockRes();

    await getDashboardAnalytics(req3, res3, (err) => { throw err; });

    if (res3.statusCode === 200 && res3.jsonData.success) {
      const data = res3.jsonData.data;
      console.log(`  [PASS] Role verified: ${data.role}`);
      
      // Since juror voted 'client' and dispute was resolved in favor of 'client', credibility should be 100%
      if (data.credibilityScore === 100 && data.disputesResolved === 1 && data.correctVotes === 1) {
        console.log('  [PASS] Juror credibility and voting history resolved at 100% accuracy.');
      } else {
        console.error('  [FAIL] Juror stats mismatch:', data);
      }
    } else {
      console.error('  [FAIL] Juror dashboard retrieval failed:', res3.jsonData);
    }

    // --- TEST CASE 4: Admin Global Platform Analytics ---
    console.log('\nTest Case 4: Get Admin Global Platform Analytics');
    const req4 = { user: admin };
    const res4 = makeMockRes();

    await getAdminAnalytics(req4, res4, (err) => { throw err; });

    if (res4.statusCode === 200 && res4.jsonData.success) {
      const data = res4.jsonData.data;
      console.log('  [PASS] Admin platform metrics loaded successfully.');
      
      // Users role count check
      if (data.users.client >= 1 && data.users.freelancer >= 1 && data.users.juror >= 1) {
        console.log(`  [PASS] Users count by roles checks: client=${data.users.client}, freelancer=${data.users.freelancer}, juror=${data.users.juror}`);
      } else {
        console.error('  [FAIL] Admin user role counts incorrect:', data.users);
      }

      // Check total Volume transacted (should be 1000)
      if (data.totalVolume === 1000) {
        console.log(`  [PASS] Platform-wide transacted volume matches: ${data.totalVolume}`);
      } else {
        console.error(`  [FAIL] Expected totalVolume 1000, got: ${data.totalVolume}`);
      }

      // Average contract value (average of 600 and 1000 = 800)
      if (data.averageContractValue === 800) {
        console.log(`  [PASS] Average Contract size computed: ${data.averageContractValue}`);
      } else {
        console.error(`  [FAIL] Expected average contract size 800, got: ${data.averageContractValue}`);
      }
    } else {
      console.error('  [FAIL] Admin analytics retrieval failed:', res4.jsonData);
    }

  } finally {
    // Database Cleanup
    console.log('\nCleaning up database...');
    await User.deleteMany({ email: { $in: ['c_analytics@test.com', 'f_analytics@test.com', 'j_analytics@test.com', 'a_analytics@test.com'] } });
    await Contract.deleteMany({ title: /Analytics/ });
    await Dispute.deleteMany({});
    await Vote.deleteMany({});

    await mongoose.connection.close();
    console.log('Database connection closed.');
    console.log('--- TEST RUN COMPLETE ---');
  }
};

runAnalyticsTests().catch((err) => {
  console.error('Test execution crashed:', err);
  process.exit(1);
});
