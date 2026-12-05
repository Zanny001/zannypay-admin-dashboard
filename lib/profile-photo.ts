// Route every persisted admin-avatar object through the authenticated same-origin
// proxy. S3 buckets remain private; the backend issues a short-lived read URL
// only after verifying that the requested object belongs to the signed-in admin.
export function profilePhotoSrc(value?: string | null): string | undefined {
  if (!value) return undefined;
  if (value.startsWith('data:image/')) return value;
  try {
    const parsed = new URL(value, 'https://placeholder.invalid');
    const match = parsed.pathname.match(/(?:^|\/)admin-avatars\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+\.(?:jpg|png|webp))$/i);
    if (match) {
      return '/api/profile-photo/' + ['admin-avatars', match[1], match[2]].map(encodeURIComponent).join('/');
    }
  } catch {
    return undefined;
  }
  return value;
}
