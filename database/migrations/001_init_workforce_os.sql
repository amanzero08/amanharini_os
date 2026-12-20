-- AMANHARINI Workforce OS v1.0 — PostgreSQL Schema Migration
-- Environment Separation: Marketing Operations (Env B) & AI Workspace (Env C) ONLY.
-- NO tables or foreign keys to Consumer Product Personal Journal Data (Env A).

CREATE TABLE IF NOT EXISTS workforce_os_state (
  id TEXT PRIMARY KEY,
  schema_version TEXT NOT NULL DEFAULT '1.0',
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  identity_subject TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  permissions TEXT[] NOT NULL
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS agents (
  id UUID PRIMARY KEY,
  agent_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  mission TEXT NOT NULL,
  runtime TEXT NOT NULL DEFAULT 'HERMES',
  status TEXT NOT NULL DEFAULT 'INACTIVE',
  active_config_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agent_config_versions (
  id UUID PRIMARY KEY,
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  instructions TEXT NOT NULL,
  knowledge_permissions JSONB NOT NULL,
  tool_permissions JSONB NOT NULL,
  execution_settings JSONB NOT NULL,
  constitution_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PROPOSED',
  approved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (agent_id, version)
);

CREATE TABLE IF NOT EXISTS jobs (
  id UUID PRIMARY KEY,
  job_code TEXT UNIQUE NOT NULL,
  job_type TEXT NOT NULL,
  assigned_agent_id UUID NOT NULL REFERENCES agents(id),
  related_content_id UUID,
  conversation_id UUID,
  workflow_code TEXT NOT NULL DEFAULT 'WF-02',
  status TEXT NOT NULL DEFAULT 'QUEUED',
  priority TEXT NOT NULL DEFAULT 'NORMAL',
  input_payload JSONB NOT NULL,
  output_payload JSONB,
  idempotency_key TEXT UNIQUE,
  correlation_id UUID NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_attempts (
  id UUID PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL,
  workflow_execution_id TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL,
  error_code TEXT,
  error_details JSONB,
  UNIQUE (job_id, attempt_number)
);

CREATE TABLE IF NOT EXISTS job_events (
  id UUID PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS outbox_events (
  id UUID PRIMARY KEY,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  correlation_id UUID NOT NULL,
  dispatched_at TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content_items (
  id UUID PRIMARY KEY,
  content_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  pillar TEXT NOT NULL,
  theme TEXT,
  series TEXT NOT NULL,
  format TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'IDEA',
  campaign_id UUID,
  owner_agent TEXT,
  current_version_id UUID,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content_versions (
  id UUID PRIMARY KEY,
  content_id UUID NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  script TEXT NOT NULL,
  caption TEXT NOT NULL,
  research_brief TEXT,
  creative_notes JSONB NOT NULL,
  source_references JSONB NOT NULL,
  constitution_version TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  created_by_agent TEXT,
  created_by_user UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (content_id, version_number)
);

CREATE TABLE IF NOT EXISTS constitutional_reviews (
  id UUID PRIMARY KEY,
  review_code TEXT UNIQUE NOT NULL,
  content_id UUID NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  content_version INTEGER NOT NULL,
  reviewer_agent TEXT NOT NULL DEFAULT 'AH-01',
  constitution_version TEXT NOT NULL,
  decision TEXT NOT NULL,
  alignment TEXT NOT NULL,
  issues JSONB NOT NULL,
  recommendations JSONB NOT NULL,
  human_review_required BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS approvals (
  id UUID PRIMARY KEY,
  approval_code TEXT UNIQUE NOT NULL,
  approval_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id UUID NOT NULL,
  target_code TEXT NOT NULL,
  target_version INTEGER NOT NULL,
  target_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  decision TEXT,
  approved_by UUID,
  decided_at TIMESTAMPTZ,
  comments TEXT,
  invalidated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS knowledge_documents (
  id UUID PRIMARY KEY,
  document_code TEXT UNIQUE NOT NULL,
  collection_code TEXT NOT NULL,
  title TEXT NOT NULL,
  access_level TEXT NOT NULL DEFAULT 'INTERNAL',
  current_version_id UUID,
  status TEXT NOT NULL DEFAULT 'APPROVED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS knowledge_versions (
  id UUID PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  version_label TEXT NOT NULL,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  approved_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (document_id, version_number)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY,
  actor_type TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  actor_label TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  event_payload JSONB NOT NULL,
  correlation_id UUID NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY,
  campaign_code TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  purpose TEXT NOT NULL,
  audience TEXT NOT NULL,
  core_message TEXT NOT NULL,
  communication_objective TEXT NOT NULL,
  cta TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_records (
  id UUID PRIMARY KEY,
  record_code TEXT UNIQUE NOT NULL,
  stage TEXT NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  source_ref TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
