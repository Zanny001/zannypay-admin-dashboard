import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';
export async function POST(_request: Request, context: { params: Promise<{ id: string; decision: string }> }) {
  const { id, decision } = await context.params;
  if (!['approve', 'reject', 'suspend'].includes(decision)) return NextResponse.json({ message: 'Unsupported merchant decision.' }, { status: 400 });
  try {
    return NextResponse.json(await backendFetch(`/admin/campaigns/merchants/${encodeURIComponent(id)}/${decision}`, { method: 'POST', body: '{}' }));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to review merchant.' }, { status: 500 });
  }
}
