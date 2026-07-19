import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import User from '../models/User.js';
import Contract from '../models/Contract.js';
import Deliverable from '../models/Deliverable.js';

dotenv.config();

const API_BASE = 'http://localhost:5000/api';

const runVaultDeleteTests = async () => {
  console.log('=== STARTING SUBMISSION VAULT DELETE & AGGREGATE TEST SUITE ===');

  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/gigshield');
  
  const testEmails = ['client_del@test.com', 'free_del@test.com'];
  await User.deleteMany({ email: { $in: testEmails } });
  await Contract.deleteMany({ title: 'Vault Deletion Agreement' });
  console.log('Database cleaned for vault deletion testing.');

  let clientToken, freeToken, clientUser, freeUser;
  let contractId, milestoneId, deliverableId;

  try {
    // 1. Register client and freelancer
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

    const clientReg = await registerUser('client_del', 'client_del@test.com', 'password123', 'client');
    clientToken = clientReg.accessToken;
    clientUser = clientReg.user;

    const freeReg = await registerUser('free_del', 'free_del@test.com', 'password123', 'freelancer');
    freeToken = freeReg.accessToken;
    freeUser = freeReg.user;

    // 2. Create contract, propose, and accept
    const createRes = await fetch(`${API_BASE}/contracts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${clientToken}`
      },
      body: JSON.stringify({
        freelancer: freeUser.id,
        title: 'Vault Deletion Agreement',
        description: 'Testing vault file deletion and milestone status revert checks',
        totalAmount: 300,
        milestones: [
          {
            title: 'Milestone 1',
            description: 'Delivery of core artifacts',
            amount: 300,
            dueDate: new Date(Date.now() + 86400000).toISOString()
          }
        ]
      })
    });
    const createData = await createRes.json();
    if (!createRes.ok) throw new Error(`Contract creation failed: ${createData.error}`);
    contractId = createData.data._id;
    milestoneId = createData.data.milestones[0]._id;

    // Propose
    await fetch(`${API_BASE}/vaults/${contractId}/propose`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });

    // Accept
    await fetch(`${API_BASE}/vaults/${contractId}/accept`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });

    // Deposit / Fund
    const depRes = await fetch(`${API_BASE}/vaults/${contractId}/deposit`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    const depData = await depRes.json();
    if (!depRes.ok) throw new Error(`Deposit failed: ${depData.error}`);
    console.log('  [PASS] Setup contract & set to active (funded). Status:', depData.data.status);

    // 3. Test Multipart File Upload (POST /api/deliverables/upload)
    console.log('\n--- TEST: Multipart File Upload ---');
    const formData = new FormData();
    formData.append('contractId', contractId);
    formData.append('milestoneId', milestoneId);
    formData.append('notes', 'Submission notes for v1');

    const fileContent = 'Secure transaction receipts and ledger evidence.';
    const fileBlob = new Blob([fileContent], { type: 'text/plain' });
    formData.append('file', fileBlob, 'secure_receipts.txt');

    const uploadRes = await fetch(`${API_BASE}/deliverables/upload`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${freeToken}` },
      body: formData
    });
    const uploadData = await uploadRes.json();
    if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadData.error}`);
    deliverableId = uploadData.data._id;
    console.log('  [PASS] Freelancer uploaded deliverable file successfully. Status:', uploadData.data.status);

    // Verify physical file exists on disk
    const physicalPath = path.resolve(uploadData.data.fileUrl);
    if (fs.existsSync(physicalPath)) {
      console.log('  [PASS] File physically stored on disk at:', physicalPath);
    } else {
      throw new Error(`File is missing from disk path: ${physicalPath}`);
    }

    // Verify milestone status is updated in db
    const updatedContract = await Contract.findById(contractId);
    const updatedMilestone = updatedContract.milestones.id(milestoneId);
    console.log('  [PASS] Milestone status updated to:', updatedMilestone.status);
    if (updatedMilestone.status !== 'submitted') {
      throw new Error(`Expected status 'submitted', got '${updatedMilestone.status}'`);
    }

    // 4. Test Single File Fetch (GET /api/deliverables/:id)
    console.log('\n--- TEST: GET Single Deliverable by ID ---');
    const getRes = await fetch(`${API_BASE}/deliverables/${deliverableId}`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });
    const getData = await getRes.json();
    if (getRes.ok && getData.data._id === deliverableId) {
      console.log('  [PASS] Single deliverable fetched successfully. Name:', getData.data.fileName);
    } else {
      throw new Error('Failed to fetch single deliverable');
    }

    // 5. Test IDOR Delete Block (Client tries to delete freelancer's file)
    console.log('\n--- TEST: Secure Deletion Block (IDOR) ---');
    const clientDelRes = await fetch(`${API_BASE}/deliverables/${deliverableId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    if (clientDelRes.status === 403) {
      console.log('  [PASS] Client deletion blocked with 403.');
    } else {
      throw new Error(`Expected 403, got status ${clientDelRes.status}`);
    }

    // 6. Test File Deletion (DELETE /api/deliverables/:id)
    console.log('\n--- TEST: Delete Deliverable ---');
    const freeDelRes = await fetch(`${API_BASE}/deliverables/${deliverableId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });
    const freeDelData = await freeDelRes.json();
    if (!freeDelRes.ok) throw new Error(`Deletion failed: ${freeDelData.error}`);
    console.log('  [PASS] Freelancer deleted deliverable successfully.');

    // Verify physical file was deleted from disk
    if (!fs.existsSync(physicalPath)) {
      console.log('  [PASS] File physically purged from disk.');
    } else {
      throw new Error('Physical file still exists on disk after deletion!');
    }

    // Verify database document was deleted
    const deletedDeliverableDoc = await Deliverable.findById(deliverableId);
    if (!deletedDeliverableDoc) {
      console.log('  [PASS] Database document purged.');
    } else {
      throw new Error('Database document still exists after deletion!');
    }

    // Verify milestone status is reverted back to pending
    const revertedContract = await Contract.findById(contractId);
    const revertedMilestone = revertedContract.milestones.id(milestoneId);
    console.log('  [PASS] Milestone status reverted back to:', revertedMilestone.status);
    if (revertedMilestone.status !== 'pending') {
      throw new Error(`Expected status 'pending', got '${revertedMilestone.status}'`);
    }

    console.log('\n======================================================');
    console.log('  ALL VAULT DELETE & REVERT TESTS PASSED SUCCESSFULLY!');
    console.log('======================================================');

  } finally {
    // Cleanup DB
    await User.deleteMany({ email: { $in: testEmails } });
    await Contract.deleteMany({ title: 'Vault Deletion Agreement' });
    await Deliverable.deleteMany({ contractId });
    await mongoose.connection.close();
    console.log('Database cleaned post-test.');
  }
};

runVaultDeleteTests().catch(err => {
  console.error('\n[FAIL] Deletion tests crashed:', err);
  process.exit(1);
});
