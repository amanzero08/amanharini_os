// Session token is held strictly in JS memory (never localStorage/sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  let payload: { data?: T; error?: { code?: string; message?: string } } = {};
  try {
    payload = await res.json();
  } catch {
    // Non-JSON response
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload.error?.code ?? 'REQUEST_FAILED',
      payload.error?.message ?? `Permintaan gagal (${res.status}).`
    );
  }

  return payload.data as T;
}

export function formatDateTimeId(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatShortTimeId(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
  }).format(d);
}

export function getToneTextClass(status: string): string {
  switch (status) {
    case 'APPROVED':
    case 'COMPLETED':
    case 'ACTIVE':
    case 'ACCEPT':
    case 'FULL':
    case 'PUBLISHED':
      return 'text-[#244536] font-medium';
    case 'PENDING':
    case 'RUNNING':
    case 'HUMAN_REVIEW':
    case 'FINAL_REVIEW':
    case 'REVISE':
    case 'REVISION_REQUESTED':
    case 'PARTIAL':
    case 'WAITING_APPROVAL':
    case 'WAITING_INPUT':
      return 'text-[#8A6118] font-medium';
    case 'FAILED':
    case 'REJECTED':
    case 'REJECT':
    case 'ERROR':
    case 'MISALIGNED':
      return 'text-[#993A32] font-medium';
    default:
      return 'text-[#5A635C]';
  }
}

export type ViewId =
  | 'command-center'
  | 'ask-workforce'
  | 'creative'
  | 'approvals'
  | 'workforce'
  | 'knowledge'
  | 'design-system'
  | 'workflows'
  | 'campaigns'
  | 'intelligence'
  | 'integrations'
  | 'users'
  | 'audit-logs'
  | 'settings';

export interface WorkforceEventPayload {
  type: 'JOB_UPDATED' | 'CONTENT_UPDATED' | 'CAMPAIGN_UPDATED' | 'NOTIFICATION_CREATED' | 'APPROVAL_UPDATED';
  targetId?: string;
  jobId?: string;
  status?: string;
  timestamp: string;
}

/**
 * Subscribes to /api/v1/events using fetch + ReadableStream so the JS-memory
 * Bearer token stays in the Authorization header rather than URL query params.
 */
export function subscribeWorkforceEvents(onEvent: (event: WorkforceEventPayload) => void): () => void {
  if (!authToken) return () => {};

  let closed = false;
  let controller: AbortController | null = null;
  let reconnectTimer: number | null = null;

  const connect = async () => {
    if (closed || !authToken) return;
    controller = new AbortController();
    try {
      const res = await fetch('/api/v1/events', {
        headers: {
          Authorization: `Bearer ${authToken}`,
          Accept: 'text/event-stream',
        },
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        throw new Error(`SSE HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!closed) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split('\n\n');
        buffer = blocks.pop() ?? '';
        for (const block of blocks) {
          const dataLine = block
            .split('\n')
            .find((line) => line.startsWith('data:'));
          if (!dataLine) continue;
          const rawJson = dataLine.slice(5).trim();
          if (!rawJson) continue;
          try {
            const parsed = JSON.parse(rawJson) as WorkforceEventPayload;
            if (parsed.type) {
              onEvent(parsed);
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    } catch {
      // Connection aborted or dropped; reconnect below if still active
    }

    if (!closed && authToken) {
      reconnectTimer = window.setTimeout(() => {
        void connect();
      }, 3000);
    }
  };

  void connect();

  return () => {
    closed = true;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
    }
    controller?.abort();
  };
}

/**
 * Downloads the Publishing Handoff Kit (.md) for an approved/production content item.
 */
export async function downloadHandoffKit(contentId: string, contentCode: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const res = await fetch(`/api/v1/contents/${encodeURIComponent(contentId)}/handoff-kit?format=markdown`, {
    headers,
  });
  if (!res.ok) {
    let payload: { error?: { code?: string; message?: string } } = {};
    try {
      payload = await res.json();
    } catch {
      // Non-JSON
    }
    throw new ApiError(
      res.status,
      payload.error?.code ?? 'HANDOFF_EXPORT_FAILED',
      payload.error?.message ?? `Gagal mengunduh Publishing Handoff Kit (${res.status}).`
    );
  }
  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${contentCode}-handoff-kit.md`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}
