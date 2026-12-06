import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';
export async function GET() {
  try { return NextResponse.json(await backendFetch('/admin/campaigns/analytics')); }
  catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Unable to load campaign analytics.' }, { status: 500 });
  }
}
