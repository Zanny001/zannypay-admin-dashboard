'use client';

// Used from client components. Every call goes through /api/proxy/*,
// this app's own route handler — the browser never sees the Nest access
// token, and never talks to the Nest backend's origin directly. See
// app/api/proxy/[...path]/route.ts.
export class ClientApiError extends Error {
  status: number;
  body: any;
  requestId: string | null;
  constructor(status: number, body: any, requestId: string | null) {
    super(typeof body?.message === 'string' ? body.message : `Request failed (${status})`);
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

function createRequestId() {
  return globalThis.crypto?.randomUUID?.() ||
    `zp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function apiFetch(path: string, init?: RequestInit) {
  const requestId = createRequestId();
  const screen = typeof window !== 'undefined' ? window.location.pathname : 'admin';
  try {
    const res = await fetch(`/api/proxy${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'x-request-id': requestId,
        'x-client-screen': screen.replace(/[^a-zA-Z0-9 _.-]/g, '_').slice(0, 80),
        ...(init?.headers as Record<string, string> | undefined),
      },
      cache: 'no-store',
    });

    const contentType = res.headers.get('content-type') || '';
    const body = contentType.includes('application/json') ? await res.json().catch(() => null) : null;
    const correlatedId = body?.requestId || res.headers.get('x-request-id') || requestId;

    if (!res.ok) {
      const error = new ClientApiError(res.status, body, correlatedId);
      console.error('[ZannyPay admin API fault]', JSON.stringify({
        event: 'admin_api_fault',
        requestId: correlatedId,
        screen,
        endpoint: path.split('?')[0],
        status: res.status,
        timestamp: new Date().toISOString(),
      }));
      throw error;
    }
    return body;
  } catch (error) {
    if (!(error instanceof ClientApiError)) {
      console.error('[ZannyPay admin API fault]', JSON.stringify({
        event: 'admin_network_fault',
        requestId,
        screen,
        endpoint: path.split('?')[0],
        errorName: error instanceof Error ? error.name : 'UnknownError',
        timestamp: new Date().toISOString(),
      }));
    }
    throw error;
  }
}
