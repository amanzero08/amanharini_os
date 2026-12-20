import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Agent,
  AgentConfigVersion,
  Approval,
  AuditLog,
  Campaign,
  ConstitutionalReview,
  ContentItem,
  ContentVersion,
  Conversation,
  ConversationMessage,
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
  mode: 'SIMULATED_DEV';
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

/**
 * Persistence Adapter preserving PostgreSQL contract boundaries.
 * When DATABASE_URL is absent, operates strictly in isolated SIMULATED_DEV mode
 * backed by a local JSON file (never Firebase/Firestore).
 */
class WorkforceStoreAdapter {
  private state: StoreState;
  private readonly isPostgresConfigured: boolean;

  constructor() {
    this.isPostgresConfigured = Boolean(process.env.DATABASE_URL?.trim());
    this.state = this.load();
  }

  public getStatus() {
    const configured = Boolean(process.env.DATABASE_URL?.trim());
    return {
      name: 'PostgreSQL Database',
      configured,
      connected: false,
      mode: 'SIMULATED_DEV' as const,
      healthState: configured ? ('DISCONNECTED' as const) : ('DEVELOPMENT_MODE' as const),
      requiredEnvVars: ['DATABASE_URL'],
      missingEnvVars: configured ? [] : ['DATABASE_URL'],
      endpointSummary: configured ? 'PostgreSQL (Prisma schema ready)' : null,
      lastCheckedAt: null,
      lastLatencyMs: null,
      lastError: configured ? 'Driver Prisma/PostgreSQL runtime belum diaktifkan pada server Node.js ini.' : null,
      detail: configured
        ? 'DATABASE_URL terdeteksi, namun driver Prisma/PostgreSQL runtime tidak aktif di lingkungan pratinjau. Skema PostgreSQL tersedia di database/prisma/schema.prisma.'
        : 'DATABASE_URL belum diatur. Menggunakan penyimpanan pengembangan lokal terisolasi (SIMULATED_DEV) dengan kontrak yang kompatibel dengan skema Prisma PostgreSQL.',
    };
  }

  private load(): StoreState {
    const { file } = resolveStorePaths();
    try {
      if (fs.existsSync(file)) {
        const raw = fs.readFileSync(file, 'utf8');
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && parsed.schemaVersion === '1.0' && Array.isArray(parsed.agents)) {
          if (!Array.isArray(parsed.processedCallbacks)) parsed.processedCallbacks = [];
          if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
          return parsed;
        }
      }
    } catch {
      // Fall through to fresh state
    }
    const fresh = createInitialState();
    this.persist(fresh);
    return fresh;
  }

  private persist(state: StoreState): void {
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
