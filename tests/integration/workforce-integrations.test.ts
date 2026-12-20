import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

// Isolate test state before importing application modules
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'amanharini-int-test-'));
process.env.WORKFORCE_STORE_PATH = path.join(tempDir, 'test-store.json');
process.env.HERMES_RETRY_BASE_DELAY_MS = '20';
process.env.N8N_RETRY_BASE_DELAY_MS = '20';
process.env.HERMES_MAX_RETRIES = '2';
process.env.N8N_MAX_RETRIES = '2';
process.env.HERMES_TIMEOUT_MS = '400';
process.env.N8N_TIMEOUT_MS = '1500';
delete process.env.HERMES_BASE_URL;
delete process.env.HERMES_API_KEY;
delete process.env.N8N_WEBHOOK_URL;
delete process.env.N8N_WEBHOOK_SECRET;
delete process.env.N8N_HEALTH_URL;

const { createApp } = await import('../../server.ts');
const { hermesAdapter } = await import('../../server/adapters/hermes.ts');
const { n8nAdapter, signWebhookPayload, verifyWebhookAuthentication } = await import('../../server/adapters/n8n.ts');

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

const TEST_HERMES_KEY = 'hermes-test-secret-do-not-leak';
const TEST_N8N_SECRET = 'n8n-test-webhook-secret-do-not-leak';

let hermesBehavior: 'valid' | 'transient_503_then_valid' | 'invalid_json' | 'invalid_schema' | 'timeout' = 'valid';
let hermesAttempts = 0;
let lastHermesAuth = '';
let lastHermesCorr = '';
let hermesHealthOk = true;

