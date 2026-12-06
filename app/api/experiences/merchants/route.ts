import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';
export async function GET() {
  try { return NextResponse.json(await backendFetch('/admin/campaigns/merchants')); }
  catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to load merchants.' }, { status: 500 });
  }
}
export async function POST(request: Request) {
  try {
    const payload = await request.json();
    return NextResponse.json(await backendFetch('/admin/campaigns/merchants', { method: 'POST', body: JSON.stringify(payload) }), { status: 201 });
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to create merchant profile.' }, { status: 500 });
  }
}
