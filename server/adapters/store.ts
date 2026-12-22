import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import pg from 'pg';
import { syncStateInTransaction } from './postgresSync.ts';
import { logger } from '../lib/logger.ts';
import type { TokenQuotaConfig } from '../lib/tokenQuota.ts';
import type {
  Agent,
  AgentConfigVersion,
  Approval,
  AuditLog,
  Campaign,
  ConstitutionalReview,
  ContentAsset,
  ContentItem,
  ContentVersion,
  Conversation,
  ConversationMessage,
  IntegrationServiceStatus,
  Job,
  JobAttempt,
  JobEvent,
  KnowledgeDocument,
  KnowledgeVersion,
  LearningRecord,
  OutboxEvent,
  ProcessedCallback,
  PublicUser,
  RoleCode,
  UserNotification,
  WorkflowRun,
} from '../../src/shared/contracts.ts';
import { ROLE_DEFINITIONS } from '../../src/shared/contracts.ts';
import { buildSeedAgents, buildSeedKnowledge } from '../seed.ts';

export interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  roles: RoleCode[];
  status: 'ACTIVE' | 'DISABLED';
  createdAt: string;
  updatedAt: string;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

export interface StoreState {
  schemaVersion: string;
  mode: 'SIMULATED_DEV' | 'LIVE';
  counters: {
    job: number;
    content: number;
    review: number;
    approval: number;
    workflow: number;
    campaign: number;
    learning: number;
  };
  users: StoredUser[];
  sessions: SessionRecord[];
  agents: Agent[];
  agentConfigs: AgentConfigVersion[];
  jobs: Job[];
  jobAttempts: JobAttempt[];
  jobEvents: JobEvent[];
  outboxEvents: OutboxEvent[];
  workflowRuns: WorkflowRun[];
  contents: ContentItem[];
  contentVersions: ContentVersion[];
  assets: ContentAsset[];
  constitutionalReviews: ConstitutionalReview[];
  approvals: Approval[];
  knowledgeDocuments: KnowledgeDocument[];
  knowledgeVersions: KnowledgeVersion[];
  conversations: Conversation[];
  conversationMessages: ConversationMessage[];
  campaigns: Campaign[];
  learningRecords: LearningRecord[];
  processedCallbacks: ProcessedCallback[];
  notifications: UserNotification[];
  auditLogs: AuditLog[];
  tokenQuota?: TokenQuotaConfig;
}

