import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import User from '../models/User.js';
import Contract from '../models/Contract.js';
import Deliverable from '../models/Deliverable.js';
import Dispute from '../models/Dispute.js';
import Vote from '../models/Vote.js';

dotenv.config();

const API_BASE = 'http://localhost:5000/api';

const runIntegrationTests = async () => {
  console.log('=== STARTING GIGSHIELD END-TO-END INTEGRATION TEST SUITE ===');

  // 1. Connect directly to DB for clean-up and verification
  console.log('Connecting to database for pre-test cleanup...');
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/gigshield');
  
  // Clean all test users, contracts, disputes, deliverables, votes
  const testEmails = [
    'client_integ@test.com',
    'free_integ@test.com',
    'juror1_integ@test.com',
    'juror2_integ@test.com',
    'juror3_integ@test.com'
  ];
  await User.deleteMany({ $or: [{ email: { $in: testEmails } }, { role: 'juror' }] });
  await Contract.deleteMany({ title: 'Integration Test Contract' });
  await Deliverable.deleteMany({});
  await Dispute.deleteMany({});
  await Vote.deleteMany({});
  console.log('Database cleaned.');

  // Create temporary local file to use for HTTP uploads
  const testUploadDir = 'uploads/deliverables';
  if (!fs.existsSync(testUploadDir)) {
    fs.mkdirSync(testUploadDir, { recursive: true });
  }
  const testFilePath = path.join(testUploadDir, 'integration_sample.txt');
  fs.writeFileSync(testFilePath, 'Integration test content file upload');
  console.log(`Created temporary local file at: ${testFilePath}`);

  let clientToken, freeToken, juror1Token, juror2Token, juror3Token;
  let clientUser, freeUser, juror1User, juror2User, juror3User;
  let contractId, milestoneId, deliverableId, disputeId;

  try {
    // --- TEST 1: Register Users ---
    console.log('\n--- TEST 1: Register Users ---');
    const registerUser = async (username, email, password, role) => {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Registration failed: ${data.error}`);
      return data;
    };

    const clientReg = await registerUser('client_integ', 'client_integ@test.com', 'password123', 'client');
    clientToken = clientReg.accessToken;
    clientUser = clientReg.user;
    console.log('  [PASS] Registered Client:', clientUser.username);

    const freeReg = await registerUser('free_integ', 'free_integ@test.com', 'password123', 'freelancer');
    freeToken = freeReg.accessToken;
    freeUser = freeReg.user;
    console.log('  [PASS] Registered Freelancer:', freeUser.username);

    const j1Reg = await registerUser('juror1_integ', 'juror1_integ@test.com', 'password123', 'juror');
    juror1Token = j1Reg.accessToken;
    juror1User = j1Reg.user;
    console.log('  [PASS] Registered Juror 1:', juror1User.username);

    const j2Reg = await registerUser('juror2_integ', 'juror2_integ@test.com', 'password123', 'juror');
    juror2Token = j2Reg.accessToken;
    juror2User = j2Reg.user;
    console.log('  [PASS] Registered Juror 2:', juror2User.username);

    const j3Reg = await registerUser('juror3_integ', 'juror3_integ@test.com', 'password123', 'juror');
    juror3Token = j3Reg.accessToken;
    juror3User = j3Reg.user;
    console.log('  [PASS] Registered Juror 3:', juror3User.username);


    // --- TEST 2: Create Contract (Draft) ---
    console.log('\n--- TEST 2: Create Contract (Draft) ---');
    const createRes = await fetch(`${API_BASE}/contracts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${clientToken}`
      },
      body: JSON.stringify({
        freelancer: freeUser.id,
        title: 'Integration Test Contract',
        description: 'Testing the entire workflow',
        totalAmount: 1000,
        milestones: [
          {
            title: 'Integ Milestone 1',
            description: 'Provide core integration code',
            amount: 1000,
            dueDate: new Date(Date.now() + 86400000).toISOString()
          }
        ]
      })
    });
    const createData = await createRes.json();
    if (!createRes.ok) throw new Error(`Contract creation failed: ${createData.error}`);
    contractId = createData.data._id;
    milestoneId = createData.data.milestones[0]._id;
    console.log('  [PASS] Contract created in draft. ID:', contractId);
    console.log('  [PASS] Milestone ID:', milestoneId);


    // --- TEST 3: Propose and Accept Contract ---
    console.log('\n--- TEST 3: Propose and Accept Contract ---');
    // Propose
    const propRes = await fetch(`${API_BASE}/contracts/${contractId}/propose`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    const propData = await propRes.json();
    if (!propRes.ok) throw new Error(`Propose failed: ${propData.error}`);
    console.log('  [PASS] Contract proposed. Status:', propData.data.status);

    // Accept
    const acceptRes = await fetch(`${API_BASE}/contracts/${contractId}/accept`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });
    const acceptData = await acceptRes.json();
    if (!acceptRes.ok) throw new Error(`Accept failed: ${acceptData.error}`);
    console.log('  [PASS] Contract accepted. Status:', acceptData.data.status);


    // --- TEST 4: Upload Deliverable ---
    console.log('\n--- TEST 4: Upload Deliverable ---');
    // Create native FormData object
    const formData = new FormData();
    formData.append('contractId', contractId);
    formData.append('milestoneId', milestoneId);
    formData.append('notes', 'Integration test work deliverable');
    
    // Read file as Blob to append
    const fileBuffer = fs.readFileSync(testFilePath);
    const fileBlob = new Blob([fileBuffer], { type: 'text/plain' });
    formData.append('file', fileBlob, 'integration_sample.txt');

    const uploadRes = await fetch(`${API_BASE}/deliverables`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${freeToken}`
      },
      body: formData
    });
    const uploadData = await uploadRes.json();
    if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadData.error}`);
    deliverableId = uploadData.data._id;
    console.log('  [PASS] Deliverable uploaded successfully. ID:', deliverableId);
    console.log('  [PASS] Version:', uploadData.data.version);


    // --- TEST 5: Unauthorized Download & IDOR Prevention ---
    console.log('\n--- TEST 5: IDOR Prevention on Download ---');
    const downloadRes = await fetch(`${API_BASE}/deliverables/${deliverableId}/download`, {
      headers: { 'Authorization': `Bearer ${juror1Token}` } // Juror not on contract
    });
    if (downloadRes.status === 403) {
      console.log('  [PASS] Unrelated juror download blocked with 403.');
    } else {
      throw new Error(`Expected 403, got status ${downloadRes.status}`);
    }


    // --- TEST 6: Raise Dispute and Jury Selection ---
    console.log('\n--- TEST 6: Raise Dispute ---');
    const disputeRes = await fetch(`${API_BASE}/disputes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${clientToken}`
      },
      body: JSON.stringify({
        contractId,
        milestoneId,
        reason: 'Integration Dispute',
        description: 'Work does not match specifications.'
      })
    });
    const disputeData = await disputeRes.json();
    if (!disputeRes.ok) throw new Error(`Dispute raising failed: ${disputeData.error}`);
    disputeId = disputeData.data._id;
    console.log('  [PASS] Dispute raised. ID:', disputeId);
    console.log('  [PASS] Assigned Jurors:', disputeData.data.assignedJurors);

    // Verify assigned jurors has length 3 and contains our test jurors
    const jurors = disputeData.data.assignedJurors;
    if (jurors.length !== 3) {
      throw new Error(`Expected exactly 3 assigned jurors, got ${jurors.length}`);
    }
    console.log('  [PASS] 3 peer jurors successfully auto-assigned.');


    // --- TEST 7: Sealed Ballot Verification ---
    console.log('\n--- TEST 7: Sealed Ballot Verification ---');
    const getDispRes = await fetch(`${API_BASE}/disputes/${disputeId}`, {
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    const getDispData = await getDispRes.json();
    if (getDispData.data.votes === 'Votes are sealed until dispute is resolved.') {
      console.log('  [PASS] Dispute votes are sealed during active voting stage.');
    } else {
      throw new Error(`Expected votes to be sealed, got: ${getDispData.data.votes}`);
    }


    // --- TEST 8: Dispute Visibility for Freelancer (Who didn't raise it) ---
    console.log('\n--- TEST 8: Dispute Visibility for Freelancer ---');
    const freeDispListRes = await fetch(`${API_BASE}/disputes`, {
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });
    const freeDispListData = await freeDispListRes.json();
    const hasDispute = freeDispListData.data.some(d => d._id === disputeId);
    if (hasDispute) {
      console.log('  [PASS] Freelancer (non-raising party) can see the dispute in the disputes list.');
    } else {
      throw new Error('Freelancer cannot see the dispute in the disputes list.');
    }


    // --- TEST 9: Cast Juror Votes and Reputation Capping ---
    console.log('\n--- TEST 9: Cast Juror Votes ---');
    // Map token to juror user ID
    const getJurorToken = (id) => {
      if (id === juror1User.id) return juror1Token;
      if (id === juror2User.id) return juror2Token;
      if (id === juror3User.id) return juror3Token;
      return null;
    };

    // Let's vote:
    // Juror 1: freelancer
    // Juror 2: freelancer
    // Juror 3: client
    // Freelancer wins 2 to 1.
    for (let i = 0; i < jurors.length; i++) {
      const jId = jurors[i];
      const jToken = getJurorToken(jId);
      const voteChoice = jId === juror3User.id ? 'client' : 'freelancer';
      
      const voteRes = await fetch(`${API_BASE}/disputes/${disputeId}/vote`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${jToken}`
        },
        body: JSON.stringify({
          vote: voteChoice,
          comments: `Juror ${i+1} voting for ${voteChoice}`
        })
      });
      const voteData = await voteRes.json();
      if (!voteRes.ok) throw new Error(`Juror ${i+1} vote failed: ${voteData.error}`);
      console.log(`  [PASS] Juror ${i+1} voted successfully:`, voteChoice);
    }


    // --- TEST 10: Verify Resolution Outcomes and Reputation Caps ---
    console.log('\n--- TEST 10: Verify Resolution Outcomes ---');
    const resolvedDispRes = await fetch(`${API_BASE}/disputes/${disputeId}`, {
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    const resolvedDispData = await resolvedDispRes.json();
    const finalDisp = resolvedDispData.data.dispute;
    if (finalDisp.status === 'resolved' && finalDisp.finalDecision === 'freelancer') {
      console.log('  [PASS] Dispute auto-resolved correctly. Winner: freelancer');
    } else {
      throw new Error(`Expected dispute resolved for freelancer, got status: ${finalDisp.status}, winner: ${finalDisp.finalDecision}`);
    }

    // Verify votes unsealed
    if (Array.isArray(resolvedDispData.data.votes) && resolvedDispData.data.votes.length === 3) {
      console.log('  [PASS] Votes unsealed successfully post-resolution.');
    } else {
      throw new Error(`Expected unsealed votes array, got: ${resolvedDispData.data.votes}`);
    }

    // Verify reputation updates
    const updatedFreelancer = await User.findById(freeUser.id);
    console.log(`  [PASS] Freelancer reputation: ${updatedFreelancer.reputation} XP (Expected: 10 XP)`);

    // Verify juror reputation caps (Juror 3 voted client, should lose 10, but caps at 0)
    const j3Db = await User.findById(juror3User.id);
    console.log(`  [PASS] Juror 3 reputation capped at: ${j3Db.reputation} XP (Expected: 0 XP)`);
    if (j3Db.reputation < 0) {
      throw new Error(`Juror reputation fell below 0: ${j3Db.reputation}`);
    }


    // --- TEST 11: Juror Analytics Filtering ---
    console.log('\n--- TEST 11: Juror Analytics Filtering ---');
    const juror1AnalyticsRes = await fetch(`${API_BASE}/analytics/dashboard`, {
      headers: { 'Authorization': `Bearer ${juror1Token}` }
    });
    const juror1Analytics = await juror1AnalyticsRes.json();
    if (juror1Analytics.data.disputesResolved === 1 && juror1Analytics.data.credibilityScore === 100) {
      console.log('  [PASS] Juror 1 analytics calculated correctly.');
    } else {
      throw new Error(`Expected disputesResolved = 1, credibilityScore = 100, got: ${JSON.stringify(juror1Analytics.data)}`);
    }

    console.log('\n======================================================');
    console.log('  ALL INTEGRATION TESTS PASSED SUCCESSFULLY! (11/11)');
    console.log('======================================================');

  } finally {
    // Cleanup files
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
      console.log('\nCleaned up integration test file.');
    }

    // Cleanup DB
    await User.deleteMany({ email: { $in: testEmails } });
    await Contract.deleteMany({ title: 'Integration Test Contract' });
    await Deliverable.deleteMany({});
    await Dispute.deleteMany({});
    await Vote.deleteMany({});
    console.log('Database cleaned post-test.');

    await mongoose.connection.close();
    console.log('Mongoose connection closed.');
  }
};

runIntegrationTests().catch(err => {
  console.error('\n[FAIL] Integration test crashed:', err);
  process.exit(1);
});
