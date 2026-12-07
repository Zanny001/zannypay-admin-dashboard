import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    if (
      !payload ||
      typeof payload.contentType !== 'string' ||
      !Number.isInteger(payload.contentLength) ||
      payload.contentLength < 1 ||
      payload.contentLength > 50 * 1024 * 1024
    ) {
      return NextResponse.json(
        { message: 'A supported media type and file size between 1 byte and 50 MB are required.' },
        { status: 400 },
      );
    }
    return NextResponse.json(await backendFetch('/storage/admin-campaign-presigned-upload', {
      method: 'POST',
      body: JSON.stringify(payload),
    }));
  } catch (error) {
    if (error instanceof BackendError) {
      return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    }
    if (error instanceof TypeError) {
      return NextResponse.json(
        { message: 'The admin dashboard could not reach the ZannyPay backend. Verify ADMIN_API_BASE_URL is the backend origin (https://zannypay-backend.onrender.com), without an API path, and that the backend is online.' },
        { status: 502 },
      );
    }
    return NextResponse.json({ message: 'Campaign media upload authorization failed unexpectedly.' }, { status: 500 });
  }
}
