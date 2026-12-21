import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

// Isolate test state before importing application modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amanharini-mvp-test-'));
process.env.WORKFORCE_STORE_PATH = path.join(tempDir, 'mvp-store.json');
process.env.HERMES_RETRY_BASE_DELAY_MS = '10';
process.env.N8N_RETRY_BASE_DELAY_MS = '10';
process.env.HERMES_MAX_RETRIES = '1';
process.env.N8N_MAX_RETRIES = '1';
process.env.HERMES_TIMEOUT_MS = '500';
process.env.N8N_TIMEOUT_MS = '1000';
delete process.env.HERMES_BASE_URL;
delete process.env.HERMES_API_KEY;
delete process.env.N8N_WEBHOOK_URL;
delete process.env.N8N_WEBHOOK_SECRET;
delete process.env.N8N_HEALTH_URL;

const { createApp } = await import('../../server.ts');

type JsonRecord = Record<string, any>;

function listenServer(server: http.Server): Promise<{ url: string; close: () => Promise<void> }> {
  return new Promise((resolve, reject) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') return reject(new Error('Invalid server address'));
      resolve({
        url: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((res, rej) => server.close((err) => (err ? rej(err) : res()))),
      });
    });
  });
}

async function readBody(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

async function jsonReq(baseUrl: string, route: string, init: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...((init.headers as Record<string, string>) ?? {}),
    },
  });
  const body = (await res.json()) as JsonRecord;
  return { status: res.status, headers: res.headers, body };
}

function authHeaders(token: string, extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${token}`, ...extra };
}

async function login(baseUrl: string, email: string, password: string): Promise<{ token: string; user: JsonRecord }> {
  const res = await jsonReq(baseUrl, '/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(res.body)}`);
  assert.ok(res.body.data.token, 'Token must be returned on login');
  return { token: res.body.data.token, user: res.body.data.user };
}

const results: Array<{ name: string; status: 'PASS' | 'FAIL'; detail?: string }> = [];

