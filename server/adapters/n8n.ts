import crypto from 'node:crypto';
import type { IntegrationServiceStatus, Job, WorkflowRun } from '../../src/shared/contracts.ts';
import { WORKFLOW_DEFINITIONS } from '../seed.ts';
import { hermesAdapter, type HermesExecutionResult } from './hermes.ts';
import { store } from './store.ts';

export interface N8nDispatchPayload {
  event_type: 'JOB_CREATED';
  event_version: '1.0';
  job_id: string;
  job_code: string;
  execution_id: string;
  workflow_code: string;
  correlation_id: string;
  callback_reference: string;
  callback_url: string | null;
  publication_automation: false;
}

const SIGNATURE_MAX_SKEW_MS = 5 * 60 * 1000;

function isAllowedExternalUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    if (u.username || u.password) return false;
    return true;
  } catch {
    return false;
  }
}

function safeEndpointSummary(raw: string): string | null {
  try {
    const u = new URL(raw);
    return `${u.origin}${u.pathname}`;
  } catch {
    return null;
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

export function safeCompareSecret(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signWebhookPayload(secret: string, timestamp: string, rawBody: string): string {
  const digest = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex');
  return `sha256=${digest}`;
}

export function verifyWebhookAuthentication(params: {
  secret: string;
  rawBody: string;
  headerSecret?: string;
  signatureHeader?: string;
  timestampHeader?: string;
}): { ok: boolean; reason?: string } {
  const secret = params.secret.trim();
  if (!secret) {
    return { ok: false, reason: 'N8N_WEBHOOK_SECRET belum dikonfigurasi pada server.' };
  }

  const signature = (params.signatureHeader ?? '').trim();
  const timestamp = (params.timestampHeader ?? '').trim();

  // If HMAC signature is provided, enforce it strictly so payload tampering is rejected even if header secret matches.
  if (signature) {
    if (!timestamp || !/^\d{10,16}$/.test(timestamp)) {
      return { ok: false, reason: 'Header X-Timestamp tidak valid untuk verifikasi signature.' };
    }
    const tsMs = timestamp.length === 10 ? Number(timestamp) * 1000 : Number(timestamp);
    if (!Number.isFinite(tsMs) || Math.abs(Date.now() - tsMs) > SIGNATURE_MAX_SKEW_MS) {
      return { ok: false, reason: 'Timestamp signature webhook di luar batas toleransi.' };
    }
    const expected = signWebhookPayload(secret, timestamp, params.rawBody);
    if (!safeCompareSecret(signature, expected)) {
      return { ok: false, reason: 'Signature HMAC webhook tidak cocok.' };
    }
    return { ok: true };
  }

  const providedSecret = (params.headerSecret ?? '').trim();
  if (!providedSecret || !safeCompareSecret(providedSecret, secret)) {
    return { ok: false, reason: 'Webhook secret tidak valid.' };
  }
  return { ok: true };
}

/**
 * n8n Workflow Orchestration Adapter (TDS v1.0 Section 8).
 * Preserves Pattern A: Workforce API -> n8n Webhook -> Hermes Adapter -> Workforce Callback API.
 * Uses transactional outbox references (minimal payload) so sensitive content
 * is not duplicated inside external workflow histories.
 * Automated social publishing remains disabled by design.
 */
export class N8nAdapter {
  private lastCheckedAt: string | null = null;
  private lastLatencyMs: number | null = null;
  private lastError: string | null = null;
  private lastConnected = false;

  private getConfig() {
    const webhookUrl = (process.env.N8N_WEBHOOK_URL ?? '').trim();
    const webhookSecret = (process.env.N8N_WEBHOOK_SECRET ?? '').trim();
    const healthUrlOverride = (process.env.N8N_HEALTH_URL ?? '').trim();
    const appUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
    const rawTimeout = Number(process.env.N8N_TIMEOUT_MS ?? 10000);
    const timeoutMs = Number.isFinite(rawTimeout) && rawTimeout >= 100 ? Math.min(rawTimeout, 60000) : 10000;
    const rawRetries = Number(process.env.N8N_MAX_RETRIES ?? 2);
    const maxRetries = Number.isFinite(rawRetries) ? Math.min(Math.max(Math.trunc(rawRetries), 0), 3) : 2;
    const rawDelay = Number(process.env.N8N_RETRY_BASE_DELAY_MS ?? 250);
    const retryBaseDelayMs = Number.isFinite(rawDelay) ? Math.min(Math.max(rawDelay, 10), 5000) : 250;

    const missingEnvVars: string[] = [];
    if (!webhookUrl) missingEnvVars.push('N8N_WEBHOOK_URL');
    if (!webhookSecret) missingEnvVars.push('N8N_WEBHOOK_SECRET');
    const urlValid = Boolean(webhookUrl && isAllowedExternalUrl(webhookUrl));

    let healthUrl = '';
    if (healthUrlOverride && isAllowedExternalUrl(healthUrlOverride)) {
      healthUrl = healthUrlOverride;
    } else if (urlValid) {
      // Official n8n health check endpoint on the instance origin
      healthUrl = `${new URL(webhookUrl).origin}/healthz`;
    }

    return {
      webhookUrl,
      webhookSecret,
      healthUrl,
      callbackUrl: appUrl && isAllowedExternalUrl(appUrl) ? `${appUrl}/api/v1/webhooks/n8n/callback` : null,
      timeoutMs,
      maxRetries,
      retryBaseDelayMs,
      missingEnvVars,
      urlValid,
      configured: Boolean(webhookUrl && webhookSecret && urlValid),
    };
  }

  public isLiveConfigured(): boolean {
    return this.getConfig().configured;
  }

  public resetHealthCache() {
    this.lastCheckedAt = null;
    this.lastLatencyMs = null;
    this.lastError = null;
    this.lastConnected = false;
  }

  public getStatus(): IntegrationServiceStatus {
    const cfg = this.getConfig();
    if (!cfg.configured) {
      const invalidUrl = Boolean(cfg.webhookUrl && !cfg.urlValid);
      return {
        name: 'n8n Workflow Engine',
        configured: false,
        connected: false,
        mode: 'SIMULATED_DEV',
        healthState: invalidUrl ? 'DISCONNECTED' : 'DEVELOPMENT_MODE',
        requiredEnvVars: ['N8N_WEBHOOK_URL', 'N8N_WEBHOOK_SECRET'],
        missingEnvVars: cfg.missingEnvVars,
        endpointSummary: null,
        lastCheckedAt: this.lastCheckedAt,
        lastLatencyMs: null,
        lastError: invalidUrl ? 'N8N_WEBHOOK_URL tidak valid (gunakan http/https tanpa kredensial di URL).' : null,
        detail: invalidUrl
          ? 'N8N_WEBHOOK_URL tidak valid. Periksa format URL webhook n8n.'
          : 'N8N_WEBHOOK_URL / N8N_WEBHOOK_SECRET belum diatur. Orkestrasi WF-01..WF-02 berjalan dalam mode simulasi pengembangan (SIMULATED_DEV).',
      };
    }

    const connected = this.lastConnected;
    return {
      name: 'n8n Workflow Engine',
      configured: true,
      connected,
      mode: 'LIVE',
      healthState: connected ? 'CONNECTED' : 'DISCONNECTED',
      requiredEnvVars: ['N8N_WEBHOOK_URL', 'N8N_WEBHOOK_SECRET'],
      missingEnvVars: [],
      endpointSummary: safeEndpointSummary(cfg.webhookUrl),
      lastCheckedAt: this.lastCheckedAt,
      lastLatencyMs: this.lastLatencyMs,
      lastError: this.lastError,
      detail: connected
        ? `Terhubung ke webhook n8n (${safeEndpointSummary(cfg.webhookUrl)}). Autentikasi HMAC + header secret aktif.`
        : `Webhook n8n terkonfigurasi (${safeEndpointSummary(cfg.webhookUrl)}), namun koneksi belum terverifikasi atau sedang terputus.`,
    };
  }

  public async ping(): Promise<{
    ok: boolean;
    mode: 'LIVE' | 'SIMULATED_DEV';
    healthState: 'CONNECTED' | 'DISCONNECTED' | 'DEVELOPMENT_MODE';
    latencyMs: number | null;
    message: string;
  }> {
    const cfg = this.getConfig();
    this.lastCheckedAt = new Date().toISOString();
    if (!cfg.configured) {
      this.lastConnected = false;
      this.lastLatencyMs = null;
      this.lastError = cfg.webhookUrl && !cfg.urlValid ? 'N8N_WEBHOOK_URL tidak valid.' : null;
      return {
        ok: true,
        mode: 'SIMULATED_DEV',
        healthState: cfg.webhookUrl && !cfg.urlValid ? 'DISCONNECTED' : 'DEVELOPMENT_MODE',
        latencyMs: null,
        message:
          cfg.webhookUrl && !cfg.urlValid
            ? 'N8N_WEBHOOK_URL tidak valid. Gunakan URL http/https yang benar.'
            : 'Tidak ada koneksi n8n eksternal. Orkestrator berjalan dalam mode SIMULATED_DEV lokal.',
      };
    }

    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(cfg.timeoutMs, 5000));
    try {
      const res = await fetch(cfg.healthUrl, {
        method: 'GET',
        signal: controller.signal,
      });
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      if (!res.ok) {
        this.lastConnected = false;
        this.lastError = `HTTP ${res.status} dari endpoint health n8n (/healthz)`;
        return {
          ok: false,
          mode: 'LIVE',
          healthState: 'DISCONNECTED',
          latencyMs: this.lastLatencyMs,
          message: `n8n health endpoint merespons status HTTP ${res.status}.`,
        };
      }
      this.lastConnected = true;
      this.lastError = null;
      return {
        ok: true,
        mode: 'LIVE',
        healthState: 'CONNECTED',
        latencyMs: this.lastLatencyMs,
        message: `Koneksi ke n8n berhasil diverifikasi via /healthz (${this.lastLatencyMs} ms).`,
      };
    } catch (err) {
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      this.lastConnected = false;
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      this.lastError = isTimeout ? 'Koneksi ke n8n melebihi batas waktu.' : 'Endpoint n8n tidak dapat dijangkau.';
      return {
        ok: false,
        mode: 'LIVE',
        healthState: 'DISCONNECTED',
        latencyMs: this.lastLatencyMs,
        message: this.lastError,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  public async dispatchJob(
    jobId: string,
    onResult: (job: Job, result: HermesExecutionResult, run: WorkflowRun) => void
  ): Promise<{ mode: 'LIVE' | 'SIMULATED_DEV'; dispatched: boolean; workflowExecutionId: string }> {
    const state = store.read();
    const job = state.jobs.find((j) => j.id === jobId);
    if (!job) {
      throw new Error('Job tidak ditemukan.');
    }

    const cfg = this.getConfig();
    const executionCode = store.mutate(() => store.nextCode('RUN', 'workflow'));
    const wfDef = WORKFLOW_DEFINITIONS.find((w) => w.code === job.workflowCode) ?? WORKFLOW_DEFINITIONS[1];
    const startedAt = new Date().toISOString();
    const attemptId = crypto.randomUUID();

    const payload: N8nDispatchPayload = {
      event_type: 'JOB_CREATED',
      event_version: '1.0',
      job_id: job.id,
      job_code: job.jobCode,
      execution_id: executionCode,
      workflow_code: job.workflowCode,
      correlation_id: job.correlationId,
      callback_reference: job.jobCode,
      callback_url: cfg.callbackUrl,
      publication_automation: false,
    };

    if (cfg.configured) {
      // Persist attempt & event before network dispatch
      store.mutate((draft) => {
        const attemptNum = draft.jobAttempts.filter((a) => a.jobId === jobId).length + 1;
        draft.jobAttempts.push({
          id: attemptId,
          jobId,
          attemptNumber: attemptNum,
          workflowExecutionId: executionCode,
          startedAt,
          completedAt: null,
          status: 'RUNNING',
          errorCode: null,
          errorDetails: null,
        });
        draft.jobEvents.push({
          id: crypto.randomUUID(),
          jobId,
          eventType: 'JOB_DISPATCH_REQUESTED',
          actorType: 'SYSTEM',
          actorId: 'n8n-adapter',
          actorLabel: 'n8n Adapter (LIVE)',
          payload: { workflowCode: wfDef.code, executionCode, correlationId: job.correlationId },
          occurredAt: startedAt,
        });
      });

      const rawBody = JSON.stringify(payload);
      const totalAttempts = cfg.maxRetries + 1;
      const startedMs = Date.now();
      let lastErrorCode = 'N8N_DISPATCH_ERROR';
      let lastErrorMsg = 'Gagal mengirim job ke webhook n8n.';

      for (let attempt = 1; attempt <= totalAttempts; attempt += 1) {
        const timestamp = String(Date.now());
        const signature = signWebhookPayload(cfg.webhookSecret, timestamp, rawBody);
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);

        try {
          const res = await fetch(cfg.webhookUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Webhook-Secret': cfg.webhookSecret,
              'X-Timestamp': timestamp,
              'X-Signature-SHA256': signature,
              'X-Correlation-Id': job.correlationId,
              'X-Idempotency-Key': executionCode,
            },
            body: rawBody,
            signal: controller.signal,
          });

          if (!res.ok) {
            lastErrorCode = `N8N_HTTP_${res.status}`;
            lastErrorMsg = `Webhook n8n merespons status HTTP ${res.status}.`;
            if (isRetryableStatus(res.status) && attempt < totalAttempts) {
              await new Promise((r) => setTimeout(r, cfg.retryBaseDelayMs * 2 ** (attempt - 1)));
              continue;
            }
            break;
          }

          const dispatchDuration = Math.max(Date.now() - startedMs, 1);
          this.lastCheckedAt = new Date().toISOString();
          this.lastLatencyMs = dispatchDuration;
          this.lastConnected = true;
          this.lastError = null;

          store.mutate((draft) => {
            const j = draft.jobs.find((x) => x.id === jobId);
            if (j && j.status === 'QUEUED') {
              j.status = 'RUNNING';
              j.updatedAt = new Date().toISOString();
            }
            const ob = draft.outboxEvents.find((o) => o.correlationId === job.correlationId);
            if (ob) {
              ob.dispatchedAt = new Date().toISOString();
              ob.attempts += attempt;
              ob.lastError = null;
            }
            draft.jobEvents.push({
              id: crypto.randomUUID(),
              jobId,
              eventType: 'JOB_DISPATCHED',
              actorType: 'SYSTEM',
              actorId: 'n8n-adapter',
              actorLabel: 'n8n Adapter (LIVE)',
              payload: { workflowCode: wfDef.code, executionCode, attempts: attempt, durationMs: dispatchDuration },
              occurredAt: new Date().toISOString(),
            });
            draft.workflowRuns.unshift({
              id: crypto.randomUUID(),
              executionCode,
              workflowCode: wfDef.code,
              workflowName: wfDef.name,
              jobId: job.id,
              jobCode: job.jobCode,
              contentCode: job.relatedContentCode,
              status: 'RUNNING',
              mode: 'LIVE',
              steps: [
                {
                  name: 'Dispatch terautentikasi ke webhook n8n',
                  status: 'COMPLETED',
                  durationMs: dispatchDuration,
                  note: `${attempt} percobaan`,
                },
              ],
              durationMs: dispatchDuration,
              errorMessage: null,
              correlationId: job.correlationId,
              startedAt,
              completedAt: null,
            });
          });
          return { mode: 'LIVE', dispatched: true, workflowExecutionId: executionCode };
        } catch (err) {
          const isTimeout = err instanceof Error && err.name === 'AbortError';
          lastErrorCode = isTimeout ? 'N8N_TIMEOUT' : 'N8N_CONNECTION_ERROR';
          lastErrorMsg = isTimeout
            ? `Webhook n8n melewati batas waktu (${cfg.timeoutMs} ms).`
            : err instanceof Error
              ? err.message
              : 'Gagal mengirim webhook n8n.';
          if (attempt < totalAttempts) {
            await new Promise((r) => setTimeout(r, cfg.retryBaseDelayMs * 2 ** (attempt - 1)));
            continue;
          }
        } finally {
          clearTimeout(timer);
        }
      }

      const failedAt = new Date().toISOString();
      const totalMs = Math.max(Date.now() - startedMs, 1);
      this.lastCheckedAt = failedAt;
      this.lastLatencyMs = totalMs;
      this.lastConnected = false;
      this.lastError = lastErrorMsg;

      const failedRun: WorkflowRun = {
        id: crypto.randomUUID(),
        executionCode,
        workflowCode: wfDef.code,
        workflowName: wfDef.name,
        jobId: job.id,
        jobCode: job.jobCode,
        contentCode: job.relatedContentCode,
        status: 'FAILED',
        mode: 'LIVE',
        steps: [
          {
            name: 'Dispatch terautentikasi ke webhook n8n',
            status: 'FAILED',
            durationMs: totalMs,
            note: lastErrorCode,
          },
        ],
        durationMs: totalMs,
        errorMessage: lastErrorMsg,
        correlationId: job.correlationId,
        startedAt,
        completedAt: failedAt,
      };

      store.mutate((draft) => {
        const ob = draft.outboxEvents.find((o) => o.correlationId === job.correlationId);
        if (ob) {
          ob.attempts += totalAttempts;
          ob.lastError = lastErrorMsg;
        }
        const att = draft.jobAttempts.find((a) => a.id === attemptId);
        if (att) {
          att.completedAt = failedAt;
          att.status = 'FAILED';
          att.errorCode = lastErrorCode;
          att.errorDetails = { message: lastErrorMsg };
        }
        draft.workflowRuns.unshift(failedRun);
      });

      const freshJob = store.read().jobs.find((j) => j.id === jobId);
      if (freshJob && freshJob.status !== 'CANCELLED') {
        onResult(
          freshJob,
          {
            jobId: freshJob.id,
            correlationId: freshJob.correlationId,
            agentCode: freshJob.assignedAgentCode,
            status: 'FAILED',
            mode: 'LIVE',
            output: {},
            metadata: {
              constitutionVersion: '1.0',
              agentConfigVersion: 1,
              runtime: 'HERMES',
              model: 'n8n-dispatch',
              durationMs: totalMs,
              attempts: totalAttempts,
              validated: false,
            },
            error: {
              code: lastErrorCode,
              message: lastErrorMsg,
            },
          },
          failedRun
        );
      }
      return { mode: 'LIVE', dispatched: false, workflowExecutionId: executionCode };
    }

    // Isolated SIMULATED_DEV orchestration flow matching WF-01/WF-02
    const startedMs = Date.now();
    const steps: WorkflowRun['steps'] = [];

    store.mutate((draft) => {
      const j = draft.jobs.find((x) => x.id === jobId);
      if (j && j.status === 'QUEUED') {
        j.status = 'RUNNING';
        j.updatedAt = new Date().toISOString();
      }
      const attemptNum = draft.jobAttempts.filter((a) => a.jobId === jobId).length + 1;
      draft.jobAttempts.push({
        id: attemptId,
        jobId,
        attemptNumber: attemptNum,
        workflowExecutionId: executionCode,
        startedAt,
        completedAt: null,
        status: 'RUNNING',
        errorCode: null,
        errorDetails: null,
      });
      draft.jobEvents.push({
        id: crypto.randomUUID(),
        jobId,
        eventType: 'JOB_STARTED',
        actorType: 'SYSTEM',
        actorId: 'n8n-dev-simulator',
        actorLabel: 'n8n (SIMULATED_DEV)',
        payload: { workflowCode: wfDef.code, executionCode, correlationId: job.correlationId },
        occurredAt: new Date().toISOString(),
      });
      const ob = draft.outboxEvents.find((o) => o.correlationId === job.correlationId);
      if (ob) {
        ob.dispatchedAt = new Date().toISOString();
        ob.attempts += 1;
        ob.lastError = null;
      }
    });

    steps.push({ name: 'Validasi Job Reference & Izin', status: 'COMPLETED', durationMs: 14 });

    const currentSnapshot = store.read();
    const agent = currentSnapshot.agents.find((a) => a.agentCode === job.assignedAgentCode);
    const activeConfig = currentSnapshot.agentConfigs.find((c) => c.id === agent?.activeConfigId);
    const allowedKnowledge = activeConfig?.knowledgePermissions ?? ['KB-01', 'KB-02', 'KB-03'];
    const knowledgeContext = currentSnapshot.knowledgeDocuments
      .filter((d) => d.status === 'APPROVED' && allowedKnowledge.includes(d.collectionCode))
      .map((d) => {
        const ver = currentSnapshot.knowledgeVersions.find((v) => v.id === d.currentVersionId);
        return { code: d.collectionCode, title: d.title, summary: ver?.summary ?? '' };
      });

    steps.push({
      name: 'Resolusi Knowledge Approved',
      status: 'COMPLETED',
      durationMs: 12,
      note: `${knowledgeContext.length} dokumen`,
    });

    const hermesResult = await hermesAdapter.execute({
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

    steps.push({
      name: `Eksekusi Hermes Adapter (${job.assignedAgentCode})`,
      status: hermesResult.status === 'COMPLETED' ? 'COMPLETED' : 'FAILED',
      durationMs: hermesResult.metadata.durationMs,
      note: `${hermesResult.mode}${hermesResult.metadata.validated ? ' · validated' : ''}`,
    });

    steps.push({
      name: 'Validasi Output Terstruktur',
      status: hermesResult.metadata.validated ? 'COMPLETED' : 'FAILED',
      durationMs: 4,
      note: hermesResult.metadata.validated ? 'Schema valid' : hermesResult.error?.code,
    });

    const completedAt = new Date().toISOString();
    const totalMs = Math.max(Date.now() - startedMs, 1);

    const run: WorkflowRun = {
      id: crypto.randomUUID(),
      executionCode,
      workflowCode: wfDef.code,
      workflowName: wfDef.name,
      jobId: job.id,
      jobCode: job.jobCode,
      contentCode: job.relatedContentCode,
      status: hermesResult.status === 'COMPLETED' ? 'COMPLETED' : 'FAILED',
      mode: hermesResult.mode,
      steps,
      durationMs: totalMs,
      errorMessage: hermesResult.error?.message ?? null,
      correlationId: job.correlationId,
      startedAt,
      completedAt,
    };

    store.mutate((draft) => {
      const att = draft.jobAttempts.find((a) => a.id === attemptId);
      if (att) {
        att.completedAt = completedAt;
        att.status = hermesResult.status === 'COMPLETED' ? 'COMPLETED' : 'FAILED';
        att.errorCode = hermesResult.error?.code ?? null;
        att.errorDetails = hermesResult.error ? { message: hermesResult.error.message } : null;
      }
      draft.workflowRuns.unshift(run);
    });

    // Guard against stale callback overwriting a CANCELLED job (TDS v1.0 Section 9.1)
    const freshJob = store.read().jobs.find((j) => j.id === jobId);
    if (freshJob && freshJob.status !== 'CANCELLED') {
      onResult(freshJob, hermesResult, run);
    }

    return { mode: hermesResult.mode, dispatched: true, workflowExecutionId: executionCode };
  }

  public async dispatchPendingOutbox(
    onResult: (job: Job, result: HermesExecutionResult, run: WorkflowRun) => void
  ): Promise<{ attempted: number; dispatched: number; failed: number }> {
    const pending = store
      .read()
      .outboxEvents.filter((o) => !o.dispatchedAt && o.eventType === 'JOB_CREATED' && typeof o.payload.jobId === 'string');

    let attempted = 0;
    let dispatched = 0;
    let failed = 0;

    for (const evt of pending) {
      const jobId = String(evt.payload.jobId);
      const job = store.read().jobs.find((j) => j.id === jobId);
      if (!job || job.status === 'CANCELLED' || job.status === 'COMPLETED') continue;
      attempted += 1;
      try {
        const res = await this.dispatchJob(jobId, onResult);
        if (res.dispatched) dispatched += 1;
        else failed += 1;
      } catch {
        failed += 1;
      }
    }
    return { attempted, dispatched, failed };
  }
}

export const n8nAdapter = new N8nAdapter();
