import { z } from 'zod';

export type RoleCode =
  | 'OWNER'
  | 'ADMINISTRATOR'
  | 'EDITORIAL_MANAGER'
  | 'CREATIVE_CONTRIBUTOR'
  | 'REVIEWER'
  | 'VIEWER';

export type Permission =
  | 'workforce:read'
  | 'workforce:direct'
  | 'content:read'
  | 'content:write'
  | 'content:review'
  | 'approval:editorial'
  | 'approval:production'
  | 'approval:publication'
  | 'approval:governance'
  | 'agent:configure'
  | 'knowledge:write'
  | 'campaign:manage'
  | 'integration:manage'
  | 'user:manage'
  | 'audit:read';

export type AgentStatus = 'ACTIVE' | 'INACTIVE' | 'DISABLED' | 'ERROR';

export type JobStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCEL_REQUESTED'
  | 'CANCELLED'
  | 'WAITING_INPUT'
  | 'WAITING_APPROVAL';

export type JobType =
  | 'RESEARCH_BRIEF'
  | 'IDEA_GENERATION'
  | 'SCRIPT_GENERATION'
  | 'SCRIPT_REVISION'
  | 'CONSTITUTIONAL_REVIEW'
  | 'PRODUCTION_BRIEF'
  | 'WEEKLY_LEARNING'
  | 'CAMPAIGN_STRATEGY'
  | 'CAMPAIGN_COPY'
  | 'WORKFLOW_SUMMARY'
  | 'STATUS_CHECK';

export type ContentPillar =
  | 'GOODNESS_WE_DO'
  | 'GOODNESS_WE_RECEIVE'
  | 'GOODNESS_WE_WITNESS'
  | 'GOODNESS_WE_REALIZE';

export type CrossCuttingTheme = 'LIFE_AS_IT_IS' | 'REFLECTION_AND_AWARENESS';

export type EditorialSeries =
  | 'Little Goodness'
  | 'Life, As It Is'
  | 'A Moment to Notice'
  | 'Remembering What Matters'
  | 'Behind amanharini';

export type ContentFormat =
  | 'SHORT_VIDEO'
  | 'CAROUSEL'
  | 'CAPTION'
  | 'VOICE_OVER'
  | 'ARTICLE'
  | 'LANDING_PAGE';

export type ContentStatus =
  | 'IDEA'
  | 'RESEARCHED'
  | 'DRAFT'
  | 'CONSTITUTIONAL_REVIEW'
  | 'HUMAN_REVIEW'
  | 'APPROVED'
  | 'PRODUCTION'
  | 'FINAL_REVIEW'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'EVALUATED'
  | 'REVISE'
  | 'REJECTED'
  | 'ON_HOLD'
  | 'FAILED';

export type ApprovalType = 'EDITORIAL' | 'PRODUCTION' | 'PUBLICATION' | 'GOVERNANCE';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED' | 'INVALIDATED';
export type ApprovalDecision = 'APPROVE' | 'REQUEST_REVISION' | 'REJECT';

export type ReviewDecision = 'ACCEPT' | 'REVISE' | 'REJECT';
export type ConstitutionalAlignment = 'FULL' | 'PARTIAL' | 'MISALIGNED';

export type KnowledgeCollectionCode =
  | 'KB-01'
  | 'KB-02'
  | 'KB-03'
  | 'KB-04'
  | 'KB-05'
  | 'KB-06'
  | 'KB-07'
  | 'KB-08';

export type CampaignStatus =
  | 'DRAFT'
  | 'STRATEGY_REVIEW'
  | 'APPROVED'
  | 'IN_PRODUCTION'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'EVALUATED'
  | 'CANCELLED';

export type LearningStage = 'OBSERVATION' | 'INSIGHT' | 'RECOMMENDATION' | 'APPROVED_IMPROVEMENT';

export interface RoleDefinition {
  code: RoleCode;
  name: string;
  description: string;
  permissions: Permission[];
}

