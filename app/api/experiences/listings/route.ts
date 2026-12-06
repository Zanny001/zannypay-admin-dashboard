import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

export async function GET() {
  try {
    return NextResponse.json(await backendFetch('/admin/campaigns/listings'));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to load merchant listings.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    return NextResponse.json(await backendFetch('/admin/campaigns/listings', { method: 'POST', body: JSON.stringify(payload) }));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to create merchant listing.' }, { status: 500 });
  }
}
