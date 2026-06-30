import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Contract from '../models/Contract.js';
import Dispute from '../models/Dispute.js';
import Vote from '../models/Vote.js';
import {
  createDispute,
  getDisputes,
  getDisputeById,
  getAssignedDisputes,
  voteDispute,
} from '../controllers/disputeController.js';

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

const runDisputeTests = async () => {
  console.log('--- STARTING PHASE 4 PEER-JURY DISPUTE RESOLUTION TEST SUITE ---');

  // Connect to DB
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/gigshield');
  console.log('Connected to Database.');

  // Clean database before tests
  await User.deleteMany({ email: { $in: ['c_a@test.com', 'f_a@test.com', 'f_b@test.com', 'j_1@test.com', 'j_2@test.com', 'j_3@test.com'] } });
  await Contract.deleteMany({ title: 'Test Dispute Resolution Contract' });
  await Dispute.deleteMany({});
  await Vote.deleteMany({});

  // Seed Users
  const clientA = await User.create({
    username: 'client_a',
    email: 'c_a@test.com',
    password: 'password123',
    role: 'client',
    reputation: 100,
  });

  const freelancerA = await User.create({
    username: 'freelancer_a',
    email: 'f_a@test.com',
    password: 'password123',
    role: 'freelancer',
    reputation: 100,
  });

  const freelancerB = await User.create({
    username: 'freelancer_b',
    email: 'f_b@test.com',
    password: 'password123',
    role: 'freelancer',
    reputation: 100,
  });

  const juror1 = await User.create({
    username: 'juror_1',
    email: 'j_1@test.com',
    password: 'password123',
    role: 'juror',
    reputation: 100,
  });

  const juror2 = await User.create({
    username: 'juror_2',
    email: 'j_2@test.com',
    password: 'password123',
    role: 'juror',
    reputation: 100,
  });

  const juror3 = await User.create({
    username: 'juror_3',
    email: 'j_3@test.com',
    password: 'password123',
    role: 'juror',
    reputation: 100,
  });

  console.log('Seeded users.');

  // Seed Active Contract
  const milestoneId = new mongoose.Types.ObjectId();
  const contract = await Contract.create({
    client: clientA._id,
    freelancer: freelancerA._id,
    title: 'Test Dispute Resolution Contract',
    description: 'A mock contract for peer jury testing',
    totalAmount: 500,
    status: 'active',
    milestones: [
      {
        _id: milestoneId,
        title: 'Milestone 1',
        description: 'Mock milestone details',
        amount: 500,
        dueDate: new Date(Date.now() + 86400000),
        status: 'submitted',
      },
    ],
  });

  console.log(`Seeded active contract with ID: ${contract._id}`);

  let activeDisputeId = null;

  try {
    // --- TEST CASE 1: Raise Dispute Success & Random Juror Selection ---
    console.log('\nTest Case 1: Raise Dispute & Jury Selection');
    const req1 = {
      user: clientA, // client who created the contract
      body: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId.toString(),
        reason: 'Poor work quality',
        description: 'The freelancer submitted placeholder files instead of actual designs.',
      },
    };
    const res1 = makeMockRes();

    await createDispute(req1, res1, (err) => { throw err; });

    if (res1.statusCode === 201 && res1.jsonData.success) {
      console.log('  [PASS] Dispute raised successfully.');
      const dispute = res1.jsonData.data;
      activeDisputeId = dispute._id;

      // Check juror assignment (should be 3 jurors)
      if (dispute.assignedJurors.length === 3) {
        console.log(`  [PASS] 3 Jurors assigned successfully: [${dispute.assignedJurors}]`);
      } else {
        console.error(`  [FAIL] Expected 3 jurors, got: ${dispute.assignedJurors.length}`);
      }

      // Check conflict of interest: None of the assigned jurors should be clientA or freelancerA
      const hasCOI = dispute.assignedJurors.some(
        (jId) => jId.toString() === clientA._id.toString() || jId.toString() === freelancerA._id.toString()
      );
      if (!hasCOI) {
        console.log('  [PASS] Conflict of Interest checks passed (Client/Freelancer excluded from jury).');
      } else {
        console.error('  [FAIL] Conflict of interest detected! Jurors contain contract participants.');
      }
    } else {
      console.error('  [FAIL] Raise dispute failed:', res1.jsonData);
    }

    // Verify parent contract status and milestone status updated to 'disputed'
    const updatedContract = await Contract.findById(contract._id);
    const updatedMilestone = updatedContract.milestones.id(milestoneId);
    if (updatedContract.status === 'disputed' && updatedMilestone.status === 'disputed') {
      console.log('  [PASS] Parent contract and milestone status set to "disputed".');
    } else {
      console.error(`  [FAIL] Contract: ${updatedContract.status}, Milestone: ${updatedMilestone.status}`);
    }


    // --- TEST CASE 2: Unauthorized Dispute Raise Block ---
    console.log('\nTest Case 2: Block Unauthorized User from Raising Dispute');
    const req2 = {
      user: freelancerB, // unrelated freelancer
      body: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId.toString(),
        reason: 'Malicious dispute',
        description: 'Attempting to dispute a contract I do not own.',
      },
    };
    const res2 = makeMockRes();

    await createDispute(req2, res2, (err) => { throw err; });

    if (res2.statusCode === 403) {
      console.log('  [PASS] Blocked unauthorized user with 403 Forbidden.');
    } else {
      console.error(`  [FAIL] Expected 403, got status: ${res2.statusCode}`);
    }


    // --- TEST CASE 3: Duplicate Dispute Block ---
    console.log('\nTest Case 3: Block Duplicate Disputes for Same Milestone');
    const req3 = {
      user: clientA,
      body: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId.toString(),
        reason: 'Duplicate dispute raise request',
        description: 'Attempting to raise a second dispute while one is open.',
      },
    };
    const res3 = makeMockRes();

    await createDispute(req3, res3, (err) => { throw err; });

    if (res3.statusCode === 400) {
      console.log('  [PASS] Duplicate dispute raising blocked with 400 Bad Request.');
    } else {
      console.error(`  [FAIL] Expected 400, got status: ${res3.statusCode}`);
    }


    // --- TEST CASE 4: Secret Voting Check ---
    console.log('\nTest Case 4: Vote Secrecy Check (Seal Verification)');
    const req4 = {
      user: clientA,
      params: { id: activeDisputeId.toString() },
    };
    const res4 = makeMockRes();

    await getDisputeById(req4, res4, (err) => { throw err; });

    if (res4.statusCode === 200 && res4.jsonData.data.votes === 'Votes are sealed until dispute is resolved.') {
      console.log('  [PASS] Individual votes are sealed during active voting stage.');
    } else {
      console.error('  [FAIL] Vote secrecy leaked votes data during voting stage:', res4.jsonData);
    }


    // --- TEST CASE 5: Block Unauthorized Voting ---
    console.log('\nTest Case 5: Block Unassigned Users from Voting');
    const req5 = {
      user: freelancerB, // Not assigned as juror
      params: { id: activeDisputeId.toString() },
      body: { vote: 'client', comments: 'Biased opinion.' },
    };
    const res5 = makeMockRes();

    await voteDispute(req5, res5, (err) => { throw err; });

    if (res5.statusCode === 403) {
      console.log('  [PASS] Blocked unassigned voting with 403 Forbidden.');
    } else {
      console.error(`  [FAIL] Expected 403, got status: ${res5.statusCode}`);
    }


    // --- TEST CASE 6: Vote Submission & Duplicate Vote Block ---
    console.log('\nTest Case 6: Duplicate Vote Prevention');
    // We need to resolve which specific user IDs were randomly assigned
    const disputeDoc = await Dispute.findById(activeDisputeId);
    const assignedJurorId1 = disputeDoc.assignedJurors[0];
    const assignedJurorId2 = disputeDoc.assignedJurors[1];
    const assignedJurorId3 = disputeDoc.assignedJurors[2];

    const jurorDoc1 = await User.findById(assignedJurorId1);
    const jurorDoc2 = await User.findById(assignedJurorId2);
    const jurorDoc3 = await User.findById(assignedJurorId3);

    // Vote 1 (Juror 1 votes freelancer)
    const req6 = {
      user: jurorDoc1,
      params: { id: activeDisputeId.toString() },
      body: { vote: 'freelancer', comments: 'Freelancer delivered work as described.' },
    };
    const res6 = makeMockRes();
    await voteDispute(req6, res6, (err) => { throw err; });

    if (res6.statusCode === 201) {
      console.log('  [PASS] Juror 1 vote recorded successfully.');
    } else {
      console.error('  [FAIL] Juror 1 voting failed:', res6.jsonData);
    }

    // Try voting again (Juror 1)
    const req6b = {
      user: jurorDoc1,
      params: { id: activeDisputeId.toString() },
      body: { vote: 'client', comments: 'Double voting attempt.' },
    };
    const res6b = makeMockRes();
    await voteDispute(req6b, res6b, (err) => { throw err; });

    if (res6b.statusCode === 400) {
      console.log('  [PASS] Duplicate voting blocked with 400 Bad Request.');
    } else {
      console.error(`  [FAIL] Expected 400 for duplicate vote, got status: ${res6b.statusCode}`);
    }


    // --- TEST CASE 7: Majority Tallying, State Transitions & Reputation Engine updates ---
    console.log('\nTest Case 7: Complete Voting, Auto-Resolution & Reputation Tallies');

    // Vote 2 (Juror 2 votes client)
    const req7a = {
      user: jurorDoc2,
      params: { id: activeDisputeId.toString() },
      body: { vote: 'client', comments: 'Freelancer placeholder file was not high quality.' },
    };
    const res7a = makeMockRes();
    await voteDispute(req7a, res7a, (err) => { throw err; });

    // Vote 3 (Juror 3 votes freelancer) -> triggers resolution. Majority: Freelancer (2-1)
    const req7b = {
      user: jurorDoc3,
      params: { id: activeDisputeId.toString() },
      body: { vote: 'freelancer', comments: 'Freelancer completed contract obligations.' },
    };
    const res7b = makeMockRes();
    await voteDispute(req7b, res7b, (err) => { throw err; });

    if (res7b.statusCode === 200 && res7b.jsonData.message.includes("resolved with decision in favor of: 'freelancer'")) {
      console.log('  [PASS] Dispute auto-resolved successfully after last vote.');
      console.log('  [PASS] Majority tally correct (freelancer wins 2 to 1).');

      // Verify contract and milestone status sync
      const resolvedContract = await Contract.findById(contract._id);
      const resolvedMilestone = resolvedContract.milestones.id(milestoneId);
      if (resolvedMilestone.status === 'approved' && resolvedContract.status === 'completed') {
        console.log('  [PASS] Milestone set to "approved" and Contract set to "completed".');
      } else {
        console.error(`  [FAIL] Sync states: Milestone status is ${resolvedMilestone.status}, Contract is ${resolvedContract.status}`);
      }

      // Verify reputation updates:
      // Freelancer gets +10
      const finalFreelancer = await User.findById(freelancerA._id);
      if (finalFreelancer.reputation === 110) {
        console.log(`  [PASS] Freelancer reputation rewarded: +10 (Current: ${finalFreelancer.reputation})`);
      } else {
        console.error(`  [FAIL] Freelancer reputation is: ${finalFreelancer.reputation} (Expected: 110)`);
      }

      // Juror 1 & Juror 3 (voted freelancer/majority) get +15
      const finalJuror1 = await User.findById(jurorDoc1._id);
      const finalJuror3 = await User.findById(jurorDoc3._id);
      if (finalJuror1.reputation === 115 && finalJuror3.reputation === 115) {
        console.log('  [PASS] Majority jurors (Juror 1 & 3) rewarded +15 reputation.');
      } else {
        console.error(`  [FAIL] Juror 1 reputation: ${finalJuror1.reputation}, Juror 3: ${finalJuror3.reputation} (Expected: 115)`);
      }

      // Juror 2 (voted client/minority) gets -10
      const finalJuror2 = await User.findById(jurorDoc2._id);
      if (finalJuror2.reputation === 90) {
        console.log(`  [PASS] Minority juror (Juror 2) penalized: -10 (Current: ${finalJuror2.reputation})`);
      } else {
        console.error(`  [FAIL] Juror 2 reputation is: ${finalJuror2.reputation} (Expected: 90)`);
      }

      // Verify juror stats update
      if (
        finalJuror1.jurorStats.disputesResolved === 1 &&
        finalJuror1.jurorStats.correctVotes === 1 &&
        finalJuror2.jurorStats.disputesResolved === 1 &&
        finalJuror2.jurorStats.correctVotes === 0
      ) {
        console.log('  [PASS] Juror resolution statistics successfully updated in DB.');
      } else {
        console.error('  [FAIL] Juror stats failed to synchronize correctly.');
      }
    } else {
      console.error('  [FAIL] Auto-resolution tallies failed:', res7b.jsonData);
    }

  } finally {
    // Database Cleanup
    console.log('\nCleaning up database...');
    await User.deleteMany({ email: { $in: ['c_a@test.com', 'f_a@test.com', 'f_b@test.com', 'j_1@test.com', 'j_2@test.com', 'j_3@test.com'] } });
    await Contract.deleteMany({ title: 'Test Dispute Resolution Contract' });
    await Dispute.deleteMany({});
    await Vote.deleteMany({});

    await mongoose.connection.close();
    console.log('Database connection closed.');
    console.log('--- TEST RUN COMPLETE ---');
  }
};

runDisputeTests().catch((err) => {
  console.error('Test execution crashed:', err);
  process.exit(1);
});
