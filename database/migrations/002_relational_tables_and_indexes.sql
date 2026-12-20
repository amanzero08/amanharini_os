-- AMANHARINI Workforce OS v1.0 — Relational Tables & Indexes (Phase 3)
-- Environment Separation: Marketing Operations (Env B) & AI Workspace (Env C) ONLY.

CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS conversations (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversation_messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  proposed_plan JSONB,
  related_job_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflow_runs (
  id UUID PRIMARY KEY,
  run_code TEXT UNIQUE NOT NULL,
  workflow_code TEXT NOT NULL,
  job_id UUID NOT NULL,
  status TEXT NOT NULL,
  execution_mode TEXT NOT NULL,
  duration_ms INTEGER,
  steps JSONB NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS processed_callbacks (
  callback_id TEXT PRIMARY KEY,
  job_id UUID NOT NULL,
  correlation_id UUID NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_notifications (
  id UUID PRIMARY KEY,
  level TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  job_id UUID,
  job_code TEXT,
  correlation_id UUID,
  target_view TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assets (
  id UUID PRIMARY KEY,
  content_id UUID,
  content_version INTEGER,
  asset_type TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL DEFAULT 0,
  sha256_hash TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS execution_plans (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL,
  plan_status TEXT NOT NULL DEFAULT 'PROPOSED',
  risk_tier TEXT NOT NULL DEFAULT 'LOW',
  steps JSONB NOT NULL,
  knowledge_snapshot JSONB NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_status_created ON jobs (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_occurred ON audit_logs (occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_approvals_status_target ON approvals (status, target_id);
CREATE INDEX IF NOT EXISTS idx_outbox_dispatched ON outbox_events (dispatched_at);
CREATE INDEX IF NOT EXISTS idx_notifications_created ON user_notifications (created_at DESC);
