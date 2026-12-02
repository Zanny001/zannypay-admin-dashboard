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
  const rl = checkRateLimit(req, 'admin-login', 5, 5 * 60 * 1000);
  if (rl.limited) return rateLimitResponse(rl.retryAfterSeconds);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 });
  }
  const email = (body as { email?: unknown })?.email;
  const password = (body as { password?: unknown })?.password;
  if (
    typeof email !== 'string' ||
    !email.trim() ||
    email.length > 254 ||
    typeof password !== 'string' ||
    !password ||
    password.length > 256
  ) {
    return NextResponse.json({ message: 'Email and password are required.' }, { status: 400 });
  }

  try {
    const result = await backendFetch('/admin-auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
    });
    if (result.twoFactorRequired) {
      return NextResponse.json({ twoFactorRequired: true, mfaToken: result.mfaToken });
    }
    const response = NextResponse.json({ twoFactorRequired: false, admin: result.admin });
    return attachSessionCookie(response, result.access_token);
  } catch (error: unknown) {
    if (error instanceof BackendError) {
      return NextResponse.json({ message: error.message }, { status: error.status });
    }
    return NextResponse.json({ message: 'Could not reach the ZannyPay admin API.' }, { status: 502 });
  }
}
