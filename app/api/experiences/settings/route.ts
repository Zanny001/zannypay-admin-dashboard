import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';
export async function GET() {
  try { return NextResponse.json(await backendFetch('/admin/campaigns/settings')); }
  catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to load experience settings.' }, { status: 500 });
  }
}
export async function PATCH(request: Request) {
  try {
    const payload = await request.json();
    return NextResponse.json(await backendFetch('/admin/campaigns/settings', { method: 'PATCH', body: JSON.stringify(payload) }));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to update experience settings.' }, { status: 500 });
  }
}
