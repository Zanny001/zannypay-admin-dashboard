import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

export async function POST(request: Request, context: { params: Promise<{ id: string; decision: string }> }) {
  const { id, decision } = await context.params;
  if (!['approve', 'reject', 'suspend'].includes(decision)) {
    return NextResponse.json({ message: 'Unsupported merchant decision.' }, { status: 400 });
  }

  try {
    // Forward step-up credentials from the authenticated admin UI. Dropping
    // this body caused every protected merchant decision to fail backend
    // re-authentication despite the UI collecting the password/TOTP code.
    const payload = await request.json().catch(() => ({}));
    return NextResponse.json(await backendFetch(
      `/admin/campaigns/merchants/${encodeURIComponent(id)}/${decision}`,
      { method: 'POST', body: JSON.stringify(payload) },
    ));
  } catch (error) {
    if (error instanceof BackendError) {
      return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    }
    return NextResponse.json({ message: 'Unable to review merchant.' }, { status: 500 });
  }
}
