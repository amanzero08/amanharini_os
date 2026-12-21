import crypto from 'node:crypto';
import {
  validateAgentCapability,
  validateAgentOutputForJobType,
  type CampaignCopyOutput,
  type CampaignStrategyOutput,
  type ConstitutionalAlignment,
  type ConstitutionalIssue,
  type ContentFormat,
  type ContentPillar,
  type ContentStatus,
  type EditorialSeries,
  type Job,
  type JobType,
  type ProductionBriefOutput,
  type PublicUser,
  type ReviewDecision,
} from '../src/shared/contracts.ts';
import { hermesAdapter, type HermesExecutionResult } from './adapters/hermes.ts';
import { n8nAdapter } from './adapters/n8n.ts';
import { store } from './adapters/store.ts';
import { emitWorkforceEvent } from './lib/events.ts';
import { computeTokenUsageSummary, getDefaultTokenQuota } from './lib/tokenQuota.ts';
import { sha256 } from './seed.ts';

const PILOT_BLUEPRINTS: Array<{
  title: string;
  pillar: ContentPillar;
  theme: 'LIFE_AS_IT_IS' | 'REFLECTION_AND_AWARENESS' | null;
  series: EditorialSeries;
  format: ContentFormat;
  sourceNote: string;
}> = [
  {
    title: 'Mengapa amanharini Hadir: Ruang untuk Memperhatikan Kehidupan',
    pillar: 'GOODNESS_WE_REALIZE',
    theme: 'REFLECTION_AND_AWARENESS',
    series: 'Behind amanharini',
    format: 'CAROUSEL',
    sourceNote: 'Pilot #1 — Brand Introduction (1/2)',
  },
  {
    title: 'Bukan Aplikasi Jurnal Biasa: Prinsip Privasi Sejak Awal',
    pillar: 'GOODNESS_WE_REALIZE',
    theme: 'REFLECTION_AND_AWARENESS',
    series: 'Behind amanharini',
    format: 'SHORT_VIDEO',
    sourceNote: 'Pilot #2 — Brand Introduction (2/2)',
  },
  {
    title: 'Mendengarkan Sampai Selesai Tanpa Terburu-buru Menasihati',
    pillar: 'GOODNESS_WE_DO',
    theme: null,
    series: 'Little Goodness',
    format: 'SHORT_VIDEO',
    sourceNote: 'Pilot #3 — Goodness We Do (1/2)',
  },
  {
    title: 'Menjaga Nada Bicara Saat Energi Sudah Hampir Habis',
    pillar: 'GOODNESS_WE_DO',
    theme: 'LIFE_AS_IT_IS',
    series: 'Little Goodness',
    format: 'CAROUSEL',
    sourceNote: 'Pilot #4 — Goodness We Do (2/2)',
  },
  {
    title: 'Pesan Singkat yang Datang di Hari yang Terasa Panjang',
    pillar: 'GOODNESS_WE_RECEIVE',
    theme: null,
    series: 'Remembering What Matters',
    format: 'SHORT_VIDEO',
    sourceNote: 'Pilot #5 — Goodness We Receive (1/2)',
  },
  {
    title: 'Ketika Seseorang Menunggu Sebentar Agar Kita Tidak Jalan Sendiri',
    pillar: 'GOODNESS_WE_RECEIVE',
    theme: null,
    series: 'Little Goodness',
    format: 'CAPTION',
    sourceNote: 'Pilot #6 — Goodness We Receive (2/2)',
  },
  {
    title: 'Kebaikan yang Tidak Meminta Tepuk Tangan di Ruang Umum',
    pillar: 'GOODNESS_WE_WITNESS',
    theme: null,
    series: 'Little Goodness',
    format: 'SHORT_VIDEO',
    sourceNote: 'Pilot #7 — Goodness We Witness (1/1)',
  },
  {
    title: 'Arti Kehadiran Seseorang yang Baru Terasa Setelah Waktu Berlalu',
    pillar: 'GOODNESS_WE_REALIZE',
    theme: 'REFLECTION_AND_AWARENESS',
    series: 'Remembering What Matters',
    format: 'VOICE_OVER',
    sourceNote: 'Pilot #8 — Goodness We Realize (1/1)',
  },
  {
    title: 'Hari yang Belum Memiliki Jawaban, dan Tidak Apa-apa',
    pillar: 'GOODNESS_WE_REALIZE',
    theme: 'LIFE_AS_IT_IS',
    series: 'Life, As It Is',
    format: 'ARTICLE',
    sourceNote: 'Pilot #9 — Life As It Is (1/1)',
  },
  {
    title: 'Berhenti Lima Menit: Apa yang Sebenarnya Ingin Kamu Ingat Hari Ini?',
    pillar: 'GOODNESS_WE_WITNESS',
    theme: 'REFLECTION_AND_AWARENESS',
    series: 'A Moment to Notice',
    format: 'CAROUSEL',
    sourceNote: 'Pilot #10 — Reflection & Awareness (1/1)',
  },
];

