import type pg from 'pg';
import type { StoreState } from './store.ts';
import { ROLE_DEFINITIONS } from '../../src/shared/contracts.ts';

const SYSTEM_UUID = '00000000-0000-4000-8000-000000000000';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function toUuidOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) ? trimmed : null;
}

function toUuidOrFallback(value: string | null | undefined, fallback = SYSTEM_UUID): string {
  return toUuidOrNull(value) ?? fallback;
}

/**
 * Persists the authoritative StoreState snapshot AND synchronizes all normalized
 * relational tables inside a single atomic PostgreSQL transaction.
 */
export async function syncStateInTransaction(pool: pg.Pool, state: StoreState): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO workforce_os_state (id, schema_version, state, updated_at)
       VALUES ($1, $2, $3::jsonb, NOW())
       ON CONFLICT (id) DO UPDATE SET
         schema_version = EXCLUDED.schema_version,
         state = EXCLUDED.state,
         updated_at = NOW()`,
      ['primary', state.schemaVersion, JSON.stringify(state)]
    );

    const roleIdByCode = new Map<string, string>();
    for (const def of Object.values(ROLE_DEFINITIONS)) {
      const res = await client.query<{ id: string }>(
        `INSERT INTO roles (id, code, name, description, permissions)
         VALUES (gen_random_uuid(), $1, $2, $3, $4::text[])
         ON CONFLICT (code) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           permissions = EXCLUDED.permissions
         RETURNING id`,
        [def.code, def.name, def.description, def.permissions]
      );
      if (res.rows[0]?.id) {
        roleIdByCode.set(def.code, res.rows[0].id);
      }
    }

    for (const u of state.users) {
      await client.query(
        `INSERT INTO users (id, email, display_name, password_hash, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (id) DO UPDATE SET
           email = EXCLUDED.email,
           display_name = EXCLUDED.display_name,
           password_hash = EXCLUDED.password_hash,
           status = EXCLUDED.status,
           updated_at = EXCLUDED.updated_at`,
        [u.id, u.email, u.displayName, u.passwordHash, u.status, u.createdAt, u.updatedAt]
      );

      for (const roleCode of u.roles) {
        const roleId = roleIdByCode.get(roleCode);
        if (roleId) {
          await client.query(
            `INSERT INTO user_roles (user_id, role_id)
             VALUES ($1, $2)
             ON CONFLICT (user_id, role_id) DO NOTHING`,
            [u.id, roleId]
          );
        }
      }
    }

    for (const s of state.sessions) {
      await client.query(
        `INSERT INTO user_sessions (token_hash, user_id, created_at, expires_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (token_hash) DO UPDATE SET
           expires_at = EXCLUDED.expires_at`,
        [s.tokenHash, s.userId, s.createdAt, s.expiresAt]
      );
    }

    const agentIdByCode = new Map<string, string>();
    for (const a of state.agents) {
      agentIdByCode.set(a.agentCode, a.id);
      await client.query(
        `INSERT INTO agents (id, agent_code, name, mission, runtime, status, active_config_id, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           mission = EXCLUDED.mission,
           status = EXCLUDED.status,
           active_config_id = EXCLUDED.active_config_id,
           updated_at = EXCLUDED.updated_at`,
        [a.id, a.agentCode, a.name, a.mission, a.runtime, a.status, toUuidOrNull(a.activeConfigId), a.createdAt, a.updatedAt]
      );
    }

    for (const cfg of state.agentConfigs) {
      await client.query(
        `INSERT INTO agent_config_versions (id, agent_id, version, instructions, knowledge_permissions, tool_permissions, execution_settings, constitution_version, status, approved_by, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           approved_by = EXCLUDED.approved_by`,
        [
          cfg.id,
          cfg.agentId,
          cfg.version,
          cfg.instructions,
          JSON.stringify(cfg.knowledgePermissions),
          JSON.stringify(cfg.toolPermissions),
          JSON.stringify(cfg.executionSettings),
          cfg.constitutionVersion,
          cfg.status,
          toUuidOrNull(cfg.approvedBy),
          cfg.createdAt,
        ]
      );
    }

    for (const j of state.jobs) {
      const assignedAgentId = agentIdByCode.get(j.assignedAgentCode) ?? state.agents[0]?.id ?? SYSTEM_UUID;
      await client.query(
        `INSERT INTO jobs (id, job_code, job_type, assigned_agent_id, related_content_id, conversation_id, workflow_code, status, priority, input_payload, output_payload, idempotency_key, correlation_id, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb, $12, $13, $14, $15, $16)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           output_payload = EXCLUDED.output_payload,
           updated_at = EXCLUDED.updated_at`,
        [
          j.id,
          j.jobCode,
          j.jobType,
          assignedAgentId,
          toUuidOrNull(j.relatedContentId),
          toUuidOrNull(j.conversationId),
          j.workflowCode,
          j.status,
          j.priority,
          JSON.stringify(j.inputPayload),
          j.outputPayload ? JSON.stringify(j.outputPayload) : null,
          j.idempotencyKey || null,
          toUuidOrFallback(j.correlationId),
          toUuidOrFallback(j.createdBy),
          j.createdAt,
          j.updatedAt,
        ]
      );
    }

    for (const att of state.jobAttempts) {
      await client.query(
        `INSERT INTO job_attempts (id, job_id, attempt_number, workflow_execution_id, started_at, completed_at, status, error_code, error_details)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           completed_at = EXCLUDED.completed_at,
           status = EXCLUDED.status,
           error_code = EXCLUDED.error_code,
           error_details = EXCLUDED.error_details`,
        [
          att.id,
          att.jobId,
          att.attemptNumber,
          att.workflowExecutionId || null,
          att.startedAt,
          att.completedAt || null,
          att.status,
          att.errorCode || null,
          att.errorDetails ? JSON.stringify(att.errorDetails) : null,
        ]
      );
    }

    for (const ev of state.jobEvents) {
      await client.query(
        `INSERT INTO job_events (id, job_id, event_type, actor_type, actor_id, payload, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
         ON CONFLICT (id) DO NOTHING`,
        [ev.id, ev.jobId, ev.eventType, ev.actorType, ev.actorId, JSON.stringify(ev.payload), ev.occurredAt]
      );
    }

    for (const ob of state.outboxEvents) {
      await client.query(
        `INSERT INTO outbox_events (id, event_type, payload, correlation_id, dispatched_at, attempts, last_error, created_at)
         VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8)
         ON CONFLICT (id) DO UPDATE SET
           dispatched_at = EXCLUDED.dispatched_at,
           attempts = EXCLUDED.attempts,
           last_error = EXCLUDED.last_error`,
        [ob.id, ob.eventType, JSON.stringify(ob.payload), toUuidOrFallback(ob.correlationId), ob.dispatchedAt || null, ob.attempts, ob.lastError || null, ob.createdAt]
      );
    }

    for (const run of state.workflowRuns) {
      await client.query(
        `INSERT INTO workflow_runs (id, run_code, workflow_code, job_id, status, execution_mode, duration_ms, steps, started_at, completed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           duration_ms = EXCLUDED.duration_ms,
           steps = EXCLUDED.steps,
           completed_at = EXCLUDED.completed_at`,
        [
          run.id,
          run.executionCode,
          run.workflowCode,
          run.jobId,
          run.status,
          run.mode,
          run.durationMs,
          JSON.stringify(run.steps),
          run.startedAt,
          run.completedAt || null,
        ]
      );
    }

    for (const c of state.contents) {
      await client.query(
        `INSERT INTO content_items (id, content_code, title, pillar, theme, series, format, status, campaign_id, owner_agent, current_version_id, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           status = EXCLUDED.status,
           current_version_id = EXCLUDED.current_version_id,
           updated_at = EXCLUDED.updated_at`,
        [
          c.id,
          c.contentCode,
          c.title,
          c.pillar,
          c.theme || null,
          c.series,
          c.format,
          c.status,
          toUuidOrNull(c.campaignId),
          c.ownerAgent || null,
          toUuidOrNull(c.currentVersionId),
          toUuidOrFallback(c.createdBy),
          c.createdAt,
          c.updatedAt,
        ]
      );
    }

    for (const v of state.contentVersions) {
      await client.query(
        `INSERT INTO content_versions (id, content_id, version_number, title, script, caption, research_brief, creative_notes, source_references, constitution_version, content_hash, created_by_agent, created_by_user, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10, $11, $12, $13, $14)
         ON CONFLICT (id) DO UPDATE SET
           research_brief = EXCLUDED.research_brief`,
        [
          v.id,
          v.contentId,
          v.versionNumber,
          v.title,
          v.script,
          v.caption,
          v.researchBrief || null,
          JSON.stringify(v.creativeNotes),
          JSON.stringify(v.sourceReferences),
          v.constitutionVersion,
          v.contentHash,
          v.createdByAgent || null,
          toUuidOrNull(v.createdByUser),
          v.createdAt,
        ]
      );
    }

    for (const r of state.constitutionalReviews) {
      await client.query(
        `INSERT INTO constitutional_reviews (id, review_code, content_id, content_version, reviewer_agent, constitution_version, decision, alignment, issues, recommendations, human_review_required, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12)
         ON CONFLICT (id) DO NOTHING`,
        [
          r.id,
          r.reviewCode,
          r.contentId,
          r.contentVersion,
          r.reviewerAgent,
          r.constitutionVersion,
          r.decision,
          r.alignment,
          JSON.stringify(r.issues),
          JSON.stringify(r.recommendations),
          r.humanReviewRequired,
          r.createdAt,
        ]
      );
    }

    for (const ap of state.approvals) {
      await client.query(
        `INSERT INTO approvals (id, approval_code, approval_type, target_type, target_id, target_code, target_version, target_hash, status, decision, approved_by, decided_at, comments, invalidated_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           decision = EXCLUDED.decision,
           approved_by = EXCLUDED.approved_by,
           decided_at = EXCLUDED.decided_at,
           comments = EXCLUDED.comments,
           invalidated_at = EXCLUDED.invalidated_at`,
        [
          ap.id,
          ap.approvalCode,
          ap.approvalType,
          ap.targetType,
          ap.targetId,
          ap.targetCode,
          ap.targetVersion,
          ap.targetHash,
          ap.status,
          ap.decision || null,
          toUuidOrNull(ap.approvedBy),
          ap.decidedAt || null,
          ap.comments || null,
          ap.invalidatedAt || null,
          ap.createdAt,
        ]
      );
    }

    for (const doc of state.knowledgeDocuments) {
      await client.query(
        `INSERT INTO knowledge_documents (id, document_code, collection_code, title, access_level, current_version_id, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO UPDATE SET
           current_version_id = EXCLUDED.current_version_id,
           status = EXCLUDED.status,
           updated_at = EXCLUDED.updated_at`,
        [doc.id, doc.documentCode, doc.collectionCode, doc.title, doc.accessLevel, toUuidOrNull(doc.currentVersionId), doc.status, doc.createdAt, doc.updatedAt]
      );
    }

    for (const kv of state.knowledgeVersions) {
      await client.query(
        `INSERT INTO knowledge_versions (id, document_id, version_number, version_label, summary, body, content_hash, status, approved_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           approved_by = EXCLUDED.approved_by`,
        [kv.id, kv.documentId, kv.versionNumber, kv.versionLabel, kv.summary, kv.body, kv.contentHash, kv.status, null, kv.createdAt]
      );
    }

    const fallbackCreator = state.users[0]?.id ?? SYSTEM_UUID;
    for (const conv of state.conversations) {
      await client.query(
        `INSERT INTO conversations (id, title, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           updated_at = EXCLUDED.updated_at`,
        [conv.id, conv.title, fallbackCreator, conv.createdAt, conv.updatedAt]
      );
    }

    for (const msg of state.conversationMessages) {
      await client.query(
        `INSERT INTO conversation_messages (id, conversation_id, role, content, proposed_plan, related_job_id, created_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
         ON CONFLICT (id) DO NOTHING`,
        [msg.id, msg.conversationId, msg.role, msg.content, msg.proposedPlan ? JSON.stringify(msg.proposedPlan) : null, null, msg.createdAt]
      );
    }

    for (const camp of state.campaigns) {
      await client.query(
        `INSERT INTO campaigns (id, campaign_code, name, purpose, audience, core_message, communication_objective, cta, status, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           updated_at = EXCLUDED.updated_at`,
        [camp.id, camp.campaignCode, camp.name, camp.purpose, camp.audience, camp.coreMessage, camp.communicationObjective, camp.cta, camp.status, fallbackCreator, camp.createdAt, camp.updatedAt]
      );
    }

    for (const lr of state.learningRecords) {
      await client.query(
        `INSERT INTO learning_records (id, record_code, stage, category, title, body, source_ref, status, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status`,
        [lr.id, lr.recordCode, lr.stage, lr.category, lr.title, lr.body, lr.sourceRef || null, lr.status, lr.createdByLabel, lr.createdAt]
      );
    }

    for (const cb of state.processedCallbacks) {
      await client.query(
        `INSERT INTO processed_callbacks (callback_id, job_id, correlation_id, processed_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (callback_id) DO NOTHING`,
        [cb.callbackId, toUuidOrFallback(cb.jobId), toUuidOrFallback(cb.correlationId), cb.receivedAt]
      );
    }

    for (const n of state.notifications) {
      await client.query(
        `INSERT INTO user_notifications (id, level, title, message, job_id, job_code, correlation_id, target_view, read, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           read = EXCLUDED.read`,
        [n.id, n.level, n.title, n.message, toUuidOrNull(n.jobId), n.jobCode || null, toUuidOrNull(n.correlationId), n.targetView, n.read, n.createdAt]
      );
    }

    for (const asset of state.assets ?? []) {
      await client.query(
        `INSERT INTO assets (id, content_id, content_version, asset_type, storage_key, mime_type, size_bytes, sha256_hash, created_by, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [
          asset.id,
          asset.contentId,
          asset.contentVersion,
          asset.assetType,
          asset.storageKey,
          asset.mimeType,
          asset.sizeBytes,
          asset.sha256Hash,
          toUuidOrFallback(asset.createdBy),
          asset.createdAt,
        ]
      );
    }

    // Immutable append-only audit logs in PostgreSQL (not truncated at 500)
    for (const al of state.auditLogs) {
      await client.query(
        `INSERT INTO audit_logs (id, actor_type, actor_id, actor_label, action, entity_type, entity_id, event_payload, correlation_id, occurred_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
         ON CONFLICT (id) DO NOTHING`,
        [al.id, al.actorType, al.actorId, al.actorLabel, al.action, al.entityType, al.entityId, JSON.stringify(al.eventPayload), toUuidOrFallback(al.correlationId), al.occurredAt]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}
