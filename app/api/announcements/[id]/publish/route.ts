import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  try {
    return NextResponse.json(await backendFetch(`/admin/announcements/${encodeURIComponent(params.id)}/publish`, { method: 'POST' }));
  } catch (error) {
    if (error instanceof BackendError) {
      return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    }
    return NextResponse.json({ message: 'Unable to publish announcement.' }, { status: 500 });
  }
}
