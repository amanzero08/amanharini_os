import { EventEmitter } from 'node:events';

export type WorkforceEventType =
  | 'JOB_UPDATED'
  | 'CONTENT_UPDATED'
  | 'CAMPAIGN_UPDATED'
  | 'NOTIFICATION_CREATED'
  | 'APPROVAL_UPDATED';

export interface WorkforceEvent {
  type: WorkforceEventType;
  targetId?: string;
  jobId?: string;
  status?: string;
  timestamp: string;
}

const emitter = new EventEmitter();
emitter.setMaxListeners(100);

/**
 * Broadcasts an internal workforce domain event to connected SSE clients.
 */
export function emitWorkforceEvent(event: Omit<WorkforceEvent, 'timestamp'>): void {
  const payload: WorkforceEvent = {
    ...event,
    timestamp: new Date().toISOString(),
  };
  emitter.emit('workforce', payload);
}

/**
 * Subscribes a listener to workforce domain events and returns an unsubscribe callback.
 */
export function onWorkforceEvent(listener: (event: WorkforceEvent) => void): () => void {
  emitter.on('workforce', listener);
  return () => {
    emitter.off('workforce', listener);
  };
}
