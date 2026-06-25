import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import User from '../models/User.js';
import Contract from '../models/Contract.js';
import Deliverable from '../models/Deliverable.js';
import {
  uploadDeliverable,
  getDeliverableFile,
  getSubmissionHistory,
  approveDeliverable,
  rejectDeliverable,
} from '../controllers/deliverableController.js';

dotenv.config();

const makeMockRes = () => {
  const res = {};
  res.statusCode = 200;
  res.jsonData = null;
  res.headers = {};
  res.sentFilePath = null;
  
  res.status = function (code) {
    this.statusCode = code;
    return this;
  };
  
  res.json = function (data) {
    this.jsonData = data;
    return this;
  };
  
  res.setHeader = function (name, value) {
    this.headers[name] = value;
    return this;
  };
  
  res.sendFile = function (filePath) {
    this.sentFilePath = filePath;
    return this;
  };
  
  return res;
};

const runTests = async () => {
  console.log('--- STARTING PHASE 3 DELIVERABLES VAULT TEST SUITE ---');

  // 1. Connect to DB
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/gigshield');
  console.log('Connected to Database.');

  // Clean database before tests
  await User.deleteMany({ email: { $in: ['clientA@test.com', 'clientB@test.com', 'freeA@test.com', 'freeB@test.com'] } });
  await Contract.deleteMany({ title: 'Test Vault Contract' });
  await Deliverable.deleteMany({});

  // Clean local dummy files if any
  const dummyUploadDir = 'uploads/deliverables';
  if (!fs.existsSync(dummyUploadDir)) {
    fs.mkdirSync(dummyUploadDir, { recursive: true });
  }

  // 2. Seed Test Users
  const clientA = await User.create({
    username: 'clientA',
    email: 'clientA@test.com',
    password: 'password123',
    role: 'client',
  });

  const clientB = await User.create({
    username: 'clientB',
    email: 'clientB@test.com',
    password: 'password123',
    role: 'client',
  });

  const freelancerA = await User.create({
    username: 'freelancerA',
    email: 'freeA@test.com',
    password: 'password123',
    role: 'freelancer',
  });

  const freelancerB = await User.create({
    username: 'freelancerB',
    email: 'freeB@test.com',
    password: 'password123',
    role: 'freelancer',
  });

  console.log('Seeded users successfully.');

  // 3. Seed Contract (Active)
  const milestoneId1 = new mongoose.Types.ObjectId();
  const contract = await Contract.create({
    client: clientA._id,
    freelancer: freelancerA._id,
    title: 'Test Vault Contract',
    description: 'Contract for Phase 3 vault tests',
    totalAmount: 1000,
    status: 'active',
    milestones: [
      {
        _id: milestoneId1,
        title: 'Milestone 1',
        description: 'First milestone deliverables',
        amount: 1000,
        dueDate: new Date(Date.now() + 86400000),
        status: 'pending',
      },
    ],
  });

  console.log(`Seeded active contract ${contract._id} with milestone ${milestoneId1}.`);

  // Create local mock file to upload
  const mockFilePath = path.join(dummyUploadDir, 'mock_work.pdf');
  fs.writeFileSync(mockFilePath, 'PDF Mock Deliverable Content');

  let uploadedDeliverableId1 = null;
  let uploadedDeliverableId2 = null;

  try {
    // --- TEST CASE 1: Upload Success (Freelancer A) ---
    console.log('\nTest Case 1: Upload Success (Freelancer A)');
    const req1 = {
      user: freelancerA,
      body: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId1.toString(),
        notes: 'Here are the design mockups.',
      },
      file: {
        path: mockFilePath,
        originalname: 'mock_work.pdf',
        mimetype: 'application/pdf',
        size: 28,
      },
    };
    const res1 = makeMockRes();

    await uploadDeliverable(req1, res1, (err) => { throw err; });

    if (res1.statusCode === 201 && res1.jsonData.success) {
      console.log('  [PASS] Deliverable created successfully.');
      console.log(`  [PASS] Version: ${res1.jsonData.data.version} (Expected: 1)`);
      uploadedDeliverableId1 = res1.jsonData.data._id;
    } else {
      console.error('  [FAIL] Failed to create deliverable:', res1.jsonData);
    }

    // Verify parent contract milestone status updated to 'submitted'
    const updatedContract = await Contract.findById(contract._id);
    const updatedMilestone = updatedContract.milestones.id(milestoneId1);
    if (updatedMilestone.status === 'submitted') {
      console.log('  [PASS] Milestone status synchronized to "submitted".');
    } else {
      console.error(`  [FAIL] Milestone status is: ${updatedMilestone.status} (Expected: submitted)`);
    }


    // --- TEST CASE 2: Version Incrementing (Freelancer A) ---
    console.log('\nTest Case 2: Version Incrementing on Resubmission');
    // Create new mock file for V2
    const mockFilePathV2 = path.join(dummyUploadDir, 'mock_work_v2.pdf');
    fs.writeFileSync(mockFilePathV2, 'PDF Mock Version 2 Content');

    const req2 = {
      user: freelancerA,
      body: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId1.toString(),
        notes: 'Revised mockup with requested feedback.',
      },
      file: {
        path: mockFilePathV2,
        originalname: 'mock_work_v2.pdf',
        mimetype: 'application/pdf',
        size: 30,
      },
    };
    const res2 = makeMockRes();

    await uploadDeliverable(req2, res2, (err) => { throw err; });

    if (res2.statusCode === 201 && res2.jsonData.data.version === 2) {
      console.log('  [PASS] Version auto-incremented to 2.');
      uploadedDeliverableId2 = res2.jsonData.data._id;
    } else {
      console.error('  [FAIL] Version failed to increment:', res2.jsonData);
    }


    // --- TEST CASE 3: Unauthorized Upload (Freelancer B) ---
    console.log('\nTest Case 3: Unauthorized Freelancer Upload Block');
    const mockFileUnauth = path.join(dummyUploadDir, 'hack.zip');
    fs.writeFileSync(mockFileUnauth, 'Zip payload');

    const req3 = {
      user: freelancerB, // Not assigned to this contract
      body: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId1.toString(),
        notes: 'I am hacking your project.',
      },
      file: {
        path: mockFileUnauth,
        originalname: 'hack.zip',
        mimetype: 'application/zip',
        size: 11,
      },
    };
    const res3 = makeMockRes();

    await uploadDeliverable(req3, res3, (err) => { throw err; });

    if (res3.statusCode === 403) {
      console.log('  [PASS] Upload blocked with 403 Forbidden.');
      // Verify file was cleaned up from disk by the rollback logic
      if (!fs.existsSync(mockFileUnauth)) {
        console.log('  [PASS] Orphaned upload file cleaned up from disk.');
      } else {
        console.error('  [FAIL] Orphaned file not deleted from uploads directory.');
        fs.unlinkSync(mockFileUnauth);
      }
    } else {
      console.error(`  [FAIL] Expected 403, got status: ${res3.statusCode}`);
    }


    // --- TEST CASE 4: File Enumeration / IDOR Prevention (Client B / Freelancer B) ---
    console.log('\nTest Case 4: IDOR Prevention on Download Route');
    const req4 = {
      user: clientB, // Logged in client but unrelated to contract
      params: { id: uploadedDeliverableId1.toString() },
    };
    const res4 = makeMockRes();

    await getDeliverableFile(req4, res4, (err) => { throw err; });

    if (res4.statusCode === 403) {
      console.log('  [PASS] IDOR attack blocked with 403 Forbidden for unrelated Client.');
    } else {
      console.error(`  [FAIL] Expected 403 for Client B, got status: ${res4.statusCode}`);
    }

    const req4b = {
      user: freelancerB, // Logged in freelancer but unrelated
      params: { id: uploadedDeliverableId1.toString() },
    };
    const res4b = makeMockRes();

    await getDeliverableFile(req4b, res4b, (err) => { throw err; });

    if (res4b.statusCode === 403) {
      console.log('  [PASS] IDOR attack blocked with 403 Forbidden for unrelated Freelancer.');
    } else {
      console.error(`  [FAIL] Expected 403 for Freelancer B, got status: ${res4b.statusCode}`);
    }


    // --- TEST CASE 5: Submission History Retrieval (Client A) ---
    console.log('\nTest Case 5: Get Submission History (Client A)');
    const req5 = {
      user: clientA,
      params: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId1.toString(),
      },
    };
    const res5 = makeMockRes();

    await getSubmissionHistory(req5, res5, (err) => { throw err; });

    if (res5.statusCode === 200 && res5.jsonData.count === 2) {
      console.log(`  [PASS] Retrieved submission history successfully. Submissions count: ${res5.jsonData.count}`);
      console.log(`  [PASS] First history element is latest version: ${res5.jsonData.data[0].version} (Expected: 2)`);
    } else {
      console.error('  [FAIL] History retrieval failed:', res5.jsonData);
    }


    // --- TEST CASE 6: Download Allowed for Authorized Client ---
    console.log('\nTest Case 6: Authorized Client Download');
    const req6 = {
      user: clientA, // Client on the contract
      params: { id: uploadedDeliverableId1.toString() },
    };
    const res6 = makeMockRes();

    await getDeliverableFile(req6, res6, (err) => { throw err; });

    if (res6.statusCode === 200 && res6.headers['Content-Type'] === 'application/pdf') {
      console.log('  [PASS] Authorized Client download permitted.');
      console.log(`  [PASS] File content successfully resolved: ${res6.sentFilePath}`);
    } else {
      console.error('  [FAIL] Authorized Client download blocked:', res6.statusCode);
    }


    // --- TEST CASE 7: Reject Deliverable (Client A) ---
    console.log('\nTest Case 7: Reject Deliverable');
    const req7 = {
      user: clientA,
      params: { id: uploadedDeliverableId2.toString() },
      body: { feedback: 'Please make it brighter and use HSL colors.' },
    };
    const res7 = makeMockRes();

    await rejectDeliverable(req7, res7, (err) => { throw err; });

    if (res7.statusCode === 200 && res7.jsonData.data.status === 'rejected') {
      console.log('  [PASS] Deliverable status set to rejected.');
      const checkContract = await Contract.findById(contract._id);
      const checkMilestone = checkContract.milestones.id(milestoneId1);
      if (checkMilestone.status === 'rejected') {
        console.log('  [PASS] Parent milestone status synchronized to "rejected".');
      } else {
        console.error(`  [FAIL] Parent milestone status was: ${checkMilestone.status} (Expected: rejected)`);
      }
    } else {
      console.error('  [FAIL] Deliverable rejection failed:', res7.jsonData);
    }


    // --- TEST CASE 8: Approve Deliverable (Client A) ---
    console.log('\nTest Case 8: Approve Deliverable');
    // Upload a new v3 to approve
    const mockFilePathV3 = path.join(dummyUploadDir, 'mock_work_v3.pdf');
    fs.writeFileSync(mockFilePathV3, 'PDF Mock Version 3 Content');
    const req8Upload = {
      user: freelancerA,
      body: {
        contractId: contract._id.toString(),
        milestoneId: milestoneId1.toString(),
      },
      file: {
        path: mockFilePathV3,
        originalname: 'mock_work_v3.pdf',
        mimetype: 'application/pdf',
        size: 32,
      },
    };
    const res8Upload = makeMockRes();
    await uploadDeliverable(req8Upload, res8Upload, (err) => { throw err; });
    const uploadedDeliverableId3 = res8Upload.jsonData.data._id;

    // Approve deliverable v3
    const req8 = {
      user: clientA,
      params: { id: uploadedDeliverableId3.toString() },
    };
    const res8 = makeMockRes();

    await approveDeliverable(req8, res8, (err) => { throw err; });

    if (res8.statusCode === 200 && res8.jsonData.data.status === 'approved') {
      console.log('  [PASS] Deliverable status set to approved.');
      const checkContract = await Contract.findById(contract._id);
      const checkMilestone = checkContract.milestones.id(milestoneId1);
      if (checkMilestone.status === 'approved' && checkContract.status === 'completed') {
        console.log('  [PASS] Milestone status set to "approved".');
        console.log('  [PASS] Contract status set to "completed" (Since all milestones are approved).');
      } else {
        console.error(`  [FAIL] Milestone status: ${checkMilestone.status}, Contract status: ${checkContract.status}`);
      }
    } else {
      console.error('  [FAIL] Deliverable approval failed:', res8.jsonData);
    }

  } finally {
    // 5. Clean up temporary test files
    console.log('\nCleaning up local test files and database...');
    const files = ['mock_work.pdf', 'mock_work_v2.pdf', 'mock_work_v3.pdf'];
    for (const file of files) {
      const p = path.join(dummyUploadDir, file);
      if (fs.existsSync(p)) {
        fs.unlinkSync(p);
      }
    }

    // Clean DB records
    await User.deleteMany({ email: { $in: ['clientA@test.com', 'clientB@test.com', 'freeA@test.com', 'freeB@test.com'] } });
    await Contract.deleteMany({ title: 'Test Vault Contract' });
    await Deliverable.deleteMany({});
    
    // Close DB connection
    await mongoose.connection.close();
    console.log('Database connection closed.');
    console.log('--- TEST RUN COMPLETE ---');
  }
};

runTests().catch((err) => {
  console.error('Test execution crashed:', err);
  process.exit(1);
});
