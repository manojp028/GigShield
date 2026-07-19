import mongoose from 'mongoose';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Contract from '../models/Contract.js';

dotenv.config();

const API_BASE = 'http://localhost:5000/api';

const runVaultTests = async () => {
  console.log('=== STARTING GIGSHIELD VAULT WORKFLOW TEST SUITE ===');

  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/gigshield');
  
  const testEmails = ['client_vault@test.com', 'free_vault@test.com'];
  await User.deleteMany({ email: { $in: testEmails } });
  await Contract.deleteMany({ title: { $in: ['Vault Test Contract 1', 'Vault Test Contract 2'] } });
  console.log('Database cleaned for vault testing.');

  let clientToken, freeToken, clientUser, freeUser;
  let contractId1, contractId2;

  try {
    // 1. Register users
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

    const clientReg = await registerUser('client_vault', 'client_vault@test.com', 'password123', 'client');
    clientToken = clientReg.accessToken;
    clientUser = clientReg.user;

    const freeReg = await registerUser('free_vault', 'free_vault@test.com', 'password123', 'freelancer');
    freeToken = freeReg.accessToken;
    freeUser = freeReg.user;

    // 2. Client creates Vault 1 and Vault 2 in draft status
    const createVault = async (title) => {
      const res = await fetch(`${API_BASE}/contracts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${clientToken}`
        },
        body: JSON.stringify({
          freelancer: freeUser.id,
          title,
          description: 'Testing the proposal acceptance workflow',
          totalAmount: 500,
          milestones: [
            {
              title: 'M1',
              description: 'Deliverable 1',
              amount: 500,
              dueDate: new Date(Date.now() + 86400000).toISOString()
            }
          ]
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(`Vault creation failed: ${data.error}`);
      return data.data._id;
    };

    contractId1 = await createVault('Vault Test Contract 1');
    contractId2 = await createVault('Vault Test Contract 2');
    console.log('  [PASS] Created 2 draft vaults.');

    // 3. Test Propose (PATCH /api/vaults/:id/propose)
    console.log('\n--- TEST: Propose Vault ---');
    
    // Freelancer tries to propose (should fail with 403)
    const failPropRes = await fetch(`${API_BASE}/vaults/${contractId1}/propose`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });
    if (failPropRes.status === 403) {
      console.log('  [PASS] Freelancer proposal blocked with 403.');
    } else {
      throw new Error(`Expected 403, got status ${failPropRes.status}`);
    }

    // Client proposes Vault 1 (should succeed with 200)
    const propRes1 = await fetch(`${API_BASE}/vaults/${contractId1}/propose`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    const propData1 = await propRes1.json();
    if (!propRes1.ok) throw new Error(`Propose failed: ${propData1.error}`);
    console.log('  [PASS] Client proposed Vault 1 successfully. Status:', propData1.data.status);

    // Client proposes Vault 1 again (should fail with 400 - invalid state transition)
    const failPropRes2 = await fetch(`${API_BASE}/vaults/${contractId1}/propose`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    if (failPropRes2.status === 400) {
      console.log('  [PASS] Double proposal blocked with 400.');
    } else {
      throw new Error(`Expected 400, got status ${failPropRes2.status}`);
    }

    // 4. Test Accept (PATCH /api/vaults/:id/accept)
    console.log('\n--- TEST: Accept Vault Proposal ---');

    // Client tries to accept (should fail with 403)
    const failAcceptRes = await fetch(`${API_BASE}/vaults/${contractId1}/accept`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    if (failAcceptRes.status === 403) {
      console.log('  [PASS] Client acceptance blocked with 403.');
    } else {
      throw new Error(`Expected 403, got status ${failAcceptRes.status}`);
    }

    // Freelancer accepts Vault 1 proposal (should succeed with 200)
    const acceptRes1 = await fetch(`${API_BASE}/vaults/${contractId1}/accept`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });
    const acceptData1 = await acceptRes1.json();
    if (!acceptRes1.ok) throw new Error(`Accept failed: ${acceptData1.error}`);
    console.log('  [PASS] Freelancer accepted Vault 1 proposal successfully. Status:', acceptData1.data.status);

    // 5. Test Reject (PATCH /api/vaults/:id/reject)
    console.log('\n--- TEST: Reject Vault Proposal ---');

    // Propose Vault 2 first
    await fetch(`${API_BASE}/vaults/${contractId2}/propose`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });

    // Client tries to reject Vault 2 (should fail with 403)
    const failRejectRes = await fetch(`${API_BASE}/vaults/${contractId2}/reject`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${clientToken}` }
    });
    if (failRejectRes.status === 403) {
      console.log('  [PASS] Client rejection blocked with 403.');
    } else {
      throw new Error(`Expected 403, got status ${failRejectRes.status}`);
    }

    // Freelancer rejects Vault 2 proposal (should succeed with 200)
    const rejectRes = await fetch(`${API_BASE}/vaults/${contractId2}/reject`, {
      method: 'PATCH',
      headers: { 'Authorization': `Bearer ${freeToken}` }
    });
    const rejectData = await rejectRes.json();
    if (!rejectRes.ok) throw new Error(`Reject failed: ${rejectData.error}`);
    console.log('  [PASS] Freelancer rejected Vault 2 proposal successfully. Status:', rejectData.data.status);

    console.log('\n======================================================');
    console.log('  ALL VAULT WORKFLOW TESTS PASSED SUCCESSFULLY!');
    console.log('======================================================');

  } finally {
    // Cleanup DB
    await User.deleteMany({ email: { $in: testEmails } });
    await Contract.deleteMany({ title: { $in: ['Vault Test Contract 1', 'Vault Test Contract 2'] } });
    await mongoose.connection.close();
    console.log('Database cleaned post-test.');
  }
};

runVaultTests().catch(err => {
  console.error('\n[FAIL] Vault workflow tests crashed:', err);
  process.exit(1);
});