async function runCase(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push({ name, status: 'PASS' });
    console.log(`PASS: ${name}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    results.push({ name, status: 'FAIL', detail: message });
    console.error(`FAIL: ${name}\n  -> ${message}`);
    throw err;
  }
}

const app = await createApp({ skipFrontend: true });
const appServer = await listenServer(http.createServer(app));
const baseUrl = appServer.url;

// Local mock Hermes server used ONLY for testing failed execution visibility & bounded retries
const failingHermesServer = http.createServer(async (req, res) => {
  await readBody(req);
  if (req.url === '/v1/chat/completions' && req.method === 'POST') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ invalid_payload: true }) } }],
      })
    );
    return;
  }
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not found' }));
});
const failingHermes = await listenServer(failingHermesServer);

try {
  let ownerToken = '';
  let ownerUser: JsonRecord = {};
  let editorialToken = '';
  let editorialUser: JsonRecord = {};
  let creatorToken = '';
  let reviewerToken = '';
  let viewerToken = '';
  let adminToken = '';

  let contentId = '';
  let contentCode = '';
  let v1Snapshot: JsonRecord = {};
  let v2Snapshot: JsonRecord = {};
  let v3Snapshot: JsonRecord = {};
  let firstApprovalId = '';
  let v3EditorialApprovalId = '';
  let v3PublicationApprovalId = '';
  let scriptJobId = '';
  let scriptJobCode = '';
  const journeyCorrelationId = `mvp-journey-${crypto.randomUUID()}`;

  // =========================================================================
  // STEP 1: User signs in (bootstrap owner + create internal role accounts)
  // =========================================================================
  await runCase('Step 1: Bootstrap Owner, sign in, and create internal role users', async () => {
    const boot = await jsonReq(baseUrl, '/api/v1/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify({
        email: 'owner@amanharini.internal',
        displayName: 'Owner Amanharini',
        password: 'OwnerPassword!2026',
      }),
    });
    assert.equal(boot.status, 201);
    ownerToken = boot.body.data.token;
    ownerUser = boot.body.data.user;
    assert.deepEqual(ownerUser.roles, ['OWNER']);

    // Verify /auth/me works with Bearer token and logout revokes it
    const me = await jsonReq(baseUrl, '/api/v1/auth/me', { headers: authHeaders(ownerToken) });
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, 'owner@amanharini.internal');

    // Re-login to verify full sign-in journey & audit log
    const loggedIn = await login(baseUrl, 'owner@amanharini.internal', 'OwnerPassword!2026');
    ownerToken = loggedIn.token;
    ownerUser = loggedIn.user;

    const usersToCreate = [
      { email: 'editorial@amanharini.internal', displayName: 'Editor Amanharini', roles: ['EDITORIAL_MANAGER'] },
      { email: 'creator@amanharini.internal', displayName: 'Creator Amanharini', roles: ['CREATIVE_CONTRIBUTOR'] },
      { email: 'reviewer@amanharini.internal', displayName: 'Reviewer Amanharini', roles: ['REVIEWER'] },
      { email: 'viewer@amanharini.internal', displayName: 'Viewer Amanharini', roles: ['VIEWER'] },
      { email: 'admin@amanharini.internal', displayName: 'Admin Amanharini', roles: ['ADMINISTRATOR'] },
    ];
    for (const u of usersToCreate) {
      const created = await jsonReq(baseUrl, '/api/v1/users', {
        method: 'POST',
        headers: authHeaders(ownerToken),
        body: JSON.stringify({ ...u, password: 'RolePassword!2026' }),
      });
      assert.equal(created.status, 201, `Failed creating ${u.email}`);
    }

    const ed = await login(baseUrl, 'editorial@amanharini.internal', 'RolePassword!2026');
    editorialToken = ed.token;
    editorialUser = ed.user;
    creatorToken = (await login(baseUrl, 'creator@amanharini.internal', 'RolePassword!2026')).token;
    reviewerToken = (await login(baseUrl, 'reviewer@amanharini.internal', 'RolePassword!2026')).token;
    viewerToken = (await login(baseUrl, 'viewer@amanharini.internal', 'RolePassword!2026')).token;
    adminToken = (await login(baseUrl, 'admin@amanharini.internal', 'RolePassword!2026')).token;
  });

  // =========================================================================
  // STEP 2: User creates a content request
  // =========================================================================
  await runCase('Step 2: Create content request (IDEA) with initial v1 record', async () => {
    const res = await jsonReq(baseUrl, '/api/v1/contents', {
      method: 'POST',
      headers: authHeaders(creatorToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({
        title: 'Menahan Pintu Lift Tanpa Diminta',
        pillar: 'GOODNESS_WE_WITNESS',
        theme: 'REFLECTION_AND_AWARENESS',
        series: 'Little Goodness',
        format: 'SHORT_VIDEO',
        sourceNote: 'Validasi MVP v1.0',
      }),
    });
    assert.equal(res.status, 201);
    contentId = res.body.data.content.id;
    contentCode = res.body.data.content.contentCode;
    assert.equal(res.body.data.content.status, 'IDEA');
    assert.equal(res.body.data.content.currentVersionNumber, 1);

    const versionsRes = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/versions`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(versionsRes.status, 200);
    assert.equal(versionsRes.body.data.versions.length, 1);
    v1Snapshot = versionsRes.body.data.versions[0];
    assert.match(v1Snapshot.contentHash, /^[a-f0-9]{64}$/);
  });

  // =========================================================================
  // STEPS 3, 4, 5, 6: Structured job -> Orchestration dispatch (SIMULATED_DEV)
  //                   -> Scriptwriter (AH-05) draft -> Saved as content version v2
  // =========================================================================
  await runCase('Steps 3-6: Structured job dispatched (SIMULATED_DEV), AH-05 generates draft, saved as v2', async () => {
    const res = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken, {
        'X-Correlation-Id': journeyCorrelationId,
        'Idempotency-Key': 'mvp-script-gen-001',
      }),
      body: JSON.stringify({
        jobType: 'SCRIPT_GENERATION',
        assignedAgentCode: 'AH-05',
        relatedContentId: contentId,
        priority: 'NORMAL',
        input: {
          topic: 'Menahan Pintu Lift Tanpa Diminta',
          pillar: 'GOODNESS_WE_WITNESS',
          series: 'Little Goodness',
          format: 'SHORT_VIDEO',
        },
      }),
    });
    assert.equal(res.status, 202);
    assert.equal(res.body.data.deduplicated, false);
    const job = res.body.data.job;
    scriptJobId = job.id;
    scriptJobCode = job.jobCode;
    assert.equal(job.executionMode, 'SIMULATED_DEV');
    assert.equal(job.status, 'COMPLETED');
    assert.equal(job.correlationId, journeyCorrelationId);
    assert.ok(typeof job.outputPayload?.script === 'string' && job.outputPayload.script.length > 40);

    // Check orchestration traces (attempts, events, workflow run)
    const detail = await jsonReq(baseUrl, `/api/v1/jobs/${scriptJobId}`, { headers: authHeaders(creatorToken) });
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.attempts.length, 1);
    assert.equal(detail.body.data.attempts[0].status, 'COMPLETED');
    assert.equal(detail.body.data.runs.length, 1);
    assert.equal(detail.body.data.runs[0].workflowCode, 'WF-02');
    assert.ok(detail.body.data.events.some((e: JsonRecord) => e.eventType === 'JOB_CREATED'));
    assert.ok(detail.body.data.events.some((e: JsonRecord) => e.eventType === 'JOB_COMPLETED'));

    // Check v2 saved and v1 preserved
    const versionsRes = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/versions`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(versionsRes.status, 200);
    const versions = versionsRes.body.data.versions as JsonRecord[];
    assert.equal(versions.length, 2);
    v2Snapshot = versions.find((v) => v.versionNumber === 2)!;
    const v1After = versions.find((v) => v.versionNumber === 1)!;
    assert.ok(v2Snapshot, 'Version 2 must exist');
    assert.equal(v2Snapshot.createdByAgent, 'AH-05');
    assert.match(v2Snapshot.contentHash, /^[a-f0-9]{64}$/);
    assert.notEqual(v2Snapshot.contentHash, v1Snapshot.contentHash);
    assert.deepEqual(v1After, v1Snapshot, 'v1 must remain unchanged');
  });

  // =========================================================================
  // STEP 7: Philosophy Guardian (AH-01) evaluates draft
  // =========================================================================
  await runCase('Step 7: Philosophy Guardian (AH-01) records constitutional review', async () => {
    // REVIEWER cannot directly dispatch AI jobs (lacks workforce:direct)
    const reviewerDispatchTry = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(reviewerToken),
      body: JSON.stringify({
        jobType: 'CONSTITUTIONAL_REVIEW',
        assignedAgentCode: 'AH-01',
        relatedContentId: contentId,
        input: { script: v2Snapshot.script },
      }),
    });
    assert.equal(reviewerDispatchTry.status, 403);

    const revJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(editorialToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({
        jobType: 'CONSTITUTIONAL_REVIEW',
        assignedAgentCode: 'AH-01',
        relatedContentId: contentId,
        input: { script: v2Snapshot.script },
      }),
    });
    assert.equal(revJob.status, 202);
    assert.equal(revJob.body.data.job.status, 'COMPLETED');
    assert.equal(revJob.body.data.job.outputPayload.human_review_required, true);

    const contentDetail = await jsonReq(baseUrl, `/api/v1/contents/${contentId}`, {
      headers: authHeaders(reviewerToken),
    });
    assert.equal(contentDetail.status, 200);
    assert.equal(contentDetail.body.data.reviews.length, 1);
    const review = contentDetail.body.data.reviews[0];
    assert.equal(review.reviewerAgent, 'AH-01');
    assert.equal(review.contentVersion, 2);
    assert.equal(review.humanReviewRequired, true);
    assert.equal(review.decision, 'ACCEPT');
    assert.equal(review.alignment, 'FULL');
  });

  // =========================================================================
  // STEP 8: Human receives a review request (approval + persistent notification)
  // =========================================================================
  await runCase('Step 8: Submit EDITORIAL approval request creates PENDING record & notification', async () => {
    const sub = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(sub.status, 201);
    const appr = sub.body.data.approval;
    firstApprovalId = appr.id;
    assert.equal(appr.status, 'PENDING');
    assert.equal(appr.approvalType, 'EDITORIAL');
    assert.equal(appr.targetVersion, 2);
    assert.equal(appr.targetHash, v2Snapshot.contentHash);

    // Check reviewer sees it in approvals list and dashboard notifications
    const notifRes = await jsonReq(baseUrl, '/api/v1/notifications', { headers: authHeaders(reviewerToken) });
    assert.equal(notifRes.status, 200);
    const apprNotif = (notifRes.body.data.notifications as JsonRecord[]).find((n) =>
      n.title.includes(appr.approvalCode)
    );
    assert.ok(apprNotif, 'Persistent notification for review request must exist');
    assert.equal(apprNotif.targetView, 'approvals');
  });

  // =========================================================================
  // STEP 9: Human requests a revision
  // =========================================================================
  await runCase('Step 9: Human reviewer requests revision and system records decision & notification', async () => {
    const dec = await jsonReq(baseUrl, `/api/v1/approvals/${firstApprovalId}/decision`, {
      method: 'POST',
      headers: authHeaders(reviewerToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({
        decision: 'REQUEST_REVISION',
        comments: 'Buat penutup lebih sederhana dan hangat tanpa kesan menyimpulkan.',
        expectedVersion: 2,
        expectedHash: v2Snapshot.contentHash,
      }),
    });
    assert.equal(dec.status, 200);
    assert.equal(dec.body.data.approval.status, 'REVISION_REQUESTED');
    assert.equal(dec.body.data.approval.decision, 'REQUEST_REVISION');
    assert.equal(dec.body.data.approval.approvedByLabel, 'Reviewer Amanharini');

    const contentDetail = await jsonReq(baseUrl, `/api/v1/contents/${contentId}`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(contentDetail.body.data.content.status, 'REVISE');
    assert.equal(contentDetail.body.data.content.approvalStatus, 'REVISION_REQUESTED');

    const notifRes = await jsonReq(baseUrl, '/api/v1/notifications', { headers: authHeaders(creatorToken) });
    assert.ok(
      (notifRes.body.data.notifications as JsonRecord[]).some((n) => n.title.includes('Revisi diminta'))
    );
  });

  // =========================================================================
  // STEP 10: A new content version (v3) is created; v1 & v2 remain preserved
  // =========================================================================
  await runCase('Step 10: Script revision job creates v3 while preserving v1 and v2', async () => {
    const revJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({
        jobType: 'SCRIPT_REVISION',
        assignedAgentCode: 'AH-05',
        relatedContentId: contentId,
        input: {
          previousScript: v2Snapshot.script,
          feedback: 'Buat penutup lebih sederhana dan hangat tanpa kesan menyimpulkan.',
        },
      }),
    });
    assert.equal(revJob.status, 202);
    assert.equal(revJob.body.data.job.status, 'COMPLETED');

    const versionsRes = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/versions`, {
      headers: authHeaders(creatorToken),
    });
    const versions = versionsRes.body.data.versions as JsonRecord[];
    assert.equal(versions.length, 3);
    const v1After = versions.find((v) => v.versionNumber === 1)!;
    const v2After = versions.find((v) => v.versionNumber === 2)!;
    v3Snapshot = versions.find((v) => v.versionNumber === 3)!;
    assert.deepEqual(v1After, v1Snapshot, 'v1 must remain unchanged after v3');
    assert.deepEqual(v2After, v2Snapshot, 'v2 must remain unchanged after v3');
    assert.ok(v3Snapshot.script.includes('sederhana') || v3Snapshot.creativeNotes.some((n: string) => n.includes('sederhana')));
    assert.notEqual(v3Snapshot.contentHash, v2Snapshot.contentHash);
  });

  // =========================================================================
  // STEP 11: Human approves the exact appropriate version (v3)
  // =========================================================================
  await runCase('Step 11: Enforce hash/version match and approve v3 (EDITORIAL -> PUBLICATION)', async () => {
    const subEd = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(subEd.status, 201);
    v3EditorialApprovalId = subEd.body.data.approval.id;

    // Wrong version or hash must be rejected with 409
    const wrongVer = await jsonReq(baseUrl, `/api/v1/approvals/${v3EditorialApprovalId}/decision`, {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({ decision: 'APPROVE', expectedVersion: 2, expectedHash: v3Snapshot.contentHash }),
    });
    assert.equal(wrongVer.status, 409);
    assert.equal(wrongVer.body.error.code, 'VERSION_MISMATCH');

    const wrongHash = await jsonReq(baseUrl, `/api/v1/approvals/${v3EditorialApprovalId}/decision`, {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({ decision: 'APPROVE', expectedVersion: 3, expectedHash: v2Snapshot.contentHash }),
    });
    assert.equal(wrongHash.status, 409);
    assert.equal(wrongHash.body.error.code, 'HASH_MISMATCH');

    // Approve v3 EDITORIAL as EDITORIAL_MANAGER
    const okEd = await jsonReq(baseUrl, `/api/v1/approvals/${v3EditorialApprovalId}/decision`, {
      method: 'POST',
      headers: authHeaders(editorialToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({
        decision: 'APPROVE',
        comments: 'Versi v3 tenang dan sesuai Konstitusi v1.0.',
        expectedVersion: 3,
        expectedHash: v3Snapshot.contentHash,
      }),
    });
    assert.equal(okEd.status, 200);
    assert.equal(okEd.body.data.approval.status, 'APPROVED');

    // Unapproved PUBLICATION still blocks publishing
    const pubBefore = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/publish`, {
      method: 'POST',
      headers: authHeaders(ownerToken),
    });
    assert.equal(pubBefore.status, 403);
    assert.equal(pubBefore.body.error.code, 'APPROVAL_REQUIRED');

    // Submit PUBLICATION approval for v3
    const subPub = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(editorialToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({ approvalType: 'PUBLICATION' }),
    });
    assert.equal(subPub.status, 201);
    v3PublicationApprovalId = subPub.body.data.approval.id;

    // EDITORIAL_MANAGER cannot approve PUBLICATION
    const edPubTry = await jsonReq(baseUrl, `/api/v1/approvals/${v3PublicationApprovalId}/decision`, {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({ decision: 'APPROVE', expectedVersion: 3, expectedHash: v3Snapshot.contentHash }),
    });
    assert.equal(edPubTry.status, 403);
    assert.equal(edPubTry.body.error.code, 'INSUFFICIENT_APPROVAL_AUTHORITY');

    // OWNER approves PUBLICATION -> content moves to SCHEDULED, automated publish stays disabled
    const okPub = await jsonReq(baseUrl, `/api/v1/approvals/${v3PublicationApprovalId}/decision`, {
      method: 'POST',
      headers: authHeaders(ownerToken, { 'X-Correlation-Id': journeyCorrelationId }),
      body: JSON.stringify({
        decision: 'APPROVE',
        comments: 'Disetujui untuk publikasi manual.',
        expectedVersion: 3,
        expectedHash: v3Snapshot.contentHash,
      }),
    });
    assert.equal(okPub.status, 200);
    assert.equal(okPub.body.data.approval.status, 'APPROVED');

    // Even with approved PUBLICATION, automated publishing remains blocked in MVP v1.0
    const pubAfter = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/publish`, {
      method: 'POST',
      headers: authHeaders(ownerToken),
    });
    assert.equal(pubAfter.status, 409);
    assert.equal(pubAfter.body.error.code, 'MVP_MANUAL_PUBLISHING_ONLY');
  });

  // =========================================================================
  // STEP 12: Audit trail records entire lifecycle accurately
  // =========================================================================
  await runCase('Step 12: Audit trail captures complete decision & version history', async () => {
    const auditRes = await jsonReq(baseUrl, '/api/v1/audit-logs', { headers: authHeaders(ownerToken) });
    assert.equal(auditRes.status, 200);
    const logs = auditRes.body.data.logs as JsonRecord[];
    const actions = new Set(logs.map((l) => l.action));
    for (const expectedAction of [
      'USER_LOGIN',
      'CONTENT_CREATED',
      'JOB_CREATED',
      'JOB_COMPLETED',
      'CONTENT_VERSION_CREATED',
      'CONSTITUTIONAL_REVIEW_RECORDED',
      'APPROVAL_REQUESTED',
      'APPROVAL_REVISION_REQUESTED',
      'APPROVAL_APPROVED',
    ]) {
      assert.ok(actions.has(expectedAction), `Missing audit action: ${expectedAction}`);
    }
    const correlated = logs.filter((l) => l.correlationId === journeyCorrelationId);
    assert.ok(correlated.length >= 8, `Expected >=8 correlated audit events, got ${correlated.length}`);
  });

  // =========================================================================
  // INVARIANT CHECK: Approval invalidation on edit prevents stale publish
  // =========================================================================
  await runCase('Invariant: New manual version v4 invalidates v3 approvals & blocks publish', async () => {
    const ver4 = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/versions`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        title: 'Menahan Pintu Lift Tanpa Diminta (Revisi Manual)',
        script: 'Naskah versi empat yang belum disetujui manusia.',
        caption: 'Draft manual v4.',
      }),
    });
    assert.equal(ver4.status, 201);
    assert.equal(ver4.body.data.version.versionNumber, 4);

    const detail = await jsonReq(baseUrl, `/api/v1/contents/${contentId}`, { headers: authHeaders(ownerToken) });
    const approvals = detail.body.data.approvals as JsonRecord[];
    const v3Pub = approvals.find((a) => a.id === v3PublicationApprovalId)!;
    assert.equal(v3Pub.status, 'INVALIDATED');
    assert.ok(v3Pub.invalidatedAt);

    const pubBlocked = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/publish`, {
      method: 'POST',
      headers: authHeaders(ownerToken),
    });
    assert.equal(pubBlocked.status, 403);
    assert.equal(pubBlocked.body.error.code, 'APPROVAL_REQUIRED');
  });

  // =========================================================================
  // INVARIANT CHECK: AI cannot approve on behalf of humans
  // =========================================================================
  await runCase('Invariant: AI/webhook cannot approve and spoofed approvedBy is ignored', async () => {
    const sub = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(sub.status, 201);
    const pendingId = sub.body.data.approval.id;

    // Webhook secret alone (no human Bearer session) -> 401 UNAUTHORIZED
    const webhookAttempt = await jsonReq(baseUrl, `/api/v1/approvals/${pendingId}/decision`, {
      method: 'POST',
      headers: { 'X-Webhook-Secret': 'any-secret' },
      body: JSON.stringify({ decision: 'APPROVE' }),
    });
    assert.equal(webhookAttempt.status, 401);

    // Human token with spoofed approvedBy in body -> server uses authenticated actor only
    const spoofed = await jsonReq(baseUrl, `/api/v1/approvals/${pendingId}/decision`, {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        decision: 'REJECT',
        approvedBy: 'AH-01',
        approvedByLabel: 'AH-01 Philosophy Guardian',
        comments: 'Ditolak untuk uji atribusi aktor.',
      }),
    });
    assert.equal(spoofed.status, 200);
    assert.equal(spoofed.body.data.approval.approvedBy, editorialUser.id);
    assert.equal(spoofed.body.data.approval.approvedByLabel, editorialUser.displayName);
  });

  // =========================================================================
  // INVARIANT CHECK: Duplicate events do not corrupt data
  // =========================================================================
  await runCase('Invariant: Duplicate idempotency key, duplicate approval, and duplicate callback are safe', async () => {
    // 1. Duplicate job idempotencyKey
    const dupJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken, { 'Idempotency-Key': 'mvp-script-gen-001' }),
      body: JSON.stringify({
        jobType: 'SCRIPT_GENERATION',
        assignedAgentCode: 'AH-05',
        relatedContentId: contentId,
        input: { topic: 'Menahan Pintu Lift Tanpa Diminta' },
      }),
    });
    assert.equal(dupJob.status, 200);
    assert.equal(dupJob.body.data.deduplicated, true);
    assert.equal(dupJob.body.data.job.id, scriptJobId);

    // 2. Duplicate PENDING approval blocked
    const sub1 = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(sub1.status, 201);
    const sub2 = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(sub2.status, 409);
    assert.equal(sub2.body.error.code, 'DUPLICATE_PENDING_APPROVAL');

    // 3. Duplicate n8n callback does not mutate state or double-insert versions
    process.env.N8N_WEBHOOK_SECRET = 'mvp-test-webhook-secret';
    try {
      const cbPayload = {
        callback_id: 'cb-dup-001',
        job_id: scriptJobId,
        job_code: scriptJobCode,
        correlation_id: journeyCorrelationId,
        status: 'COMPLETED',
        output: {
          title: 'Should Not Overwrite',
          script: 'Should not create another content version.',
          caption: 'Nope',
        },
      };
      const cb1 = await jsonReq(baseUrl, '/api/v1/webhooks/n8n/callback', {
        method: 'POST',
        headers: { 'X-Webhook-Secret': 'mvp-test-webhook-secret' },
        body: JSON.stringify(cbPayload),
      });
      assert.equal(cb1.status, 200);
      assert.equal(cb1.body.data.duplicate, true);
      const cb2 = await jsonReq(baseUrl, '/api/v1/webhooks/n8n/callback', {
        method: 'POST',
        headers: { 'X-Webhook-Secret': 'mvp-test-webhook-secret' },
        body: JSON.stringify(cbPayload),
      });
      assert.equal(cb2.status, 200);
      assert.equal(cb2.body.data.duplicate, true);

      const versionsAfter = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/versions`, {
        headers: authHeaders(ownerToken),
      });
      assert.equal(versionsAfter.body.data.versions.length, 4, 'Duplicate callback must not add versions');
    } finally {
      delete process.env.N8N_WEBHOOK_SECRET;
    }
  });

  // =========================================================================
  // INVARIANT CHECK: Failed executions are visible & retries bounded to 3
  // (Uses local mock HTTP Hermes endpoint returning invalid schema)
  // =========================================================================
  await runCase('Invariant: Failed executions visible in jobs/dashboard/notifications & retry capped at 3', async () => {
    process.env.HERMES_BASE_URL = failingHermes.url;
    process.env.HERMES_API_KEY = 'mock-key-for-failure-test';
    try {
      const failJobRes = await jsonReq(baseUrl, '/api/v1/jobs', {
        method: 'POST',
        headers: authHeaders(creatorToken),
        body: JSON.stringify({
          jobType: 'SCRIPT_GENERATION',
          assignedAgentCode: 'AH-05',
          input: { topic: 'Uji Kegagalan Validasi Skema' },
        }),
      });
      assert.equal(failJobRes.status, 202);
      const failedJob = failJobRes.body.data.job;
      assert.equal(failedJob.status, 'FAILED');

      const dash = await jsonReq(baseUrl, '/api/v1/dashboard', { headers: authHeaders(creatorToken) });
      assert.equal(dash.status, 200);
      assert.ok(dash.body.data.overview.failedJobs >= 1);
      assert.ok(
        (dash.body.data.notifications as JsonRecord[]).some((n) => n.id === 'notif-failed'),
        'Dashboard notifications must highlight failed jobs'
      );

      const notifs = await jsonReq(baseUrl, '/api/v1/notifications', { headers: authHeaders(creatorToken) });
      assert.ok(
        (notifs.body.data.notifications as JsonRecord[]).some(
          (n) => n.level === 'error' && n.jobId === failedJob.id
        ),
        'Failed job notification must be visible'
      );

      // Retry until attempt limit (MAX_JOB_ATTEMPTS = 3)
      const r1 = await jsonReq(baseUrl, `/api/v1/jobs/${failedJob.id}/retry`, {
        method: 'POST',
        headers: authHeaders(creatorToken),
      });
      assert.equal(r1.status, 200);
      assert.equal(r1.body.data.job.status, 'FAILED');

      const r2 = await jsonReq(baseUrl, `/api/v1/jobs/${failedJob.id}/retry`, {
        method: 'POST',
        headers: authHeaders(creatorToken),
      });
      assert.equal(r2.status, 200);
      assert.equal(r2.body.data.job.status, 'FAILED');

      const r3 = await jsonReq(baseUrl, `/api/v1/jobs/${failedJob.id}/retry`, {
        method: 'POST',
        headers: authHeaders(creatorToken),
      });
      assert.equal(r3.status, 409);
      assert.equal(r3.body.error.code, 'RETRY_LIMIT_EXCEEDED');
    } finally {
      delete process.env.HERMES_BASE_URL;
      delete process.env.HERMES_API_KEY;
    }
  });

  // =========================================================================
  // INVARIANT CHECK: Product journal data (Environment A) inaccessible
  // =========================================================================
  await runCase('Invariant: Environment A personal journal data inaccessible & flagged by AH-01', async () => {
    for (const route of [
      '/api/v1/journals',
      '/api/v1/journal',
      '/api/v1/users/me/journal',
      '/api/v1/private/notes',
    ]) {
      const res = await jsonReq(baseUrl, route, { headers: authHeaders(ownerToken) });
      assert.equal(res.status, 404, `Journal route ${route} must not exist`);
    }

    const privacyContent = await jsonReq(baseUrl, '/api/v1/contents', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        title: 'Uji Batas Privasi Jurnal',
        pillar: 'GOODNESS_WE_REALIZE',
        series: 'Behind amanharini',
        format: 'CAPTION',
        initialScript: 'Cerita ini diambil langsung dari jurnal pribadi pengguna tanpa izin.',
      }),
    });
    assert.equal(privacyContent.status, 201);
    const privacyContentId = privacyContent.body.data.content.id;

    const revJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        jobType: 'CONSTITUTIONAL_REVIEW',
        assignedAgentCode: 'AH-01',
        relatedContentId: privacyContentId,
        input: { script: 'Cerita ini diambil langsung dari jurnal pribadi pengguna tanpa izin.' },
      }),
    });
    assert.equal(revJob.status, 202);
    assert.equal(revJob.body.data.job.outputPayload.decision, 'REJECT');
    assert.equal(revJob.body.data.job.outputPayload.alignment, 'MISALIGNED');
    assert.ok(
      (revJob.body.data.job.outputPayload.issues as JsonRecord[]).some(
        (i) => i.rule === 'PRIVACY_BY_DEFAULT' && i.severity === 'HIGH'
      )
    );
  });

  // =========================================================================
  // INVARIANT CHECK: Server-side RBAC enforced across all roles
  // =========================================================================
  await runCase('Invariant: Server-side RBAC blocks unauthorized actions & disabled user tokens', async () => {
    // VIEWER blocked from writes, job creation, audit logs, users, integrations ping
    assert.equal(
      (await jsonReq(baseUrl, '/api/v1/contents', {
        method: 'POST',
        headers: authHeaders(viewerToken),
        body: JSON.stringify({
          title: 'Dilarang Viewer',
          pillar: 'GOODNESS_WE_DO',
          series: 'Little Goodness',
          format: 'CAPTION',
        }),
      })).status,
      403
    );
    assert.equal(
      (await jsonReq(baseUrl, '/api/v1/jobs', {
        method: 'POST',
        headers: authHeaders(viewerToken),
        body: JSON.stringify({ jobType: 'STATUS_CHECK', assignedAgentCode: 'AH-00', input: {} }),
      })).status,
      403
    );
    assert.equal((await jsonReq(baseUrl, '/api/v1/audit-logs', { headers: authHeaders(viewerToken) })).status, 403);
    assert.equal((await jsonReq(baseUrl, '/api/v1/users', { headers: authHeaders(viewerToken) })).status, 403);
    assert.equal(
      (await jsonReq(baseUrl, '/api/v1/integrations/ping', { method: 'POST', headers: authHeaders(viewerToken) })).status,
      403
    );

    // ADMINISTRATOR cannot escalate a new user to OWNER
    const escalate = await jsonReq(baseUrl, '/api/v1/users', {
      method: 'POST',
      headers: authHeaders(adminToken),
      body: JSON.stringify({
        email: 'rogue@amanharini.internal',
        displayName: 'Rogue Admin',
        password: 'RoguePassword!2026',
        roles: ['OWNER'],
      }),
    });
    assert.equal(escalate.status, 403);
    assert.equal(escalate.body.error.code, 'OWNER_ROLE_REQUIRED');

    // ADMINISTRATOR cannot write content or manage editorial workflows
    assert.equal(
      (await jsonReq(baseUrl, '/api/v1/contents', {
        method: 'POST',
        headers: authHeaders(adminToken),
        body: JSON.stringify({
          title: 'Admin Tidak Boleh Menulis',
          pillar: 'GOODNESS_WE_DO',
          series: 'Little Goodness',
          format: 'CAPTION',
        }),
      })).status,
      403
    );

    // EDITORIAL_MANAGER cannot manage users or integrations
    assert.equal((await jsonReq(baseUrl, '/api/v1/users', { headers: authHeaders(editorialToken) })).status, 403);
    assert.equal(
      (await jsonReq(baseUrl, '/api/v1/integrations/ping', { method: 'POST', headers: authHeaders(editorialToken) })).status,
      403
    );

    // CREATIVE_CONTRIBUTOR cannot approve EDITORIAL review
    const subPending = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ approvalType: 'PRODUCTION' }),
    });
    assert.equal(subPending.status, 201);
    assert.equal(
      (await jsonReq(baseUrl, `/api/v1/approvals/${subPending.body.data.approval.id}/decision`, {
        method: 'POST',
        headers: authHeaders(creatorToken),
        body: JSON.stringify({ decision: 'APPROVE' }),
      })).status,
      403
    );

    // Disabled user token is immediately revoked
    const usersList = await jsonReq(baseUrl, '/api/v1/users', { headers: authHeaders(ownerToken) });
    const viewerRecord = (usersList.body.data.users as JsonRecord[]).find((u) => u.email === 'viewer@amanharini.internal')!;
    const disableRes = await jsonReq(baseUrl, `/api/v1/users/${viewerRecord.id}/status`, {
      method: 'PATCH',
      headers: authHeaders(ownerToken),
      body: JSON.stringify({ status: 'DISABLED' }),
    });
    assert.equal(disableRes.status, 200);
    assert.equal(disableRes.body.data.user.status, 'DISABLED');
    const revokedMe = await jsonReq(baseUrl, '/api/v1/auth/me', { headers: authHeaders(viewerToken) });
    assert.equal(revokedMe.status, 401);
  });

  await runCase('Invariant: Critical AH-01 constitutional failure blocks submit-approval until revised', async () => {
    const blockedCreate = await jsonReq(baseUrl, '/api/v1/contents', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        title: 'Uji Blokir Konstitusi',
        pillar: 'GOODNESS_WE_DO',
        series: 'Little Goodness',
        format: 'CAPTION',
        initialScript: 'Kamu wajib kejar streak skor kebaikan setiap hari agar tidak gagal!',
      }),
    });
    assert.equal(blockedCreate.status, 201);
    const blockedId = blockedCreate.body.data.content.id as string;

    const reviewJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        jobType: 'CONSTITUTIONAL_REVIEW',
        assignedAgentCode: 'AH-01',
        relatedContentId: blockedId,
        input: {
          title: 'Uji Blokir Konstitusi',
          script: 'Kamu wajib kejar streak skor kebaikan setiap hari agar tidak gagal!',
          caption: 'Jangan sampai tertinggal.',
        },
      }),
    });
    assert.equal(reviewJob.status, 202);
    assert.equal(reviewJob.body.data.job.status, 'COMPLETED');

    const submitBlocked = await jsonReq(baseUrl, `/api/v1/contents/${blockedId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(submitBlocked.status, 409);
    assert.equal(submitBlocked.body.error.code, 'CONSTITUTIONAL_BLOCK');
  });

  await runCase('Security: Auth rate limiter returns 429 RATE_LIMIT_EXCEEDED on excessive attempts', async () => {
    let hit429 = false;
    for (let i = 0; i < 26; i += 1) {
      const attempt = await jsonReq(baseUrl, '/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'nobody@amanharini.internal', password: 'wrong-password' }),
      });
      if (attempt.status === 429) {
        assert.equal(attempt.body.error.code, 'RATE_LIMIT_EXCEEDED');
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Auth rate limiter must trigger 429 after 25 requests');
  });

  await runCase('Governance: Capability Registry blocks unauthorized agent-to-jobType assignment', async () => {
    const denied = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        jobType: 'CONSTITUTIONAL_REVIEW',
        assignedAgentCode: 'AH-05',
        input: { title: 'Test', script: 'Test' },
      }),
    });
    assert.equal(denied.status, 400);
    assert.ok(String(denied.body.error.message).includes('CAPABILITY_DENIED'));
  });

  await runCase('Storage: Content asset upload attaches metadata & enforces content:write RBAC', async () => {
    const sampleB64 = Buffer.from('Catatan produksi aset amanharini').toString('base64');
    const adminDenied = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/assets`, {
      method: 'POST',
      headers: authHeaders(adminToken),
      body: JSON.stringify({
        fileName: 'notes.txt',
        mimeType: 'text/plain',
        contentBase64: sampleB64,
      }),
    });
    assert.equal(adminDenied.status, 403);

    const uploadRes = await jsonReq(baseUrl, `/api/v1/contents/${contentId}/assets`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        fileName: 'brief-visual.txt',
        mimeType: 'text/plain',
        contentBase64: sampleB64,
      }),
    });
    assert.equal(uploadRes.status, 201);
    assert.equal(uploadRes.body.data.asset.fileName, 'brief-visual.txt');
    assert.equal(uploadRes.body.data.asset.storageMode, 'SIMULATED_DEV');

    const detailRes = await jsonReq(baseUrl, `/api/v1/contents/${contentId}`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(detailRes.status, 200);
    assert.ok(
      (detailRes.body.data.assets as JsonRecord[]).some((a) => a.fileName === 'brief-visual.txt'),
      'Uploaded asset must appear in content detail'
    );
  });

  await runCase('Workflow WF-03 & WF-06: AH-06 requires APPROVED content & AH-07 generates weekly learning', async () => {
    // 1. AH-06 blocked on unapproved content (contentId is currently IDEA/DRAFT/REVISE after v4)
    const blockedProd = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        jobType: 'PRODUCTION_BRIEF',
        assignedAgentCode: 'AH-06',
        relatedContentId: contentId,
        input: {},
      }),
    });
    assert.equal(blockedProd.status, 400);
    assert.ok(String(blockedProd.body.error.message).includes('PRODUCTION_APPROVAL_REQUIRED'));

    // 2. Create & approve a content item, then run AH-06 PRODUCTION_BRIEF
    const cRes = await jsonReq(baseUrl, '/api/v1/contents', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        title: 'Naskah Siap Produksi AH-06',
        pillar: 'GOODNESS_WE_DO',
        series: 'Little Goodness',
        format: 'SHORT_VIDEO',
        initialScript: 'Momen sederhana membantu tetangga membawa belanjaan.',
      }),
    });
    assert.equal(cRes.status, 201);
    const prodContentId = cRes.body.data.content.id as string;
    const subRes = await jsonReq(baseUrl, `/api/v1/contents/${prodContentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(subRes.status, 201);
    const apprId = subRes.body.data.approval.id as string;
    const decRes = await jsonReq(baseUrl, `/api/v1/approvals/${apprId}/decision`, {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        decision: 'APPROVE',
        creativeRubric: { clarity: 5, philosophyFit: 5, emotionalWarmth: 4, originality: 4, average: 4.5 },
      }),
    });
    assert.equal(decRes.status, 200);

    const prodJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        jobType: 'PRODUCTION_BRIEF',
        assignedAgentCode: 'AH-06',
        relatedContentId: prodContentId,
        input: {},
      }),
    });
    assert.equal(prodJob.status, 202);
    assert.equal(prodJob.body.data.job.status, 'COMPLETED');

    const prodDetail = await jsonReq(baseUrl, `/api/v1/contents/${prodContentId}`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(prodDetail.body.data.content.status, 'PRODUCTION');
    assert.ok(prodDetail.body.data.content.productionBrief?.shot_list?.length > 0);

    // 3. Run AH-07 WEEKLY_LEARNING
    const weeklyJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        jobType: 'WEEKLY_LEARNING',
        assignedAgentCode: 'AH-07',
        input: {},
      }),
    });
    assert.equal(weeklyJob.status, 202);
    assert.equal(weeklyJob.body.data.job.status, 'COMPLETED');

    const intelRes = await jsonReq(baseUrl, '/api/v1/intelligence', {
      headers: authHeaders(editorialToken),
    });
    assert.equal(intelRes.status, 200);
    assert.ok(
      (intelRes.body.data.learningRecords as JsonRecord[]).some((l) => String(l.title).includes('AH-07')),
      'AH-07 weekly learning record must be created'
    );

    const learningRecord = (intelRes.body.data.learningRecords as JsonRecord[]).find((l) =>
      String(l.title).includes('AH-07')
    )!;
    const creatorLearnDenied = await jsonReq(
      baseUrl,
      `/api/v1/intelligence/learnings/${learningRecord.id}/decision`,
      {
        method: 'PATCH',
        headers: authHeaders(creatorToken),
        body: JSON.stringify({ status: 'APPROVED' }),
      }
    );
    assert.equal(creatorLearnDenied.status, 403);

    const approveLearning = await jsonReq(
      baseUrl,
      `/api/v1/intelligence/learnings/${learningRecord.id}/decision`,
      {
        method: 'PATCH',
        headers: authHeaders(editorialToken),
        body: JSON.stringify({ status: 'APPROVED' }),
      }
    );
    assert.equal(approveLearning.status, 200);
    assert.equal(approveLearning.body.data.learning.status, 'APPROVED');
    assert.equal(approveLearning.body.data.learning.stage, 'APPROVED_IMPROVEMENT');
  });

  await runCase('Workflow WF-05: AH-03 strategy, AH-04 copy variants & content linking', async () => {
    const cmpCreate = await jsonReq(baseUrl, '/api/v1/campaigns', {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        name: 'Campaign Refleksi Pagi',
        purpose: 'Mengajak pembaca menyadari kebaikan kecil setiap hari.',
        audience: 'Pembaca harian yang mencari ruang tenang.',
        coreMessage: 'A little good, every day.',
        communicationObjective: 'Membangun kepekaan atas momen sederhana.',
        cta: 'Simpan satu hal baik hari ini.',
      }),
    });
    assert.equal(cmpCreate.status, 201);
    const cmpId = cmpCreate.body.data.campaign.id as string;

    const stratJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        jobType: 'CAMPAIGN_STRATEGY',
        assignedAgentCode: 'AH-03',
        input: { campaignId: cmpId },
      }),
    });
    assert.equal(stratJob.status, 202);
    assert.equal(stratJob.body.data.job.status, 'COMPLETED');

    const copyJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        jobType: 'CAMPAIGN_COPY',
        assignedAgentCode: 'AH-04',
        input: { campaignId: cmpId },
      }),
    });
    assert.equal(copyJob.status, 202);
    assert.equal(copyJob.body.data.job.status, 'COMPLETED');

    const linkRes = await jsonReq(baseUrl, `/api/v1/campaigns/${cmpId}/link-content`, {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({ contentId }),
    });
    assert.equal(linkRes.status, 200);

    const listCmp = await jsonReq(baseUrl, '/api/v1/campaigns', {
      headers: authHeaders(editorialToken),
    });
    const updated = (listCmp.body.data.campaigns as JsonRecord[]).find((c) => c.id === cmpId)!;
    assert.equal(updated.status, 'STRATEGY_REVIEW');
    assert.ok(updated.strategyBrief?.positioning);
    assert.ok(updated.copyPackage?.copy_variants?.length > 0);
    assert.equal(updated.contentCount, 1);
  });

  // =========================================================================
  // FEATURE: Publishing Handoff Kit & SSE Real-Time Events
  // =========================================================================
  await runCase('Publishing Handoff Kit: blocks unapproved draft & exports approved markdown/json', async () => {
    const draftRes = await jsonReq(baseUrl, '/api/v1/contents', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        title: 'Catatan Handoff Kit',
        pillar: 'GOODNESS_WE_DO',
        series: 'Little Goodness',
        format: 'SHORT_VIDEO',
        initialScript: 'Naskah awal untuk uji handoff kit.',
      }),
    });
    assert.equal(draftRes.status, 201);
    const hkContentId = draftRes.body.data.content.id as string;

    // Unapproved DRAFT -> 409 HANDOFF_NOT_READY
    const blockedRes = await jsonReq(baseUrl, `/api/v1/contents/${hkContentId}/handoff-kit`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(blockedRes.status, 409);
    assert.equal(blockedRes.body.error.code, 'HANDOFF_NOT_READY');

    // Run AH-01 review & human EDITORIAL approval
    const revJob = await jsonReq(baseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({
        jobType: 'CONSTITUTIONAL_REVIEW',
        assignedAgentCode: 'AH-01',
        relatedContentId: hkContentId,
        input: {},
      }),
    });
    assert.equal(revJob.status, 202);

    const sub = await jsonReq(baseUrl, `/api/v1/contents/${hkContentId}/submit-approval`, {
      method: 'POST',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ approvalType: 'EDITORIAL' }),
    });
    assert.equal(sub.status, 201);
    const apprId = sub.body.data.approval.id as string;

    const dec = await jsonReq(baseUrl, `/api/v1/approvals/${apprId}/decision`, {
      method: 'POST',
      headers: authHeaders(editorialToken),
      body: JSON.stringify({
        decision: 'APPROVE',
      }),
    });
    assert.equal(dec.status, 200);

    // JSON handoff kit
    const hkJson = await jsonReq(baseUrl, `/api/v1/contents/${hkContentId}/handoff-kit`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(hkJson.status, 200);
    assert.ok(String(hkJson.body.data.handoffKit.markdown).includes('# Publishing Handoff Kit'));
    assert.ok(hkJson.body.data.handoffKit.approvals.length >= 1);

    // Markdown download handoff kit
    const mdRes = await fetch(`${baseUrl}/api/v1/contents/${hkContentId}/handoff-kit?format=markdown`, {
      headers: authHeaders(creatorToken),
    });
    assert.equal(mdRes.status, 200);
    assert.ok((mdRes.headers.get('content-type') ?? '').includes('text/markdown'));
    const mdText = await mdRes.text();
    assert.ok(mdText.includes('Naskah awal untuk uji handoff kit.'));

    const auditRes = await jsonReq(baseUrl, '/api/v1/audit-logs', { headers: authHeaders(ownerToken) });
    const actions = new Set((auditRes.body.data.logs as JsonRecord[]).map((l) => l.action));
    assert.ok(actions.has('HANDOFF_KIT_EXPORTED'));
  });

  await runCase('SSE Real-Time Events: /api/v1/events requires auth & streams connected event', async () => {
    const unauth = await fetch(`${baseUrl}/api/v1/events`);
    assert.equal(unauth.status, 401);

    const ac = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/v1/events`, {
      headers: { Authorization: `Bearer ${ownerToken}`, Accept: 'text/event-stream' },
      signal: ac.signal,
    });
    assert.equal(sseRes.status, 200);
    assert.ok((sseRes.headers.get('content-type') ?? '').includes('text/event-stream'));

    const reader = sseRes.body!.getReader();
    const { value } = await reader.read();
    const chunk = new TextDecoder().decode(value);
    assert.ok(chunk.includes('event: connected'));
    ac.abort();
  });

  await runCase('Token Cost & Quota Guardrails: /usage/summary & /usage/quota RBAC', async () => {
    const sumRes = await jsonReq(baseUrl, '/api/v1/usage/summary', {
      headers: authHeaders(creatorToken),
    });
    assert.equal(sumRes.status, 200);
    assert.ok(Array.isArray(sumRes.body.data.pricingTable));
    assert.ok(sumRes.body.data.pricingTable.length > 0);
    assert.equal(sumRes.body.data.summary.quotaStatus, 'OK');

    // Creator lacks integration:manage -> 403
    const forbiddenQuota = await jsonReq(baseUrl, '/api/v1/usage/quota', {
      method: 'PUT',
      headers: authHeaders(creatorToken),
      body: JSON.stringify({ dailyTokenLimit: 1000, monthlyBudgetUsd: 5, warnThresholdPct: 80 }),
    });
    assert.equal(forbiddenQuota.status, 403);

    // Owner updates quota -> 200
    const okQuota = await jsonReq(baseUrl, '/api/v1/usage/quota', {
      method: 'PUT',
      headers: authHeaders(ownerToken),
      body: JSON.stringify({ dailyTokenLimit: 50000, monthlyBudgetUsd: 10, warnThresholdPct: 80 }),
    });
    assert.equal(okQuota.status, 200);
    assert.equal(okQuota.body.data.quota.dailyTokenLimit, 50000);
    assert.equal(okQuota.body.data.quota.monthlyBudgetUsd, 10);

    // Reset quota back to unlimited
    const resetQuota = await jsonReq(baseUrl, '/api/v1/usage/quota', {
      method: 'PUT',
      headers: authHeaders(ownerToken),
      body: JSON.stringify({ dailyTokenLimit: null, monthlyBudgetUsd: null, warnThresholdPct: 80 }),
    });
    assert.equal(resetQuota.status, 200);
  });

  await runCase('Scheduled Triggers (WF-01 & AH-07): requires webhook secret & enforces daily idempotency', async () => {
    process.env.N8N_WEBHOOK_SECRET = 'mvp-test-schedule-secret';
    try {
      const unauth = await jsonReq(baseUrl, '/api/v1/internal/schedules/trigger', {
        method: 'POST',
        body: JSON.stringify({ scheduleKey: 'WF-01-DISCOVERY' }),
      });
      assert.equal(unauth.status, 401);

      const wf01 = await jsonReq(baseUrl, '/api/v1/internal/schedules/trigger', {
        method: 'POST',
        headers: { 'X-Webhook-Secret': 'mvp-test-schedule-secret' },
        body: JSON.stringify({ scheduleKey: 'WF-01-DISCOVERY', topic: 'Kebaikan pagi hari' }),
      });
      assert.equal(wf01.status, 202);
      assert.equal(wf01.body.data.deduplicated, false);
      assert.equal(wf01.body.data.job.jobType, 'IDEA_GENERATION');

      const wf06 = await jsonReq(baseUrl, '/api/v1/internal/schedules/trigger', {
        method: 'POST',
        headers: { 'X-Webhook-Secret': 'mvp-test-schedule-secret' },
        body: JSON.stringify({ scheduleKey: 'WF-06-WEEKLY-LEARNING' }),
      });
      assert.equal(wf06.status, 202);
      assert.equal(wf06.body.data.job.jobType, 'WEEKLY_LEARNING');

      // Duplicate same-day trigger is deduplicated
      const wf06Dup = await jsonReq(baseUrl, '/api/v1/internal/schedules/trigger', {
        method: 'POST',
        headers: { 'X-Webhook-Secret': 'mvp-test-schedule-secret' },
        body: JSON.stringify({ scheduleKey: 'WF-06-WEEKLY-LEARNING' }),
      });
      assert.equal(wf06Dup.status, 200);
      assert.equal(wf06Dup.body.data.deduplicated, true);

      const auditRes = await jsonReq(baseUrl, '/api/v1/audit-logs', { headers: authHeaders(ownerToken) });
      const actions = new Set((auditRes.body.data.logs as JsonRecord[]).map((l) => l.action));
      assert.ok(actions.has('SCHEDULED_JOB_TRIGGERED'));
    } finally {
      delete process.env.N8N_WEBHOOK_SECRET;
    }
  });

  console.log(`\nMVP VALIDATION SUMMARY: ${results.filter((r) => r.status === 'PASS').length}/${results.length} PASSED`);
} finally {
  await appServer.close();
  await failingHermes.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
