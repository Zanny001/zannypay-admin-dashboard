import { NextRequest, NextResponse } from 'next/server';
import { rawBackendAssetFetch } from '@/lib/api';

// Only proxy the authenticated admin's avatar directory. Never accept an
// arbitrary URL or path, which would turn this route into an SSRF proxy.
export async function GET(
  _request: NextRequest,
  { params }: { params: { path: string[] } },
) {
  const key = (params.path || []).join('/');
  if (!/^admin-avatars\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(?:jpg|png|webp)$/i.test(key)) {
    return NextResponse.json({ message: 'Invalid profile image path.' }, { status: 400 });
  }

  try {
    const upstream = await rawBackendAssetFetch(`/uploads/${key}`);
    if (!upstream.ok) {
      return NextResponse.json({ message: 'Profile image is unavailable.' }, { status: upstream.status });
    }
    const contentType = upstream.headers.get('content-type') || '';
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(contentType.split(';')[0].trim().toLowerCase())) {
      return NextResponse.json({ message: 'Unsupported profile image type.' }, { status: 415 });
    }
    return new NextResponse(await upstream.arrayBuffer(), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return NextResponse.json({ message: 'Could not load the profile image from the admin API.' }, { status: 502 });
  }
}