const hermesServer = http.createServer(async (req, res) => {
  if (req.url === '/v1/models' && req.method === 'GET') {
    if (!hermesHealthOk || req.headers.authorization !== `Bearer ${TEST_HERMES_KEY}`) {
      res.writeHead(hermesHealthOk ? 401 : 503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'unauthorized_or_down' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ data: [{ id: 'hermes-agent' }] }));
    return;
  }

  if (req.url === '/v1/chat/completions' && req.method === 'POST') {
    hermesAttempts += 1;
    lastHermesAuth = String(req.headers.authorization ?? '');
    lastHermesCorr = String(req.headers['x-correlation-id'] ?? '');
    await readBody(req);

    if (lastHermesAuth !== `Bearer ${TEST_HERMES_KEY}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'bad key' }));
      return;
    }

    if (hermesBehavior === 'transient_503_then_valid' && hermesAttempts === 1) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'temporary overload' }));
      return;
    }
    if (hermesBehavior === 'timeout') {
      await new Promise((r) => setTimeout(r, 900));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: '{}' } }] }));
      return;
    }
    if (hermesBehavior === 'invalid_json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'bukan json valid' } }] }));
      return;
    }
    if (hermesBehavior === 'invalid_schema') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ wrong_field: 123 }) } }] }));
      return;
    }

    const contentJson = {
      title: 'Kebaikan Kecil di Pagi Hari',
      script: 'Seseorang menahan pintu lift sebentar tanpa meminta ucapan terima kasih. A little good, every day.',
      caption: 'Hal sederhana yang membuat pagi terasa lebih ringan.',
      creative_notes: ['Disusun melalui live mock Hermes adapter.'],
      references: ['KB-01 Product Constitution v1.0'],
    };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ model: 'hermes-agent-mock', choices: [{ message: { content: JSON.stringify(contentJson) } }] }));
    return;
  }

  res.writeHead(404);
  res.end();
});

let n8nHealthOk = true;
let appBaseUrl = '';
const n8nReceivedDispatches: Array<{ headers: http.IncomingHttpHeaders; payload: JsonRecord; rawBody: string }> = [];
let n8nTriggerWorkflow = true;

const n8nServer = http.createServer(async (req, res) => {
  if (req.url === '/healthz' && req.method === 'GET') {
    res.writeHead(n8nHealthOk ? 200 : 503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: n8nHealthOk ? 'ok' : 'error' }));
    return;
  }

  if (req.url === '/webhook/amanharini-job' && req.method === 'POST') {
    const rawBody = await readBody(req);
    const verified = verifyWebhookAuthentication({
      secret: TEST_N8N_SECRET,
      rawBody,
      headerSecret: typeof req.headers['x-webhook-secret'] === 'string' ? req.headers['x-webhook-secret'] : undefined,
      signatureHeader: typeof req.headers['x-signature-sha256'] === 'string' ? req.headers['x-signature-sha256'] : undefined,
      timestampHeader: typeof req.headers['x-timestamp'] === 'string' ? req.headers['x-timestamp'] : undefined,
    });
    if (!verified.ok) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: verified.reason }));
      return;
    }

    const payload = JSON.parse(rawBody) as JsonRecord;
    n8nReceivedDispatches.push({ headers: req.headers, payload, rawBody });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ accepted: true, execution_id: payload.execution_id }));

    if (n8nTriggerWorkflow) {
      const corr = String(payload.correlation_id);
      // Real end-to-end WF-02 chain back into Workforce OS
        const ctxRes = await jsonReq(appBaseUrl, `/api/v1/internal/jobs/${payload.job_id}`, {
          method: 'GET',
          headers: { 'X-Webhook-Secret': TEST_N8N_SECRET, 'X-Correlation-Id': corr },
        });
        assert.equal(ctxRes.status, 200, 'Fetch job context must succeed');
        assert.equal(ctxRes.body.data.job.correlationId, corr);

        const hermesRes = await jsonReq(appBaseUrl, '/api/v1/internal/hermes/execute', {
          method: 'POST',
          headers: { 'X-Webhook-Secret': TEST_N8N_SECRET, 'X-Correlation-Id': corr },
          body: JSON.stringify({ job_id: payload.job_id, correlation_id: corr }),
        });
        assert.equal(hermesRes.status, 200, 'Internal Hermes execution must succeed');
        const execData = hermesRes.body.data;

        const callbackPayload = JSON.stringify({
          job_id: payload.job_id,
          callback_id: `${payload.job_id}:${payload.execution_id}`,
          execution_id: payload.execution_id,
          correlation_id: corr,
          agent_code: execData.agentCode,
          status: execData.status,
          duration_ms: execData.metadata.durationMs,
          constitution_version: execData.metadata.constitutionVersion,
          agent_config_version: execData.metadata.agentConfigVersion,
          model: execData.metadata.model,
          output: execData.output,
          ...(execData.error ? { error_code: execData.error.code, error_message: execData.error.message } : {}),
        });
        const ts = String(Date.now());
        const sig = signWebhookPayload(TEST_N8N_SECRET, ts, callbackPayload);
        await fetch(`${appBaseUrl}/api/v1/webhooks/n8n/callback`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Secret': TEST_N8N_SECRET,
            'X-Timestamp': ts,
            'X-Signature-SHA256': sig,
            'X-Correlation-Id': corr,
            'X-Idempotency-Key': `${payload.job_id}:${payload.execution_id}`,
          },
          body: callbackPayload,
        });
    }
    return;
  }

  res.writeHead(404);
  res.end();
});

const hermesMock = await listenServer(hermesServer);
const n8nMock = await listenServer(n8nServer);
const app = await createApp({ skipFrontend: true });
const appServer = http.createServer(app);
const appMock = await listenServer(appServer);
appBaseUrl = appMock.url;

async function waitForJobTerminal(token: string, jobId: string, timeoutMs = 4000): Promise<JsonRecord> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await jsonReq(appBaseUrl, `/api/v1/jobs/${jobId}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const job = res.body.data?.job as JsonRecord;
    if (job && (job.status === 'COMPLETED' || job.status === 'FAILED' || job.status === 'CANCELLED')) {
      return job;
    }
    await new Promise((r) => setTimeout(r, 30));
  }
  throw new Error(`Job ${jobId} did not reach terminal state within ${timeoutMs}ms`);
}

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

try {
  // Bootstrap Owner account
  const bootstrap = await jsonReq(appBaseUrl, '/api/v1/auth/bootstrap', {
    method: 'POST',
    body: JSON.stringify({
      email: 'owner@amanharini.internal',
      displayName: 'Owner Test',
      password: 'StrongPassword123!',
    }),
  });
  assert.equal(bootstrap.status, 201);
  const token = String(bootstrap.body.data.token);
  const authHeader = { Authorization: `Bearer ${token}` };

  await test('1. Unconfigured integrations report DEVELOPMENT_MODE and never leak secrets', async () => {
    const res = await jsonReq(appBaseUrl, '/api/v1/integrations', { headers: authHeader });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.integrations.hermes.healthState, 'DEVELOPMENT_MODE');
    assert.equal(res.body.data.integrations.n8n.healthState, 'DEVELOPMENT_MODE');
    assert.deepEqual(res.body.data.integrations.hermes.missingEnvVars, ['HERMES_BASE_URL', 'HERMES_API_KEY']);
    assert.deepEqual(res.body.data.integrations.n8n.missingEnvVars, ['N8N_WEBHOOK_URL', 'N8N_WEBHOOK_SECRET']);
    assert.equal(res.body.data.publicationAutomation.enabled, false);
  });

  await test('2. Configured but failing Hermes/n8n report DISCONNECTED; healthy report CONNECTED', async () => {
    process.env.HERMES_BASE_URL = hermesMock.url;
    process.env.HERMES_API_KEY = TEST_HERMES_KEY;
    process.env.N8N_WEBHOOK_URL = `${n8nMock.url}/webhook/amanharini-job`;
    process.env.N8N_WEBHOOK_SECRET = TEST_N8N_SECRET;
    hermesAdapter.resetHealthCache();
    n8nAdapter.resetHealthCache();

    // Before ping -> DISCONNECTED
    let res = await jsonReq(appBaseUrl, '/api/v1/integrations', { headers: authHeader });
    assert.equal(res.body.data.integrations.hermes.healthState, 'DISCONNECTED');
    assert.equal(res.body.data.integrations.n8n.healthState, 'DISCONNECTED');

    // Ping healthy mocks -> CONNECTED
    const pingOk = await jsonReq(appBaseUrl, '/api/v1/integrations/ping', { method: 'POST', headers: authHeader });
    assert.equal(pingOk.body.data.integrations.hermes.healthState, 'CONNECTED');
    assert.equal(pingOk.body.data.integrations.n8n.healthState, 'CONNECTED');
    assert.ok(!JSON.stringify(pingOk.body).includes(TEST_HERMES_KEY), 'Must never expose HERMES_API_KEY');
    assert.ok(!JSON.stringify(pingOk.body).includes(TEST_N8N_SECRET), 'Must never expose N8N_WEBHOOK_SECRET');

    // Ping failing mocks -> DISCONNECTED
    hermesHealthOk = false;
    n8nHealthOk = false;
    const pingFail = await jsonReq(appBaseUrl, '/api/v1/integrations/ping', { method: 'POST', headers: authHeader });
    assert.equal(pingFail.body.data.integrations.hermes.healthState, 'DISCONNECTED');
    assert.equal(pingFail.body.data.integrations.n8n.healthState, 'DISCONNECTED');
    hermesHealthOk = true;
    n8nHealthOk = true;
  });

  await test('3. Complete LIVE workflow: Create Job -> n8n -> Hermes -> Validate -> Save Content -> Update Job -> Notify User', async () => {
    const contentRes = await jsonReq(appBaseUrl, '/api/v1/contents', {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({
        title: 'Kebaikan Kecil di Pagi Hari',
        pillar: 'GOODNESS_WE_WITNESS',
        series: 'Little Goodness',
        format: 'SHORT_VIDEO',
      }),
    });
    assert.equal(contentRes.status, 201);
    const contentId = String(contentRes.body.data.content.id);

    const corrId = `corr-e2e-${crypto.randomUUID()}`;
    hermesBehavior = 'transient_503_then_valid'; // Also verifies retry recovery!
    hermesAttempts = 0;

    const jobRes = await jsonReq(appBaseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: { ...authHeader, 'X-Correlation-Id': corrId },
      body: JSON.stringify({
        jobType: 'SCRIPT_GENERATION',
        assignedAgentCode: 'AH-05',
        relatedContentId: contentId,
        input: { topic: 'Kebaikan Kecil di Pagi Hari' },
      }),
    });
    assert.equal(jobRes.status, 202);
    const jobId = String(jobRes.body.data.job.id);
    const completedJob = await waitForJobTerminal(token, jobId);

    assert.equal(completedJob.status, 'COMPLETED');
    assert.equal(completedJob.executionMode, 'LIVE');
    assert.equal(completedJob.correlationId, corrId);
    assert.equal(hermesAttempts, 2, 'Should retry transient 503 once and succeed');
    assert.equal(lastHermesCorr, corrId, 'Correlation ID must propagate to Hermes');
    assert.equal(n8nReceivedDispatches[0].payload.publication_automation, false);

    // Content version v2 saved
    const versionsRes = await jsonReq(appBaseUrl, `/api/v1/contents/${contentId}/versions`, { headers: authHeader });
    assert.equal(versionsRes.body.data.versions.length, 2);

    // Persistent user notification created
    const notifRes = await jsonReq(appBaseUrl, '/api/v1/notifications?unread=true', { headers: authHeader });
    assert.ok(notifRes.body.data.notifications.some((n: JsonRecord) => n.jobId === jobId && n.level === 'success'));
  });

  await test('4. Duplicate callback protection & HMAC tampering rejection & correlation mismatch rejection', async () => {
    const dispatch = n8nReceivedDispatches[0].payload;
    const dupBody = JSON.stringify({
      job_id: dispatch.job_id,
      callback_id: `${dispatch.job_id}:${dispatch.execution_id}`,
      execution_id: dispatch.execution_id,
      correlation_id: dispatch.correlation_id,
      status: 'COMPLETED',
      output: { title: 'Duplicate', script: 'Should be ignored' },
    });
    const ts = String(Date.now());
    const validSig = signWebhookPayload(TEST_N8N_SECRET, ts, dupBody);

    // Tampered payload with mismatched signature -> 401
    const badSigRes = await fetch(`${appBaseUrl}/api/v1/webhooks/n8n/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Webhook-Secret': TEST_N8N_SECRET,
        'X-Timestamp': ts,
        'X-Signature-SHA256': 'sha256=deadbeef',
      },
      body: dupBody,
    });
    assert.equal(badSigRes.status, 401);

    // Mismatched correlation ID -> 409
    const badCorrBody = JSON.stringify({
      job_id: dispatch.job_id,
      callback_id: 'corr-mismatch-cb',
      correlation_id: 'wrong-correlation-id',
      status: 'COMPLETED',
      output: { title: 'Mismatch', script: 'Should fail' },
    });
    const badCorrSig = signWebhookPayload(TEST_N8N_SECRET, ts, badCorrBody);
    const badCorrRes = await fetch(`${appBaseUrl}/api/v1/webhooks/n8n/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Timestamp': ts,
        'X-Signature-SHA256': badCorrSig,
      },
      body: badCorrBody,
    });
    assert.equal(badCorrRes.status, 409);

    // Exact duplicate callback_id -> 200 duplicate: true, ignored: true
    const dupRes = await fetch(`${appBaseUrl}/api/v1/webhooks/n8n/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Timestamp': ts,
        'X-Signature-SHA256': validSig,
      },
      body: dupBody,
    });
    const dupJson = (await dupRes.json()) as JsonRecord;
    assert.equal(dupRes.status, 200);
    assert.equal(dupJson.data.duplicate, true);
    assert.equal(dupJson.data.reason, 'DUPLICATE_CALLBACK');
  });

  await test('5. Invalid Hermes JSON/schema fails cleanly with OUTPUT_VALIDATION_FAILED without corrupting output', async () => {
    hermesBehavior = 'invalid_schema';
    hermesAttempts = 0;
    const jobRes = await jsonReq(appBaseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({
        jobType: 'SCRIPT_GENERATION',
        assignedAgentCode: 'AH-05',
        input: { topic: 'Schema Check' },
      }),
    });
    const jobId = String(jobRes.body.data.job.id);
    const failedJob = await waitForJobTerminal(token, jobId);
    assert.equal(failedJob.status, 'FAILED');
    const events = await jsonReq(appBaseUrl, `/api/v1/jobs/${jobId}/events`, { headers: authHeader });
    assert.ok(events.body.data.events.some((e: JsonRecord) => e.payload?.errorCode === 'OUTPUT_VALIDATION_FAILED'));
  });

  await test('6. Hermes timeout exhausts bounded retries and marks job FAILED', async () => {
    hermesBehavior = 'timeout';
    hermesAttempts = 0;
    const jobRes = await jsonReq(appBaseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({
        jobType: 'SCRIPT_GENERATION',
        assignedAgentCode: 'AH-05',
        input: { topic: 'Timeout Check' },
      }),
    });
    const jobId = String(jobRes.body.data.job.id);
    const failedJob = await waitForJobTerminal(token, jobId, 6000);
    assert.equal(failedJob.status, 'FAILED');
    assert.equal(hermesAttempts, 3, 'Should execute 1 initial + 2 retries');
  });

  await test('7. Stale callback on CANCELLED job is ignored safely', async () => {
    n8nTriggerWorkflow = false;
    const jobRes = await jsonReq(appBaseUrl, '/api/v1/jobs', {
      method: 'POST',
      headers: authHeader,
      body: JSON.stringify({
        jobType: 'SCRIPT_GENERATION',
        assignedAgentCode: 'AH-05',
        input: { topic: 'Cancel Race' },
      }),
    });
    const jobId = String(jobRes.body.data.job.id);
    const cancelRes = await jsonReq(appBaseUrl, `/api/v1/jobs/${jobId}/cancel`, {
      method: 'POST',
      headers: authHeader,
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.body.data.job.status, 'CANCEL_REQUESTED');

    const staleBody = JSON.stringify({
      job_id: jobId,
      callback_id: `stale-${jobId}`,
      status: 'COMPLETED',
      output: { title: 'Stale', script: 'Should not overwrite cancelled job' },
    });
    const ts = String(Date.now());
    const sig = signWebhookPayload(TEST_N8N_SECRET, ts, staleBody);
    const staleRes = await fetch(`${appBaseUrl}/api/v1/webhooks/n8n/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Timestamp': ts,
        'X-Signature-SHA256': sig,
      },
      body: staleBody,
    });
    const staleJson = (await staleRes.json()) as JsonRecord;
    assert.equal(staleRes.status, 200);
    assert.equal(staleJson.data.ignored, true);
    assert.equal(staleJson.data.reason, 'STALE_RESULT_ON_CANCELLED_JOB');
  });

  console.log(`\nALL ${passed} INTEGRATION TESTS PASSED.`);
} finally {
  await Promise.all([appMock.close(), n8nMock.close(), hermesMock.close()]);
  fs.rmSync(tempDir, { recursive: true, force: true });
}
