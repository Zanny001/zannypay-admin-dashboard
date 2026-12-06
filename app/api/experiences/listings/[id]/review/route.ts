import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const payload = await request.json();
    return NextResponse.json(await backendFetch(`/admin/campaigns/listings/${encodeURIComponent(id)}/review`, { method: 'POST', body: JSON.stringify(payload) }));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to review merchant listing.' }, { status: 500 });
  }
}
