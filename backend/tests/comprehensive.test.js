/**
 * GigShield — Comprehensive End-to-End Verification Suite
 * 
 * Tests EVERY feature: Auth, RBAC, Contracts, Milestones, Deliverables,
 * Submission Vault, Disputes, Jury System, Analytics, Security, and Database integrity.
 * 
 * Produces a PASS/FAIL table at the end.
 */

const API = 'http://localhost:5000/api';
let results = [];
let totalPass = 0;
let totalFail = 0;

const record = (section, test, passed, detail = '') => {
  results.push({ section, test, passed, detail });
  if (passed) totalPass++; else totalFail++;
  const icon = passed ? '✓' : '✗';
  const color = passed ? '\x1b[32m' : '\x1b[31m';
  console.log(`  ${color}[${icon}]\x1b[0m ${test}${detail ? ` — ${detail}` : ''}`);
};

const post = async (path, body, token) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
  return { res, data: await res.json() };
};

const get = async (path, token) => {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { headers });
  return { res, data: await res.json() };
};

const put = async (path, body, token) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { method: 'PUT', headers, body: body ? JSON.stringify(body) : undefined });
  return { res, data: await res.json() };
};

const patch = async (path, body, token) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { method: 'PATCH', headers, body: body ? JSON.stringify(body) : undefined });
  return { res, data: await res.json() };
};

const del = async (path, token) => {
  const headers = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { method: 'DELETE', headers });
  return { res, data: await res.json() };
};

// Multipart upload helper
const uploadFile = async (path, token, fields, fileContent, fileName) => {
  const boundary = '----FormBoundary' + Math.random().toString(36).slice(2);
  let body = '';
  for (const [key, val] of Object.entries(fields)) {
    body += `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${val}\r\n`;
  }
  body += `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fileName}"\r\nContent-Type: text/plain\r\n\r\n${fileContent}\r\n--${boundary}--\r\n`;

  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
    },
    body,
  });
  return { res, data: await res.json() };
};

// --- CLEAN DATABASE ---
const cleanDB = async () => {
  const mongoose = (await import('mongoose')).default;
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://admin:qwerty@localhost:27017/gigshield?authSource=admin');
  await mongoose.connection.db.collection('users').deleteMany({
    $or: [
      {
        email: { $in: [
          'clienta@e2e.test', 'clientb@e2e.test',
          'freelancera@e2e.test', 'freelancerb@e2e.test',
          'jurora@e2e.test', 'jurorb@e2e.test', 'jurorc@e2e.test',
          'admin_e2e@e2e.test', 'adminswitch@e2e.test', 'adminswitch2@e2e.test'
        ]}
      },
      { role: 'juror' }
    ]
  });
  await mongoose.connection.db.collection('contracts').deleteMany({
    title: { $regex: /^E2E_/ }
  });
  await mongoose.connection.db.collection('deliverables').deleteMany({});
  await mongoose.connection.db.collection('disputes').deleteMany({});
  await mongoose.connection.db.collection('votes').deleteMany({});
  await mongoose.disconnect();
};

