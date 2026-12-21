import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  KB_COLLECTION_NAMES,
  ROLE_DEFINITIONS,
  approvalDecisionSchema,
  bootstrapSchema,
  createCampaignSchema,
  createContentSchema,
  createContentVersionSchema,
  createJobSchema,
  createKnowledgeDocSchema,
  createKnowledgeVersionSchema,
  createLearningSchema,
  createUserSchema,
  loginSchema,
  n8nCallbackSchema,
  proposeAgentConfigSchema,
  uploadAssetSchema,
  validateAgentOutputForJobType,
  type ApprovalType,
  type ContentAsset,
  type ContentStatus,
  type Permission,
  type PublicUser,
} from './src/shared/contracts.ts';
import { hermesAdapter, interpretInstruction } from './server/adapters/hermes.ts';
import { n8nAdapter, safeCompareSecret, verifyWebhookAuthentication } from './server/adapters/n8n.ts';
import { storageAdapter } from './server/adapters/storage.ts';
import {
  hashPassword,
  hashToken,
  store,
  toPublicUser,
  verifyPassword,
} from './server/adapters/store.ts';
import { onWorkforceEvent } from './server/lib/events.ts';
import {
  createAndDispatchJob,
  createContentItemRecord,
  handleJobCompletion,
  initializePilotContents,
  invalidateApprovalsForContent,
} from './server/orchestrator.ts';
import { WORKFLOW_DEFINITIONS, sha256 } from './server/seed.ts';
import { logger } from './server/lib/logger.ts';
import { createRateLimiter } from './server/lib/rateLimit.ts';
import {
  MODEL_PRICING_TABLE,
  computeTokenUsageSummary,
  estimateTokenCostUsd,
  getDefaultTokenQuota,
  tokenQuotaSchema,
} from './server/lib/tokenQuota.ts';

if (!process.env.WORKFORCE_STORE_PATH) {
  dotenv.config();
}

interface AuthedRequest extends Request {
  user?: PublicUser;
  requestId?: string;
  sessionTokenHash?: string;
  rawBody?: string;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

function reqId(req: AuthedRequest): string {
  return req.requestId ?? 'unknown';
}

function meta(req: AuthedRequest) {
  return { request_id: reqId(req), timestamp: new Date().toISOString() };
}

function sendError(req: AuthedRequest, res: Response, status: number, code: string, message: string, details?: unknown) {
  res.status(status).json({
    error: { code, message, ...(details !== undefined ? { details } : {}) },
    meta: { request_id: reqId(req) },
  });
}

function issueSession(userId: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  store.mutate((draft) => {
    // Prune expired sessions
    draft.sessions = draft.sessions.filter((s) => Date.parse(s.expiresAt) > now);
    draft.sessions.push({
      tokenHash: hashToken(token),
      userId,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    });
  });
  return token;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) {
    sendError(req, res, 401, 'UNAUTHORIZED', 'Autentikasi diperlukan untuk mengakses sumber daya ini.');
    return;
  }
  const token = header.slice(7).trim();
  if (!token) {
    sendError(req, res, 401, 'UNAUTHORIZED', 'Token sesi tidak valid.');
    return;
  }
  const tHash = hashToken(token);
  const state = store.read();
  const sess = state.sessions.find((s) => s.tokenHash === tHash && Date.parse(s.expiresAt) > Date.now());
  if (!sess) {
    sendError(req, res, 401, 'SESSION_EXPIRED', 'Sesi Anda telah berakhir. Silakan masuk kembali.');
    return;
  }
  const userRecord = state.users.find((u) => u.id === sess.userId && u.status === 'ACTIVE');
  if (!userRecord) {
    sendError(req, res, 403, 'USER_DISABLED', 'Akun pengguna tidak aktif atau tidak ditemukan.');
    return;
  }
  req.user = toPublicUser(userRecord);
  req.sessionTokenHash = tHash;
  next();
}

function requirePerm(perm: Permission) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user?.permissions.includes(perm)) {
      sendError(req, res, 403, 'FORBIDDEN', `Peran Anda tidak memiliki izin yang diperlukan (${perm}).`);
      return;
    }
    next();
  };
}

