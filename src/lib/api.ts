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
  | 'workflows'
  | 'campaigns'
  | 'intelligence'
  | 'integrations'
  | 'users'
  | 'audit-logs'
  | 'settings';
