// Convert locally stored admin avatar URLs into same-origin requests.
// Cloud/S3 URLs and inline data URIs remain directly renderable.
export function profilePhotoSrc(value?: string | null): string | undefined {
  if (!value) return undefined;
  if (value.startsWith('data:image/')) return value;
  try {
    const parsed = new URL(value, 'https://placeholder.invalid');
    const match = parsed.pathname.match(/^\/uploads\/(admin-avatars\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\.(?:jpg|png|webp))$/i);
    if (match) {
      return '/api/profile-photo/' + match[1].split('/').map(encodeURIComponent).join('/');
    }
  } catch {
    return undefined;
  }
  return value;
}