export function invalidateApprovalsForContent(
  contentId: string,
  reason: string,
  actor: PublicUser | null,
  correlationId: string
) {
  const now = new Date().toISOString();
  store.mutate((draft) => {
    for (const appr of draft.approvals) {
      if (
        appr.targetType === 'CONTENT' &&
        appr.targetId === contentId &&
        (appr.status === 'PENDING' || appr.status === 'APPROVED')
      ) {
        appr.status = 'INVALIDATED';
        appr.invalidatedAt = now;
        appr.invalidatedReason = reason;
        store.appendAudit({
          actorType: actor ? 'HUMAN' : 'SYSTEM',
          actorId: actor?.id ?? 'system',
          actorLabel: actor?.displayName ?? 'System Governance',
          action: 'APPROVAL_INVALIDATED',
          entityType: 'APPROVAL',
          entityId: appr.id,
          entityCode: appr.approvalCode,
          eventPayload: { reason, previousTargetVersion: appr.targetVersion },
          correlationId,
        });
      }
    }
  });
}

export function createContentItemRecord(params: {
  title: string;
  pillar: ContentPillar;
  theme: 'LIFE_AS_IT_IS' | 'REFLECTION_AND_AWARENESS' | null;
  series: EditorialSeries;
  format: ContentFormat;
  campaignId?: string | null;
  sourceNote?: string;
  initialScript?: string;
  initialCaption?: string;
  ownerAgent?: string;
  user: PublicUser;
  correlationId: string;
}) {
  const now = new Date().toISOString();
  const contentId = crypto.randomUUID();
  const versionId = crypto.randomUUID();
  const script = params.initialScript?.trim() || '';
  const caption = params.initialCaption?.trim() || '';
  const hash = sha256(`${params.title}\n${script}\n${caption}`);

  return store.mutate((draft) => {
    const contentCode = store.nextCode('AH-CNT', 'content');
    const item = {
      id: contentId,
      contentCode,
      title: params.title,
      pillar: params.pillar,
      theme: params.theme ?? null,
      series: params.series,
      format: params.format,
      status: (script.length > 20 ? 'DRAFT' : 'IDEA') as ContentStatus,
      campaignId: params.campaignId ?? null,
      ownerAgent: params.ownerAgent ?? 'AH-05',
      constitutionVersion: '1.0',
      currentVersionNumber: 1,
      currentVersionId: versionId,
      approvalStatus: 'NONE' as const,
      sourceNote: params.sourceNote ?? 'Brief editorial internal',
      createdBy: params.user.id,
      createdByLabel: params.user.displayName,
      createdAt: now,
      updatedAt: now,
    };
    draft.contents.unshift(item);
    draft.contentVersions.push({
      id: versionId,
      contentId,
      versionNumber: 1,
      title: params.title,
      script,
      caption,
      researchBrief: '',
      creativeNotes: [],
      sourceReferences: ['KB-01 Product Constitution v1.0'],
      constitutionVersion: '1.0',
      contentHash: hash,
      createdByAgent: null,
      createdByUser: params.user.id,
      createdByLabel: params.user.displayName,
      createdAt: now,
    });
    store.appendAudit({
      actorType: 'HUMAN',
      actorId: params.user.id,
      actorLabel: params.user.displayName,
      action: 'CONTENT_CREATED',
      entityType: 'CONTENT',
      entityId: contentId,
      entityCode: contentCode,
      eventPayload: { pillar: params.pillar, series: params.series, format: params.format },
      correlationId: params.correlationId,
    });
    return item;
  });
}

