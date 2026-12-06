import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    if (typeof payload?.key !== 'string' || typeof payload?.dataUri !== 'string') {
      return NextResponse.json({ message: 'A storage key and media data are required.' }, { status: 400 });
    }
    return NextResponse.json(await backendFetch(`/storage/admin-campaign-local-upload/${encodeURIComponent(payload.key)}`, {
      method: 'POST',
      body: JSON.stringify({ dataUri: payload.dataUri }),
    }));
  } catch (error) {
    if (error instanceof BackendError) return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    return NextResponse.json({ message: 'Local campaign media upload failed.' }, { status: 500 });
  }
}