export function toPublicUser(u: StoredUser): PublicUser {
  const perms = new Set<PublicUser['permissions'][number]>();
  for (const r of u.roles) {
    const def = ROLE_DEFINITIONS[r];
    if (def) {
      for (const p of def.permissions) perms.add(p);
    }
  }
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    roles: u.roles,
    permissions: Array.from(perms),
    status: u.status,
    createdAt: u.createdAt,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

function resolveStorePaths() {
  const custom = process.env.WORKFORCE_STORE_PATH?.trim();
  if (custom) {
    const file = path.resolve(custom);
    return { dir: path.dirname(file), file };
  }
  const dir = path.resolve(process.cwd(), '.data');
  return { dir, file: path.join(dir, 'workforce-os-dev-store.json') };
}

function createInitialState(): StoreState {
  const { agents, configs } = buildSeedAgents();
  const { documents, versions } = buildSeedKnowledge();
  return {
    schemaVersion: '1.0',
    mode: 'SIMULATED_DEV',
    counters: {
      job: 0,
      content: 0,
      review: 0,
      approval: 0,
      workflow: 0,
      campaign: 0,
      learning: 0,
    },
    users: [],
    sessions: [],
    agents,
    agentConfigs: configs,
    jobs: [],
    jobAttempts: [],
    jobEvents: [],
    outboxEvents: [],
    workflowRuns: [],
    contents: [],
    contentVersions: [],
    assets: [],
    constitutionalReviews: [],
    approvals: [],
    knowledgeDocuments: documents,
    knowledgeVersions: versions,
    conversations: [],
    conversationMessages: [],
    campaigns: [],
    learningRecords: [],
    processedCallbacks: [],
    notifications: [],
    auditLogs: [],
  };
}

function safePostgresSummary(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const db = u.pathname.replace(/^\//, '') || 'postgres';
    const port = u.port ? `:${u.port}` : '';
    return `${u.hostname}${port}/${db}`;
  } catch {
    return null;
  }
}

/**
 * Persistence Adapter preserving PostgreSQL contract boundaries.
 * When DATABASE_URL is configured, persists state to PostgreSQL via `pg`.
 * When DATABASE_URL is absent, operates strictly in isolated SIMULATED_DEV mode
 * backed by a local JSON file (never Firebase/Firestore).
 */
class WorkforceStoreAdapter {
  private state: StoreState;
  private pool: pg.Pool | null = null;
  private persistQueue: Promise<void> = Promise.resolve();
  private lastCheckedAt: string | null = null;
  private lastLatencyMs: number | null = null;
  private lastError: string | null = null;
  private lastConnected = false;

  constructor() {
    this.state = this.loadLocal();
  }

  private getDatabaseUrl(): string {
    if (process.env.WORKFORCE_STORE_PATH?.trim()) return '';
    return (process.env.DATABASE_URL ?? '').trim();
  }

  private ensurePool(): pg.Pool | null {
    const dbUrl = this.getDatabaseUrl();
    if (!dbUrl) return null;
    if (!this.pool) {
      this.pool = new pg.Pool({
        connectionString: dbUrl,
        max: 5,
        connectionTimeoutMillis: 5000,
      });
    }
    return this.pool;
  }

  public async init(): Promise<void> {
    const pool = this.ensurePool();
    if (!pool) {
      this.state = this.loadLocal();
      this.ensureSeedKnowledgeDocuments(this.state);
      this.state.mode = 'SIMULATED_DEV';
      this.lastConnected = false;
      this.lastError = null;
      return;
    }

    const started = Date.now();
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS workforce_os_state (
          id TEXT PRIMARY KEY,
          schema_version TEXT NOT NULL DEFAULT '1.0',
          state JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      const res = await pool.query<{ state: StoreState }>(
        'SELECT state FROM workforce_os_state WHERE id = $1 LIMIT 1',
        ['primary']
      );
      this.lastCheckedAt = new Date().toISOString();
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      this.lastConnected = true;
      this.lastError = null;

      if (res.rows.length > 0 && res.rows[0]?.state?.schemaVersion === '1.0') {
        const loaded = res.rows[0].state;
        if (!Array.isArray(loaded.processedCallbacks)) loaded.processedCallbacks = [];
        if (!Array.isArray(loaded.notifications)) loaded.notifications = [];
        if (!Array.isArray(loaded.assets)) loaded.assets = [];
        for (const ag of loaded.agents) {
          if (
            (ag.agentCode === 'AH-03' || ag.agentCode === 'AH-04' || ag.agentCode === 'AH-06' || ag.agentCode === 'AH-07') &&
            ag.status === 'INACTIVE'
          ) {
            ag.status = 'ACTIVE';
            ag.mvpActive = true;
          }
        }
        const [existingDocRes, existingVerRes] = await Promise.all([
          pool.query<{ id: string; document_code: string }>('SELECT id, document_code FROM knowledge_documents'),
          pool.query<{ id: string; document_id: string; version_number: number }>(
            'SELECT id, document_id, version_number FROM knowledge_versions'
          ),
        ]);
        const existingDocIdByCode = new Map(existingDocRes.rows.map((r) => [r.document_code, r.id]));
        const existingVerIdByKey = new Map(
          existingVerRes.rows.map((r) => [`${r.document_id}:${r.version_number}`, r.id])
        );
        loaded.mode = 'LIVE';
        this.ensureSeedKnowledgeDocuments(loaded, existingDocIdByCode, existingVerIdByKey);
        this.state = loaded;
        await this.writeToPostgres(loaded);
      } else {
        // Seed initial state (or import existing local dev store if present)
        const initial = this.loadLocal();
        this.ensureSeedKnowledgeDocuments(initial);
        initial.mode = 'LIVE';
        this.state = initial;
        await this.writeToPostgres(initial);
      }
    } catch (err) {
      this.lastCheckedAt = new Date().toISOString();
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      this.lastConnected = false;
      this.lastError = err instanceof Error ? err.message : 'Gagal terhubung ke PostgreSQL.';
      logger.error('POSTGRES_INIT_FAILED', { details: { message: this.lastError } });
    }
  }

  private ensureSeedKnowledgeDocuments(
    state: StoreState,
    existingDocIdByCode?: Map<string, string>,
    existingVerIdByKey?: Map<string, string>
  ): void {
    const { documents, versions } = buildSeedKnowledge();
    for (const doc of documents) {
      if (!state.knowledgeDocuments.some((existing) => existing.documentCode === doc.documentCode)) {
        const mappedDocId = existingDocIdByCode?.get(doc.documentCode) ?? doc.id;
        const docVersions = versions.filter((v) => v.documentId === doc.id);
        let mappedCurrentVerId = doc.currentVersionId;
        for (const ver of docVersions) {
          const mappedVerId = existingVerIdByKey?.get(`${mappedDocId}:${ver.versionNumber}`) ?? ver.id;
          if (ver.id === doc.currentVersionId) {
            mappedCurrentVerId = mappedVerId;
          }
          const verToInsert = { ...ver, id: mappedVerId, documentId: mappedDocId };
          if (!state.knowledgeVersions.some((existingVer) => existingVer.id === verToInsert.id)) {
            state.knowledgeVersions.push(verToInsert);
          }
        }
        state.knowledgeDocuments.push({
          ...doc,
          id: mappedDocId,
          currentVersionId: mappedCurrentVerId,
        });
      }
    }
  }

  private async writeToPostgres(state: StoreState): Promise<void> {
    const pool = this.ensurePool();
    if (!pool) return;
    await syncStateInTransaction(pool, state);
  }

  public async flush(): Promise<void> {
    await this.persistQueue;
  }

  public getStatus(): IntegrationServiceStatus {
    const dbUrl = this.getDatabaseUrl();
    const configured = Boolean(dbUrl);
    if (!configured) {
      return {
        name: 'PostgreSQL Database',
        configured: false,
        connected: false,
        mode: 'SIMULATED_DEV',
        healthState: 'DEVELOPMENT_MODE',
        requiredEnvVars: ['DATABASE_URL'],
        missingEnvVars: ['DATABASE_URL'],
        endpointSummary: null,
        lastCheckedAt: this.lastCheckedAt,
        lastLatencyMs: null,
        lastError: null,
        detail:
          'DATABASE_URL belum diatur. Menggunakan penyimpanan pengembangan lokal terisolasi (SIMULATED_DEV) dengan kontrak yang kompatibel dengan skema PostgreSQL.',
      };
    }

    const summary = safePostgresSummary(dbUrl);
    return {
      name: 'PostgreSQL Database',
      configured: true,
      connected: this.lastConnected,
      mode: 'LIVE',
      healthState: this.lastConnected ? 'CONNECTED' : 'DISCONNECTED',
      requiredEnvVars: ['DATABASE_URL'],
      missingEnvVars: [],
      endpointSummary: summary,
      lastCheckedAt: this.lastCheckedAt,
      lastLatencyMs: this.lastLatencyMs,
      lastError: this.lastError,
      detail: this.lastConnected
        ? `Terhubung ke PostgreSQL (${summary ?? 'configured'}) menggunakan driver pg.`
        : `DATABASE_URL terkonfigurasi (${summary ?? 'invalid'}), namun koneksi PostgreSQL belum terverifikasi atau terputus.`,
    };
  }

  public async ping(): Promise<{
    ok: boolean;
    mode: 'LIVE' | 'SIMULATED_DEV';
    healthState: 'CONNECTED' | 'DISCONNECTED' | 'DEVELOPMENT_MODE';
    latencyMs: number | null;
    message: string;
  }> {
    this.lastCheckedAt = new Date().toISOString();
    const pool = this.ensurePool();
    if (!pool) {
      this.lastConnected = false;
      this.lastLatencyMs = null;
      this.lastError = null;
      return {
        ok: true,
        mode: 'SIMULATED_DEV',
        healthState: 'DEVELOPMENT_MODE',
        latencyMs: null,
        message: 'DATABASE_URL belum diatur; berjalan dalam mode SIMULATED_DEV lokal.',
      };
    }

    const started = Date.now();
    try {
      await pool.query('SELECT 1');
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      this.lastConnected = true;
      this.lastError = null;
      return {
        ok: true,
        mode: 'LIVE',
        healthState: 'CONNECTED',
        latencyMs: this.lastLatencyMs,
        message: `Koneksi PostgreSQL berhasil diverifikasi (${this.lastLatencyMs} ms).`,
      };
    } catch (err) {
      this.lastLatencyMs = Math.max(Date.now() - started, 1);
      this.lastConnected = false;
      this.lastError = err instanceof Error ? err.message : 'Gagal terhubung ke PostgreSQL.';
      return {
        ok: false,
        mode: 'LIVE',
        healthState: 'DISCONNECTED',
        latencyMs: this.lastLatencyMs,
        message: `Koneksi PostgreSQL gagal: ${this.lastError}`,
      };
    }
  }

  private loadLocal(): StoreState {
    const { file } = resolveStorePaths();
    try {
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, 'utf8');
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && parsed.schemaVersion === '1.0' && Array.isArray(parsed.agents)) {
          if (!Array.isArray(parsed.processedCallbacks)) parsed.processedCallbacks = [];
          if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
          if (!Array.isArray(parsed.assets)) parsed.assets = [];
          return parsed;
        }
      }
    } catch {
      // Fall through to fresh state
    }
    const fresh = createInitialState();
    this.persistLocal(fresh);
    return fresh;
  }

  private persistLocal(state: StoreState): void {
    const { dir, file } = resolveStorePaths();
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf8');
      fs.renameSync(tmp, file);
    } catch {
      // Keep in-memory state if filesystem is read-only
    }
  }

  private persist(state: StoreState): void {
    if (this.getDatabaseUrl()) {
      const snapshot = JSON.parse(JSON.stringify(state)) as StoreState;
      this.persistQueue = this.persistQueue
        .then(() => this.writeToPostgres(snapshot))
        .catch((err) => {
          this.lastError = err instanceof Error ? err.message : 'Gagal menyimpan state ke PostgreSQL.';
          logger.error('POSTGRES_SYNC_FAILED', { details: { message: this.lastError } });
        });
      return;
    }
    this.persistLocal(state);
  }

  public read(): Readonly<StoreState> {
    return this.state;
  }

  public mutate<T>(fn: (draft: StoreState) => T): T {
    const result = fn(this.state);
    this.persist(this.state);
    return result;
  }

  public nextCode(prefix: string, key: keyof StoreState['counters']): string {
    const next = this.state.counters[key] + 1;
    this.state.counters[key] = next;
    return `${prefix}-${String(next).padStart(4, '0')}`;
  }

  public appendAudit(params: {
    actorType: AuditLog['actorType'];
    actorId: string;
    actorLabel: string;
    action: string;
    entityType: string;
    entityId: string;
    entityCode: string;
    eventPayload: Record<string, unknown>;
    correlationId: string;
  }): AuditLog {
    const redacted = redactSensitiveFields(params.eventPayload);
    const record: AuditLog = {
      id: crypto.randomUUID(),
      actorType: params.actorType,
      actorId: params.actorId,
      actorLabel: params.actorLabel,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      entityCode: params.entityCode,
      eventPayload: redacted,
      correlationId: params.correlationId,
      occurredAt: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(record);
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs.length = 500;
    }
    return record;
  }
}

const SENSITIVE_KEY_PATTERN = /password|secret|token|apikey|api_key|authorization|credential/i;

function redactValue(v: unknown): unknown {
  if (Array.isArray(v)) {
    return v.map((item) => redactValue(item));
  }
  if (v && typeof v === 'object') {
    return redactSensitiveFields(v as Record<string, unknown>);
  }
  return v;
}

export function redactSensitiveFields(input: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactValue(v);
    }
  }
  return out;
}

export const store = new WorkforceStoreAdapter();