export function initializePilotContents(user: PublicUser, correlationId: string) {
  const existingPilot = store.read().contents.filter((c) => c.sourceNote.startsWith('Pilot #'));
  if (existingPilot.length >= 10) {
    return { created: 0, contents: existingPilot };
  }
  const createdItems = [];
  for (const bp of PILOT_BLUEPRINTS) {
    const alreadyExists = store.read().contents.some((c) => c.sourceNote === bp.sourceNote);
    if (alreadyExists) continue;
    createdItems.push(
      createContentItemRecord({
        title: bp.title,
        pillar: bp.pillar,
        theme: bp.theme,
        series: bp.series,
        format: bp.format,
        sourceNote: bp.sourceNote,
        ownerAgent: 'AH-05',
        user,
        correlationId,
      })
    );
  }
  return { created: createdItems.length, contents: createdItems };
}

export async function createAndDispatchJob(params: {
  jobType: JobType;
  assignedAgentCode: string;
  relatedContentId?: string | null;
  conversationId?: string | null;
  priority?: 'LOW' | 'NORMAL' | 'HIGH';
  input: Record<string, unknown>;
  idempotencyKey?: string;
  user: PublicUser;
  correlationId: string;
}): Promise<{ job: Job; deduplicated: boolean }> {
  // Idempotency guard (TDS v1.0 Section 9.2)
  if (params.idempotencyKey) {
    const existing = store.read().jobs.find((j) => j.idempotencyKey === params.idempotencyKey);
    if (existing) {
      return { job: existing, deduplicated: true };
    }
  }

  const capCheck = validateAgentCapability(params.jobType, params.assignedAgentCode);
  if (!capCheck.ok) {
    throw new Error(`CAPABILITY_DENIED: ${capCheck.message}`);
  }

  const snapshot = store.read();
  const activeQuota = snapshot.tokenQuota ?? getDefaultTokenQuota();
  const usageSummary = computeTokenUsageSummary(snapshot.jobEvents, snapshot.jobs, activeQuota);
  if (usageSummary.quotaStatus === 'EXCEEDED') {
    throw new Error(`QUOTA_EXCEEDED: ${usageSummary.quotaMessage ?? 'Batas kuota token Hermes telah tercapai.'}`);
  }

  const agent = snapshot.agents.find((a) => a.agentCode === params.assignedAgentCode);
  if (!agent) {
    throw new Error(`Agent ${params.assignedAgentCode} tidak ditemukan.`);
  }
  if (agent.status !== 'ACTIVE') {
    throw new Error(`Agent ${params.assignedAgentCode} (${agent.name}) sedang berstatus ${agent.status} dan belum operasional.`);
  }

  const relatedContent = params.relatedContentId
    ? snapshot.contents.find((c) => c.id === params.relatedContentId) ?? null
    : null;
  const currentVersion = relatedContent
    ? snapshot.contentVersions.find((v) => v.id === relatedContent.currentVersionId) ?? null
    : null;

  const enrichedInput: Record<string, unknown> = { ...params.input };
  if (params.jobType === 'PRODUCTION_BRIEF') {
    if (!relatedContent) {
      throw new Error('PRODUCTION_APPROVAL_REQUIRED: Konten terkait wajib dipilih untuk menyusun rencana produksi AH-06.');
    }
    if (!['APPROVED', 'PRODUCTION', 'FINAL_REVIEW'].includes(relatedContent.status)) {
      throw new Error('PRODUCTION_APPROVAL_REQUIRED: Rencana produksi AH-06 hanya dapat dijalankan setelah naskah berstatus APPROVED.');
    }
    enrichedInput.assetCount = (snapshot.assets ?? []).filter((a) => a.contentId === relatedContent.id).length;
  }

  if (params.jobType === 'WEEKLY_LEARNING') {
    const rubricApprovals = snapshot.approvals.filter((a) => a.creativeRubric && typeof a.creativeRubric.average === 'number');
    const avgRubricScore =
      rubricApprovals.length > 0
        ? Number((rubricApprovals.reduce((sum, a) => sum + (a.creativeRubric?.average ?? 0), 0) / rubricApprovals.length).toFixed(2))
        : null;
    const reviewDistribution: Record<string, number> = {};
    for (const r of snapshot.constitutionalReviews) {
      reviewDistribution[r.decision] = (reviewDistribution[r.decision] ?? 0) + 1;
    }
    enrichedInput.metrics = {
      totalContents: snapshot.contents.length,
      approvedCount: snapshot.contents.filter((c) => ['APPROVED', 'PRODUCTION', 'FINAL_REVIEW', 'SCHEDULED', 'PUBLISHED'].includes(c.status)).length,
      rubricSampleCount: rubricApprovals.length,
      avgRubricScore,
      reviewDistribution,
      totalLearnings: snapshot.learningRecords.length,
    };
  }

  if (params.jobType === 'CAMPAIGN_STRATEGY' || params.jobType === 'CAMPAIGN_COPY') {
    const campaignId = typeof enrichedInput.campaignId === 'string' ? enrichedInput.campaignId : '';
    const cmp = snapshot.campaigns.find((c) => c.id === campaignId || c.campaignCode === campaignId);
    if (!cmp) {
      throw new Error('CAMPAIGN_NOT_FOUND: Campaign terkait wajib dipilih untuk menjalankan WF-05.');
    }
    enrichedInput.campaignId = cmp.id;
    enrichedInput.campaignCode = cmp.campaignCode;
    enrichedInput.name = enrichedInput.name ?? cmp.name;
    enrichedInput.purpose = enrichedInput.purpose ?? cmp.purpose;
    enrichedInput.audience = enrichedInput.audience ?? cmp.audience;
    enrichedInput.coreMessage = enrichedInput.coreMessage ?? cmp.coreMessage;
    enrichedInput.communicationObjective = enrichedInput.communicationObjective ?? cmp.communicationObjective;
    enrichedInput.cta = enrichedInput.cta ?? cmp.cta;
  }

  if (relatedContent) {
    enrichedInput.title = enrichedInput.title ?? relatedContent.title;
    enrichedInput.topic = enrichedInput.topic ?? relatedContent.title;
    enrichedInput.pillar = enrichedInput.pillar ?? relatedContent.pillar;
    enrichedInput.series = enrichedInput.series ?? relatedContent.series;
    enrichedInput.format = enrichedInput.format ?? relatedContent.format;
    if (currentVersion) {
      enrichedInput.previousScript = enrichedInput.previousScript ?? currentVersion.script;
      enrichedInput.script = enrichedInput.script ?? currentVersion.script;
      enrichedInput.caption = enrichedInput.caption ?? currentVersion.caption;
    }
  }

  const workflowCode =
    params.jobType === 'RESEARCH_BRIEF' || params.jobType === 'IDEA_GENERATION'
      ? 'WF-01'
      : params.jobType === 'PRODUCTION_BRIEF'
        ? 'WF-03'
        : params.jobType === 'WEEKLY_LEARNING'
          ? 'WF-06'
          : params.jobType === 'CAMPAIGN_STRATEGY' || params.jobType === 'CAMPAIGN_COPY'
            ? 'WF-05'
            : 'WF-02';
  const mode = n8nAdapter.isLiveConfigured() || hermesAdapter.isLiveConfigured() ? 'LIVE' : 'SIMULATED_DEV';
  const now = new Date().toISOString();
  const jobId = crypto.randomUUID();

  const job = store.mutate((draft) => {
    const jobCode = store.nextCode('JOB', 'job');
    const created: Job = {
      id: jobId,
      jobCode,
      jobType: params.jobType,
      assignedAgentCode: params.assignedAgentCode,
      relatedContentId: relatedContent?.id ?? null,
      relatedContentCode: relatedContent?.contentCode ?? null,
      conversationId: params.conversationId ?? null,
      workflowCode,
      status: 'QUEUED',
      priority: params.priority ?? 'NORMAL',
      executionMode: mode,
      inputPayload: enrichedInput,
      outputPayload: null,
      idempotencyKey: params.idempotencyKey ?? null,
      correlationId: params.correlationId,
      createdBy: params.user.id,
      createdByLabel: params.user.displayName,
      createdAt: now,
      updatedAt: now,
    };
    draft.jobs.unshift(created);
    draft.outboxEvents.unshift({
      id: crypto.randomUUID(),
      eventType: 'JOB_CREATED',
      correlationId: params.correlationId,
      payload: { jobId, jobCode, workflowCode, assignedAgentCode: params.assignedAgentCode },
      dispatchedAt: null,
      attempts: 0,
      lastError: null,
      createdAt: now,
    });
    draft.jobEvents.push({
      id: crypto.randomUUID(),
      jobId,
      eventType: 'JOB_CREATED',
      actorType: 'HUMAN',
      actorId: params.user.id,
      actorLabel: params.user.displayName,
      payload: { jobType: params.jobType, assignedAgentCode: params.assignedAgentCode, workflowCode },
      occurredAt: now,
    });
    store.appendAudit({
      actorType: 'HUMAN',
      actorId: params.user.id,
      actorLabel: params.user.displayName,
      action: 'JOB_CREATED',
      entityType: 'JOB',
      entityId: jobId,
      entityCode: jobCode,
      eventPayload: { jobType: params.jobType, assignedAgentCode: params.assignedAgentCode, mode },
      correlationId: params.correlationId,
    });
    return created;
  });

  // Dispatch via n8n adapter (which invokes Hermes adapter and persists result)
  await n8nAdapter.dispatchJob(job.id, (completedJob, result) => {
    handleJobCompletion(completedJob, result, params.user);
  });

  const latestJob = store.read().jobs.find((j) => j.id === job.id) ?? job;
  return { job: latestJob, deduplicated: false };
}

