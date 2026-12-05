import { NextRequest, NextResponse } from 'next/server';
import { rawBackendFetch } from '@/lib/api';

// Only allow the avatar key shape. The backend independently checks that
// this exact object is the authenticated admin's current profile photo.
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const parts = path || [];
  if (
    parts.length !== 3 ||
    parts[0] !== 'admin-avatars' ||
    !/^[A-Za-z0-9_-]+$/.test(parts[1]) ||
    !/^[A-Za-z0-9_-]+\.(?:jpg|png|webp)$/i.test(parts[2])
  ) {
    return NextResponse.json({ message: 'Invalid profile image path.' }, { status: 400 });
  }

  try {
    const upstream = await rawBackendFetch(
      `/admin-auth/profile-photo/${encodeURIComponent(parts[2])}`,
      { method: 'GET' },
    );
    if (!upstream.ok) {
      return NextResponse.json(
        { message: 'Profile image is unavailable.' },
        { status: upstream.status },
      );
    }
    const payload = await upstream.json();
    if (typeof payload?.url !== 'string' || !payload.url.startsWith('https://')) {
      return NextResponse.json({ message: 'Profile image URL is invalid.' }, { status: 502 });
    }
    const image = await fetch(payload.url, { method: 'GET', cache: 'no-store', redirect: 'error' });
    if (!image.ok) {
      return NextResponse.json({ message: 'Stored profile image could not be retrieved.' }, { status: 502 });
    }
    const contentType = (image.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType)) {
      return NextResponse.json({ message: 'Unsupported profile image type.' }, { status: 415 });
    }
    return new NextResponse(await image.arrayBuffer(), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ message: 'Could not load the profile image.' }, { status: 502 });
  }
}