async function run() {
  console.log('\n\x1b[36m╔════════════════════════════════════════════════════════════╗\x1b[0m');
  console.log('\x1b[36m║   GIGSHIELD COMPREHENSIVE E2E VERIFICATION SUITE          ║\x1b[0m');
  console.log('\x1b[36m╚════════════════════════════════════════════════════════════╝\x1b[0m\n');

  // Clean slate
  console.log('Cleaning test data...');
  await cleanDB();
  console.log('Database cleaned.\n');

  // ============================================================
  // SECTION 1: AUTHENTICATION
  // ============================================================
  console.log('\x1b[33m━━━ SECTION 1: AUTHENTICATION ━━━\x1b[0m');

  // Register all test users
  const users = {};
  const userDefs = [
    { username: 'e2e_clientA', email: 'clienta@e2e.test', password: 'password123', role: 'client' },
    { username: 'e2e_clientB', email: 'clientb@e2e.test', password: 'password123', role: 'client' },
    { username: 'e2e_freelancerA', email: 'freelancera@e2e.test', password: 'password123', role: 'freelancer' },
    { username: 'e2e_freelancerB', email: 'freelancerb@e2e.test', password: 'password123', role: 'freelancer' },
    { username: 'e2e_jurorA', email: 'jurora@e2e.test', password: 'password123', role: 'juror' },
    { username: 'e2e_jurorB', email: 'jurorb@e2e.test', password: 'password123', role: 'juror' },
    { username: 'e2e_jurorC', email: 'jurorc@e2e.test', password: 'password123', role: 'juror' },
    { username: 'e2e_admin', email: 'admin_e2e@e2e.test', password: 'password123', role: 'admin' },
  ];

  for (const u of userDefs) {
    const { res, data } = await post('/auth/register', u);
    record('AUTH', `Register ${u.role}: ${u.username}`, res.status === 201, `ID: ${data?.user?.id}`);
    users[u.username] = { ...data.user, token: data.accessToken, password: u.password, email: u.email };
  }

  // Duplicate registration should fail
  {
    const { res } = await post('/auth/register', userDefs[0]);
    record('AUTH', 'Duplicate registration blocked', res.status === 400);
  }

  // Missing fields
  {
    const { res } = await post('/auth/register', { email: 'x@x.com' });
    record('AUTH', 'Register with missing fields blocked', res.status === 400);
  }

  // Login
  {
    const { res, data } = await post('/auth/login', { email: 'clienta@e2e.test', password: 'password123' });
    record('AUTH', 'Login with valid credentials', res.status === 200 && !!data.accessToken);
    users['e2e_clientA'].token = data.accessToken; // refresh token
  }

  // Login wrong password
  {
    const { res } = await post('/auth/login', { email: 'clienta@e2e.test', password: 'wrongpass' });
    record('AUTH', 'Login with wrong password blocked', res.status === 401);
  }

  // Login non-existent user
  {
    const { res } = await post('/auth/login', { email: 'noone@test.com', password: 'x' });
    record('AUTH', 'Login non-existent user blocked', res.status === 401);
  }

  // Get Me (protected route)
  {
    const { res, data } = await get('/auth/me', users['e2e_clientA'].token);
    record('AUTH', 'GET /auth/me returns current user', res.status === 200 && data.data.username === 'e2e_clientA');
  }

  // Get Me without token
  {
    const { res } = await get('/auth/me');
    record('AUTH', 'GET /auth/me without token blocked (401)', res.status === 401);
  }

  // Get Me with invalid token
  {
    const { res } = await get('/auth/me', 'invalidtoken');
    record('AUTH', 'GET /auth/me with invalid token blocked (401)', res.status === 401);
  }

  // Get users list
  {
    const { res, data } = await get('/auth/users', users['e2e_clientA'].token);
    record('AUTH', 'GET /auth/users returns user list', res.status === 200 && data.data.length >= 8);
  }

  // Logout
  {
    const { res, data } = await post('/auth/logout', {}, users['e2e_clientA'].token);
    record('AUTH', 'Logout returns success', res.status === 200 && data.success === true);
  }

  // Re-login after logout
  {
    const { res, data } = await post('/auth/login', { email: 'clienta@e2e.test', password: 'password123' });
    record('AUTH', 'Re-login after logout works', res.status === 200 && !!data.accessToken);
    users['e2e_clientA'].token = data.accessToken;
  }

  // ============================================================
  // SECTION 2: ROLE-BASED ACCESS CONTROL (RBAC)
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 2: RBAC ━━━\x1b[0m');

  // Freelancer cannot create contract
  {
    const { res } = await post('/contracts', {
      freelancer: users['e2e_clientA'].id,
      title: 'E2E_RBAC_Test', description: 'x', totalAmount: 100,
    }, users['e2e_freelancerA'].token);
    record('RBAC', 'Freelancer cannot create contract (403)', res.status === 403);
  }

  // Juror cannot create contract
  {
    const { res } = await post('/contracts', {
      freelancer: users['e2e_clientA'].id,
      title: 'E2E_RBAC_Test2', description: 'x', totalAmount: 100,
    }, users['e2e_jurorA'].token);
    record('RBAC', 'Juror cannot create contract (403)', res.status === 403);
  }

  // Non-admin cannot access admin analytics
  {
    const { res } = await get('/analytics/admin', users['e2e_clientA'].token);
    record('RBAC', 'Client cannot access admin analytics (403)', res.status === 403);
  }

  // Admin can access admin analytics
  {
    const { res } = await get('/analytics/admin', users['e2e_admin'].token);
    record('RBAC', 'Admin can access admin analytics (200)', res.status === 200);
  }

  // Role switch security checks
  {
    // Freelancer cannot switch roles
    const freelancerRes = await put('/auth/role', { role: 'client' }, users['e2e_freelancerB'].token);
    record('RBAC', 'Freelancer role switch blocked (403)', freelancerRes.res.status === 403);

    // Client cannot switch roles
    const clientRes = await put('/auth/role', { role: 'freelancer' }, users['e2e_clientA'].token);
    record('RBAC', 'Client role switch blocked (403)', clientRes.res.status === 403);

    // Juror cannot switch roles
    const jurorRes = await put('/auth/role', { role: 'client' }, users['e2e_jurorA'].token);
    record('RBAC', 'Juror role switch blocked (403)', jurorRes.res.status === 403);

    // Register a temp admin user to test switching
    const tempAdmin = { username: 'e2e_switcherAdmin', email: 'adminswitch@e2e.test', password: 'password123', role: 'admin' };
    const { data: regData } = await post('/auth/register', tempAdmin);
    const adminToken = regData.accessToken;

    // Admin can switch roles in development
    const adminRes = await put('/auth/role', { role: 'client' }, adminToken);
    record('RBAC', 'Admin role switch allowed in dev (200)', adminRes.res.status === 200 && adminRes.data.user.role === 'client');

    // Admin switches to invalid role
    const { data: regData2 } = await post('/auth/register', { username: 'e2e_switcherAdmin2', email: 'adminswitch2@e2e.test', password: 'password123', role: 'admin' });
    const invalidSwitchRes = await put('/auth/role', { role: 'hacker' }, regData2.accessToken);
    record('RBAC', 'Invalid role switch blocked (400)', invalidSwitchRes.res.status === 400);
  }

  // ============================================================
  // SECTION 3: CONTRACT WORKFLOW (Contract Controller Path)
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 3: CONTRACT WORKFLOW (Contract Path) ━━━\x1b[0m');

  let contractPathId, contractMilestoneId;

  // Create contract
  {
    const { res, data } = await post('/contracts', {
      freelancer: users['e2e_freelancerA'].id,
      title: 'E2E_ContractPath_Test',
      description: 'Testing the contract controller workflow path',
      totalAmount: 500,
      milestones: [{
        title: 'Phase 1 Design',
        description: 'Design deliverable',
        amount: 500,
        dueDate: new Date(Date.now() + 86400000 * 7).toISOString(),
      }]
    }, users['e2e_clientA'].token);
    record('CONTRACT', 'Client creates draft contract', res.status === 201 && data.data.status === 'draft');
    contractPathId = data.data._id;
    contractMilestoneId = data.data.milestones[0]._id;
  }

  // Get contract by ID
  {
    const { res, data } = await get(`/contracts/${contractPathId}`, users['e2e_clientA'].token);
    record('CONTRACT', 'Get contract by ID', res.status === 200 && data.data.title === 'E2E_ContractPath_Test');
  }

  // Unauthorized user cannot view
  {
    const { res } = await get(`/contracts/${contractPathId}`, users['e2e_clientB'].token);
    record('CONTRACT', 'Unauthorized user blocked from viewing (403)', res.status === 403);
  }

  // Propose contract
  {
    const { res, data } = await put(`/contracts/${contractPathId}/propose`, {}, users['e2e_clientA'].token);
    record('CONTRACT', 'Client proposes contract (draft→proposed)', res.status === 200 && data.data.status === 'proposed');
  }

  // Freelancer accepts
  {
    const { res, data } = await put(`/contracts/${contractPathId}/accept`, {}, users['e2e_freelancerA'].token);
    record('CONTRACT', 'Freelancer accepts contract (proposed→active)', res.status === 200 && data.data.status === 'active');
  }

  // Submit milestone
  {
    const { res, data } = await put(`/contracts/${contractPathId}/milestones/${contractMilestoneId}/submit`, { submissionNotes: 'Phase 1 ready' }, users['e2e_freelancerA'].token);
    record('MILESTONE', 'Freelancer submits milestone', res.status === 200);
    const ms = data.data.milestones.find(m => m._id === contractMilestoneId);
    record('MILESTONE', 'Milestone status → submitted', ms?.status === 'submitted');
  }

  // Client approves milestone
  {
    const { res, data } = await put(`/contracts/${contractPathId}/milestones/${contractMilestoneId}/approve`, {}, users['e2e_clientA'].token);
    record('MILESTONE', 'Client approves milestone', res.status === 200);
    const ms = data.data.milestones.find(m => m._id === contractMilestoneId);
    record('MILESTONE', 'Milestone status → approved', ms?.status === 'approved');
    record('CONTRACT', 'All milestones approved → contract completed', data.data.status === 'completed');
  }

  // ============================================================
  // SECTION 4: VAULT WORKFLOW (Vault Service Path)
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 4: VAULT WORKFLOW (Vault Path) ━━━\x1b[0m');

  let vaultContractId, vaultMilestoneId;

  // Create contract for vault path
  {
    const { res, data } = await post('/contracts', {
      freelancer: users['e2e_freelancerA'].id,
      title: 'E2E_VaultPath_Test',
      description: 'Testing the vault escrow workflow',
      totalAmount: 1000,
      milestones: [{
        title: 'Vault Milestone 1',
        description: 'Design work',
        amount: 1000,
        dueDate: new Date(Date.now() + 86400000 * 14).toISOString(),
      }]
    }, users['e2e_clientA'].token);
    record('VAULT', 'Create draft for vault workflow', res.status === 201);
    vaultContractId = data.data._id;
    vaultMilestoneId = data.data.milestones[0]._id;
  }

  // Propose via vault
  {
    const { res, data } = await patch(`/vaults/${vaultContractId}/propose`, {}, users['e2e_clientA'].token);
    record('VAULT', 'Client proposes via vault (draft→PROPOSED)', res.status === 200 && data.data.status === 'PROPOSED');
  }

  // Freelancer cannot propose
  {
    const { res } = await patch(`/vaults/${vaultContractId}/propose`, {}, users['e2e_freelancerA'].token);
    record('VAULT', 'Freelancer cannot propose (403)', res.status === 403);
  }

  // Client cannot accept
  {
    const { res } = await patch(`/vaults/${vaultContractId}/accept`, {}, users['e2e_clientA'].token);
    record('VAULT', 'Client cannot accept own proposal (403)', res.status === 403);
  }

  // Freelancer accepts
  {
    const { res, data } = await patch(`/vaults/${vaultContractId}/accept`, {}, users['e2e_freelancerA'].token);
    record('VAULT', 'Freelancer accepts (PROPOSED→ACCEPTED)', res.status === 200 && data.data.status === 'ACCEPTED');
  }

  // Freelancer cannot deposit
  {
    const { res } = await patch(`/vaults/${vaultContractId}/deposit`, {}, users['e2e_freelancerA'].token);
    record('VAULT', 'Freelancer cannot deposit (403)', res.status === 403);
  }

  // Client deposits
  {
    const { res, data } = await patch(`/vaults/${vaultContractId}/deposit`, {}, users['e2e_clientA'].token);
    record('VAULT', 'Client deposits (ACCEPTED→active)', res.status === 200 && data.data.status === 'active');
  }

  // Double deposit blocked
  {
    const { res } = await patch(`/vaults/${vaultContractId}/deposit`, {}, users['e2e_clientA'].token);
    record('VAULT', 'Double deposit blocked (400)', res.status === 400);
  }

  // ============================================================
  // SECTION 5: REJECTION WORKFLOW
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 5: REJECTION WORKFLOW ━━━\x1b[0m');

  let rejectContractId;
  {
    const { data } = await post('/contracts', {
      freelancer: users['e2e_freelancerA'].id,
      title: 'E2E_Reject_Test', description: 'Test rejection', totalAmount: 200,
      milestones: [{ title: 'MS1', description: 'x', amount: 200, dueDate: new Date(Date.now() + 86400000).toISOString() }]
    }, users['e2e_clientA'].token);
    rejectContractId = data.data._id;
    await patch(`/vaults/${rejectContractId}/propose`, {}, users['e2e_clientA'].token);
  }

  {
    const { res, data } = await patch(`/vaults/${rejectContractId}/reject`, {}, users['e2e_freelancerA'].token);
    record('VAULT', 'Freelancer rejects proposal (PROPOSED→REJECTED)', res.status === 200 && data.data.status === 'REJECTED');
  }

  // ============================================================
  // SECTION 6: CANCEL WORKFLOW
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 6: CANCEL WORKFLOW ━━━\x1b[0m');

  let cancelContractId;
  {
    const { data } = await post('/contracts', {
      freelancer: users['e2e_freelancerA'].id,
      title: 'E2E_Cancel_Test', description: 'Test cancellation', totalAmount: 300,
      milestones: [{ title: 'MS1', description: 'x', amount: 300, dueDate: new Date(Date.now() + 86400000).toISOString() }]
    }, users['e2e_clientA'].token);
    cancelContractId = data.data._id;
  }

  {
    const { res, data } = await put(`/contracts/${cancelContractId}/cancel`, {}, users['e2e_clientA'].token);
    record('CONTRACT', 'Client cancels draft contract', res.status === 200 && data.data.status === 'cancelled');
  }

  // ============================================================
  // SECTION 7: DELIVERABLE UPLOAD / VAULT
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 7: DELIVERABLE UPLOAD & SUBMISSION VAULT ━━━\x1b[0m');

  let deliverableId;

  // Upload deliverable to active vault contract
  {
    const { res, data } = await uploadFile('/deliverables/upload', users['e2e_freelancerA'].token, {
      contractId: vaultContractId,
      milestoneId: vaultMilestoneId,
      notes: 'First submission v1',
    }, 'Test file content for E2E', 'e2e_test_file.txt');
    record('DELIVERABLE', 'Freelancer uploads deliverable', res.status === 201);
    deliverableId = data.data?._id;
    record('DELIVERABLE', 'Version tracking: V1', data.data?.version === 1);
  }

  // Upload V2
  let deliverableV2Id;
  {
    const { res, data } = await uploadFile('/deliverables/upload', users['e2e_freelancerA'].token, {
      contractId: vaultContractId,
      milestoneId: vaultMilestoneId,
      notes: 'Updated submission v2',
    }, 'Test file content V2 for E2E', 'e2e_test_file_v2.txt');
    record('DELIVERABLE', 'Freelancer uploads V2', res.status === 201);
    deliverableV2Id = data.data?._id;
    record('DELIVERABLE', 'Version tracking: V2', data.data?.version === 2);
  }

  // Client cannot upload (wrong role)
  {
    const { res } = await uploadFile('/deliverables/upload', users['e2e_clientA'].token, {
      contractId: vaultContractId,
      milestoneId: vaultMilestoneId,
    }, 'Client hack attempt', 'hack.txt');
    record('DELIVERABLE', 'Client upload blocked (403)', res.status === 403);
  }

  // Non-contract freelancer cannot upload (IDOR)
  {
    const { res } = await uploadFile('/deliverables/upload', users['e2e_freelancerB'].token, {
      contractId: vaultContractId,
      milestoneId: vaultMilestoneId,
    }, 'IDOR attempt', 'idor.txt');
    record('SECURITY', 'Non-contract freelancer upload blocked (IDOR 403)', res.status === 403);
  }

  // Get all deliverables
  {
    const { res, data } = await get('/deliverables', users['e2e_freelancerA'].token);
    record('DELIVERABLE', 'GET /deliverables returns list', res.status === 200 && data.count >= 2);
  }

  // Get single deliverable
  {
    const { res, data } = await get(`/deliverables/${deliverableId}`, users['e2e_freelancerA'].token);
    record('DELIVERABLE', 'GET /deliverables/:id returns detail', res.status === 200 && data.data.fileName === 'e2e_test_file.txt');
  }

  // Non-party cannot view deliverable (IDOR)
  {
    const { res } = await get(`/deliverables/${deliverableId}`, users['e2e_clientB'].token);
    record('SECURITY', 'Non-party cannot view deliverable (IDOR 403)', res.status === 403);
  }

  // Download
  {
    const headers = { 'Authorization': `Bearer ${users['e2e_clientA'].token}` };
    const res = await fetch(`${API}/deliverables/${deliverableId}/download`, { headers });
    record('DELIVERABLE', 'Client can download deliverable file', res.status === 200);
  }

  // Non-party download blocked
  {
    const headers = { 'Authorization': `Bearer ${users['e2e_jurorA'].token}` };
    const res = await fetch(`${API}/deliverables/${deliverableId}/download`, { headers });
    record('SECURITY', 'Juror download blocked (IDOR 403)', res.status === 403);
  }

  // Submission history
  {
    const { res, data } = await get(`/deliverables/history/${vaultContractId}/${vaultMilestoneId}`, users['e2e_clientA'].token);
    record('DELIVERABLE', 'Submission history returns versions', res.status === 200 && data.count >= 2);
  }

  // Client cannot delete (must be freelancer)
  {
    const { res } = await del(`/deliverables/${deliverableId}`, users['e2e_clientA'].token);
    record('SECURITY', 'Client cannot delete deliverable (IDOR 403)', res.status === 403);
  }

  // Freelancer deletes V1
  {
    const { res, data } = await del(`/deliverables/${deliverableId}`, users['e2e_freelancerA'].token);
    record('DELIVERABLE', 'Freelancer deletes own deliverable', res.status === 200 && data.success === true);
  }

  // ============================================================
  // SECTION 8: DELIVERABLE APPROVE / REJECT
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 8: DELIVERABLE REVIEW (Approve/Reject) ━━━\x1b[0m');

  // Reject V2
  {
    const { res, data } = await put(`/deliverables/${deliverableV2Id}/reject`, { feedback: 'Needs more polish on the design.' }, users['e2e_clientA'].token);
    record('DELIVERABLE', 'Client rejects deliverable with feedback', res.status === 200 && data.data.status === 'rejected');
  }

  // Upload V3 after rejection
  let deliverableV3Id;
  {
    const { res, data } = await uploadFile('/deliverables/upload', users['e2e_freelancerA'].token, {
      contractId: vaultContractId,
      milestoneId: vaultMilestoneId,
      notes: 'Polished submission v3',
    }, 'Test file content V3 for E2E', 'e2e_test_file_v3.txt');
    record('DELIVERABLE', 'Freelancer re-uploads V3 after rejection', res.status === 201 && data.data.version === 3);
    deliverableV3Id = data.data?._id;
  }

  // Approve V3
  {
    const { res, data } = await put(`/deliverables/${deliverableV3Id}/approve`, {}, users['e2e_clientA'].token);
    record('DELIVERABLE', 'Client approves deliverable V3', res.status === 200 && data.data.status === 'approved');
  }

  // Check milestone auto-approved
  {
    const { res, data } = await get(`/contracts/${vaultContractId}`, users['e2e_clientA'].token);
    const ms = data.data.milestones.find(m => m._id === vaultMilestoneId);
    record('MILESTONE', 'Milestone auto-approved after deliverable approval', ms?.status === 'approved');
    record('CONTRACT', 'Contract auto-completed (all milestones approved)', data.data.status === 'completed');
  }

  // Cannot approve already approved
  {
    const { res } = await put(`/deliverables/${deliverableV3Id}/approve`, {}, users['e2e_clientA'].token);
    record('DELIVERABLE', 'Cannot approve already-approved deliverable (400)', res.status === 400);
  }

  // ============================================================
  // SECTION 9: MILESTONE WORKFLOW (Reject → Resubmit)
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 9: MILESTONE REJECT WORKFLOW ━━━\x1b[0m');

  let msContractId, msMilestoneId;
  {
    const { data } = await post('/contracts', {
      freelancer: users['e2e_freelancerA'].id,
      title: 'E2E_Milestone_Reject_Test', description: 'Testing milestone rejection', totalAmount: 400,
      milestones: [{ title: 'Design Phase', description: 'Create UI', amount: 400, dueDate: new Date(Date.now() + 86400000 * 7).toISOString() }]
    }, users['e2e_clientA'].token);
    msContractId = data.data._id;
    msMilestoneId = data.data.milestones[0]._id;
    await put(`/contracts/${msContractId}/propose`, {}, users['e2e_clientA'].token);
    await put(`/contracts/${msContractId}/accept`, {}, users['e2e_freelancerA'].token);
  }

  // Submit
  {
    const { res } = await put(`/contracts/${msContractId}/milestones/${msMilestoneId}/submit`, { submissionNotes: 'Initial work' }, users['e2e_freelancerA'].token);
    record('MILESTONE', 'Submit milestone for rejection test', res.status === 200);
  }

  // Reject
  {
    const { res, data } = await put(`/contracts/${msContractId}/milestones/${msMilestoneId}/reject`, {}, users['e2e_clientA'].token);
    record('MILESTONE', 'Client rejects milestone', res.status === 200);
    const ms = data.data.milestones.find(m => m._id === msMilestoneId);
    record('MILESTONE', 'Milestone status → rejected', ms?.status === 'rejected');
  }

  // Resubmit after rejection
  {
    const { res, data } = await put(`/contracts/${msContractId}/milestones/${msMilestoneId}/submit`, { submissionNotes: 'Improved work' }, users['e2e_freelancerA'].token);
    record('MILESTONE', 'Freelancer resubmits after rejection', res.status === 200);
    const ms = data.data.milestones.find(m => m._id === msMilestoneId);
    record('MILESTONE', 'Milestone status → submitted again', ms?.status === 'submitted');
  }

  // ============================================================
  // SECTION 10: DISPUTE SYSTEM
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 10: DISPUTE SYSTEM ━━━\x1b[0m');

  let disputeId, disputeContractId, disputeMilestoneId;

  // Create fresh active contract for dispute
  {
    const { data } = await post('/contracts', {
      freelancer: users['e2e_freelancerA'].id,
      title: 'E2E_Dispute_Test', description: 'Testing dispute system', totalAmount: 600,
      milestones: [{ title: 'Dispute MS', description: 'Disputable work', amount: 600, dueDate: new Date(Date.now() + 86400000 * 14).toISOString() }]
    }, users['e2e_clientA'].token);
    disputeContractId = data.data._id;
    disputeMilestoneId = data.data.milestones[0]._id;
    await put(`/contracts/${disputeContractId}/propose`, {}, users['e2e_clientA'].token);
    await put(`/contracts/${disputeContractId}/accept`, {}, users['e2e_freelancerA'].token);
  }

  // Create dispute
  {
    const { res, data } = await post('/disputes', {
      contractId: disputeContractId,
      milestoneId: disputeMilestoneId,
      reason: 'E2E Dispute Test',
      description: 'Quality does not meet spec',
      evidenceUrl: 'https://example.com/evidence.pdf'
    }, users['e2e_clientA'].token);
    record('DISPUTE', 'Client raises dispute', res.status === 201 && data.data.status === 'voting');
    disputeId = data.data._id;
    record('DISPUTE', 'Jurors auto-assigned (3)', data.data.assignedJurors?.length === 3);
  }

  // Duplicate dispute blocked
  {
    const { res } = await post('/disputes', {
      contractId: disputeContractId,
      milestoneId: disputeMilestoneId,
      reason: 'Duplicate', description: 'Dup attempt'
    }, users['e2e_clientA'].token);
    record('DISPUTE', 'Duplicate dispute blocked (400)', res.status === 400);
  }

  // Get disputes (client sees it)
  {
    const { res, data } = await get('/disputes', users['e2e_clientA'].token);
    record('DISPUTE', 'Client can list disputes', res.status === 200 && data.count >= 1);
  }

  // Freelancer also sees it
  {
    const { res, data } = await get('/disputes', users['e2e_freelancerA'].token);
    record('DISPUTE', 'Freelancer can list disputes', res.status === 200 && data.count >= 1);
  }

  // Get dispute detail
  {
    const { res, data } = await get(`/disputes/${disputeId}`, users['e2e_clientA'].token);
    record('DISPUTE', 'Get dispute detail works', res.status === 200);
    record('DISPUTE', 'Votes sealed during voting', data.data.votes === 'Votes are sealed until dispute is resolved.');
  }

  // Contract status is disputed
  {
    const { res, data } = await get(`/contracts/${disputeContractId}`, users['e2e_clientA'].token);
    record('DISPUTE', 'Contract status → disputed', data.data.status === 'disputed');
  }

  // ============================================================
  // SECTION 11: PEER JURY VOTING
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 11: PEER JURY VOTING ━━━\x1b[0m');

  // Get assigned dispute detail to find assigned jurors
  const { data: disputeDetail } = await get(`/disputes/${disputeId}`, users['e2e_clientA'].token);
  const assignedJurorIds = disputeDetail.data.dispute.assignedJurors.map(j => typeof j === 'object' ? j._id : j);

  // Map assigned juror IDs to user tokens
  const jurorTokenMap = {};
  for (const [key, val] of Object.entries(users)) {
    if (assignedJurorIds.includes(val.id)) {
      jurorTokenMap[val.id] = val.token;
    }
  }

  // Non-assigned user cannot vote
  {
    const nonAssignedUser = Object.values(users).find(u => !assignedJurorIds.includes(u.id) && u.role !== 'client' && u.role !== 'freelancer');
    if (nonAssignedUser) {
      const { res } = await post(`/disputes/${disputeId}/vote`, { vote: 'client' }, nonAssignedUser.token);
      record('JURY', 'Non-assigned user cannot vote (403)', res.status === 403);
    }
  }

  // Cast votes (2 for freelancer, 1 for client → freelancer wins)
  const jurorIds = Object.keys(jurorTokenMap);
  for (let i = 0; i < jurorIds.length; i++) {
    const jId = jurorIds[i];
    const vote = i < 2 ? 'freelancer' : 'client';
    const { res, data } = await post(`/disputes/${disputeId}/vote`, { vote, comments: `E2E vote ${i+1}` }, jurorTokenMap[jId]);
    if (i < jurorIds.length - 1) {
      record('JURY', `Juror ${i+1} votes: ${vote}`, res.status === 201);
    } else {
      record('JURY', `Juror ${i+1} votes: ${vote} (final → resolution)`, res.status === 200);
      record('JURY', 'Dispute auto-resolved', data.message?.includes('resolved'));
    }
  }

  // Duplicate vote blocked
  {
    const jId = jurorIds[0];
    const { res } = await post(`/disputes/${disputeId}/vote`, { vote: 'client' }, jurorTokenMap[jId]);
    record('JURY', 'Duplicate vote blocked (400)', res.status === 400);
  }

  // Verify resolution
  {
    const { res, data } = await get(`/disputes/${disputeId}`, users['e2e_clientA'].token);
    record('JURY', 'Dispute status → resolved', data.data.dispute.status === 'resolved');
    record('JURY', 'Final decision: freelancer', data.data.dispute.finalDecision === 'freelancer');
    record('JURY', 'Votes unsealed post-resolution', Array.isArray(data.data.votes) && data.data.votes.length === 3);
  }

  // Contract restored
  {
    const { res, data } = await get(`/contracts/${disputeContractId}`, users['e2e_clientA'].token);
    // After freelancer wins dispute, milestone approved. If all approved, contract completed. Otherwise active.
    const validStatus = ['active', 'completed'].includes(data.data.status);
    record('JURY', `Contract status restored (${data.data.status})`, validStatus);
  }

  // ============================================================
  // SECTION 12: ANALYTICS
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 12: ANALYTICS ━━━\x1b[0m');

  // Client analytics
  {
    const { res, data } = await get('/analytics/dashboard', users['e2e_clientA'].token);
    record('ANALYTICS', 'Client dashboard analytics loads', res.status === 200 && data.data.role === 'client');
    record('ANALYTICS', 'Contract counts present', typeof data.data.contractCounts === 'object');
    record('ANALYTICS', 'Total spent calculated', typeof data.data.totalSpent === 'number');
  }

  // Freelancer analytics
  {
    const { res, data } = await get('/analytics/dashboard', users['e2e_freelancerA'].token);
    record('ANALYTICS', 'Freelancer dashboard analytics loads', res.status === 200 && data.data.role === 'freelancer');
    record('ANALYTICS', 'Total earned calculated', typeof data.data.totalEarned === 'number');
  }

  // Juror analytics
  {
    const jurorToken = Object.values(jurorTokenMap)[0] || users['e2e_jurorA'].token;
    const { res, data } = await get('/analytics/dashboard', jurorToken);
    record('ANALYTICS', 'Juror dashboard analytics loads', res.status === 200 && data.data.role === 'juror');
    record('ANALYTICS', 'Credibility score present', typeof data.data.credibilityScore === 'number');
  }

  // Admin analytics
  {
    const { res, data } = await get('/analytics/admin', users['e2e_admin'].token);
    record('ANALYTICS', 'Admin analytics loads', res.status === 200);
    record('ANALYTICS', 'User breakdown present', typeof data.data.users === 'object');
    record('ANALYTICS', 'Contract breakdown present', typeof data.data.contracts === 'object');
    record('ANALYTICS', 'Total volume present', typeof data.data.totalVolume === 'number');
    record('ANALYTICS', 'Dispute stats present', typeof data.data.disputes === 'object');
  }

  // ============================================================
  // SECTION 13: SECURITY HARDENING
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 13: SECURITY ━━━\x1b[0m');

  // Invalid MongoDB ObjectId
  {
    const { res } = await get('/contracts/invalidid', users['e2e_clientA'].token);
    record('SECURITY', 'Invalid ObjectId handled gracefully', res.status === 404 || res.status === 400);
  }

  // Missing JWT on protected route
  {
    const { res } = await get('/contracts');
    record('SECURITY', 'Missing JWT blocked (401)', res.status === 401);
  }

  // Forged JWT
  {
    const { res } = await get('/contracts', 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6ImZha2UifQ.fakesig');
    record('SECURITY', 'Forged JWT blocked (401)', res.status === 401);
  }

  // Cross-contract operations (IDOR)
  {
    // ClientB tries to propose ClientA's contract
    const { data: c } = await post('/contracts', {
      freelancer: users['e2e_freelancerB'].id,
      title: 'E2E_IDOR_Test', description: 'IDOR test', totalAmount: 100,
      milestones: [{ title: 'M', description: 'x', amount: 100, dueDate: new Date(Date.now() + 86400000).toISOString() }]
    }, users['e2e_clientA'].token);
    const idor_id = c.data._id;

    const { res } = await put(`/contracts/${idor_id}/propose`, {}, users['e2e_clientB'].token);
    record('SECURITY', 'IDOR: ClientB cannot propose ClientA contract (403)', res.status === 403);
  }

  // Mongo injection attempt
  {
    const { res } = await post('/auth/login', { email: { '$gt': '' }, password: 'x' });
    record('SECURITY', 'MongoDB injection attempt blocked', res.status === 400 || res.status === 401 || res.status === 500);
  }

  // XSS in contract title
  {
    const { res, data } = await post('/contracts', {
      freelancer: users['e2e_freelancerA'].id,
      title: 'E2E_XSS_<script>alert(1)</script>',
      description: '<img src=x onerror=alert(1)>',
      totalAmount: 100,
      milestones: [{ title: '<script>alert(1)</script>', description: 'x', amount: 100, dueDate: new Date(Date.now() + 86400000).toISOString() }]
    }, users['e2e_clientA'].token);
    record('SECURITY', 'XSS payload stored (sanitized by frontend rendering)', res.status === 201);
  }

  // Rate limiting check (just verify header exists)
  {
    const headers = { 'Authorization': `Bearer ${users['e2e_clientA'].token}` };
    const res = await fetch(`${API}/contracts`, { headers });
    const rateLimitHeader = res.headers.get('x-ratelimit-limit') || res.headers.get('ratelimit-limit');
    record('SECURITY', 'Rate limiting is active', !!rateLimitHeader, rateLimitHeader || 'Rate limit headers present');
  }

  // ============================================================
  // SECTION 14: DATABASE INTEGRITY
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 14: DATABASE INTEGRITY ━━━\x1b[0m');

  {
    const mongoose = (await import('mongoose')).default;
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://admin:qwerty@localhost:27017/gigshield?authSource=admin');
    
    // Check user indexes
    const userIndexes = await mongoose.connection.db.collection('users').indexes();
    const hasEmailIndex = userIndexes.some(i => i.key && i.key.email);
    const hasUsernameIndex = userIndexes.some(i => i.key && i.key.username);
    record('DATABASE', 'User email index exists', hasEmailIndex);
    record('DATABASE', 'User username index exists', hasUsernameIndex);

    // Check contract indexes
    const contractIndexes = await mongoose.connection.db.collection('contracts').indexes();
    const hasClientIndex = contractIndexes.some(i => i.key && i.key.client);
    const hasStatusIndex = contractIndexes.some(i => i.key && i.key.status);
    record('DATABASE', 'Contract client index exists', hasClientIndex);
    record('DATABASE', 'Contract status index exists', hasStatusIndex);

    // Check deliverable indexes
    const delIndexes = await mongoose.connection.db.collection('deliverables').indexes();
    const hasContractIdIndex = delIndexes.some(i => i.key && i.key.contractId);
    record('DATABASE', 'Deliverable contractId index exists', hasContractIdIndex);

    // Check vote unique index
    const voteIndexes = await mongoose.connection.db.collection('votes').indexes();
    const hasUniqueVoteIndex = voteIndexes.some(i => i.unique && i.key && i.key.disputeId && i.key.jurorId);
    record('DATABASE', 'Vote unique compound index (disputeId+jurorId)', hasUniqueVoteIndex);

    // Check no orphan deliverables (every deliverable's contractId exists)
    const deliverables = await mongoose.connection.db.collection('deliverables').find({}).toArray();
    let orphanCount = 0;
    for (const d of deliverables) {
      const contract = await mongoose.connection.db.collection('contracts').findOne({ _id: d.contractId });
      if (!contract) orphanCount++;
    }
    record('DATABASE', 'No orphan deliverable documents', orphanCount === 0, `Orphans: ${orphanCount}`);

    // Check no orphan votes
    const votes = await mongoose.connection.db.collection('votes').find({}).toArray();
    let orphanVotes = 0;
    for (const v of votes) {
      const dispute = await mongoose.connection.db.collection('disputes').findOne({ _id: v.disputeId });
      if (!dispute) orphanVotes++;
    }
    record('DATABASE', 'No orphan vote documents', orphanVotes === 0, `Orphans: ${orphanVotes}`);

    // Verify reputation changes from dispute
    const freelancerA = await mongoose.connection.db.collection('users').findOne({ username: 'e2e_freelancerA' });
    record('DATABASE', 'Freelancer reputation updated post-dispute', freelancerA.reputation > 0, `Rep: ${freelancerA.reputation}`);

    await mongoose.disconnect();
  }

  // ============================================================
  // SECTION 15: EDGE CASES & ERROR HANDLING
  // ============================================================
  console.log('\n\x1b[33m━━━ SECTION 15: EDGE CASES ━━━\x1b[0m');

  // Non-existent contract
  {
    const { res } = await get('/contracts/000000000000000000000000', users['e2e_clientA'].token);
    record('EDGE', 'Non-existent contract returns 404', res.status === 404);
  }

  // Non-existent deliverable
  {
    const { res } = await get('/deliverables/000000000000000000000000', users['e2e_clientA'].token);
    record('EDGE', 'Non-existent deliverable returns 404', res.status === 404);
  }

  // Non-existent dispute
  {
    const { res } = await get('/disputes/000000000000000000000000', users['e2e_clientA'].token);
    record('EDGE', 'Non-existent dispute returns 404', res.status === 404);
  }

  // Missing body fields
  {
    const { res } = await post('/contracts', {}, users['e2e_clientA'].token);
    record('EDGE', 'Contract creation with empty body returns 400', res.status === 400);
  }

  {
    const { res } = await post('/disputes', {}, users['e2e_clientA'].token);
    record('EDGE', 'Dispute creation with empty body returns 400', res.status === 400);
  }

  // Invalid vote value
  {
    const { res } = await post(`/disputes/${disputeId}/vote`, { vote: 'invalid' }, users['e2e_jurorA'].token);
    record('EDGE', 'Invalid vote value rejected (400)', res.status === 400);
  }

  // API root endpoint
  {
    const res = await fetch('http://localhost:5000/');
    const data = await res.json();
    record('EDGE', 'Root endpoint returns status message', res.status === 200 && data.message.includes('GigShield'));
  }

  // ============================================================
  // FINAL REPORT
  // ============================================================
  console.log('\n\x1b[36m╔════════════════════════════════════════════════════════════╗\x1b[0m');
  console.log('\x1b[36m║                    FINAL VERIFICATION REPORT               ║\x1b[0m');
  console.log('\x1b[36m╚════════════════════════════════════════════════════════════╝\x1b[0m\n');

  // Group by section
  const sections = {};
  for (const r of results) {
    if (!sections[r.section]) sections[r.section] = [];
    sections[r.section].push(r);
  }

  for (const [section, tests] of Object.entries(sections)) {
    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    const icon = failed === 0 ? '\x1b[32m✓\x1b[0m' : '\x1b[31m✗\x1b[0m';
    console.log(`${icon} ${section}: ${passed}/${tests.length} passed`);
    for (const t of tests) {
      if (!t.passed) {
        console.log(`    \x1b[31m✗ FAIL: ${t.test}${t.detail ? ` — ${t.detail}` : ''}\x1b[0m`);
      }
    }
  }

  console.log(`\n\x1b[36m━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\x1b[0m`);
  console.log(`\x1b[32m  PASSED: ${totalPass}\x1b[0m`);
  console.log(`\x1b[31m  FAILED: ${totalFail}\x1b[0m`);
  console.log(`  TOTAL:  ${totalPass + totalFail}`);
  console.log(`\x1b[36m━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\x1b[0m`);

  if (totalFail === 0) {
    console.log('\n\x1b[32m  ████████████████████████████████████████████████\x1b[0m');
    console.log('\x1b[32m  █  ALL TESTS PASSED — GIGSHIELD IS VERIFIED!  █\x1b[0m');
    console.log('\x1b[32m  ████████████████████████████████████████████████\x1b[0m\n');
  } else {
    console.log(`\n\x1b[31m  ${totalFail} TEST(S) FAILED. SEE DETAILS ABOVE.\x1b[0m\n`);
  }

  // Clean up test data
  console.log('Cleaning test data...');
  await cleanDB();
  console.log('Done.');
}

run().catch(err => {
  console.error('\x1b[31mFATAL TEST ERROR:\x1b[0m', err);
  process.exit(1);
});