export const ROLE_DEFINITIONS: Record<RoleCode, RoleDefinition> = {
  OWNER: {
    code: 'OWNER',
    name: 'Owner',
    description: 'Pemilik otoritas tertinggi untuk keputusan strategis, konstitusi, dan persetujuan publikasi.',
    permissions: [
      'workforce:read',
      'workforce:direct',
      'content:read',
      'content:write',
      'content:review',
      'approval:editorial',
      'approval:production',
      'approval:publication',
      'approval:governance',
      'agent:configure',
      'knowledge:write',
      'campaign:manage',
      'integration:manage',
      'user:manage',
      'audit:read',
    ],
  },
  ADMINISTRATOR: {
    code: 'ADMINISTRATOR',
    name: 'Administrator',
    description: 'Mengelola integrasi teknis, konfigurasi agent, dan akses pengguna. Tidak dapat mengubah konstitusi atau menyetujui publikasi.',
    permissions: [
      'workforce:read',
      'workforce:direct',
      'content:read',
      'agent:configure',
      'integration:manage',
      'user:manage',
      'audit:read',
    ],
  },
  EDITORIAL_MANAGER: {
    code: 'EDITORIAL_MANAGER',
    name: 'Editorial Manager',
    description: 'Mengelola editorial brief, memilih ide, meminta draft, dan mengajukan tinjauan editorial.',
    permissions: [
      'workforce:read',
      'workforce:direct',
      'content:read',
      'content:write',
      'content:review',
      'approval:editorial',
      'knowledge:write',
      'campaign:manage',
      'audit:read',
    ],
  },
  CREATIVE_CONTRIBUTOR: {
    code: 'CREATIVE_CONTRIBUTOR',
    name: 'Creative Contributor',
    description: 'Mengembangkan materi konten, menyusun draft, dan meminta revisi kreatif.',
    permissions: ['workforce:read', 'workforce:direct', 'content:read', 'content:write'],
  },
  REVIEWER: {
    code: 'REVIEWER',
    name: 'Reviewer',
    description: 'Memeriksa hasil pekerjaan, membaca riwayat versi, dan memberi keputusan sesuai cakupan otoritas.',
    permissions: ['workforce:read', 'content:read', 'content:review', 'approval:editorial', 'approval:production', 'audit:read'],
  },
  VIEWER: {
    code: 'VIEWER',
    name: 'Viewer',
    description: 'Akses baca saja untuk memantau aktivitas dan status operasional.',
    permissions: ['workforce:read', 'content:read'],
  },
};

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  roles: RoleCode[];
  permissions: Permission[];
  status: 'ACTIVE' | 'DISABLED';
  createdAt: string;
}

export interface AgentConfigVersion {
  id: string;
  agentId: string;
  version: number;
  instructions: string;
  knowledgePermissions: KnowledgeCollectionCode[];
  toolPermissions: string[];
  executionSettings: {
    maxRevisions: number;
    timeoutMs: number;
    temperatureNote: string;
  };
  constitutionVersion: string;
  status: 'PROPOSED' | 'APPROVED' | 'SUPERSEDED' | 'REJECTED';
  approvedBy: string | null;
  createdBy: string;
  createdAt: string;
}

export interface Agent {
  id: string;
  agentCode: string;
  name: string;
  mission: string;
  responsibilities: string[];
  restrictions: string[];
  runtime: 'HERMES';
  mvpActive: boolean;
  status: AgentStatus;
  activeConfigId: string;
  createdAt: string;
  updatedAt: string;
}

export interface JobAttempt {
  id: string;
  jobId: string;
  attemptNumber: number;
  workflowExecutionId: string;
  startedAt: string;
  completedAt: string | null;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  errorCode: string | null;
  errorDetails: Record<string, unknown> | null;
}

export interface JobEvent {
  id: string;
  jobId: string;
  eventType: string;
  actorType: 'HUMAN' | 'AGENT' | 'SYSTEM';
  actorId: string;
  actorLabel: string;
  payload: Record<string, unknown>;
  occurredAt: string;
}

