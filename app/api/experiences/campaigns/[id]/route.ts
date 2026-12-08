import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const payload = await request.json();
    return NextResponse.json(await backendFetch(`/admin/campaigns/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to update campaign.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    return NextResponse.json(await backendFetch(`/admin/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE', body: JSON.stringify(await request.json()) }));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to permanently delete campaign.' }, { status: 500 });
  }
}
