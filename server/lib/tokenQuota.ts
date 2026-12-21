import { z } from 'zod';
import type { Job, JobEvent } from '../../src/shared/contracts.ts';

export interface TokenQuotaConfig {
  dailyTokenLimit: number | null;
  monthlyBudgetUsd: number | null;
  warnThresholdPct: number;
}

export const tokenQuotaSchema = z.object({
  dailyTokenLimit: z.number().int().positive().nullable(),
  monthlyBudgetUsd: z.number().positive().nullable(),
  warnThresholdPct: z.number().int().min(10).max(100).default(80),
});

export interface ModelPricingEntry {
  modelPrefix: string;
  inputUsdPer1M: number;
  outputUsdPer1M: number;
}

export const MODEL_PRICING_TABLE: ModelPricingEntry[] = [
  { modelPrefix: 'gemini-3.5-flash-lite', inputUsdPer1M: 0.075, outputUsdPer1M: 0.30 },
  { modelPrefix: 'gemini-2.5-flash-lite', inputUsdPer1M: 0.075, outputUsdPer1M: 0.30 },
  { modelPrefix: 'gemini-2.5-flash', inputUsdPer1M: 0.15, outputUsdPer1M: 0.60 },
  { modelPrefix: 'gemini-2.5-pro', inputUsdPer1M: 1.25, outputUsdPer1M: 10.0 },
  { modelPrefix: 'gpt-4o-mini', inputUsdPer1M: 0.15, outputUsdPer1M: 0.60 },
  { modelPrefix: 'gpt-4o', inputUsdPer1M: 2.50, outputUsdPer1M: 10.0 },
];

/**
 * Estimates USD cost for a single Hermes LLM call based on known model pricing.
 */
export function estimateTokenCostUsd(
  model: string | null | undefined,
  promptTokens: number,
  completionTokens: number
): number | 'UNKNOWN' {
  if (!model) return 'UNKNOWN';
  const normalized = model.trim().toLowerCase();
  const match = MODEL_PRICING_TABLE.find(
    (entry) => normalized === entry.modelPrefix || normalized.startsWith(entry.modelPrefix)
  );
  if (!match) return 'UNKNOWN';
  const cost =
    (Math.max(0, promptTokens) * match.inputUsdPer1M +
      Math.max(0, completionTokens) * match.outputUsdPer1M) /
    1_000_000;
  return Number(cost.toFixed(6));
}

export function getDefaultTokenQuota(): TokenQuotaConfig {
  const dailyRaw = process.env.HERMES_DAILY_TOKEN_LIMIT?.trim();
  const monthlyRaw = process.env.HERMES_MONTHLY_BUDGET_USD?.trim();
  const dailyNum = dailyRaw ? Number(dailyRaw) : NaN;
  const monthlyNum = monthlyRaw ? Number(monthlyRaw) : NaN;
  return {
    dailyTokenLimit: Number.isFinite(dailyNum) && dailyNum > 0 ? Math.floor(dailyNum) : null,
    monthlyBudgetUsd: Number.isFinite(monthlyNum) && monthlyNum > 0 ? Number(monthlyNum.toFixed(4)) : null,
    warnThresholdPct: 80,
  };
}

export interface AgentUsageBreakdown {
  agentCode: string;
  jobCount: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface TokenUsageSummary {
  todayTokens: number;
  todayEstimatedCostUsd: number;
  monthTokens: number;
  monthEstimatedCostUsd: number;
  totalEventsWithUsage: number;
  quotaStatus: 'OK' | 'WARNING' | 'EXCEEDED';
  quotaMessage: string | null;
  byAgent: AgentUsageBreakdown[];
}

interface RawUsagePayload {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number | 'UNKNOWN';
}

/**
 * Aggregates token usage and estimated USD cost from persisted JobEvents.
 */
export function computeTokenUsageSummary(
  jobEvents: JobEvent[],
  jobs: Job[],
  quota: TokenQuotaConfig,
  nowDate: Date = new Date()
): TokenUsageSummary {
  const todayPrefix = nowDate.toISOString().slice(0, 10);
  const monthPrefix = nowDate.toISOString().slice(0, 7);
  const jobById = new Map(jobs.map((j) => [j.id, j]));
  const byAgentMap = new Map<string, AgentUsageBreakdown>();

  let todayTokens = 0;
  let todayEstimatedCostUsd = 0;
  let monthTokens = 0;
  let monthEstimatedCostUsd = 0;
  let totalEventsWithUsage = 0;

  for (const ev of jobEvents) {
    if (ev.eventType !== 'JOB_COMPLETED') continue;
    const usage = (ev.payload as { usage?: RawUsagePayload } | undefined)?.usage;
    if (!usage) continue;

    const tokens = Number(usage.totalTokens ?? 0);
    const cost = typeof usage.estimatedCostUsd === 'number' ? usage.estimatedCostUsd : 0;
    if (!Number.isFinite(tokens) || tokens < 0) continue;

    totalEventsWithUsage += 1;
    if (ev.occurredAt.startsWith(todayPrefix)) {
      todayTokens += tokens;
      todayEstimatedCostUsd += cost;
    }
    if (ev.occurredAt.startsWith(monthPrefix)) {
      monthTokens += tokens;
      monthEstimatedCostUsd += cost;
    }

    const job = jobById.get(ev.jobId);
    const agentCode = job?.assignedAgentCode ?? ev.actorId ?? 'UNKNOWN';
    const current = byAgentMap.get(agentCode) ?? {
      agentCode,
      jobCount: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
    };
    current.jobCount += 1;
    current.totalTokens += tokens;
    current.estimatedCostUsd = Number((current.estimatedCostUsd + cost).toFixed(6));
    byAgentMap.set(agentCode, current);
  }

  todayEstimatedCostUsd = Number(todayEstimatedCostUsd.toFixed(6));
  monthEstimatedCostUsd = Number(monthEstimatedCostUsd.toFixed(6));

  let quotaStatus: 'OK' | 'WARNING' | 'EXCEEDED' = 'OK';
  let quotaMessage: string | null = null;

  if (quota.dailyTokenLimit !== null && todayTokens >= quota.dailyTokenLimit) {
    quotaStatus = 'EXCEEDED';
    quotaMessage = `Batas kuota token harian Hermes (${quota.dailyTokenLimit.toLocaleString('id-ID')} token) telah tercapai.`;
  } else if (quota.monthlyBudgetUsd !== null && monthEstimatedCostUsd >= quota.monthlyBudgetUsd) {
    quotaStatus = 'EXCEEDED';
    quotaMessage = `Batas anggaran bulanan Hermes ($${quota.monthlyBudgetUsd.toFixed(2)}) telah tercapai.`;
  } else {
    const warnRatio = quota.warnThresholdPct / 100;
    if (
      (quota.dailyTokenLimit !== null && todayTokens >= quota.dailyTokenLimit * warnRatio) ||
      (quota.monthlyBudgetUsd !== null && monthEstimatedCostUsd >= quota.monthlyBudgetUsd * warnRatio)
    ) {
      quotaStatus = 'WARNING';
      quotaMessage = `Pemakaian mendekati ambang peringatan (${quota.warnThresholdPct}%) dari batas kuota yang ditetapkan.`;
    }
  }

  const byAgent = Array.from(byAgentMap.values()).sort((a, b) => b.totalTokens - a.totalTokens);

  return {
    todayTokens,
    todayEstimatedCostUsd,
    monthTokens,
    monthEstimatedCostUsd,
    totalEventsWithUsage,
    quotaStatus,
    quotaMessage,
    byAgent,
  };
}
