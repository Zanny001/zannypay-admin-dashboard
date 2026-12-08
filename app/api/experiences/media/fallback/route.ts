import { NextResponse } from 'next/server';
import { backendFetch, BackendError } from '@/lib/api';

const MAX_INLINE_IMAGE_BYTES = 2 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    if (
      !payload ||
      typeof payload.dataUri !== 'string' ||
      payload.dataUri.length > Math.ceil(MAX_INLINE_IMAGE_BYTES * 4 / 3) + 128 ||
      !/^data:image\\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(payload.dataUri)
    ) {
      return NextResponse.json(
        { message: 'A JPEG, PNG or WebP image up to 2 MB is required for fallback upload.' },
        { status: 400 },
      );
    }
    return NextResponse.json(
      await backendFetch('/storage/admin-campaign-inline-upload', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    );
  } catch (error) {
    if (error instanceof BackendError) {
      return NextResponse.json(error.body || { message: error.message }, { status: error.status });
    }
    if (error instanceof TypeError) {
      return NextResponse.json(
        { message: 'The admin dashboard could not reach the ZannyPay backend.' },
        { status: 502 },
      );
    }
    return NextResponse.json({ message: 'Campaign image fallback upload failed unexpectedly.' }, { status: 500 });
  }
}