export function handleJobCompletion(job: Job, result: HermesExecutionResult, initiator: PublicUser) {
  const now = new Date().toISOString();

  // Final defense-in-depth output validation before mutating business records
  let effectiveStatus = result.status;
  let effectiveOutput = result.output;
  let effectiveError = result.error;
  if (effectiveStatus === 'COMPLETED') {
    const check = validateAgentOutputForJobType(job.jobType, result.output);
    if (!check.ok) {
      effectiveStatus = 'FAILED';
      effectiveOutput = {};
      effectiveError = { code: 'OUTPUT_VALIDATION_FAILED', message: check.error };
    } else {
      effectiveOutput = check.data;
    }
  }

  store.mutate((draft) => {
    const j = draft.jobs.find((x) => x.id === job.id);
    if (!j || j.status === 'CANCELLED') return;
    if (j.status === 'CANCEL_REQUESTED') {
      j.status = 'CANCELLED';
      j.updatedAt = now;
      draft.jobEvents.push({
        id: crypto.randomUUID(),
        jobId: j.id,
        eventType: 'JOB_CANCEL_FENCED',
        actorType: 'SYSTEM',
        actorId: 'orchestrator',
        actorLabel: 'Workforce Orchestrator',
        payload: { ignoredMode: result.mode, correlationId: j.correlationId },
        occurredAt: now,
      });
      return;
    }

    j.status = effectiveStatus === 'COMPLETED' ? 'COMPLETED' : 'FAILED';
    j.executionMode = result.mode;
    j.outputPayload = effectiveOutput;
    j.updatedAt = now;

    draft.jobEvents.push({
      id: crypto.randomUUID(),
      jobId: j.id,
      eventType: effectiveStatus === 'COMPLETED' ? 'JOB_COMPLETED' : 'JOB_FAILED',
      actorType: 'AGENT',
      actorId: result.agentCode,
      actorLabel: `${result.agentCode} (${result.mode})`,
      payload: {
        status: effectiveStatus,
        durationMs: result.metadata.durationMs,
        correlationId: j.correlationId,
        errorCode: effectiveError?.code ?? null,
        ...(result.metadata.usage ? { usage: result.metadata.usage } : {}),
      },
      occurredAt: now,
    });

    draft.notifications.unshift({
      id: crypto.randomUUID(),
      level: effectiveStatus === 'COMPLETED' ? 'success' : 'error',
      title:
        effectiveStatus === 'COMPLETED'
          ? `Job ${j.jobCode} (${j.assignedAgentCode}) selesai.`
          : `Job ${j.jobCode} (${j.assignedAgentCode}) gagal: ${effectiveError?.code ?? 'ERROR'}.`,
      message:
        effectiveStatus === 'COMPLETED'
          ? `Output terstruktur tervalidasi dan disimpan (${result.mode}).`
          : effectiveError?.message ?? 'Periksa Workflow Monitor untuk rincian dan percobaan ulang.',
      jobId: j.id,
      jobCode: j.jobCode,
      correlationId: j.correlationId,
      targetView: j.relatedContentId ? 'creative' : 'workflows',
      read: false,
      createdAt: now,
    });
    if (draft.notifications.length > 100) {
      draft.notifications.length = 100;
    }

    store.appendAudit({
      actorType: 'AGENT',
      actorId: result.agentCode,
      actorLabel: `${result.agentCode} (${result.mode})`,
      action: effectiveStatus === 'COMPLETED' ? 'JOB_COMPLETED' : 'JOB_FAILED',
      entityType: 'JOB',
      entityId: j.id,
      entityCode: j.jobCode,
      eventPayload: { jobType: j.jobType, mode: result.mode, error: effectiveError?.message ?? null },
      correlationId: j.correlationId,
    });

    if (effectiveStatus !== 'COMPLETED') return;
    result = { ...result, status: effectiveStatus, output: effectiveOutput, error: effectiveError };

    // Update linked content item atomically without overwriting prior versions
    if (j.relatedContentId) {
      const content = draft.contents.find((c) => c.id === j.relatedContentId);
      if (content) {
        if (j.jobType === 'SCRIPT_GENERATION' || j.jobType === 'SCRIPT_REVISION') {
          const prevVer = draft.contentVersions.find((v) => v.id === content.currentVersionId);
          const nextNum = content.currentVersionNumber + 1;
          const nextTitle = String(result.output.title ?? content.title);
          const nextScript = String(result.output.script ?? prevVer?.script ?? '');
          const nextCaption = String(result.output.caption ?? prevVer?.caption ?? '');
          const notes = Array.isArray(result.output.creative_notes)
            ? result.output.creative_notes.map(String)
            : [];
          const refs = Array.isArray(result.output.references)
            ? result.output.references.map(String)
            : ['KB-01 Product Constitution v1.0'];
          const verId = crypto.randomUUID();
          const hash = sha256(`${nextTitle}\n${nextScript}\n${nextCaption}`);

          draft.contentVersions.push({
            id: verId,
            contentId: content.id,
            versionNumber: nextNum,
            title: nextTitle,
            script: nextScript,
            caption: nextCaption,
            researchBrief: prevVer?.researchBrief ?? '',
            creativeNotes: notes,
            sourceReferences: refs,
            constitutionVersion: '1.0',
            contentHash: hash,
            createdByAgent: j.assignedAgentCode,
            createdByUser: null,
            createdByLabel: `${j.assignedAgentCode} (${result.mode})`,
            createdAt: now,
          });
          content.currentVersionNumber = nextNum;
          content.currentVersionId = verId;
          content.title = nextTitle;
          content.status = 'DRAFT';
          content.approvalStatus = 'NONE';
          content.updatedAt = now;

          // Invalidate previous approvals tied to old version hash
          for (const appr of draft.approvals) {
            if (
              appr.targetType === 'CONTENT' &&
              appr.targetId === content.id &&
              (appr.status === 'PENDING' || appr.status === 'APPROVED')
            ) {
              appr.status = 'INVALIDATED';
              appr.invalidatedAt = now;
              appr.invalidatedReason = `Naskah diperbarui ke versi v${nextNum} oleh ${j.assignedAgentCode}`;
            }
          }

          store.appendAudit({
            actorType: 'AGENT',
            actorId: j.assignedAgentCode,
            actorLabel: `${j.assignedAgentCode} (${result.mode})`,
            action: 'CONTENT_VERSION_CREATED',
            entityType: 'CONTENT',
            entityId: content.id,
            entityCode: content.contentCode,
            eventPayload: { versionNumber: nextNum, hash },
            correlationId: j.correlationId,
          });
        } else if (j.jobType === 'RESEARCH_BRIEF') {
          const prevVer = draft.contentVersions.find((v) => v.id === content.currentVersionId);
          if (prevVer) {
            prevVer.researchBrief = String(result.output.research_brief ?? '');
            const refs = Array.isArray(result.output.references)
              ? result.output.references.map(String)
              : [];
            prevVer.sourceReferences = Array.from(new Set([...prevVer.sourceReferences, ...refs]));
          }
          if (content.status === 'IDEA') content.status = 'RESEARCHED';
          content.updatedAt = now;
        } else if (j.jobType === 'CONSTITUTIONAL_REVIEW') {
          const reviewCode = store.nextCode('REV', 'review');
          const decision = (result.output.decision as ReviewDecision) ?? 'REVISE';
          const alignment = (result.output.alignment as ConstitutionalAlignment) ?? 'PARTIAL';
          const issues = (Array.isArray(result.output.issues) ? result.output.issues : []) as ConstitutionalIssue[];
          const recommendations = Array.isArray(result.output.recommendations)
            ? result.output.recommendations.map(String)
            : [];

          draft.constitutionalReviews.unshift({
            id: crypto.randomUUID(),
            reviewCode,
            contentId: content.id,
            contentCode: content.contentCode,
            contentVersion: content.currentVersionNumber,
            reviewerAgent: 'AH-01',
            constitutionVersion: '1.0',
            decision,
            alignment,
            issues,
            recommendations,
            humanReviewRequired: true,
            executionMode: result.mode,
            createdAt: now,
          });
          content.status =
            decision === 'ACCEPT' ? 'HUMAN_REVIEW' : decision === 'REVISE' ? 'REVISE' : 'REJECTED';
          content.updatedAt = now;

          store.appendAudit({
            actorType: 'AGENT',
            actorId: 'AH-01',
            actorLabel: `AH-01 Philosophy Guardian (${result.mode})`,
            action: 'CONSTITUTIONAL_REVIEW_RECORDED',
            entityType: 'CONTENT',
            entityId: content.id,
            entityCode: content.contentCode,
            eventPayload: { reviewCode, decision, alignment, version: content.currentVersionNumber },
            correlationId: j.correlationId,
          });
        } else if (j.jobType === 'PRODUCTION_BRIEF') {
          content.productionBrief = result.output as unknown as ProductionBriefOutput;
          if (content.status === 'APPROVED') {
            content.status = 'PRODUCTION';
          }
          content.updatedAt = now;

          store.appendAudit({
            actorType: 'AGENT',
            actorId: 'AH-06',
            actorLabel: `AH-06 Production Planner (${result.mode})`,
            action: 'PRODUCTION_BRIEF_GENERATED',
            entityType: 'CONTENT',
            entityId: content.id,
            entityCode: content.contentCode,
            eventPayload: { jobCode: j.jobCode, version: content.currentVersionNumber },
            correlationId: j.correlationId,
          });
        }
      }
    }

    if (effectiveStatus === 'COMPLETED' && j.jobType === 'WEEKLY_LEARNING') {
      const recordCode = store.nextCode('LRN', 'learning');
      const periodSummary = String(result.output.period_summary ?? '');
      const topPatterns = Array.isArray(result.output.top_patterns) ? result.output.top_patterns.map(String) : [];
      const watchouts = Array.isArray(result.output.constitutional_watchouts) ? result.output.constitutional_watchouts.map(String) : [];
      const recs = Array.isArray(result.output.recommendations) ? result.output.recommendations.map(String) : [];
      const bodyParts = [
        periodSummary,
        topPatterns.length ? `Pola Utama:\n- ${topPatterns.join('\n- ')}` : '',
        watchouts.length ? `Catatan Konstitusi AH-01:\n- ${watchouts.join('\n- ')}` : '',
        recs.length ? `Rekomendasi:\n- ${recs.join('\n- ')}` : '',
      ].filter(Boolean);

      draft.learningRecords.unshift({
        id: crypto.randomUUID(),
        recordCode,
        stage: 'RECOMMENDATION',
        category: 'EDITORIAL',
        title: `Ringkasan Mingguan AH-07 (${j.jobCode})`,
        body: bodyParts.join('\n\n'),
        sourceRef: j.jobCode,
        status: 'PENDING_REVIEW',
        createdByLabel: `AH-07 (${result.mode})`,
        createdAt: now,
      });

      store.appendAudit({
        actorType: 'AGENT',
        actorId: 'AH-07',
        actorLabel: `AH-07 Learning Analyst (${result.mode})`,
        action: 'WEEKLY_LEARNING_GENERATED',
        entityType: 'LEARNING',
        entityId: j.id,
        entityCode: recordCode,
        eventPayload: { jobCode: j.jobCode },
        correlationId: j.correlationId,
      });
    }

    if (effectiveStatus === 'COMPLETED' && (j.jobType === 'CAMPAIGN_STRATEGY' || j.jobType === 'CAMPAIGN_COPY')) {
      const cmpId = typeof j.inputPayload.campaignId === 'string' ? j.inputPayload.campaignId : '';
      const cmp = draft.campaigns.find((c) => c.id === cmpId);
      if (cmp) {
        if (j.jobType === 'CAMPAIGN_STRATEGY') {
          cmp.strategyBrief = result.output as unknown as CampaignStrategyOutput;
          if (cmp.status === 'DRAFT') {
            cmp.status = 'STRATEGY_REVIEW';
          }
        } else {
          cmp.copyPackage = result.output as unknown as CampaignCopyOutput;
        }
        cmp.updatedAt = now;

        store.appendAudit({
          actorType: 'AGENT',
          actorId: j.assignedAgentCode,
          actorLabel: `${j.assignedAgentCode} (${result.mode})`,
          action: j.jobType === 'CAMPAIGN_STRATEGY' ? 'CAMPAIGN_STRATEGY_GENERATED' : 'CAMPAIGN_COPY_GENERATED',
          entityType: 'CAMPAIGN',
          entityId: cmp.id,
          entityCode: cmp.campaignCode,
          eventPayload: { jobCode: j.jobCode },
          correlationId: j.correlationId,
        });
      }
    }

    // Append structured result summary to linked conversation
    if (j.conversationId) {
      const conv = draft.conversations.find((c) => c.id === j.conversationId);
      if (conv) {
        let messageText = `Job ${j.jobCode} (${j.assignedAgentCode}) telah selesai.`;
        if (j.jobType === 'IDEA_GENERATION' && Array.isArray(result.output.ideas)) {
          const list = result.output.ideas as Array<{ index: number; title: string; angle: string }>;
          messageText = `Hasil Ideasi ${j.jobCode} (${result.mode === 'SIMULATED_DEV' ? 'Simulasi Pengembangan' : 'Hermes Live'}):\n\n` +
            list.map((it) => `${it.index}. ${it.title} — ${it.angle}`).join('\n');
        } else if (j.jobType === 'RESEARCH_BRIEF') {
          messageText = `Ringkasan Riset ${j.jobCode} (AH-02):\n\n${String(result.output.research_brief ?? '')}`;
        } else if (j.jobType === 'SCRIPT_GENERATION' || j.jobType === 'SCRIPT_REVISION') {
          messageText = `Draft Naskah ${j.jobCode} (AH-05) telah disimpan ke versi konten terkait.\n\nJudul: ${String(result.output.title ?? '')}\n\n${String(result.output.script ?? '').slice(0, 600)}${String(result.output.script ?? '').length > 600 ? '...' : ''}`;
        } else if (j.jobType === 'CONSTITUTIONAL_REVIEW') {
          messageText = `Tinjauan Konstitusi ${j.jobCode} (AH-01): ${String(result.output.decision ?? '')} · Keselarasan: ${String(result.output.alignment ?? '')}.\nRekomendasi: ${(Array.isArray(result.output.recommendations) ? result.output.recommendations : []).join(' ')}`;
        } else if (result.output.summary) {
          messageText = String(result.output.summary);
        }

        draft.conversationMessages.push({
          id: crypto.randomUUID(),
          conversationId: conv.id,
          role: 'COORDINATOR',
          content: messageText,
          linkedJobCode: j.jobCode,
          linkedContentCode: j.relatedContentCode,
          executionMode: result.mode,
          createdByLabel: `${j.assignedAgentCode} · ${initiator.displayName}`,
          createdAt: now,
        });
        conv.updatedAt = now;
      }
    }
  });

  emitWorkforceEvent({
    type: 'JOB_UPDATED',
    jobId: job.id,
    targetId: job.relatedContentId ?? undefined,
    status: effectiveStatus,
  });
  emitWorkforceEvent({
    type: 'NOTIFICATION_CREATED',
    jobId: job.id,
    targetId: job.relatedContentId ?? undefined,
  });
  if (job.relatedContentId) {
    emitWorkforceEvent({
      type: 'CONTENT_UPDATED',
      targetId: job.relatedContentId,
    });
  }
}