export interface Job {
  id: string;
  jobCode: string;
  jobType: JobType;
  assignedAgentCode: string;
  relatedContentId: string | null;
  relatedContentCode: string | null;
  conversationId: string | null;
  workflowCode: string;
  status: JobStatus;
  priority: 'LOW' | 'NORMAL' | 'HIGH';
  executionMode: 'LIVE' | 'SIMULATED_DEV';
  inputPayload: Record<string, unknown>;
  outputPayload: Record<string, unknown> | null;
  idempotencyKey: string | null;
  correlationId: string;
  createdBy: string;
  createdByLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowRun {
  id: string;
  executionCode: string;
  workflowCode: string;
  workflowName: string;
  jobId: string;
  jobCode: string;
  contentCode: string | null;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  mode: 'LIVE' | 'SIMULATED_DEV';
  steps: Array<{ name: string; status: 'COMPLETED' | 'FAILED' | 'SKIPPED'; durationMs: number; note?: string }>;
  durationMs: number;
  errorMessage: string | null;
  correlationId: string;
  startedAt: string;
  completedAt: string | null;
}

export interface ContentAsset {
  id: string;
  contentId: string;
  contentVersion: number;
  fileName: string;
  assetType: 'IMAGE' | 'AUDIO' | 'VIDEO' | 'DOCUMENT';
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  sha256Hash: string;
  storageMode: 'LIVE' | 'SIMULATED_DEV';
  createdBy: string;
  createdByLabel: string;
  createdAt: string;
}

export interface ContentVersion {
  id: string;
  contentId: string;
  versionNumber: number;
  title: string;
  script: string;
  caption: string;
  researchBrief: string;
  creativeNotes: string[];
  sourceReferences: string[];
  constitutionVersion: string;
  contentHash: string;
  createdByAgent: string | null;
  createdByUser: string | null;
  createdByLabel: string;
  createdAt: string;
}

export interface ConstitutionalIssue {
  rule: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
}

export interface ConstitutionalReview {
  id: string;
  reviewCode: string;
  contentId: string;
  contentCode: string;
  contentVersion: number;
  reviewerAgent: string;
  constitutionVersion: string;
  decision: ReviewDecision;
  alignment: ConstitutionalAlignment;
  issues: ConstitutionalIssue[];
  recommendations: string[];
  humanReviewRequired: boolean;
  executionMode: 'LIVE' | 'SIMULATED_DEV';
  createdAt: string;
}

export interface ProductionBriefOutput {
  visual_concept: string;
  shot_list: string[];
  asset_checklist: string[];
  audio_notes: string;
  accessibility_notes: string;
}

export interface ContentItem {
  id: string;
  contentCode: string;
  title: string;
  pillar: ContentPillar;
  theme: CrossCuttingTheme | null;
  series: EditorialSeries;
  format: ContentFormat;
  status: ContentStatus;
  campaignId: string | null;
  ownerAgent: string;
  constitutionVersion: string;
  currentVersionNumber: number;
  currentVersionId: string;
  approvalStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED';
  productionBrief?: ProductionBriefOutput | null;
  sourceNote: string;
  createdBy: string;
  createdByLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface Approval {
  id: string;
  approvalCode: string;
  approvalType: ApprovalType;
  targetType: 'CONTENT' | 'AGENT_CONFIG' | 'KNOWLEDGE' | 'CAMPAIGN';
  targetId: string;
  targetCode: string;
  targetTitle: string;
  targetVersion: number;
  targetHash: string;
  status: ApprovalStatus;
  decision: ApprovalDecision | null;
  requestedBy: string;
  requestedByLabel: string;
  approvedBy: string | null;
  approvedByLabel: string | null;
  decidedAt: string | null;
  comments: string | null;
  creativeRubric?: CreativeRubricScore | null;
  invalidatedAt: string | null;
  invalidatedReason: string | null;
  createdAt: string;
}

export interface KnowledgeVersion {
  id: string;
  documentId: string;
  versionNumber: number;
  versionLabel: string;
  summary: string;
  body: string;
  contentHash: string;
  status: 'DRAFT' | 'APPROVED' | 'SUPERSEDED';
  approvedByLabel: string | null;
  createdByLabel: string;
  createdAt: string;
}

export interface KnowledgeDocument {
  id: string;
  documentCode: string;
  collectionCode: KnowledgeCollectionCode;
  collectionName: string;
  title: string;
  accessLevel: 'INTERNAL' | 'RESTRICTED';
  priorityRank: number;
  status: 'DRAFT' | 'APPROVED';
  currentVersionId: string;
  currentVersionLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreativeRubricScore {
  clarity: number;
  philosophyFit: number;
  emotionalWarmth: number;
  originality: number;
  average: number;
}

export type CapabilityCode =
  | 'PLAN_TASK'
  | 'RESEARCH'
  | 'IDEATE'
  | 'WRITE_DRAFT'
  | 'REVISE_DRAFT'
  | 'CONSTITUTIONAL_REVIEW'
  | 'PRODUCTION_BRIEF'
  | 'WEEKLY_LEARNING'
  | 'CAMPAIGN_STRATEGY'
  | 'CAMPAIGN_COPY';

export interface CapabilityDefinition {
  code: CapabilityCode;
  jobTypes: JobType[];
  allowedAgents: string[];
  allowedTools: string[];
  riskTier: 'LOW' | 'MEDIUM' | 'HIGH';
}

export const CAPABILITY_REGISTRY: Record<CapabilityCode, CapabilityDefinition> = {
  PLAN_TASK: {
    code: 'PLAN_TASK',
    jobTypes: ['WORKFLOW_SUMMARY', 'STATUS_CHECK'],
    allowedAgents: ['AH-00'],
    allowedTools: ['job_planner', 'status_lookup'],
    riskTier: 'LOW',
  },
  RESEARCH: {
    code: 'RESEARCH',
    jobTypes: ['RESEARCH_BRIEF'],
    allowedAgents: ['AH-02', 'AH-00'],
    allowedTools: ['public_research', 'knowledge_lookup'],
    riskTier: 'LOW',
  },
  IDEATE: {
    code: 'IDEATE',
    jobTypes: ['IDEA_GENERATION'],
    allowedAgents: ['AH-05', 'AH-02', 'AH-00'],
    allowedTools: ['idea_synthesizer', 'knowledge_lookup'],
    riskTier: 'LOW',
  },
  WRITE_DRAFT: {
    code: 'WRITE_DRAFT',
    jobTypes: ['SCRIPT_GENERATION'],
    allowedAgents: ['AH-05'],
    allowedTools: ['draft_writer', 'knowledge_lookup'],
    riskTier: 'MEDIUM',
  },
  REVISE_DRAFT: {
    code: 'REVISE_DRAFT',
    jobTypes: ['SCRIPT_REVISION'],
    allowedAgents: ['AH-05'],
    allowedTools: ['draft_reviser', 'knowledge_lookup'],
    riskTier: 'MEDIUM',
  },
  CONSTITUTIONAL_REVIEW: {
    code: 'CONSTITUTIONAL_REVIEW',
    jobTypes: ['CONSTITUTIONAL_REVIEW'],
    allowedAgents: ['AH-01'],
    allowedTools: ['constitution_checker'],
    riskTier: 'HIGH',
  },
  PRODUCTION_BRIEF: {
    code: 'PRODUCTION_BRIEF',
    jobTypes: ['PRODUCTION_BRIEF'],
    allowedAgents: ['AH-06'],
    allowedTools: ['storyboard_planner'],
    riskTier: 'LOW',
  },
  WEEKLY_LEARNING: {
    code: 'WEEKLY_LEARNING',
    jobTypes: ['WEEKLY_LEARNING'],
    allowedAgents: ['AH-07'],
    allowedTools: ['learning_summarizer'],
    riskTier: 'LOW',
  },
  CAMPAIGN_STRATEGY: {
    code: 'CAMPAIGN_STRATEGY',
    jobTypes: ['CAMPAIGN_STRATEGY'],
    allowedAgents: ['AH-03'],
    allowedTools: ['campaign_brief_builder'],
    riskTier: 'MEDIUM',
  },
  CAMPAIGN_COPY: {
    code: 'CAMPAIGN_COPY',
    jobTypes: ['CAMPAIGN_COPY'],
    allowedAgents: ['AH-04'],
    allowedTools: ['concept_generator'],
    riskTier: 'LOW',
  },
};

export function validateAgentCapability(
  jobType: JobType,
  agentCode: string
): { ok: true; capability: CapabilityDefinition } | { ok: false; message: string } {
  const cap = Object.values(CAPABILITY_REGISTRY).find((c) => c.jobTypes.includes(jobType));
  if (!cap) {
    return { ok: false, message: `Tidak ada capability terdaftar untuk jobType ${jobType}.` };
  }
  if (!cap.allowedAgents.includes(agentCode)) {
    return {
      ok: false,
      message: `Agent ${agentCode} tidak diizinkan untuk capability ${cap.code} (${jobType}). Diizinkan: ${cap.allowedAgents.join(', ')}.`,
    };
  }
  return { ok: true, capability: cap };
}

export interface ExecutionPlanStep {
  stepId: string;
  capability: CapabilityCode;
  agentCode: string;
  dependsOn: string[];
  description: string;
}

export interface ProposedJobPlan {
  planId: string;
  planStatus?: 'PROPOSED' | 'VALIDATED' | 'AUTHORIZED' | 'REJECTED' | 'EXPIRED';
  riskTier?: 'LOW' | 'MEDIUM' | 'HIGH';
  knowledgeSnapshot?: { constitutionVersion: string; collections: KnowledgeCollectionCode[] };
  steps?: ExecutionPlanStep[];
  intentSummary: string;
  jobType: JobType;
  assignedAgentCode: string;
  workflowCode: string;
  supportingAgents: string[];
  knowledgeUsed: KnowledgeCollectionCode[];
  expectedOutput: string;
  approvalRequired: string;
  permissionCheck: 'ALLOWED' | 'REQUIRES_ROLE';
  permissionNote: string;
  targetContentId: string | null;
  targetContentCode: string | null;
  parameters: Record<string, unknown>;
  executedJobId: string | null;
  executedJobCode: string | null;
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  role: 'USER' | 'COORDINATOR' | 'SYSTEM';
  content: string;
  proposedPlan?: ProposedJobPlan | null;
  linkedJobCode?: string | null;
  linkedContentCode?: string | null;
  executionMode?: 'LIVE' | 'SIMULATED_DEV';
  createdByLabel: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  workspace: string;
  linkedContentId: string | null;
  linkedContentCode: string | null;
  status: 'ACTIVE' | 'ARCHIVED';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignStrategyOutput {
  positioning: string;
  audience_segments: string[];
  key_messages: string[];
  channel_plan: string[];
  evaluation_criteria: string[];
}

export interface CampaignCopyOutput {
  angles: string[];
  copy_variants: Array<{ channel: string; hook: string; body: string; cta: string }>;
}

export interface Campaign {
  id: string;
  campaignCode: string;
  name: string;
  purpose: string;
  audience: string;
  coreMessage: string;
  communicationObjective: string;
  cta: string;
  status: CampaignStatus;
  strategyBrief?: CampaignStrategyOutput | null;
  copyPackage?: CampaignCopyOutput | null;
  startDate: string | null;
  endDate: string | null;
  createdByLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface LearningRecord {
  id: string;
  recordCode: string;
  stage: LearningStage;
  category: 'OPERATIONAL' | 'EDITORIAL' | 'CAMPAIGN';
  title: string;
  body: string;
  sourceRef: string | null;
  status: 'PENDING_REVIEW' | 'APPROVED' | 'ARCHIVED';
  decidedByLabel?: string | null;
  decidedAt?: string | null;
  createdByLabel: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorType: 'HUMAN' | 'AGENT' | 'SYSTEM';
  actorId: string;
  actorLabel: string;
  action: string;
  entityType: string;
  entityId: string;
  entityCode: string;
  eventPayload: Record<string, unknown>;
  correlationId: string;
  occurredAt: string;
}

export interface OutboxEvent {
  id: string;
  eventType: string;
  correlationId: string;
  payload: Record<string, unknown>;
  dispatchedAt: string | null;
  attempts: number;
  lastError: string | null;
  createdAt: string;
}

export interface WorkflowDefinition {
  code: string;
  name: string;
  description: string;
  trigger: string;
  primaryAgents: string[];
  output: string;
  mvpEnabled: boolean;
}

export type IntegrationHealthState = 'CONNECTED' | 'DISCONNECTED' | 'DEVELOPMENT_MODE';

export interface IntegrationServiceStatus {
  name: string;
  configured: boolean;
  connected: boolean;
  mode: 'LIVE' | 'SIMULATED_DEV';
  healthState: IntegrationHealthState;
  requiredEnvVars: string[];
  missingEnvVars: string[];
  endpointSummary: string | null;
  lastCheckedAt: string | null;
  lastLatencyMs: number | null;
  lastError: string | null;
  detail: string;
}

export interface IntegrationStatus {
  postgres: IntegrationServiceStatus;
  hermes: IntegrationServiceStatus;
  n8n: IntegrationServiceStatus;
  storage: IntegrationServiceStatus;
}

export interface ProcessedCallback {
  callbackId: string;
  jobId: string;
  jobCode: string;
  executionId: string | null;
  correlationId: string;
  status: 'COMPLETED' | 'FAILED';
  receivedAt: string;
}

export interface UserNotification {
  id: string;
  level: 'info' | 'warning' | 'success' | 'error';
  title: string;
  message: string;
  jobId: string | null;
  jobCode: string | null;
  correlationId: string | null;
  targetView: string;
  read: boolean;
  createdAt: string;
}

// Validation schemas
export const bootstrapSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  displayName: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(80),
  password: z.string().min(8, 'Kata sandi minimal 8 karakter.').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

export const uploadAssetSchema = z.object({
  fileName: z.string().trim().min(1).max(160),
  mimeType: z.enum([
    'image/png',
    'image/jpeg',
    'image/webp',
    'audio/mpeg',
    'audio/wav',
    'video/mp4',
    'application/pdf',
    'text/plain',
  ]),
  assetType: z.enum(['IMAGE', 'AUDIO', 'VIDEO', 'DOCUMENT']).optional(),
  contentBase64: z.string().min(1).max(7_500_000),
  versionNumber: z.number().int().positive().optional(),
});

export const createContentSchema = z.object({
  title: z.string().trim().min(3, 'Judul minimal 3 karakter.').max(160),
  pillar: z.enum(['GOODNESS_WE_DO', 'GOODNESS_WE_RECEIVE', 'GOODNESS_WE_WITNESS', 'GOODNESS_WE_REALIZE']),
  theme: z.enum(['LIFE_AS_IT_IS', 'REFLECTION_AND_AWARENESS']).nullable().optional(),
  series: z.enum([
    'Little Goodness',
    'Life, As It Is',
    'A Moment to Notice',
    'Remembering What Matters',
    'Behind amanharini',
  ]),
  format: z.enum(['SHORT_VIDEO', 'CAROUSEL', 'CAPTION', 'VOICE_OVER', 'ARTICLE', 'LANDING_PAGE']),
  campaignId: z.string().uuid().nullable().optional(),
  sourceNote: z.string().trim().max(400).optional(),
  initialScript: z.string().max(12000).optional(),
  initialCaption: z.string().max(4000).optional(),
});

export const createContentVersionSchema = z.object({
  title: z.string().trim().min(3).max(160),
  script: z.string().min(1, 'Naskah tidak boleh kosong.').max(16000),
  caption: z.string().max(4000).default(''),
  researchBrief: z.string().max(8000).optional(),
  creativeNotes: z.array(z.string().max(400)).optional(),
  sourceReferences: z.array(z.string().max(400)).optional(),
});

export const createJobSchema = z.object({
  jobType: z.enum([
    'RESEARCH_BRIEF',
    'IDEA_GENERATION',
    'SCRIPT_GENERATION',
    'SCRIPT_REVISION',
    'CONSTITUTIONAL_REVIEW',
    'PRODUCTION_BRIEF',
    'WEEKLY_LEARNING',
    'CAMPAIGN_STRATEGY',
    'CAMPAIGN_COPY',
    'WORKFLOW_SUMMARY',
    'STATUS_CHECK',
  ]),
  assignedAgentCode: z.string().regex(/^AH-0[0-7]$/),
  relatedContentId: z.string().uuid().nullable().optional(),
  conversationId: z.string().uuid().nullable().optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH']).default('NORMAL'),
  input: z.record(z.string(), z.unknown()).default({}),
  idempotencyKey: z.string().trim().min(3).max(128).optional(),
});

export const creativeRubricSchema = z.object({
  clarity: z.number().int().min(1).max(5),
  philosophyFit: z.number().int().min(1).max(5),
  emotionalWarmth: z.number().int().min(1).max(5),
  originality: z.number().int().min(1).max(5),
  average: z.number().min(1).max(5),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REQUEST_REVISION', 'REJECT']),
  comments: z.string().trim().max(2000).optional(),
  creativeRubric: creativeRubricSchema.optional(),
  expectedVersion: z.number().int().positive().optional(),
  expectedHash: z.string().min(8).max(128).optional(),
});

export const proposeAgentConfigSchema = z.object({
  instructions: z.string().trim().min(20).max(8000),
  knowledgePermissions: z.array(
    z.enum(['KB-01', 'KB-02', 'KB-03', 'KB-04', 'KB-05', 'KB-06', 'KB-07', 'KB-08'])
  ).min(1),
  toolPermissions: z.array(z.string().trim().min(2).max(60)),
  maxRevisions: z.number().int().min(1).max(5).default(2),
  timeoutMs: z.number().int().min(5000).max(120000).default(30000),
});

export const createKnowledgeDocSchema = z.object({
  collectionCode: z.enum(['KB-01', 'KB-02', 'KB-03', 'KB-04', 'KB-05', 'KB-06', 'KB-07', 'KB-08']),
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(5).max(600),
  body: z.string().trim().min(20).max(24000),
  accessLevel: z.enum(['INTERNAL', 'RESTRICTED']).default('INTERNAL'),
});

export const createKnowledgeVersionSchema = z.object({
  versionLabel: z.string().trim().min(1).max(24),
  summary: z.string().trim().min(5).max(600),
  body: z.string().trim().min(20).max(24000),
});

export const createCampaignSchema = z.object({
  name: z.string().trim().min(3).max(120),
  purpose: z.string().trim().min(5).max(800),
  audience: z.string().trim().min(3).max(400),
  coreMessage: z.string().trim().min(5).max(1200),
  communicationObjective: z.string().trim().min(5).max(600),
  cta: z.string().trim().min(3).max(400),
  startDate: z.string().nullable().optional(),
  endDate: z.string().nullable().optional(),
});

export const createLearningSchema = z.object({
  stage: z.enum(['OBSERVATION', 'INSIGHT', 'RECOMMENDATION']),
  category: z.enum(['OPERATIONAL', 'EDITORIAL', 'CAMPAIGN']),
  title: z.string().trim().min(3).max(140),
  body: z.string().trim().min(10).max(3000),
  sourceRef: z.string().trim().max(120).optional(),
});

export const createUserSchema = z.object({
  email: z.string().trim().email(),
  displayName: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  roles: z.array(
    z.enum(['OWNER', 'ADMINISTRATOR', 'EDITORIAL_MANAGER', 'CREATIVE_CONTRIBUTOR', 'REVIEWER', 'VIEWER'])
  ).min(1),
});

// Integration validation schemas (Hermes Agent & n8n boundaries)
export const hermesAgentInputSchema = z.object({
  jobId: z.string().min(1),
  jobCode: z.string().min(1),
  correlationId: z.string().min(1),
  agentCode: z.string().regex(/^AH-0[0-7]$/),
  agentConfigVersion: z.number().int().positive(),
  instructions: z.string().min(1).max(12000),
  constitutionVersion: z.string().min(1),
  taskType: z.enum([
    'RESEARCH_BRIEF',
    'IDEA_GENERATION',
    'SCRIPT_GENERATION',
    'SCRIPT_REVISION',
    'CONSTITUTIONAL_REVIEW',
    'PRODUCTION_BRIEF',
    'WEEKLY_LEARNING',
    'CAMPAIGN_STRATEGY',
    'CAMPAIGN_COPY',
    'WORKFLOW_SUMMARY',
    'STATUS_CHECK',
  ]),
  knowledgeContext: z.array(
    z.object({
      code: z.string().min(1),
      title: z.string().min(1),
      summary: z.string(),
    })
  ),
  input: z.record(z.string(), z.unknown()),
});

export const constitutionalReviewOutputSchema = z.object({
  decision: z.enum(['ACCEPT', 'REVISE', 'REJECT']),
  alignment: z.enum(['FULL', 'PARTIAL', 'MISALIGNED']),
  issues: z.array(
    z.object({
      rule: z.string().min(1),
      severity: z.enum(['LOW', 'MEDIUM', 'HIGH']),
      description: z.string().min(1),
    })
  ),
  recommendations: z.array(z.string()),
  human_review_required: z.boolean().default(true),
});

export const researchBriefOutputSchema = z.object({
  topic: z.string().min(1),
  research_brief: z.string().min(1),
  opportunities: z.array(z.string()).default([]),
  references: z.array(z.string()).default([]),
});

export const ideaGenerationOutputSchema = z.object({
  ideas: z.array(
    z.object({
      index: z.number().int().positive(),
      title: z.string().min(1),
      angle: z.string().min(1),
    })
  ).min(1),
});

export const scriptOutputSchema = z.object({
  title: z.string().min(1),
  script: z.string().min(1),
  caption: z.string().default(''),
  creative_notes: z.array(z.string()).default([]),
  references: z.array(z.string()).default([]),
});

export const productionBriefOutputSchema = z.object({
  visual_concept: z.string().min(1),
  shot_list: z.array(z.string()).min(1),
  asset_checklist: z.array(z.string()).default([]),
  audio_notes: z.string().default(''),
  accessibility_notes: z.string().default(''),
});

export const weeklyLearningOutputSchema = z.object({
  period_summary: z.string().min(1),
  top_patterns: z.array(z.string()).default([]),
  constitutional_watchouts: z.array(z.string()).default([]),
  recommendations: z.array(z.string()).min(1),
});

export const campaignStrategyOutputSchema = z.object({
  positioning: z.string().min(1),
  audience_segments: z.array(z.string()).min(1),
  key_messages: z.array(z.string()).min(1),
  channel_plan: z.array(z.string()).default([]),
  evaluation_criteria: z.array(z.string()).default([]),
});

export const campaignCopyOutputSchema = z.object({
  angles: z.array(z.string()).min(1),
  copy_variants: z
    .array(
      z.object({
        channel: z.string().min(1),
        hook: z.string().min(1),
        body: z.string().min(1),
        cta: z.string().default(''),
      })
    )
    .min(1),
});

export const summaryOutputSchema = z.object({
  summary: z.string().min(1),
  notes: z.array(z.string()).default([]),
});

export const n8nCallbackSchema = z.object({
  job_id: z.string().min(1),
  callback_id: z.string().min(1).max(160).optional(),
  idempotency_key: z.string().min(1).max(160).optional(),
  execution_id: z.string().min(1).max(120).optional(),
  correlation_id: z.string().min(1).max(120).optional(),
  agent_code: z.string().regex(/^AH-0[0-7]$/).optional(),
  status: z.enum(['COMPLETED', 'FAILED']),
  duration_ms: z.number().nonnegative().optional(),
  constitution_version: z.string().min(1).max(32).optional(),
  agent_config_version: z.number().int().positive().optional(),
  model: z.string().min(1).max(120).optional(),
  output: z.record(z.string(), z.unknown()).optional(),
  usage: z
    .object({
      promptTokens: z.number().int().nonnegative(),
      completionTokens: z.number().int().nonnegative(),
      totalTokens: z.number().int().nonnegative(),
      estimatedCostUsd: z.union([z.number().nonnegative(), z.literal('UNKNOWN')]).optional(),
    })
    .optional(),
  error_code: z.string().min(1).max(120).optional(),
  error_message: z.string().max(2000).optional(),
});

export function validateAgentOutputForJobType(
  jobType: JobType,
  output: unknown
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string } {
  const schema =
    jobType === 'CONSTITUTIONAL_REVIEW'
      ? constitutionalReviewOutputSchema
      : jobType === 'RESEARCH_BRIEF'
        ? researchBriefOutputSchema
        : jobType === 'IDEA_GENERATION'
          ? ideaGenerationOutputSchema
          : jobType === 'SCRIPT_GENERATION' || jobType === 'SCRIPT_REVISION'
            ? scriptOutputSchema
            : jobType === 'PRODUCTION_BRIEF'
              ? productionBriefOutputSchema
              : jobType === 'WEEKLY_LEARNING'
                ? weeklyLearningOutputSchema
                : jobType === 'CAMPAIGN_STRATEGY'
                  ? campaignStrategyOutputSchema
                  : jobType === 'CAMPAIGN_COPY'
                    ? campaignCopyOutputSchema
                    : summaryOutputSchema;

  const parsed = schema.safeParse(output);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const fieldPath = issue?.path?.join('.') || 'output';
    return {
      ok: false,
      error: `Validasi output ${jobType} gagal pada "${fieldPath}": ${issue?.message ?? 'struktur tidak sesuai.'}`,
    };
  }
  return { ok: true, data: parsed.data as Record<string, unknown> };
}

export const PILLAR_LABELS: Record<ContentPillar, string> = {
  GOODNESS_WE_DO: 'Goodness We Do',
  GOODNESS_WE_RECEIVE: 'Goodness We Receive',
  GOODNESS_WE_WITNESS: 'Goodness We Witness',
  GOODNESS_WE_REALIZE: 'Goodness We Realize',
};

export const THEME_LABELS: Record<CrossCuttingTheme, string> = {
  LIFE_AS_IT_IS: 'Life As It Is',
  REFLECTION_AND_AWARENESS: 'Reflection & Awareness',
};

export const FORMAT_LABELS: Record<ContentFormat, string> = {
  SHORT_VIDEO: 'Video Pendek',
  CAROUSEL: 'Carousel',
  CAPTION: 'Caption',
  VOICE_OVER: 'Voice-over',
  ARTICLE: 'Artikel',
  LANDING_PAGE: 'Landing Page',
};

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  IDEA: 'Ide',
  RESEARCHED: 'Diriset',
  DRAFT: 'Draft',
  CONSTITUTIONAL_REVIEW: 'Tinjauan Konstitusi',
  HUMAN_REVIEW: 'Menunggu Tinjauan Manusia',
  APPROVED: 'Disetujui',
  PRODUCTION: 'Produksi',
  FINAL_REVIEW: 'Tinjauan Akhir',
  SCHEDULED: 'Terjadwal',
  PUBLISHED: 'Dipublikasikan',
  EVALUATED: 'Dievaluasi',
  REVISE: 'Perlu Revisi',
  REJECTED: 'Ditolak',
  ON_HOLD: 'Ditunda',
  FAILED: 'Gagal',
};

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  QUEUED: 'Antrean',
  RUNNING: 'Berjalan',
  COMPLETED: 'Selesai',
  FAILED: 'Gagal',
  CANCEL_REQUESTED: 'Pembatalan Diminta',
  CANCELLED: 'Dibatalkan',
  WAITING_INPUT: 'Menunggu Masukan',
  WAITING_APPROVAL: 'Menunggu Persetujuan',
};

export const KB_COLLECTION_NAMES: Record<KnowledgeCollectionCode, string> = {
  'KB-01': 'Constitution',
  'KB-02': 'Brand Identity',
  'KB-03': 'Editorial Guidelines',
  'KB-04': 'Audience Research',
  'KB-05': 'Campaign Library',
  'KB-06': 'Content Archive',
  'KB-07': 'Agent Guidelines',
  'KB-08': 'Learning Repository',
};
