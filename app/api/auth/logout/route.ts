import { NextRequest, NextResponse } from 'next/server';
import { backendFetch } from '@/lib/api';
import { clearSessionCookieOnResponse } from '@/lib/session';
import { isSameOriginRequest, forbiddenOriginResponse } from '@/lib/rate-limit';

export async function POST(req: NextRequest) {
  if (!isSameOriginRequest(req)) return forbiddenOriginResponse();
  try {
    await backendFetch('/admin-auth/logout', { method: 'POST' });
  } catch {
    // The local cookie still needs to be cleared.
  }
  const response = NextResponse.json({ success: true });
  return clearSessionCookieOnResponse(response);
}
