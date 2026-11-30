import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';
import { attachSessionCookie } from '@/lib/session';
import {
  checkRateLimit,
  rateLimitResponse,
  isSameOriginRequest,
  forbiddenOriginResponse,
} from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) return forbiddenOriginResponse();
  const rl = checkRateLimit(req, 'admin-2fa', 5, 5 * 60 * 1000);
  if (rl.limited) return rateLimitResponse(rl.retryAfterSeconds);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 });
  }
  const mfaToken = (body as { mfaToken?: unknown })?.mfaToken;
  const code = (body as { code?: unknown })?.code;
  if (
    typeof mfaToken !== 'string' ||
    !mfaToken ||
    mfaToken.length > 4096 ||
    typeof code !== 'string' ||
    !code.trim() ||
    code.length > 128
  ) {
    return NextResponse.json({ message: 'A valid verification code is required.' }, { status: 400 });
  }

  try {
    const result = await backendFetch('/admin-auth/2fa/verify', {
      method: 'POST',
      body: JSON.stringify({ mfaToken, code: code.trim() }),
    });
    const response = NextResponse.json({ admin: result.admin });
    return attachSessionCookie(response, result.access_token);
  } catch (error: unknown) {
    if (error instanceof BackendError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    return NextResponse.json({ message: 'Could not reach the ZannyPay admin API.' }, { status: 502 });
  }
}
