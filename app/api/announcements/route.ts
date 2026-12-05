import { NextRequest, NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

function failure(error: unknown) {
  if (error instanceof BackendError) {
    return NextResponse.json(error.body || { message: error.message }, { status: error.status });
  }
  return NextResponse.json({ message: 'Announcement service is temporarily unavailable.' }, { status: 500 });
}

export async function GET() {
  try {
    return NextResponse.json(await backendFetch('/admin/announcements'));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const payload = await request.json();
    return NextResponse.json(await backendFetch('/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }), { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
