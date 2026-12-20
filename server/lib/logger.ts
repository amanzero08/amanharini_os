import { redactSensitiveFields } from '../adapters/store.ts';

export type LogLevel = 'info' | 'warn' | 'error';

export interface StructuredLogEntry {
  timestamp: string;
  level: LogLevel;
  event: string;
  requestId?: string;
  correlationId?: string;
  durationMs?: number;
  details?: Record<string, unknown>;
}

/**
 * Emits single-line structured JSON operational logs with automatic secret redaction.
 * Suppressed for info/warn during isolated test runs unless LOG_IN_TESTS=true.
 */
export function writeStructuredLog(
  level: LogLevel,
  event: string,
  meta: Omit<StructuredLogEntry, 'timestamp' | 'level' | 'event'> = {}
): void {
  const isIsolatedTest = Boolean(process.env.WORKFORCE_STORE_PATH?.trim());
  if (isIsolatedTest && level !== 'error' && process.env.LOG_IN_TESTS !== 'true') {
    return;
  }

  const entry: StructuredLogEntry = {
    timestamp: new Date().toISOString(),
    level,
    event,
    ...(meta.requestId ? { requestId: meta.requestId } : {}),
    ...(meta.correlationId ? { correlationId: meta.correlationId } : {}),
    ...(meta.durationMs !== undefined ? { durationMs: meta.durationMs } : {}),
    ...(meta.details ? { details: redactSensitiveFields(meta.details) } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
}

export const logger = {
  info: (event: string, meta?: Omit<StructuredLogEntry, 'timestamp' | 'level' | 'event'>) =>
    writeStructuredLog('info', event, meta),
  warn: (event: string, meta?: Omit<StructuredLogEntry, 'timestamp' | 'level' | 'event'>) =>
    writeStructuredLog('warn', event, meta),
  error: (event: string, meta?: Omit<StructuredLogEntry, 'timestamp' | 'level' | 'event'>) =>
    writeStructuredLog('error', event, meta),
};