export async function createApp(options: { skipFrontend?: boolean } = {}) {
  await store.init();
  const app = express();
  app.disable('x-powered-by');
  app.use(
    express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        (req as AuthedRequest).rawBody = buf.toString('utf8');
      },
    })
  );

  app.use((req, res, next) => {
    const aReq = req as AuthedRequest;
    const incomingCorr = req.headers['x-correlation-id'];
    const incomingReq = req.headers['x-request-id'];
    const chosen =
      typeof incomingCorr === 'string' && incomingCorr.trim() && incomingCorr.length <= 120
        ? incomingCorr.trim()
        : typeof incomingReq === 'string' && incomingReq.trim() && incomingReq.length <= 120
          ? incomingReq.trim()
          : crypto.randomUUID();
    aReq.requestId = chosen;
    res.setHeader('X-Request-Id', chosen);
    res.setHeader('X-Correlation-Id', chosen);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    const started = Date.now();
    if (req.path.startsWith('/api/v1')) {
      res.on('finish', () => {
        const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
        logger[level]('HTTP_REQUEST_COMPLETED', {
          requestId: chosen,
          correlationId: chosen,
          durationMs: Math.max(Date.now() - started, 1),
          details: {
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
          },
        });
      });
    }
    next();
  });

  const authRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    keyPrefix: 'auth',
    message: 'Terlalu banyak percobaan autentikasi. Silakan tunggu sebentar sebelum mencoba lagi.',
  });

  const apiRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 300,
    keyPrefix: 'api',
    message: 'Batas laju permintaan API tercapai. Silakan coba beberapa saat lagi.',
  });

  app.use('/api/v1', (req, res, next) => {
    if (req.path === '/health') return next();
    return apiRateLimiter(req, res, next);
  });

  // Public health check
  app.get('/api/v1/health', (req, res) => {
    const aReq = req as AuthedRequest;
    res.json({
      data: {
        status: 'ok',
        product: 'amanharini Workforce OS',
        version: '1.0',
        integrations: {
          postgres: store.getStatus(),
          hermes: hermesAdapter.getStatus(),
          n8n: n8nAdapter.getStatus(),
          storage: storageAdapter.getStatus(),
        },
      },
      meta: meta(aReq),
    });
  });

  // Auth status (determines whether first-run setup is needed)
  app.get('/api/v1/auth/status', (req, res) => {
    const aReq = req as AuthedRequest;
    const hasUsers = store.read().users.length > 0;
    const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    res.json({
      data: {
        bootstrapRequired: !hasUsers && !envPasscodeConfigured,
        envPasscodeConfigured,
        hasUsers,
      },
      meta: meta(aReq),
    });
  });

  // One-time Owner setup (locks automatically once any user exists or ADMIN_PASSCODE is set)
  app.post('/api/v1/auth/bootstrap', authRateLimiter, (req, res) => {
    const aReq = req as AuthedRequest;
    const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
    if (envPasscodeConfigured) {
      sendError(aReq, res, 403, 'BOOTSTRAP_LOCKED', 'ADMIN_PASSCODE dikonfigurasi di server. Gunakan masuk dengan passcode.');
      return;
    }
    if (store.read().users.length > 0) {
      sendError(aReq, res, 403, 'BOOTSTRAP_LOCKED', 'Akun Owner awal sudah disiapkan. Silakan masuk.');
      return;
    }
    const parsed = bootstrapSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Data tidak valid.', parsed.error.issues);
      return;
    }
    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    const created = store.mutate((draft) => {
      const u = {
        id: userId,
        email: parsed.data.email.toLowerCase(),
        displayName: parsed.data.displayName,
        passwordHash: hashPassword(parsed.data.password),
        roles: ['OWNER' as const],
        status: 'ACTIVE' as const,
        createdAt: now,
        updatedAt: now,
      };
      draft.users.push(u);
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: userId,
        actorLabel: u.displayName,
        action: 'OWNER_ACCOUNT_INITIALIZED',
        entityType: 'USER',
        entityId: userId,
        entityCode: u.email,
        eventPayload: { role: 'OWNER' },
        correlationId: reqId(aReq),
      });
      return u;
    });

    const token = issueSession(created.id);
    res.status(201).json({ data: { token, user: toPublicUser(created) }, meta: meta(aReq) });
  });

  // Email + Password login
  app.post('/api/v1/auth/login', authRateLimiter, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(aReq, res, 400, 'VALIDATION_ERROR', 'Email dan kata sandi wajib diisi.');
      return;
    }
    const email = parsed.data.email.toLowerCase();
    const record = store.read().users.find((u) => u.email === email);
    if (!record || !verifyPassword(parsed.data.password, record.passwordHash)) {
      store.mutate(() => {
        store.appendAudit({
          actorType: 'HUMAN',
          actorId: record?.id ?? 'unknown',
          actorLabel: email,
          action: 'USER_LOGIN_FAILED',
          entityType: 'USER',
          entityId: record?.id ?? 'unknown',
          entityCode: email,
          eventPayload: { method: 'password', reason: 'INVALID_CREDENTIALS' },
          correlationId: reqId(aReq),
        });
      });
      sendError(aReq, res, 401, 'INVALID_CREDENTIALS', 'Email atau kata sandi tidak sesuai.');
      return;
    }
    if (record.status !== 'ACTIVE') {
      sendError(aReq, res, 403, 'USER_DISABLED', 'Akun pengguna dinonaktifkan.');
      return;
    }
    const token = issueSession(record.id);
    store.mutate(() => {
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: record.id,
        actorLabel: record.displayName,
        action: 'USER_LOGIN',
        entityType: 'USER',
        entityId: record.id,
        entityCode: record.email,
        eventPayload: { method: 'password' },
        correlationId: reqId(aReq),
      });
    });
    res.json({ data: { token, user: toPublicUser(record) }, meta: meta(aReq) });
  });

  // Optional ADMIN_PASSCODE login (only active if ADMIN_PASSCODE env var is configured)
  app.post('/api/v1/auth/passcode', authRateLimiter, (req, res) => {
    const aReq = req as AuthedRequest;
    const expected = (process.env.ADMIN_PASSCODE ?? '').trim();
    if (!expected) {
      sendError(aReq, res, 400, 'PASSCODE_DISABLED', 'ADMIN_PASSCODE tidak dikonfigurasi.');
      return;
    }
    const provided = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
    if (!provided || !safeCompareSecret(provided, expected)) {
      store.mutate(() => {
        store.appendAudit({
          actorType: 'HUMAN',
          actorId: 'unknown',
          actorLabel: 'Passcode Attempt',
          action: 'USER_LOGIN_FAILED',
          entityType: 'USER',
          entityId: 'owner-passcode',
          entityCode: 'ADMIN_PASSCODE',
          eventPayload: { method: 'passcode', reason: 'INVALID_PASSCODE' },
          correlationId: reqId(aReq),
        });
      });
      sendError(aReq, res, 401, 'INVALID_PASSCODE', 'Passcode tidak sesuai.');
      return;
    }
    let owner = store.read().users.find((u) => u.roles.includes('OWNER'));
    if (!owner) {
      const now = new Date().toISOString();
      owner = store.mutate((draft) => {
        const u = {
          id: crypto.randomUUID(),
          email: 'owner@amanharini.internal',
          displayName: 'Owner Workspace',
          passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
          roles: ['OWNER' as const],
          status: 'ACTIVE' as const,
          createdAt: now,
          updatedAt: now,
        };
        draft.users.push(u);
        return u;
      });
    }
    const token = issueSession(owner.id);
    store.mutate(() => {
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: owner!.id,
        actorLabel: owner!.displayName,
        action: 'USER_LOGIN',
        entityType: 'USER',
        entityId: owner!.id,
        entityCode: owner!.email,
        eventPayload: { method: 'passcode' },
        correlationId: reqId(aReq),
      });
    });
    res.json({ data: { token, user: toPublicUser(owner) }, meta: meta(aReq) });
  });

  app.post('/api/v1/auth/logout', requireAuth as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    if (aReq.sessionTokenHash) {
      store.mutate((draft) => {
        draft.sessions = draft.sessions.filter((s) => s.tokenHash !== aReq.sessionTokenHash);
        if (aReq.user) {
          store.appendAudit({
            actorType: 'HUMAN',
            actorId: aReq.user.id,
            actorLabel: aReq.user.displayName,
            action: 'USER_LOGOUT',
            entityType: 'USER',
            entityId: aReq.user.id,
            entityCode: aReq.user.email,
            eventPayload: {},
            correlationId: reqId(aReq),
          });
        }
      });
    }
    res.json({ data: { ok: true }, meta: meta(aReq) });
  });

  app.get('/api/v1/auth/me', requireAuth as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    res.json({ data: { user: aReq.user }, meta: meta(aReq) });
  });

  // Service authentication middleware for n8n internal endpoints & callbacks
  function requireWebhookSecret(req: AuthedRequest, res: Response, next: NextFunction) {
    const check = verifyWebhookAuthentication({
      secret: process.env.N8N_WEBHOOK_SECRET ?? '',
      rawBody: req.rawBody ?? '',
      headerSecret: typeof req.headers['x-webhook-secret'] === 'string' ? req.headers['x-webhook-secret'] : undefined,
      signatureHeader:
        typeof req.headers['x-signature-sha256'] === 'string' ? req.headers['x-signature-sha256'] : undefined,
      timestampHeader: typeof req.headers['x-timestamp'] === 'string' ? req.headers['x-timestamp'] : undefined,
    });
    if (!check.ok) {
      sendError(req, res, 401, 'INVALID_WEBHOOK_SECRET', check.reason ?? 'Webhook secret tidak valid.');
      return;
    }
    next();
  }

  // Internal job context fetch for external n8n workflows (matches workflows/n8n/wf-02-creative-development.json)
  app.get('/api/v1/internal/jobs/:id', requireWebhookSecret as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const job = s.jobs.find((j) => j.id === req.params.id || j.jobCode === req.params.id);
    if (!job) {
      sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
      return;
    }
    const agent = s.agents.find((a) => a.agentCode === job.assignedAgentCode);
    const activeConfig = s.agentConfigs.find((c) => c.id === agent?.activeConfigId);
    const allowedKb = activeConfig?.knowledgePermissions ?? ['KB-01', 'KB-02', 'KB-03'];
    const knowledgeContext = s.knowledgeDocuments
      .filter((d) => d.status === 'APPROVED' && allowedKb.includes(d.collectionCode))
      .map((d) => {
        const ver = s.knowledgeVersions.find((v) => v.id === d.currentVersionId);
        return { code: d.collectionCode, title: d.title, summary: ver?.summary ?? '' };
      });
    res.setHeader('X-Correlation-Id', job.correlationId);
    res.json({
      data: {
        job,
        agentConfig: activeConfig ? { version: activeConfig.version, constitutionVersion: activeConfig.constitutionVersion } : null,
        knowledgeContext,
      },
      meta: meta(aReq),
    });
  });

  const recentHermesUsageByJobId = new Map<
    string,
    { promptTokens: number; completionTokens: number; totalTokens: number; estimatedCostUsd: number | 'UNKNOWN' }
  >();

  // Internal Hermes adapter execution endpoint for external n8n workflows
  app.post('/api/v1/internal/hermes/execute', requireWebhookSecret as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const jobId = String(req.body?.job_id ?? '');
    const s = store.read();
    const job = s.jobs.find((j) => j.id === jobId || j.jobCode === jobId);
    if (!job) {
      sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
      return;
    }
    const callerCorr = String(req.body?.correlation_id ?? '').trim();
    if (callerCorr && callerCorr !== job.correlationId) {
      sendError(aReq, res, 409, 'CORRELATION_ID_MISMATCH', 'Correlation ID tidak cocok dengan job.');
      return;
    }
    if (job.status === 'CANCELLED' || job.status === 'CANCEL_REQUESTED') {
      res.json({ data: { ignored: true, reason: 'JOB_CANCELLED' }, meta: meta(aReq) });
      return;
    }
    const agent = s.agents.find((a) => a.agentCode === job.assignedAgentCode);
    const activeConfig = s.agentConfigs.find((c) => c.id === agent?.activeConfigId);
    const allowedKb = activeConfig?.knowledgePermissions ?? ['KB-01', 'KB-02', 'KB-03'];
    const knowledgeContext = s.knowledgeDocuments
      .filter((d) => d.status === 'APPROVED' && allowedKb.includes(d.collectionCode))
      .map((d) => {
        const ver = s.knowledgeVersions.find((v) => v.id === d.currentVersionId);
        return { code: d.collectionCode, title: d.title, summary: ver?.summary ?? '' };
      });

    const result = await hermesAdapter.execute({
      jobId: job.id,
      jobCode: job.jobCode,
      correlationId: job.correlationId,
      agentCode: job.assignedAgentCode,
      agentConfigVersion: activeConfig?.version ?? 1,
      instructions: activeConfig?.instructions ?? 'Ikuti Konstitusi amanharini v1.0.',
      constitutionVersion: activeConfig?.constitutionVersion ?? '1.0',
      taskType: job.jobType,
      knowledgeContext,
      input: job.inputPayload,
    });
    if (result.metadata.usage) {
      recentHermesUsageByJobId.set(job.id, result.metadata.usage);
      if (recentHermesUsageByJobId.size > 200) {
        const oldestKey = recentHermesUsageByJobId.keys().next().value;
        if (oldestKey) recentHermesUsageByJobId.delete(oldestKey);
      }
    }
    res.setHeader('X-Correlation-Id', job.correlationId);
    res.json({ data: result, meta: meta(aReq) });
  });

  const scheduleTriggerSchema = z.object({
    scheduleKey: z.enum(['WF-01-DISCOVERY', 'WF-06-WEEKLY-LEARNING']),
    topic: z.string().trim().max(200).optional(),
    pillar: z
      .enum(['GOODNESS_WE_DO', 'GOODNESS_WE_RECEIVE', 'GOODNESS_WE_WITNESS', 'GOODNESS_WE_REALIZE'])
      .optional(),
  });

  // Internal scheduled trigger endpoint for n8n Cron workflows (WF-01 & AH-07)
  app.post('/api/v1/internal/schedules/trigger', requireWebhookSecret as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = scheduleTriggerSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Payload jadwal tidak valid.', parsed.error.issues);
      return;
    }

    const s = store.read();
    const initiator =
      s.users.find((u) => u.status === 'ACTIVE' && u.roles.includes('OWNER')) ??
      s.users.find((u) => u.status === 'ACTIVE');
    if (!initiator) {
      sendError(aReq, res, 409, 'NO_ACTIVE_INITIATOR', 'Belum ada akun pengguna aktif untuk menginisiasi jadwal.');
      return;
    }

    const now = new Date();
    const dateKey = now.toISOString().slice(0, 10);
    const isDiscovery = parsed.data.scheduleKey === 'WF-01-DISCOVERY';

    try {
      const { job, deduplicated } = await createAndDispatchJob({
        jobType: isDiscovery ? 'IDEA_GENERATION' : 'WEEKLY_LEARNING',
        assignedAgentCode: isDiscovery ? 'AH-05' : 'AH-07',
        idempotencyKey: `schedule:${parsed.data.scheduleKey}:${dateKey}`,
        input: isDiscovery
          ? {
              topic: parsed.data.topic ?? 'Refleksi kebaikan sederhana sehari-hari',
              pillar: parsed.data.pillar ?? 'GOODNESS_WE_WITNESS',
              scheduled: true,
            }
          : { scheduled: true },
        user: toPublicUser(initiator),
        correlationId: reqId(aReq),
      });

      if (!deduplicated) {
        store.mutate(() => {
          store.appendAudit({
            actorType: 'SYSTEM',
            actorId: 'n8n-schedule',
            actorLabel: 'n8n Schedule Trigger',
            action: 'SCHEDULED_JOB_TRIGGERED',
            entityType: 'JOB',
            entityId: job.id,
            entityCode: job.jobCode,
            eventPayload: { scheduleKey: parsed.data.scheduleKey, jobType: job.jobType },
            correlationId: reqId(aReq),
          });
        });
      }

      res.status(deduplicated ? 200 : 202).json({
        data: { job, deduplicated, scheduleKey: parsed.data.scheduleKey },
        meta: meta(aReq),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menjalankan jadwal.';
      if (msg.startsWith('QUOTA_EXCEEDED:')) {
        sendError(aReq, res, 429, 'QUOTA_EXCEEDED', msg.replace('QUOTA_EXCEEDED:', '').trim());
        return;
      }
      sendError(aReq, res, 400, 'SCHEDULE_TRIGGER_FAILED', msg);
    }
  });

  // Webhook callback from external n8n (authenticated + validated + deduplicated)
  app.post('/api/v1/webhooks/n8n/callback', requireWebhookSecret as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = n8nCallbackSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(
        aReq,
        res,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Payload callback n8n tidak valid.'
      );
      return;
    }

    const body = parsed.data;
    const snapshot = store.read();
    const job = snapshot.jobs.find((j) => j.id === body.job_id || j.jobCode === body.job_id);
    if (!job) {
      sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
      return;
    }

    const headerCorr = typeof req.headers['x-correlation-id'] === 'string' ? req.headers['x-correlation-id'].trim() : '';
    const effectiveCorr = body.correlation_id ?? headerCorr;
    if (effectiveCorr && effectiveCorr !== job.correlationId) {
      sendError(aReq, res, 409, 'CORRELATION_ID_MISMATCH', 'Correlation ID callback tidak cocok dengan job.');
      return;
    }

    if (job.status === 'CANCELLED' || job.status === 'CANCEL_REQUESTED') {
      if (job.status === 'CANCEL_REQUESTED') {
        store.mutate((draft) => {
          const target = draft.jobs.find((x) => x.id === job.id);
          if (target) {
            target.status = 'CANCELLED';
            target.updatedAt = new Date().toISOString();
          }
        });
      }
      res.json({
        data: { accepted: false, duplicate: false, ignored: true, reason: 'STALE_RESULT_ON_CANCELLED_JOB' },
        meta: meta(aReq),
      });
      return;
    }

    const headerIdempotency =
      typeof req.headers['x-idempotency-key'] === 'string' ? req.headers['x-idempotency-key'].trim() : '';
    const callbackId =
      body.callback_id ??
      body.idempotency_key ??
      headerIdempotency ??
      `${job.id}:${body.execution_id ?? 'no-exec'}:${body.status}:${sha256(JSON.stringify(body.output ?? {})).slice(0, 16)}`;

    const existingCallback = snapshot.processedCallbacks.find((c) => c.callbackId === callbackId);
    if (existingCallback) {
      store.mutate((draft) => {
        draft.jobEvents.push({
          id: crypto.randomUUID(),
          jobId: job.id,
          eventType: 'CALLBACK_DUPLICATE_IGNORED',
          actorType: 'SYSTEM',
          actorId: 'n8n-callback',
          actorLabel: 'n8n Callback Guard',
          payload: { callbackId, correlationId: job.correlationId },
          occurredAt: new Date().toISOString(),
        });
      });
      res.json({
        data: { accepted: true, duplicate: true, ignored: true, reason: 'DUPLICATE_CALLBACK', callback_id: callbackId },
        meta: meta(aReq),
      });
      return;
    }

    const hasRunningRun = snapshot.workflowRuns.some((r) => r.jobId === job.id && r.status === 'RUNNING');
    const isTerminalJob = job.status === 'COMPLETED' || job.status === 'FAILED';
    if (isTerminalJob && !hasRunningRun) {
      store.mutate((draft) => {
        draft.jobEvents.push({
          id: crypto.randomUUID(),
          jobId: job.id,
          eventType: 'CALLBACK_DUPLICATE_IGNORED',
          actorType: 'SYSTEM',
          actorId: 'n8n-callback',
          actorLabel: 'n8n Callback Guard',
          payload: { callbackId, reason: 'JOB_ALREADY_TERMINAL', currentStatus: job.status },
          occurredAt: new Date().toISOString(),
        });
      });
      res.json({
        data: { accepted: true, duplicate: true, ignored: true, reason: 'JOB_ALREADY_TERMINAL', status: job.status },
        meta: meta(aReq),
      });
      return;
    }

    const completedAt = new Date().toISOString();
    const durationMs = body.duration_ms ?? 0;
    let finalStatus: 'COMPLETED' | 'FAILED' = body.status;
    let validatedOutput: Record<string, unknown> = body.output ?? {};
    let errorInfo: { code: string; message: string } | undefined =
      body.status === 'FAILED'
        ? { code: body.error_code ?? 'N8N_CALLBACK_FAILED', message: body.error_message ?? 'Eksekusi workflow n8n gagal.' }
        : undefined;

    if (finalStatus === 'COMPLETED') {
      const check = validateAgentOutputForJobType(job.jobType, body.output ?? {});
      if (!check.ok) {
        finalStatus = 'FAILED';
        validatedOutput = {};
        errorInfo = { code: 'OUTPUT_VALIDATION_FAILED', message: check.error };
      } else {
        validatedOutput = check.data;
      }
    }

    store.mutate((draft) => {
      draft.processedCallbacks.unshift({
        callbackId,
        jobId: job.id,
        jobCode: job.jobCode,
        executionId: body.execution_id ?? null,
        correlationId: job.correlationId,
        status: finalStatus,
        receivedAt: completedAt,
      });
      if (draft.processedCallbacks.length > 500) {
        draft.processedCallbacks.length = 500;
      }

      const run =
        draft.workflowRuns.find((r) => body.execution_id && r.executionCode === body.execution_id) ??
        draft.workflowRuns.find((r) => r.jobId === job.id && r.status === 'RUNNING');
      if (run) {
        run.status = finalStatus;
        run.completedAt = completedAt;
        run.durationMs = durationMs || Math.max(Date.now() - Date.parse(run.startedAt), 1);
        run.errorMessage = finalStatus === 'FAILED' ? errorInfo?.message ?? 'Workflow n8n gagal.' : null;
        run.steps.push({
          name: 'Validasi & callback hasil dari n8n',
          status: finalStatus,
          durationMs: 10,
          note: errorInfo?.code ?? 'Schema valid',
        });
      }

      const att =
        draft.jobAttempts.find((a) => body.execution_id && a.workflowExecutionId === body.execution_id) ??
        draft.jobAttempts.find((a) => a.jobId === job.id && a.status === 'RUNNING');
      if (att) {
        att.completedAt = completedAt;
        att.status = finalStatus;
        att.errorCode = errorInfo?.code ?? null;
        att.errorDetails = errorInfo ? { message: errorInfo.message } : null;
      }
    });

    const callbackUsage = body.usage
      ? {
          promptTokens: body.usage.promptTokens,
          completionTokens: body.usage.completionTokens,
          totalTokens: body.usage.totalTokens,
          estimatedCostUsd:
            body.usage.estimatedCostUsd ??
            estimateTokenCostUsd(body.model, body.usage.promptTokens, body.usage.completionTokens),
        }
      : recentHermesUsageByJobId.get(job.id);
    recentHermesUsageByJobId.delete(job.id);

    handleJobCompletion(
      job,
      {
        jobId: job.id,
        correlationId: job.correlationId,
        agentCode: body.agent_code ?? job.assignedAgentCode,
        status: finalStatus,
        mode: 'LIVE',
        output: validatedOutput,
        metadata: {
          constitutionVersion: body.constitution_version ?? '1.0',
          agentConfigVersion: body.agent_config_version ?? 1,
          runtime: 'HERMES',
          ...(callbackUsage ? { usage: callbackUsage } : {}),
          model: body.model ?? 'hermes-agent',
          durationMs,
          attempts: 1,
          validated: finalStatus === 'COMPLETED',
        },
        ...(errorInfo ? { error: errorInfo } : {}),
      },
      {
        id: 'system-n8n',
        email: 'system@n8n.internal',
        displayName: 'n8n Callback',
        roles: [],
        permissions: [],
        status: 'ACTIVE',
        createdAt: completedAt,
      }
    );

    res.setHeader('X-Correlation-Id', job.correlationId);
    if (errorInfo?.code === 'OUTPUT_VALIDATION_FAILED') {
      sendError(aReq, res, 422, 'OUTPUT_VALIDATION_FAILED', errorInfo.message, {
        job_id: job.id,
        job_code: job.jobCode,
        callback_id: callbackId,
      });
      return;
    }

    res.json({
      data: {
        accepted: true,
        duplicate: false,
        callback_id: callbackId,
        job_id: job.id,
        job_code: job.jobCode,
        correlation_id: job.correlationId,
        status: finalStatus,
      },
      meta: meta(aReq),
    });
  });

  // Protected API routes
  const api = express.Router();
  api.use(requireAuth as express.RequestHandler);

  // Server-Sent Events (SSE) stream for real-time job, content, and notification updates
  api.get('/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() })}\n\n`);

    const unsubscribe = onWorkforceEvent((ev) => {
      if (res.writableEnded) return;
      res.write(`event: ${ev.type}\ndata: ${JSON.stringify(ev)}\n\n`);
    });

    const keepalive = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 25_000);

    req.on('close', () => {
      clearInterval(keepalive);
      unsubscribe();
    });
  });

  // Command Center overview (strictly derived from persisted state)
  api.get('/dashboard', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const activeAgents = s.agents.filter((a) => a.status === 'ACTIVE').length;
    const totalAgents = s.agents.length;
    const queuedJobs = s.jobs.filter((j) => j.status === 'QUEUED').length;
    const runningJobs = s.jobs.filter((j) => j.status === 'RUNNING').length;
    const completedJobs = s.jobs.filter((j) => j.status === 'COMPLETED').length;
    const failedJobs = s.jobs.filter((j) => j.status === 'FAILED').length;
    const pendingApprovals = s.approvals.filter((a) => a.status === 'PENDING');

    const pipelineByStatus: Record<string, number> = {};
    const pipelineByPillar: Record<string, number> = {
      GOODNESS_WE_DO: 0,
      GOODNESS_WE_RECEIVE: 0,
      GOODNESS_WE_WITNESS: 0,
      GOODNESS_WE_REALIZE: 0,
    };
    for (const c of s.contents) {
      pipelineByStatus[c.status] = (pipelineByStatus[c.status] ?? 0) + 1;
      pipelineByPillar[c.pillar] = (pipelineByPillar[c.pillar] ?? 0) + 1;
    }

    const notifications: Array<{
      id: string;
      level: 'info' | 'warning' | 'success' | 'error';
      title: string;
      message?: string;
      targetView: string;
      persistent?: boolean;
      read?: boolean;
    }> = [];
    if (pendingApprovals.length > 0) {
      notifications.push({
        id: 'notif-approvals',
        level: 'warning',
        title: `${pendingApprovals.length} permintaan persetujuan menunggu tinjauan manusia.`,
        targetView: 'approvals',
      });
    }
    if (failedJobs > 0) {
      notifications.push({
        id: 'notif-failed',
        level: 'warning',
        title: `${failedJobs} pekerjaan memerlukan pemeriksaan ulang.`,
        targetView: 'workflows',
      });
    }
    for (const n of s.notifications.filter((x) => !x.read).slice(0, 6)) {
      notifications.push({
        id: n.id,
        level: n.level,
        title: n.title,
        message: n.message,
        targetView: n.targetView,
        persistent: true,
        read: n.read,
      });
    }

    res.json({
      data: {
        overview: {
          activeAgents,
          totalAgents,
          queuedJobs,
          runningJobs,
          completedJobs,
          failedJobs,
          pendingApprovalsCount: pendingApprovals.length,
          totalContents: s.contents.length,
          activeCampaigns: s.campaigns.filter((c) => c.status === 'ACTIVE' || c.status === 'IN_PRODUCTION').length,
        },
        pipelineByStatus,
        pipelineByPillar,
        recentJobs: s.jobs.slice(0, 6),
        pendingApprovals: pendingApprovals.slice(0, 5),
        recentActivities: s.auditLogs.slice(0, 12),
        workforce: s.agents,
        notifications,
        integrations: {
          postgres: store.getStatus(),
          hermes: hermesAdapter.getStatus(),
          n8n: n8nAdapter.getStatus(),
          storage: storageAdapter.getStatus(),
        },
      },
      meta: meta(aReq),
    });
  });

  // Agents
  api.get('/agents', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const list = s.agents.map((a) => {
      const cfg = s.agentConfigs.find((c) => c.id === a.activeConfigId);
      const jobs = s.jobs.filter((j) => j.assignedAgentCode === a.agentCode);
      return { ...a, activeConfig: cfg ?? null, jobCount: jobs.length };
    });
    res.json({ data: { agents: list }, meta: meta(aReq) });
  });

  api.get('/agents/:id', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const agent = s.agents.find((a) => a.id === req.params.id || a.agentCode === req.params.id);
    if (!agent) return sendError(aReq, res, 404, 'AGENT_NOT_FOUND', 'Agent tidak ditemukan.');
    const configs = s.agentConfigs
      .filter((c) => c.agentId === agent.id)
      .sort((a, b) => b.version - a.version);
    const jobs = s.jobs.filter((j) => j.assignedAgentCode === agent.agentCode).slice(0, 20);
    res.json({ data: { agent, configs, jobs }, meta: meta(aReq) });
  });

  api.post('/agents/:id/configs', requirePerm('agent:configure') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = proposeAgentConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Konfigurasi tidak valid.');
    }
    const agent = store.read().agents.find((a) => a.id === req.params.id || a.agentCode === req.params.id);
    if (!agent) return sendError(aReq, res, 404, 'AGENT_NOT_FOUND', 'Agent tidak ditemukan.');

    const now = new Date().toISOString();
    const result = store.mutate((draft) => {
      const versions = draft.agentConfigs.filter((c) => c.agentId === agent.id);
      const nextVersion = versions.reduce((m, v) => Math.max(m, v.version), 0) + 1;
      const cfg = {
        id: crypto.randomUUID(),
        agentId: agent.id,
        version: nextVersion,
        instructions: parsed.data.instructions,
        knowledgePermissions: parsed.data.knowledgePermissions,
        toolPermissions: parsed.data.toolPermissions,
        executionSettings: {
          maxRevisions: parsed.data.maxRevisions,
          timeoutMs: parsed.data.timeoutMs,
          temperatureNote: 'Diperbarui melalui usulan konfigurasi',
        },
        constitutionVersion: '1.0',
        status: 'PROPOSED' as const,
        approvedBy: null,
        createdBy: aReq.user!.displayName,
        createdAt: now,
      };
      draft.agentConfigs.push(cfg);
      const approvalCode = store.nextCode('APR', 'approval');
      const appr = {
        id: crypto.randomUUID(),
        approvalCode,
        approvalType: 'GOVERNANCE' as ApprovalType,
        targetType: 'AGENT_CONFIG' as const,
        targetId: agent.id,
        targetCode: `${agent.agentCode}-v${nextVersion}`,
        targetTitle: `Konfigurasi ${agent.agentCode} ${agent.name} v${nextVersion}`,
        targetVersion: nextVersion,
        targetHash: sha256(parsed.data.instructions),
        status: 'PENDING' as const,
        decision: null,
        requestedBy: aReq.user!.id,
        requestedByLabel: aReq.user!.displayName,
        approvedBy: null,
        approvedByLabel: null,
        decidedAt: null,
        comments: null,
        invalidatedAt: null,
        invalidatedReason: null,
        createdAt: now,
      };
      draft.approvals.unshift(appr);
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'AGENT_CONFIG_PROPOSED',
        entityType: 'AGENT',
        entityId: agent.id,
        entityCode: agent.agentCode,
        eventPayload: { version: nextVersion, approvalCode, tools: parsed.data.toolPermissions },
        correlationId: reqId(aReq),
      });
      return { config: cfg, approval: appr };
    });

    res.status(201).json({ data: result, meta: meta(aReq) });
  });

  api.post('/agents/:id/status', requirePerm('agent:configure') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const status = String(req.body?.status ?? '');
    if (!['ACTIVE', 'INACTIVE', 'DISABLED'].includes(status)) {
      return sendError(aReq, res, 400, 'INVALID_STATUS', 'Status agent tidak valid.');
    }
    const updated = store.mutate((draft) => {
      const a = draft.agents.find((x) => x.id === req.params.id || x.agentCode === req.params.id);
      if (!a) return null;
      const prev = a.status;
      a.status = status as typeof a.status;
      a.updatedAt = new Date().toISOString();
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'AGENT_STATUS_CHANGED',
        entityType: 'AGENT',
        entityId: a.id,
        entityCode: a.agentCode,
        eventPayload: { from: prev, to: status },
        correlationId: reqId(aReq),
      });
      return a;
    });
    if (!updated) return sendError(aReq, res, 404, 'AGENT_NOT_FOUND', 'Agent tidak ditemukan.');
    res.json({ data: { agent: updated }, meta: meta(aReq) });
  });

  // Jobs
  api.get('/jobs', (req, res) => {
    const aReq = req as AuthedRequest;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const agentFilter = typeof req.query.agent === 'string' ? req.query.agent : '';
    let jobs = store.read().jobs;
    if (statusFilter) jobs = jobs.filter((j) => j.status === statusFilter);
    if (agentFilter) jobs = jobs.filter((j) => j.assignedAgentCode === agentFilter);
    res.json({ data: { jobs }, meta: meta(aReq) });
  });

  api.get('/jobs/:id', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const job = s.jobs.find((j) => j.id === req.params.id || j.jobCode === req.params.id);
    if (!job) return sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
    const attempts = s.jobAttempts.filter((a) => a.jobId === job.id);
    const events = s.jobEvents.filter((e) => e.jobId === job.id);
    const runs = s.workflowRuns.filter((r) => r.jobId === job.id);
    res.json({ data: { job, attempts, events, runs }, meta: meta(aReq) });
  });

  api.post('/jobs', requirePerm('workforce:direct') as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createJobSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Kontrak job tidak valid.');
    }
    const headerIdem = req.headers['idempotency-key'];
    const idempotencyKey =
      parsed.data.idempotencyKey ?? (typeof headerIdem === 'string' && headerIdem.trim() ? headerIdem.trim() : undefined);

    try {
      const { job, deduplicated } = await createAndDispatchJob({
        jobType: parsed.data.jobType,
        assignedAgentCode: parsed.data.assignedAgentCode,
        relatedContentId: parsed.data.relatedContentId,
        conversationId: parsed.data.conversationId,
        priority: parsed.data.priority,
        input: parsed.data.input,
        idempotencyKey,
        user: aReq.user!,
        correlationId: reqId(aReq),
      });
      res.status(deduplicated ? 200 : 202).json({ data: { job, deduplicated }, meta: meta(aReq) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat job.';
      if (msg.startsWith('QUOTA_EXCEEDED:')) {
        sendError(aReq, res, 429, 'QUOTA_EXCEEDED', msg.replace('QUOTA_EXCEEDED:', '').trim());
        return;
      }
      sendError(aReq, res, 400, 'JOB_CREATION_FAILED', msg);
    }
  });

  api.get('/jobs/:id/events', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const job = s.jobs.find((j) => j.id === req.params.id || j.jobCode === req.params.id);
    if (!job) return sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
    const events = s.jobEvents.filter((e) => e.jobId === job.id);
    res.json({ data: { jobId: job.id, jobCode: job.jobCode, events }, meta: meta(aReq) });
  });

  api.post('/jobs/:id/retry', requirePerm('workforce:direct') as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const MAX_JOB_ATTEMPTS = 3;
    const s = store.read();
    const job = s.jobs.find((j) => j.id === req.params.id || j.jobCode === req.params.id);
    if (!job) return sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
    if (job.status !== 'FAILED') {
      return sendError(aReq, res, 409, 'INVALID_TRANSITION', 'Hanya job berstatus FAILED yang dapat diulang.');
    }
    const attemptsCount = s.jobAttempts.filter((a) => a.jobId === job.id).length;
    if (attemptsCount >= MAX_JOB_ATTEMPTS) {
      return sendError(
        aReq,
        res,
        409,
        'RETRY_LIMIT_EXCEEDED',
        `Batas maksimum percobaan ulang (${MAX_JOB_ATTEMPTS}) untuk job ini telah tercapai.`
      );
    }
    store.mutate((draft) => {
      const j = draft.jobs.find((x) => x.id === job.id);
      if (j) {
        j.status = 'QUEUED';
        j.updatedAt = new Date().toISOString();
      }
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'JOB_RETRY_REQUESTED',
        entityType: 'JOB',
        entityId: job.id,
        entityCode: job.jobCode,
        eventPayload: { previousAttempts: attemptsCount, maxAttempts: MAX_JOB_ATTEMPTS },
        correlationId: reqId(aReq),
      });
    });
    await n8nAdapter.dispatchJob(job.id, (j, r) => handleJobCompletion(j, r, aReq.user!));
    const latest = store.read().jobs.find((j) => j.id === job.id);
    res.json({ data: { job: latest }, meta: meta(aReq) });
  });

  api.post('/jobs/:id/cancel', requirePerm('workforce:direct') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const updated = store.mutate((draft) => {
      const j = draft.jobs.find((x) => x.id === req.params.id || x.jobCode === req.params.id);
      if (!j) return null;
      if (j.status === 'COMPLETED' || j.status === 'CANCELLED') return 'INVALID';
      const nextStatus = j.status === 'RUNNING' ? 'CANCEL_REQUESTED' : 'CANCELLED';
      j.status = nextStatus;
      j.updatedAt = new Date().toISOString();
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: nextStatus === 'CANCEL_REQUESTED' ? 'JOB_CANCEL_REQUESTED' : 'JOB_CANCELLED',
        entityType: 'JOB',
        entityId: j.id,
        entityCode: j.jobCode,
        eventPayload: { previousStatus: j.status, nextStatus },
        correlationId: reqId(aReq),
      });
      return j;
    });
    if (!updated) return sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
    if (updated === 'INVALID') return sendError(aReq, res, 409, 'INVALID_TRANSITION', 'Job tidak dapat dibatalkan pada status ini.');
    res.json({ data: { job: updated }, meta: meta(aReq) });
  });

  api.post('/jobs/:id/transition', requirePerm('workforce:direct') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const targetStatus = req.body?.status;
    if (!['WAITING_INPUT', 'WAITING_APPROVAL', 'QUEUED', 'CANCELLED'].includes(targetStatus)) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', 'Status transisi job tidak valid.');
    }
    const updated = store.mutate((draft) => {
      const j = draft.jobs.find((x) => x.id === req.params.id || x.jobCode === req.params.id);
      if (!j) return null;
      if (j.status === 'COMPLETED' || j.status === 'CANCELLED') return 'INVALID';
      const prev = j.status;
      j.status = targetStatus;
      j.updatedAt = new Date().toISOString();
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'JOB_STATUS_TRANSITIONED',
        entityType: 'JOB',
        entityId: j.id,
        entityCode: j.jobCode,
        eventPayload: { from: prev, to: targetStatus },
        correlationId: reqId(aReq),
      });
      return j;
    });
    if (!updated) return sendError(aReq, res, 404, 'JOB_NOT_FOUND', 'Job tidak ditemukan.');
    if (updated === 'INVALID') return sendError(aReq, res, 409, 'INVALID_TRANSITION', 'Job terminal tidak dapat ditransisikan.');
    res.json({ data: { job: updated }, meta: meta(aReq) });
  });

  // Contents (Creative Workspace)
  api.get('/contents', (req, res) => {
    const aReq = req as AuthedRequest;
    const pillar = typeof req.query.pillar === 'string' ? req.query.pillar : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const series = typeof req.query.series === 'string' ? req.query.series : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const s = store.read();
    let list = s.contents;
    if (pillar) list = list.filter((c) => c.pillar === pillar);
    if (status) list = list.filter((c) => c.status === status);
    if (series) list = list.filter((c) => c.series === series);
    if (q) list = list.filter((c) => c.title.toLowerCase().includes(q) || c.contentCode.toLowerCase().includes(q));
    const enriched = list.map((c) => {
      const latestReview = s.constitutionalReviews.find((r) => r.contentId === c.id) ?? null;
      return { ...c, latestReview };
    });
    res.json({ data: { contents: enriched }, meta: meta(aReq) });
  });

  api.post('/contents', requirePerm('content:write') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createContentSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Data konten tidak valid.');
    }
    const item = createContentItemRecord({
      title: parsed.data.title,
      pillar: parsed.data.pillar,
      theme: parsed.data.theme ?? null,
      series: parsed.data.series,
      format: parsed.data.format,
      campaignId: parsed.data.campaignId ?? null,
      sourceNote: parsed.data.sourceNote,
      initialScript: parsed.data.initialScript,
      initialCaption: parsed.data.initialCaption,
      user: aReq.user!,
      correlationId: reqId(aReq),
    });
    res.status(201).json({ data: { content: item }, meta: meta(aReq) });
  });

  api.post('/contents/pilot-init', requirePerm('content:write') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const result = initializePilotContents(aReq.user!, reqId(aReq));
    res.status(201).json({ data: result, meta: meta(aReq) });
  });

  api.get('/contents/:id', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const content = s.contents.find((c) => c.id === req.params.id || c.contentCode === req.params.id);
    if (!content) return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');
    const versions = s.contentVersions
      .filter((v) => v.contentId === content.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    const reviews = s.constitutionalReviews
      .filter((r) => r.contentId === content.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const approvals = s.approvals.filter((a) => a.targetType === 'CONTENT' && a.targetId === content.id);
    const jobs = s.jobs.filter((j) => j.relatedContentId === content.id);
    const assets = (s.assets ?? []).filter((a) => a.contentId === content.id);
    const activity = s.auditLogs.filter((l) => l.entityId === content.id || l.entityCode === content.contentCode);
    res.json({ data: { content, versions, reviews, approvals, jobs, assets, activity }, meta: meta(aReq) });
  });

  api.post('/contents/:id/assets', requirePerm('content:write') as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = uploadAssetSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Payload aset tidak valid.');
    }

    const s = store.read();
    const content = s.contents.find((c) => c.id === req.params.id || c.contentCode === req.params.id);
    if (!content) return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');

    const cleanBase64 = parsed.data.contentBase64.replace(/^data:[^;]+;base64,/, '').trim();
    const buffer = Buffer.from(cleanBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      return sendError(aReq, res, 400, 'INVALID_FILE_SIZE', 'Ukuran file aset harus antara 1 byte hingga 5 MB.');
    }

    const inferredType: ContentAsset['assetType'] =
      parsed.data.assetType ??
      (parsed.data.mimeType.startsWith('image/')
        ? 'IMAGE'
        : parsed.data.mimeType.startsWith('audio/')
          ? 'AUDIO'
          : parsed.data.mimeType.startsWith('video/')
            ? 'VIDEO'
            : 'DOCUMENT');

    const safeFileName = path.basename(parsed.data.fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
    const targetVersion = parsed.data.versionNumber ?? content.currentVersionNumber;
    const assetId = crypto.randomUUID();
    const storageKey = `contents/${content.contentCode}/v${targetVersion}/${assetId}-${safeFileName}`;
    const sha256Hash = crypto.createHash('sha256').update(buffer).digest('hex');
    const isLive = storageAdapter.isLiveConfigured();

    if (isLive) {
      try {
        await storageAdapter.uploadObject({
          key: storageKey,
          body: buffer,
          contentType: parsed.data.mimeType,
        });
      } catch (err) {
        return sendError(
          aReq,
          res,
          502,
          'S3_UPLOAD_FAILED',
          err instanceof Error ? err.message : 'Gagal mengunggah aset ke Object Storage S3.'
        );
      }
    }

    const now = new Date().toISOString();
    const record: ContentAsset = {
      id: assetId,
      contentId: content.id,
      contentVersion: targetVersion,
      fileName: safeFileName,
      assetType: inferredType,
      storageKey,
      mimeType: parsed.data.mimeType,
      sizeBytes: buffer.length,
      sha256Hash,
      storageMode: isLive ? 'LIVE' : 'SIMULATED_DEV',
      createdBy: aReq.user!.id,
      createdByLabel: aReq.user!.displayName,
      createdAt: now,
    };

    store.mutate((draft) => {
      draft.assets.unshift(record);
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'ASSET_UPLOADED',
        entityType: 'CONTENT',
        entityId: content.id,
        entityCode: content.contentCode,
        eventPayload: {
          assetId: record.id,
          fileName: record.fileName,
          mimeType: record.mimeType,
          sizeBytes: record.sizeBytes,
          storageMode: record.storageMode,
        },
        correlationId: reqId(aReq),
      });
    });

    res.status(201).json({ data: { asset: record }, meta: meta(aReq) });
  });

  api.get('/assets/:assetId/download', requirePerm('content:read') as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const asset = (store.read().assets ?? []).find((a) => a.id === req.params.assetId);
    if (!asset) return sendError(aReq, res, 404, 'ASSET_NOT_FOUND', 'Aset tidak ditemukan.');
    if (asset.storageMode !== 'LIVE' || !storageAdapter.isLiveConfigured()) {
      return sendError(
        aReq,
        res,
        409,
        'ASSET_SIMULATED_DEV',
        'Aset ini disimpan dalam mode SIMULATED_DEV tanpa binary S3 eksternal.'
      );
    }
    try {
      const bytes = await storageAdapter.getObjectBytes(asset.storageKey);
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Content-Disposition', `inline; filename="${asset.fileName}"`);
      res.send(Buffer.from(bytes));
    } catch (err) {
      return sendError(
        aReq,
        res,
        502,
        'S3_DOWNLOAD_FAILED',
        err instanceof Error ? err.message : 'Gagal mengunduh aset dari Object Storage S3.'
      );
    }
  });

  api.post('/contents/:id/versions', requirePerm('content:write') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createContentVersionSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Versi konten tidak valid.');
    }
    const content = store.read().contents.find((c) => c.id === req.params.id || c.contentCode === req.params.id);
    if (!content) return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');

    const now = new Date().toISOString();
    const hash = sha256(`${parsed.data.title}\n${parsed.data.script}\n${parsed.data.caption}`);
    const saved = store.mutate((draft) => {
      const c = draft.contents.find((x) => x.id === content.id)!;
      const prevVer = draft.contentVersions.find((v) => v.id === c.currentVersionId);
      const nextNum = c.currentVersionNumber + 1;
      const verId = crypto.randomUUID();
      const ver = {
        id: verId,
        contentId: c.id,
        versionNumber: nextNum,
        title: parsed.data.title,
        script: parsed.data.script,
        caption: parsed.data.caption,
        researchBrief: parsed.data.researchBrief ?? prevVer?.researchBrief ?? '',
        creativeNotes: parsed.data.creativeNotes ?? prevVer?.creativeNotes ?? [],
        sourceReferences: parsed.data.sourceReferences ?? prevVer?.sourceReferences ?? ['KB-01 Product Constitution v1.0'],
        constitutionVersion: '1.0',
        contentHash: hash,
        createdByAgent: null,
        createdByUser: aReq.user!.id,
        createdByLabel: aReq.user!.displayName,
        createdAt: now,
      };
      draft.contentVersions.push(ver);
      c.currentVersionNumber = nextNum;
      c.currentVersionId = verId;
      c.title = parsed.data.title;
      c.status = 'DRAFT';
      c.approvalStatus = 'NONE';
      c.updatedAt = now;
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'CONTENT_VERSION_SAVED',
        entityType: 'CONTENT',
        entityId: c.id,
        entityCode: c.contentCode,
        eventPayload: { versionNumber: nextNum, hash },
        correlationId: reqId(aReq),
      });
      return { content: c, version: ver };
    });

    invalidateApprovalsForContent(
      content.id,
      `Perubahan naskah disimpan sebagai versi v${saved.version.versionNumber}. Persetujuan versi lama dibatalkan otomatis.`,
      aReq.user!,
      reqId(aReq)
    );

    res.status(201).json({ data: saved, meta: meta(aReq) });
  });

  api.post('/contents/:id/submit-approval', requirePerm('content:write') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const approvalType = (['EDITORIAL', 'PRODUCTION', 'PUBLICATION'].includes(req.body?.approvalType)
      ? req.body.approvalType
      : 'EDITORIAL') as ApprovalType;

    const s = store.read();
    const content = s.contents.find((c) => c.id === req.params.id || c.contentCode === req.params.id);
    if (!content) return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');
    const ver = s.contentVersions.find((v) => v.id === content.currentVersionId);
    if (!ver || !ver.script.trim()) {
      return sendError(aReq, res, 400, 'EMPTY_DRAFT', 'Draft naskah masih kosong. Buat atau simpan naskah terlebih dahulu.');
    }

    const latestVersionReview = s.constitutionalReviews.find(
      (r) => r.contentId === content.id && r.contentVersion === ver.versionNumber
    );
    const hasCriticalConstitutionalFailure = Boolean(
      latestVersionReview &&
        (latestVersionReview.decision === 'REJECT' ||
          latestVersionReview.issues.some((issue) => issue.severity === 'HIGH'))
    );
    if (hasCriticalConstitutionalFailure) {
      return sendError(
        aReq,
        res,
        409,
        'CONSTITUTIONAL_BLOCK',
        `Pengajuan persetujuan ditolak: versi v${ver.versionNumber} gagal evaluasi konstitusi AH-01 (${latestVersionReview?.decision}) dengan temuan kritis. Revisi naskah terlebih dahulu.`
      );
    }

    if (approvalType === 'PUBLICATION' && content.status !== 'APPROVED' && content.status !== 'FINAL_REVIEW') {
      return sendError(
        aReq,
        res,
        409,
        'EDITORIAL_APPROVAL_REQUIRED',
        'Persetujuan editorial manusia wajib selesai sebelum mengajukan izin publikasi.'
      );
    }

    const duplicatePending = s.approvals.find(
      (a) =>
        a.targetType === 'CONTENT' &&
        a.targetId === content.id &&
        a.approvalType === approvalType &&
        a.targetVersion === ver.versionNumber &&
        a.targetHash === ver.contentHash &&
        a.status === 'PENDING'
    );
    if (duplicatePending) {
      return sendError(
        aReq,
        res,
        409,
        'DUPLICATE_PENDING_APPROVAL',
        `Pengajuan persetujuan ${duplicatePending.approvalCode} untuk versi v${ver.versionNumber} masih menunggu keputusan.`
      );
    }

    const now = new Date().toISOString();
    const created = store.mutate((draft) => {
      const c = draft.contents.find((x) => x.id === content.id)!;
      const approvalCode = store.nextCode('APR', 'approval');
      const appr = {
        id: crypto.randomUUID(),
        approvalCode,
        approvalType,
        targetType: 'CONTENT' as const,
        targetId: c.id,
        targetCode: c.contentCode,
        targetTitle: c.title,
        targetVersion: ver.versionNumber,
        targetHash: ver.contentHash,
        status: 'PENDING' as const,
        decision: null,
        requestedBy: aReq.user!.id,
        requestedByLabel: aReq.user!.displayName,
        approvedBy: null,
        approvedByLabel: null,
        decidedAt: null,
        comments: null,
        invalidatedAt: null,
        invalidatedReason: null,
        createdAt: now,
      };
      draft.approvals.unshift(appr);
      c.status = (approvalType === 'PUBLICATION' ? 'FINAL_REVIEW' : 'HUMAN_REVIEW') as ContentStatus;
      c.approvalStatus = 'PENDING';
      c.updatedAt = now;
      draft.notifications.unshift({
        id: crypto.randomUUID(),
        level: 'info',
        title: `Permintaan persetujuan ${approvalType} menunggu keputusan (${approvalCode}).`,
        message: `${aReq.user!.displayName} mengajukan "${c.title}" versi v${ver.versionNumber} untuk ditinjau manusia.`,
        jobId: null,
        jobCode: null,
        correlationId: reqId(aReq),
        targetView: 'approvals',
        read: false,
        createdAt: now,
      });
      if (draft.notifications.length > 100) {
        draft.notifications.length = 100;
      }
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'APPROVAL_REQUESTED',
        entityType: 'APPROVAL',
        entityId: appr.id,
        entityCode: appr.approvalCode,
        eventPayload: { approvalType, contentCode: c.contentCode, version: ver.versionNumber, hash: ver.contentHash },
        correlationId: reqId(aReq),
      });
      return appr;
    });

    res.status(201).json({ data: { approval: created }, meta: meta(aReq) });
  });

  // Guard: direct publish route always enforces valid PUBLICATION approval + MVP manual-only policy
  api.post('/contents/:id/publish', requirePerm('approval:publication') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const content = s.contents.find((c) => c.id === req.params.id || c.contentCode === req.params.id);
    if (!content) return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');
    const ver = s.contentVersions.find((v) => v.id === content.currentVersionId);
    const validPubApproval = s.approvals.find(
      (a) =>
        a.targetType === 'CONTENT' &&
        a.targetId === content.id &&
        a.approvalType === 'PUBLICATION' &&
        a.status === 'APPROVED' &&
        a.targetVersion === ver?.versionNumber &&
        a.targetHash === ver?.contentHash &&
        !a.invalidatedAt
    );
    if (!validPubApproval) {
      return sendError(
        aReq,
        res,
        403,
        'APPROVAL_REQUIRED',
        'Publikasi diblokir: persetujuan PUBLICATION manusia yang valid untuk versi dan hash naskah saat ini belum tercatat.'
      );
    }
    return sendError(
      aReq,
      res,
      409,
      'MVP_MANUAL_PUBLISHING_ONLY',
      'Pada MVP v1.0, publikasi otomatis dinonaktifkan. Persetujuan tervalidasi; silakan publikasikan secara manual.'
    );
  });

  // Export Publishing Handoff Kit (Markdown or JSON) for approved/production content
  api.get('/contents/:id/handoff-kit', requirePerm('content:read') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const content = s.contents.find((c) => c.id === req.params.id || c.contentCode === req.params.id);
    if (!content) return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');

    const ver = s.contentVersions.find((v) => v.id === content.currentVersionId) ?? null;
    const isEligibleStatus = ['APPROVED', 'PRODUCTION', 'FINAL_REVIEW', 'PUBLISHED'].includes(content.status);
    const validApprovals = s.approvals.filter(
      (a) =>
        a.targetType === 'CONTENT' &&
        a.targetId === content.id &&
        a.status === 'APPROVED' &&
        a.targetVersion === ver?.versionNumber &&
        a.targetHash === ver?.contentHash &&
        !a.invalidatedAt
    );

    if (!isEligibleStatus && validApprovals.length === 0) {
      return sendError(
        aReq,
        res,
        409,
        'HANDOFF_NOT_READY',
        'Paket siap terbit hanya tersedia setelah naskah disetujui secara editorial oleh manusia.'
      );
    }

    const latestReview =
      s.constitutionalReviews
        .filter((r) => r.contentId === content.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
    const assets = s.assets.filter((a) => a.contentId === content.id);
    const versionNum = ver?.versionNumber ?? 1;

    const mdLines: string[] = [
      `# Publishing Handoff Kit — ${content.contentCode}`,
      ``,
      `**Judul:** ${content.title}`,
      `**Pilar:** ${content.pillar}`,
      `**Serial:** ${content.series}`,
      `**Format:** ${content.format}`,
      `**Tema:** ${content.theme ?? '—'}`,
      `**Status:** ${content.status} (Approval: ${content.approvalStatus})`,
      `**Versi Naskah:** v${versionNum} (\`${ver?.contentHash ?? '—'}\`)`,
      `**Diekspor Pada:** ${new Date().toISOString()}`,
      `**Diekspor Oleh:** ${aReq.user?.displayName ?? 'Pengguna'}`,
      ``,
      `---`,
      ``,
      `## 1. Naskah Final (v${versionNum})`,
      ``,
      ver?.script?.trim() || '_Naskah kosong._',
      ``,
      ...(ver?.caption?.trim() ? [`**Caption:**`, ``, ver.caption.trim(), ``] : []),
    ];

    if (ver?.researchBrief?.trim()) {
      mdLines.push(`## 2. Ringkasan Riset (AH-02)`, ``, ver.researchBrief.trim(), ``);
    }

    if (content.productionBrief) {
      mdLines.push(
        `## 3. Rencana Produksi (AH-06)`,
        ``,
        `**Konsep Visual:** ${content.productionBrief.visual_concept}`,
        ``,
        `**Shot List:**`,
        ...content.productionBrief.shot_list.map((item, idx) => `${idx + 1}. ${item}`),
        ``
      );
      if (content.productionBrief.asset_checklist.length > 0) {
        mdLines.push(
          `**Checklist Aset:**`,
          ...content.productionBrief.asset_checklist.map((item) => `- [ ] ${item}`),
          ``
        );
      }
      if (content.productionBrief.audio_notes) {
        mdLines.push(`**Catatan Audio:** ${content.productionBrief.audio_notes}`, ``);
      }
    }

    if (latestReview) {
      mdLines.push(
        `## 4. Tinjauan Konstitusi (AH-01)`,
        ``,
        `- **Keputusan:** ${latestReview.decision}`,
        `- **Keselarasan:** ${latestReview.alignment}`,
        `- **Isu:** ${latestReview.issues.length}`,
        ...(latestReview.recommendations.length > 0
          ? [`- **Rekomendasi:** ${latestReview.recommendations.join(' ')}`]
          : []),
        ``
      );
    }

    mdLines.push(`## 5. Persetujuan Manusia (Versi v${versionNum})`, ``);
    if (validApprovals.length === 0) {
      mdLines.push(`- Belum ada catatan persetujuan aktif pada versi ini.`, ``);
    } else {
      for (const appr of validApprovals) {
        const scorePart = appr.creativeRubric?.average ? ` · Skor Kualitas: ${appr.creativeRubric.average}/5` : '';
        mdLines.push(
          `- **${appr.approvalCode}** (${appr.approvalType}) — Disetujui oleh **${appr.approvedByLabel ?? 'Manusia'}** pada ${appr.decidedAt ?? appr.createdAt}${scorePart}`
        );
      }
      mdLines.push(``);
    }

    mdLines.push(`## 6. Lampiran Aset Media (${assets.length})`, ``);
    if (assets.length === 0) {
      mdLines.push(`- Tidak ada aset media terlampir.`, ``);
    } else {
      for (const asset of assets) {
        mdLines.push(
          `- **${asset.fileName}** (\`${asset.mimeType}\`, ${asset.sizeBytes} bytes, SHA-256: \`${asset.sha256Hash.slice(0, 12)}...\`) — \`/api/v1/assets/${asset.id}/download\``
        );
      }
      mdLines.push(``);
    }

    const markdown = mdLines.join('\n');

    store.mutate(() => {
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user?.id ?? 'unknown',
        actorLabel: aReq.user?.displayName ?? 'Pengguna',
        action: 'HANDOFF_KIT_EXPORTED',
        entityType: 'CONTENT',
        entityId: content.id,
        entityCode: content.contentCode,
        eventPayload: {
          versionNumber: versionNum,
          format: req.query.format === 'markdown' ? 'markdown' : 'json',
          assetCount: assets.length,
        },
        correlationId: aReq.requestId ?? 'unknown',
      });
    });

    if (req.query.format === 'markdown') {
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${content.contentCode}-v${versionNum}-handoff-kit.md"`);
      res.send(markdown);
      return;
    }

    res.json({
      data: {
        handoffKit: {
          contentCode: content.contentCode,
          title: content.title,
          status: content.status,
          approvalStatus: content.approvalStatus,
          versionNumber: versionNum,
          contentHash: ver?.contentHash ?? null,
          approvals: validApprovals,
          latestReview,
          assets,
          markdown,
        },
      },
      meta: meta(aReq),
    });
  });

  // Approvals
  api.get('/approvals', (req, res) => {
    const aReq = req as AuthedRequest;
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const type = typeof req.query.type === 'string' ? req.query.type : '';
    const s = store.read();
    let list = s.approvals;
    if (status) list = list.filter((a) => a.status === status);
    if (type) list = list.filter((a) => a.approvalType === type);
    const enriched = list.map((a) => {
      const latestReview =
        a.targetType === 'CONTENT' ? s.constitutionalReviews.find((r) => r.contentId === a.targetId) ?? null : null;
      const version =
        a.targetType === 'CONTENT'
          ? s.contentVersions.find((v) => v.contentId === a.targetId && v.versionNumber === a.targetVersion) ?? null
          : null;
      return { ...a, latestReview, versionPreview: version?.script?.slice(0, 300) ?? null };
    });
    res.json({ data: { approvals: enriched }, meta: meta(aReq) });
  });

  api.get('/contents/:id/versions', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const content = s.contents.find((c) => c.id === req.params.id || c.contentCode === req.params.id);
    if (!content) return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');
    const versions = s.contentVersions
      .filter((v) => v.contentId === content.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    res.json({ data: { contentId: content.id, contentCode: content.contentCode, versions }, meta: meta(aReq) });
  });

  api.get('/approvals/:id', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const appr = s.approvals.find((a) => a.id === req.params.id || a.approvalCode === req.params.id);
    if (!appr) return sendError(aReq, res, 404, 'APPROVAL_NOT_FOUND', 'Permintaan persetujuan tidak ditemukan.');
    const latestReview =
      appr.targetType === 'CONTENT' ? s.constitutionalReviews.find((r) => r.contentId === appr.targetId) ?? null : null;
    const version =
      appr.targetType === 'CONTENT'
        ? s.contentVersions.find((v) => v.contentId === appr.targetId && v.versionNumber === appr.targetVersion) ?? null
        : null;
    res.json({ data: { approval: { ...appr, latestReview, versionPreview: version?.script ?? null } }, meta: meta(aReq) });
  });

  api.post('/approvals/:id/decision', (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = approvalDecisionSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Keputusan tidak valid.');
    }

    const s = store.read();
    const appr = s.approvals.find((a) => a.id === req.params.id || a.approvalCode === req.params.id);
    if (!appr) return sendError(aReq, res, 404, 'APPROVAL_NOT_FOUND', 'Permintaan persetujuan tidak ditemukan.');
    if (appr.status !== 'PENDING') {
      return sendError(aReq, res, 409, 'APPROVAL_NOT_PENDING', `Persetujuan ini berstatus ${appr.status} dan tidak dapat diubah.`);
    }

    if (parsed.data.expectedVersion !== undefined && parsed.data.expectedVersion !== appr.targetVersion) {
      return sendError(aReq, res, 409, 'VERSION_MISMATCH', 'Versi yang dikirim tidak cocok dengan permintaan persetujuan aktif.');
    }
    if (parsed.data.expectedHash !== undefined && parsed.data.expectedHash !== appr.targetHash) {
      return sendError(aReq, res, 409, 'HASH_MISMATCH', 'Hash artefak yang dikirim tidak cocok dengan permintaan persetujuan aktif.');
    }

    const requiredPermMap: Record<ApprovalType, Permission> = {
      EDITORIAL: 'approval:editorial',
      PRODUCTION: 'approval:production',
      PUBLICATION: 'approval:publication',
      GOVERNANCE: 'approval:governance',
    };
    const needed = requiredPermMap[appr.approvalType];
    if (!aReq.user!.permissions.includes(needed)) {
      return sendError(
        aReq,
        res,
        403,
        'INSUFFICIENT_APPROVAL_AUTHORITY',
        `Keputusan ${appr.approvalType} memerlukan izin ${needed}. Peran Anda tidak berwenang.`
      );
    }

    // Version & Hash integrity check across all target types
    if (appr.targetType === 'CONTENT') {
      const content = s.contents.find((c) => c.id === appr.targetId);
      const currentVer = content ? s.contentVersions.find((v) => v.id === content.currentVersionId) : null;
      if (!content || !currentVer || currentVer.versionNumber !== appr.targetVersion || currentVer.contentHash !== appr.targetHash) {
        invalidateApprovalsForContent(
          appr.targetId,
          'Ketidakcocokan versi atau hash naskah terdeteksi saat keputusan.',
          aReq.user!,
          reqId(aReq)
        );
        return sendError(aReq, res, 409, 'STALE_TARGET_VERSION', 'Naskah telah berubah sejak persetujuan diajukan. Pengajuan lama dibatalkan.');
      }
    } else if (appr.targetType === 'AGENT_CONFIG') {
      const cfg = s.agentConfigs.find((c) => c.agentId === appr.targetId && c.version === appr.targetVersion);
      if (!cfg || sha256(cfg.instructions) !== appr.targetHash) {
        return sendError(aReq, res, 409, 'STALE_TARGET_VERSION', 'Usulan konfigurasi agent berubah atau tidak ditemukan.');
      }
    } else if (appr.targetType === 'KNOWLEDGE') {
      const kv = s.knowledgeVersions.find((v) => v.documentId === appr.targetId && v.versionNumber === appr.targetVersion);
      if (!kv || kv.contentHash !== appr.targetHash) {
        return sendError(aReq, res, 409, 'STALE_TARGET_VERSION', 'Usulan revisi dokumen pengetahuan berubah atau tidak ditemukan.');
      }
    }

    const now = new Date().toISOString();
    const updated = store.mutate((draft) => {
      const a = draft.approvals.find((x) => x.id === appr.id)!;
      a.decision = parsed.data.decision;
      a.status =
        parsed.data.decision === 'APPROVE'
          ? 'APPROVED'
          : parsed.data.decision === 'REQUEST_REVISION'
            ? 'REVISION_REQUESTED'
            : 'REJECTED';
      a.approvedBy = aReq.user!.id;
      a.approvedByLabel = aReq.user!.displayName;
      a.decidedAt = now;
      a.comments = parsed.data.comments ?? null;
      a.creativeRubric = parsed.data.creativeRubric ?? null;

      if (a.targetType === 'CONTENT') {
        const c = draft.contents.find((x) => x.id === a.targetId);
        if (c) {
          c.approvalStatus = a.status === 'APPROVED' ? 'APPROVED' : a.status === 'REVISION_REQUESTED' ? 'REVISION_REQUESTED' : 'REJECTED';
          if (a.status === 'APPROVED') {
            c.status = a.approvalType === 'PUBLICATION' ? 'SCHEDULED' : 'APPROVED';
          } else if (a.status === 'REVISION_REQUESTED') {
            c.status = 'REVISE';
          } else {
            c.status = 'REJECTED';
          }
          c.updatedAt = now;
        }
      } else if (a.targetType === 'AGENT_CONFIG' && a.status === 'APPROVED') {
        const ag = draft.agents.find((x) => x.id === a.targetId);
        const cfg = draft.agentConfigs.find((x) => x.agentId === a.targetId && x.version === a.targetVersion);
        if (ag && cfg) {
          for (const prev of draft.agentConfigs) {
            if (prev.agentId === ag.id && prev.status === 'APPROVED') prev.status = 'SUPERSEDED';
          }
          cfg.status = 'APPROVED';
          cfg.approvedBy = aReq.user!.id;
          ag.activeConfigId = cfg.id;
          ag.updatedAt = now;
        }
      } else if (a.targetType === 'KNOWLEDGE' && a.status === 'APPROVED') {
        const doc = draft.knowledgeDocuments.find((x) => x.id === a.targetId);
        const kv = draft.knowledgeVersions.find((x) => x.documentId === a.targetId && x.versionNumber === a.targetVersion);
        if (doc && kv) {
          for (const prev of draft.knowledgeVersions) {
            if (prev.documentId === doc.id && prev.status === 'APPROVED') prev.status = 'SUPERSEDED';
          }
          kv.status = 'APPROVED';
          kv.approvedByLabel = aReq.user!.displayName;
          doc.currentVersionId = kv.id;
          doc.currentVersionLabel = kv.versionLabel;
          doc.status = 'APPROVED';
          doc.updatedAt = now;
        }
      }

      draft.notifications.unshift({
        id: crypto.randomUUID(),
        level: a.status === 'APPROVED' ? 'success' : a.status === 'REVISION_REQUESTED' ? 'warning' : 'error',
        title:
          a.status === 'APPROVED'
            ? `Persetujuan ${a.approvalCode} (${a.approvalType}) disetujui.`
            : a.status === 'REVISION_REQUESTED'
              ? `Revisi diminta pada ${a.approvalCode} (${a.targetCode}).`
              : `Persetujuan ${a.approvalCode} (${a.approvalType}) ditolak.`,
        message: `${aReq.user!.displayName}: ${a.comments || `${a.targetTitle} v${a.targetVersion}`}`,
        jobId: null,
        jobCode: null,
        correlationId: reqId(aReq),
        targetView: a.targetType === 'CONTENT' ? 'creative' : 'approvals',
        read: false,
        createdAt: now,
      });
      if (draft.notifications.length > 100) {
        draft.notifications.length = 100;
      }
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: `APPROVAL_${a.status}`,
        entityType: 'APPROVAL',
        entityId: a.id,
        entityCode: a.approvalCode,
        eventPayload: { approvalType: a.approvalType, targetCode: a.targetCode, targetVersion: a.targetVersion, targetHash: a.targetHash },
        correlationId: reqId(aReq),
      });
      return a;
    });

    res.json({ data: { approval: updated }, meta: meta(aReq) });
  });

  // Conversations (Ask Your Workforce)
  api.get('/conversations', (req, res) => {
    const aReq = req as AuthedRequest;
    res.json({ data: { conversations: store.read().conversations }, meta: meta(aReq) });
  });

  api.post('/conversations', requirePerm('workforce:direct') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const title = typeof req.body?.title === 'string' && req.body.title.trim() ? req.body.title.trim().slice(0, 120) : 'Percakapan Baru';
    const linkedContentId = typeof req.body?.linkedContentId === 'string' ? req.body.linkedContentId : null;
    const linkedContent = linkedContentId ? store.read().contents.find((c) => c.id === linkedContentId) : null;
    const now = new Date().toISOString();
    const conv = store.mutate((draft) => {
      const c = {
        id: crypto.randomUUID(),
        title,
        workspace: 'CREATIVE',
        linkedContentId: linkedContent?.id ?? null,
        linkedContentCode: linkedContent?.contentCode ?? null,
        status: 'ACTIVE' as const,
        createdBy: aReq.user!.id,
        createdAt: now,
        updatedAt: now,
      };
      draft.conversations.unshift(c);
      return c;
    });
    res.status(201).json({ data: { conversation: conv }, meta: meta(aReq) });
  });

  api.get('/conversations/:id', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const conv = s.conversations.find((c) => c.id === req.params.id);
    if (!conv) return sendError(aReq, res, 404, 'CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.');
    const messages = s.conversationMessages.filter((m) => m.conversationId === conv.id);
    res.json({ data: { conversation: conv, messages }, meta: meta(aReq) });
  });

  api.post('/conversations/:id/messages', requirePerm('workforce:direct') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const text = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
    if (!text) return sendError(aReq, res, 400, 'EMPTY_MESSAGE', 'Instruksi tidak boleh kosong.');
    const s = store.read();
    const conv = s.conversations.find((c) => c.id === req.params.id);
    if (!conv) return sendError(aReq, res, 404, 'CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.');
    const linkedContent = conv.linkedContentId
      ? s.contents.find((c) => c.id === conv.linkedContentId) ?? null
      : null;

    const { replyText, plan } = interpretInstruction({
      instruction: text,
      userCanDirect: aReq.user!.permissions.includes('workforce:direct'),
      linkedContent: linkedContent
        ? { id: linkedContent.id, contentCode: linkedContent.contentCode, title: linkedContent.title }
        : null,
      availableMetrics: {
        queued: s.jobs.filter((j) => j.status === 'QUEUED').length,
        running: s.jobs.filter((j) => j.status === 'RUNNING').length,
        completed: s.jobs.filter((j) => j.status === 'COMPLETED').length,
        failed: s.jobs.filter((j) => j.status === 'FAILED').length,
        pendingApprovals: s.approvals.filter((a) => a.status === 'PENDING').length,
      },
    });

    const now = new Date().toISOString();
    const saved = store.mutate((draft) => {
      const c = draft.conversations.find((x) => x.id === conv.id)!;
      if (c.title === 'Percakapan Baru') {
        c.title = text.slice(0, 64);
      }
      c.updatedAt = now;
      const userMsg = {
        id: crypto.randomUUID(),
        conversationId: c.id,
        role: 'USER' as const,
        content: text,
        createdByLabel: aReq.user!.displayName,
        createdAt: now,
      };
      const coordMsg = {
        id: crypto.randomUUID(),
        conversationId: c.id,
        role: 'COORDINATOR' as const,
        content: replyText,
        proposedPlan: plan,
        linkedContentCode: linkedContent?.contentCode ?? null,
        executionMode: hermesAdapter.isLiveConfigured() ? ('LIVE' as const) : ('SIMULATED_DEV' as const),
        createdByLabel: 'AH-00 Workforce Coordinator',
        createdAt: new Date(Date.now() + 10).toISOString(),
      };
      draft.conversationMessages.push(userMsg, coordMsg);
      return { userMessage: userMsg, coordinatorMessage: coordMsg };
    });

    res.status(201).json({ data: saved, meta: meta(aReq) });
  });

  api.post('/conversations/:id/execute-plan', requirePerm('workforce:direct') as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const messageId = String(req.body?.messageId ?? '');
    const s = store.read();
    const conv = s.conversations.find((c) => c.id === req.params.id);
    if (!conv) return sendError(aReq, res, 404, 'CONVERSATION_NOT_FOUND', 'Percakapan tidak ditemukan.');
    const msg = s.conversationMessages.find((m) => m.id === messageId && m.conversationId === conv.id);
    if (!msg || !msg.proposedPlan) return sendError(aReq, res, 404, 'PLAN_NOT_FOUND', 'Rencana pekerjaan tidak ditemukan.');
    if (msg.proposedPlan.executedJobId) {
      const existing = s.jobs.find((j) => j.id === msg.proposedPlan!.executedJobId);
      return res.json({ data: { job: existing, deduplicated: true }, meta: meta(aReq) });
    }

    try {
      const { job } = await createAndDispatchJob({
        jobType: msg.proposedPlan.jobType,
        assignedAgentCode: msg.proposedPlan.assignedAgentCode,
        relatedContentId: msg.proposedPlan.targetContentId,
        conversationId: conv.id,
        input: msg.proposedPlan.parameters,
        idempotencyKey: `plan:${msg.proposedPlan.planId}`,
        user: aReq.user!,
        correlationId: reqId(aReq),
      });
      store.mutate((draft) => {
        const m = draft.conversationMessages.find((x) => x.id === messageId);
        if (m && m.proposedPlan) {
          m.proposedPlan.executedJobId = job.id;
          m.proposedPlan.executedJobCode = job.jobCode;
        }
      });
      res.status(202).json({ data: { job }, meta: meta(aReq) });
    } catch (err) {
      sendError(aReq, res, 400, 'EXECUTION_FAILED', err instanceof Error ? err.message : 'Gagal menjalankan rencana.');
    }
  });

  // Knowledge & Constitution Center
  api.get('/knowledge/documents', (req, res) => {
    const aReq = req as AuthedRequest;
    const collection = typeof req.query.collection === 'string' ? req.query.collection : '';
    const s = store.read();
    let docs = s.knowledgeDocuments;
    if (collection) docs = docs.filter((d) => d.collectionCode === collection);
    const enriched = docs
      .slice()
      .sort((a, b) => a.priorityRank - b.priorityRank)
      .map((d) => ({
        ...d,
        currentVersion: s.knowledgeVersions.find((v) => v.id === d.currentVersionId) ?? null,
        versionCount: s.knowledgeVersions.filter((v) => v.documentId === d.id).length,
      }));
    res.json({ data: { documents: enriched }, meta: meta(aReq) });
  });

  api.get('/knowledge/documents/:id', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const doc = s.knowledgeDocuments.find((d) => d.id === req.params.id || d.documentCode === req.params.id);
    if (!doc) return sendError(aReq, res, 404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    const versions = s.knowledgeVersions
      .filter((v) => v.documentId === doc.id)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    res.json({ data: { document: doc, versions }, meta: meta(aReq) });
  });

  api.post('/knowledge/documents', requirePerm('knowledge:write') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createKnowledgeDocSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Dokumen tidak valid.');
    }
    const now = new Date().toISOString();
    const docId = crypto.randomUUID();
    const verId = crypto.randomUUID();
    const rank = Number(parsed.data.collectionCode.replace('KB-0', ''));
    const created = store.mutate((draft) => {
      const count = draft.knowledgeDocuments.filter((d) => d.collectionCode === parsed.data.collectionCode).length + 1;
      const documentCode = `${parsed.data.collectionCode}-${String(count).padStart(3, '0')}`;
      const doc = {
        id: docId,
        documentCode,
        collectionCode: parsed.data.collectionCode,
        collectionName: KB_COLLECTION_NAMES[parsed.data.collectionCode],
        title: parsed.data.title,
        accessLevel: parsed.data.accessLevel,
        priorityRank: rank,
        status: 'DRAFT' as const,
        currentVersionId: verId,
        currentVersionLabel: '0.1-draft',
        createdAt: now,
        updatedAt: now,
      };
      const ver = {
        id: verId,
        documentId: docId,
        versionNumber: 1,
        versionLabel: '0.1-draft',
        summary: parsed.data.summary,
        body: parsed.data.body,
        contentHash: sha256(parsed.data.body),
        status: 'DRAFT' as const,
        approvedByLabel: null,
        createdByLabel: aReq.user!.displayName,
        createdAt: now,
      };
      draft.knowledgeDocuments.push(doc);
      draft.knowledgeVersions.push(ver);
      const approvalCode = store.nextCode('APR', 'approval');
      draft.approvals.unshift({
        id: crypto.randomUUID(),
        approvalCode,
        approvalType: 'GOVERNANCE',
        targetType: 'KNOWLEDGE',
        targetId: docId,
        targetCode: documentCode,
        targetTitle: `Dokumen Pengetahuan: ${doc.title}`,
        targetVersion: 1,
        targetHash: ver.contentHash,
        status: 'PENDING',
        decision: null,
        requestedBy: aReq.user!.id,
        requestedByLabel: aReq.user!.displayName,
        approvedBy: null,
        approvedByLabel: null,
        decidedAt: null,
        comments: null,
        invalidatedAt: null,
        invalidatedReason: null,
        createdAt: now,
      });
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'KNOWLEDGE_DRAFT_CREATED',
        entityType: 'KNOWLEDGE',
        entityId: docId,
        entityCode: documentCode,
        eventPayload: { collection: doc.collectionCode, approvalCode },
        correlationId: reqId(aReq),
      });
      return { document: doc, version: ver };
    });
    res.status(201).json({ data: created, meta: meta(aReq) });
  });

  api.post('/knowledge/documents/:id/versions', requirePerm('knowledge:write') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createKnowledgeVersionSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Revisi dokumen tidak valid.');
    }
    const doc = store.read().knowledgeDocuments.find((d) => d.id === req.params.id || d.documentCode === req.params.id);
    if (!doc) return sendError(aReq, res, 404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    const now = new Date().toISOString();
    const result = store.mutate((draft) => {
      const nextNum = draft.knowledgeVersions.filter((v) => v.documentId === doc.id).length + 1;
      const hash = sha256(parsed.data.body);
      const ver = {
        id: crypto.randomUUID(),
        documentId: doc.id,
        versionNumber: nextNum,
        versionLabel: parsed.data.versionLabel,
        summary: parsed.data.summary,
        body: parsed.data.body,
        contentHash: hash,
        status: 'DRAFT' as const,
        approvedByLabel: null,
        createdByLabel: aReq.user!.displayName,
        createdAt: now,
      };
      draft.knowledgeVersions.push(ver);
      const approvalCode = store.nextCode('APR', 'approval');
      const appr = {
        id: crypto.randomUUID(),
        approvalCode,
        approvalType: 'GOVERNANCE' as ApprovalType,
        targetType: 'KNOWLEDGE' as const,
        targetId: doc.id,
        targetCode: `${doc.documentCode}-v${nextNum}`,
        targetTitle: `Revisi ${doc.title} (${parsed.data.versionLabel})`,
        targetVersion: nextNum,
        targetHash: hash,
        status: 'PENDING' as const,
        decision: null,
        requestedBy: aReq.user!.id,
        requestedByLabel: aReq.user!.displayName,
        approvedBy: null,
        approvedByLabel: null,
        decidedAt: null,
        comments: null,
        invalidatedAt: null,
        invalidatedReason: null,
        createdAt: now,
      };
      draft.approvals.unshift(appr);
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'KNOWLEDGE_REVISION_PROPOSED',
        entityType: 'KNOWLEDGE',
        entityId: doc.id,
        entityCode: doc.documentCode,
        eventPayload: { versionNumber: nextNum, versionLabel: parsed.data.versionLabel, approvalCode },
        correlationId: reqId(aReq),
      });
      return { version: ver, approval: appr };
    });
    res.status(201).json({ data: result, meta: meta(aReq) });
  });

  // Workflows Monitor
  api.get('/workflows', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    res.json({
      data: {
        definitions: WORKFLOW_DEFINITIONS,
        runs: s.workflowRuns.slice(0, 50),
        outbox: s.outboxEvents.slice(0, 30),
      },
      meta: meta(aReq),
    });
  });

  // Campaigns
  api.get('/campaigns', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const list = s.campaigns.map((c) => ({
      ...c,
      contentCount: s.contents.filter((it) => it.campaignId === c.id).length,
    }));
    res.json({ data: { campaigns: list }, meta: meta(aReq) });
  });

  api.post('/campaigns', requirePerm('campaign:manage') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createCampaignSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Campaign tidak valid.');
    }
    const now = new Date().toISOString();
    const created = store.mutate((draft) => {
      const code = store.nextCode('CMP', 'campaign');
      const cmp = {
        id: crypto.randomUUID(),
        campaignCode: code,
        ...parsed.data,
        startDate: parsed.data.startDate ?? null,
        endDate: parsed.data.endDate ?? null,
        status: 'DRAFT' as const,
        createdByLabel: aReq.user!.displayName,
        createdAt: now,
        updatedAt: now,
      };
      draft.campaigns.unshift(cmp);
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'CAMPAIGN_CREATED',
        entityType: 'CAMPAIGN',
        entityId: cmp.id,
        entityCode: code,
        eventPayload: { name: cmp.name },
        correlationId: reqId(aReq),
      });
      return cmp;
    });
    res.status(201).json({ data: { campaign: created }, meta: meta(aReq) });
  });

  api.post('/campaigns/:id/link-content', requirePerm('campaign:manage') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const contentId = typeof req.body?.contentId === 'string' ? req.body.contentId.trim() : '';
    if (!contentId) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', 'contentId wajib diisi.');
    }
    const result = store.mutate((draft) => {
      const cmp = draft.campaigns.find((c) => c.id === req.params.id || c.campaignCode === req.params.id);
      if (!cmp) return 'CAMPAIGN_NOT_FOUND' as const;
      const content = draft.contents.find((it) => it.id === contentId || it.contentCode === contentId);
      if (!content) return 'CONTENT_NOT_FOUND' as const;
      content.campaignId = cmp.id;
      content.updatedAt = new Date().toISOString();
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'CAMPAIGN_CONTENT_LINKED',
        entityType: 'CAMPAIGN',
        entityId: cmp.id,
        entityCode: cmp.campaignCode,
        eventPayload: { contentCode: content.contentCode },
        correlationId: reqId(aReq),
      });
      return { campaign: cmp, content };
    });
    if (result === 'CAMPAIGN_NOT_FOUND') return sendError(aReq, res, 404, 'CAMPAIGN_NOT_FOUND', 'Campaign tidak ditemukan.');
    if (result === 'CONTENT_NOT_FOUND') return sendError(aReq, res, 404, 'CONTENT_NOT_FOUND', 'Konten tidak ditemukan.');
    res.json({ data: result, meta: meta(aReq) });
  });

  // Intelligence & Learning Center (derived strictly from real records)
  api.get('/intelligence', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const totalJobs = s.jobs.length;
    const completedJobs = s.jobs.filter((j) => j.status === 'COMPLETED').length;
    const failedJobs = s.jobs.filter((j) => j.status === 'FAILED').length;
    const reviewDist = { ACCEPT: 0, REVISE: 0, REJECT: 0 };
    for (const r of s.constitutionalReviews) {
      reviewDist[r.decision] = (reviewDist[r.decision] ?? 0) + 1;
    }
    const approvalDist = { APPROVED: 0, REVISION_REQUESTED: 0, REJECTED: 0, PENDING: 0, INVALIDATED: 0 };
    for (const a of s.approvals) {
      approvalDist[a.status] = (approvalDist[a.status] ?? 0) + 1;
    }
    res.json({
      data: {
        operational: {
          totalJobs,
          completedJobs,
          failedJobs,
          completionRate: totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : null,
          avgWorkflowDurationMs:
            s.workflowRuns.length > 0
              ? Math.round(s.workflowRuns.reduce((sum, r) => sum + r.durationMs, 0) / s.workflowRuns.length)
              : null,
        },
        editorial: {
          totalContents: s.contents.length,
          totalVersions: s.contentVersions.length,
          reviewDistribution: reviewDist,
          approvalDistribution: approvalDist,
        },
        learningRecords: s.learningRecords,
      },
      meta: meta(aReq),
    });
  });

  api.post('/intelligence/learnings', requirePerm('content:review') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createLearningSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Catatan pembelajaran tidak valid.');
    }
    const created = store.mutate((draft) => {
      const code = store.nextCode('LRN', 'learning');
      const rec = {
        id: crypto.randomUUID(),
        recordCode: code,
        stage: parsed.data.stage,
        category: parsed.data.category,
        title: parsed.data.title,
        body: parsed.data.body,
        sourceRef: parsed.data.sourceRef ?? null,
        status: 'PENDING_REVIEW' as const,
        createdByLabel: aReq.user!.displayName,
        createdAt: new Date().toISOString(),
      };
      draft.learningRecords.unshift(rec);
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'LEARNING_RECORD_CREATED',
        entityType: 'LEARNING',
        entityId: rec.id,
        entityCode: code,
        eventPayload: { stage: rec.stage, category: rec.category },
        correlationId: reqId(aReq),
      });
      return rec;
    });
    res.status(201).json({ data: { record: created }, meta: meta(aReq) });
  });

  api.patch('/intelligence/learnings/:id/decision', requirePerm('content:review') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const nextStatus = req.body?.status;
    if (nextStatus !== 'APPROVED' && nextStatus !== 'ARCHIVED') {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', 'Status keputusan harus APPROVED atau ARCHIVED.');
    }
    const now = new Date().toISOString();
    const updated = store.mutate((draft) => {
      const rec = draft.learningRecords.find((r) => r.id === req.params.id || r.recordCode === req.params.id);
      if (!rec) return null;
      rec.status = nextStatus;
      if (nextStatus === 'APPROVED') {
        rec.stage = 'APPROVED_IMPROVEMENT';
      }
      rec.decidedByLabel = aReq.user!.displayName;
      rec.decidedAt = now;
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: nextStatus === 'APPROVED' ? 'LEARNING_APPROVED' : 'LEARNING_ARCHIVED',
        entityType: 'LEARNING',
        entityId: rec.id,
        entityCode: rec.recordCode,
        eventPayload: { status: nextStatus, stage: rec.stage },
        correlationId: reqId(aReq),
      });
      return rec;
    });
    if (!updated) return sendError(aReq, res, 404, 'LEARNING_NOT_FOUND', 'Catatan pembelajaran tidak ditemukan.');
    res.json({ data: { learning: updated }, meta: meta(aReq) });
  });

  // Notifications
  api.get('/notifications', (req, res) => {
    const aReq = req as AuthedRequest;
    const unreadOnly = req.query.unread === 'true';
    const list = store.read().notifications;
    res.json({
      data: {
        notifications: unreadOnly ? list.filter((n) => !n.read) : list,
        unreadCount: list.filter((n) => !n.read).length,
      },
      meta: meta(aReq),
    });
  });

  api.post('/notifications/:id/read', (req, res) => {
    const aReq = req as AuthedRequest;
    const updated = store.mutate((draft) => {
      const n = draft.notifications.find((x) => x.id === req.params.id);
      if (!n) return null;
      n.read = true;
      return n;
    });
    if (!updated) return sendError(aReq, res, 404, 'NOTIFICATION_NOT_FOUND', 'Notifikasi tidak ditemukan.');
    res.json({ data: { notification: updated }, meta: meta(aReq) });
  });

  // Integrations & Health Monitoring
  api.get('/integrations', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const pendingOutbox = s.outboxEvents.filter((o) => !o.dispatchedAt).length;
    const failedOutbox = s.outboxEvents.filter((o) => !o.dispatchedAt && o.lastError).length;
    res.json({
      data: {
        integrations: {
          postgres: store.getStatus(),
          hermes: hermesAdapter.getStatus(),
          n8n: n8nAdapter.getStatus(),
          storage: storageAdapter.getStatus(),
        },
        outboxSummary: {
          total: s.outboxEvents.length,
          pending: pendingOutbox,
          failed: failedOutbox,
          dispatched: s.outboxEvents.length - pendingOutbox,
        },
        recentCallbacks: s.processedCallbacks.slice(0, 10),
        publicationAutomation: {
          enabled: false,
          reason: 'Publikasi otomatis dinonaktifkan pada AMANHARINI Workforce OS v1.0. Semua publikasi wajib manual setelah persetujuan manusia.',
        },
      },
      meta: meta(aReq),
    });
  });

  api.post('/integrations/ping', requirePerm('integration:manage') as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const [pgPing, hermesPing, n8nPing, storagePing] = await Promise.all([
      store.ping(),
      hermesAdapter.ping(),
      n8nAdapter.ping(),
      storageAdapter.ping(),
    ]);
    const pgStatus = store.getStatus();
    const stStatus = storageAdapter.getStatus();
    res.json({
      data: {
        results: {
          postgres: pgPing,
          hermes: hermesPing,
          n8n: n8nPing,
          storage: storagePing,
        },
        integrations: {
          postgres: pgStatus,
          hermes: hermesAdapter.getStatus(),
          n8n: n8nAdapter.getStatus(),
          storage: stStatus,
        },
      },
      meta: meta(aReq),
    });
  });

  api.post('/integrations/dispatch-pending', requirePerm('integration:manage') as express.RequestHandler, async (req, res) => {
    const aReq = req as AuthedRequest;
    const summary = await n8nAdapter.dispatchPendingOutbox((job, result) =>
      handleJobCompletion(job, result, aReq.user!)
    );
    store.mutate(() => {
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'OUTBOX_DISPATCH_RECONCILED',
        entityType: 'INTEGRATION',
        entityId: 'n8n-outbox',
        entityCode: 'OUTBOX',
        eventPayload: summary,
        correlationId: reqId(aReq),
      });
    });
    res.json({ data: summary, meta: meta(aReq) });
  });

  // Token Cost & Quota Guardrails
  api.get('/usage/summary', (req, res) => {
    const aReq = req as AuthedRequest;
    const s = store.read();
    const quota = s.tokenQuota ?? getDefaultTokenQuota();
    const summary = computeTokenUsageSummary(s.jobEvents, s.jobs, quota);
    res.json({
      data: {
        summary,
        quota,
        pricingTable: MODEL_PRICING_TABLE,
      },
      meta: meta(aReq),
    });
  });

  api.put('/usage/quota', requirePerm('integration:manage') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = tokenQuotaSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Konfigurasi kuota tidak valid.', parsed.error.issues);
      return;
    }
    const updatedQuota = parsed.data;
    store.mutate((draft) => {
      draft.tokenQuota = updatedQuota;
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'TOKEN_QUOTA_UPDATED',
        entityType: 'INTEGRATION',
        entityId: 'hermes-quota',
        entityCode: 'QUOTA',
        eventPayload: updatedQuota,
        correlationId: reqId(aReq),
      });
    });
    const s = store.read();
    const summary = computeTokenUsageSummary(s.jobEvents, s.jobs, updatedQuota);
    res.json({ data: { quota: updatedQuota, summary }, meta: meta(aReq) });
  });

  // Users & Roles
  api.get('/users', requirePerm('user:manage') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    res.json({
      data: {
        users: store.read().users.map(toPublicUser),
        roles: Object.values(ROLE_DEFINITIONS),
      },
      meta: meta(aReq),
    });
  });

  api.post('/users', requirePerm('user:manage') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(aReq, res, 400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Data pengguna tidak valid.');
    }
    // Prevent privilege escalation: only an existing OWNER can assign the OWNER role.
    if (parsed.data.roles.includes('OWNER') && !aReq.user!.roles.includes('OWNER')) {
      return sendError(aReq, res, 403, 'OWNER_ROLE_REQUIRED', 'Hanya Owner yang berwenang menetapkan peran OWNER.');
    }
    const email = parsed.data.email.toLowerCase();
    if (store.read().users.some((u) => u.email === email)) {
      return sendError(aReq, res, 409, 'EMAIL_EXISTS', 'Email sudah terdaftar.');
    }
    const now = new Date().toISOString();
    const created = store.mutate((draft) => {
      const u = {
        id: crypto.randomUUID(),
        email,
        displayName: parsed.data.displayName,
        passwordHash: hashPassword(parsed.data.password),
        roles: parsed.data.roles,
        status: 'ACTIVE' as const,
        createdAt: now,
        updatedAt: now,
      };
      draft.users.push(u);
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'USER_CREATED',
        entityType: 'USER',
        entityId: u.id,
        entityCode: u.email,
        eventPayload: { roles: u.roles },
        correlationId: reqId(aReq),
      });
      return toPublicUser(u);
    });
    res.status(201).json({ data: { user: created }, meta: meta(aReq) });
  });

  api.patch('/users/:id/status', requirePerm('user:manage') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const status = String(req.body?.status ?? '');
    if (!['ACTIVE', 'DISABLED'].includes(status)) {
      return sendError(aReq, res, 400, 'INVALID_STATUS', 'Status pengguna tidak valid.');
    }
    const target = store.read().users.find((u) => u.id === req.params.id);
    if (!target) return sendError(aReq, res, 404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan.');
    if (target.id === aReq.user!.id && status === 'DISABLED') {
      return sendError(aReq, res, 409, 'SELF_DISABLE_BLOCKED', 'Anda tidak dapat menonaktifkan akun sendiri.');
    }
    if (target.roles.includes('OWNER') && !aReq.user!.roles.includes('OWNER')) {
      return sendError(aReq, res, 403, 'OWNER_ROLE_REQUIRED', 'Hanya Owner yang dapat mengubah status akun Owner.');
    }
    const updated = store.mutate((draft) => {
      const u = draft.users.find((x) => x.id === target.id)!;
      u.status = status as 'ACTIVE' | 'DISABLED';
      u.updatedAt = new Date().toISOString();
      if (status === 'DISABLED') {
        draft.sessions = draft.sessions.filter((s) => s.userId !== u.id);
      }
      store.appendAudit({
        actorType: 'HUMAN',
        actorId: aReq.user!.id,
        actorLabel: aReq.user!.displayName,
        action: 'USER_STATUS_CHANGED',
        entityType: 'USER',
        entityId: u.id,
        entityCode: u.email,
        eventPayload: { status },
        correlationId: reqId(aReq),
      });
      return toPublicUser(u);
    });
    res.json({ data: { user: updated }, meta: meta(aReq) });
  });

  // Audit Logs
  api.get('/audit-logs', requirePerm('audit:read') as express.RequestHandler, (req, res) => {
    const aReq = req as AuthedRequest;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const action = typeof req.query.action === 'string' ? req.query.action : '';
    let logs = store.read().auditLogs;
    if (action) logs = logs.filter((l) => l.action === action);
    if (q) {
      logs = logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.entityCode.toLowerCase().includes(q) ||
          l.actorLabel.toLowerCase().includes(q)
      );
    }
    res.json({ data: { logs }, meta: meta(aReq) });
  });

  app.use('/api/v1', api);

  // Unknown API route handler
  app.use('/api', (req, res) => {
    sendError(req as AuthedRequest, res, 404, 'NOT_FOUND', 'Endpoint API tidak ditemukan.');
  });

  // Standard JSON error handler for malformed JSON bodies and unexpected errors
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const aReq = req as AuthedRequest;
    const isSyntaxError = err instanceof SyntaxError && 'body' in (err as unknown as Record<string, unknown>);
    if (isSyntaxError) {
      sendError(aReq, res, 400, 'INVALID_JSON', 'Format JSON permintaan tidak valid.');
      return;
    }
    logger.error('UNHANDLED_API_ERROR', {
      requestId: reqId(aReq),
      correlationId: reqId(aReq),
      details: {
        path: req.path,
        method: req.method,
        message: err instanceof Error ? err.message : String(err),
      },
    });
    sendError(aReq, res, 500, 'INTERNAL_ERROR', 'Terjadi kesalahan internal pada server.');
  });

  // Frontend serving (Vite dev middleware in dev, static dist in production)
  if (!options.skipFrontend) {
    const isProd = process.env.NODE_ENV === 'production';
    const distDir = path.resolve(process.cwd(), 'dist');

    if (!isProd || !fs.existsSync(distDir)) {
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } else {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  // Background outbox reconciliation (disabled during isolated tests)
  if (!process.env.WORKFORCE_STORE_PATH?.trim()) {
    const reconcileTimer = setInterval(() => {
      const pending = store.read().outboxEvents.some((o) => !o.dispatchedAt);
      if (pending) {
        void n8nAdapter
          .dispatchPendingOutbox((j, r) =>
            handleJobCompletion(j, r, {
              id: 'system-reconciler',
              email: 'system@amanharini.internal',
              displayName: 'System Reconciler',
              roles: ['ADMINISTRATOR'],
              permissions: [],
              status: 'ACTIVE',
              createdAt: new Date().toISOString(),
            })
          )
          .catch((err) => {
            logger.warn('OUTBOX_RECONCILE_ERROR', {
              details: { message: err instanceof Error ? err.message : String(err) },
            });
          });
      }
    }, 30_000);
    reconcileTimer.unref();
  }

  return app;
}

const isDirectEntry =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectEntry) {
  createApp()
    .then((app) => {
      const port = Number(process.env.PORT ?? 3000);
      app.listen(port, '0.0.0.0', () => {
        console.log(`amanharini Workforce OS berjalan di http://localhost:${port}`);
      });
    })
    .catch((err) => {
      console.error('Gagal memulai server Workforce OS:', err);
      process.exit(1);
    });
}
