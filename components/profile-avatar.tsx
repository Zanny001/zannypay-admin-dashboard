'use client';

import { useEffect, useState } from 'react';
import { profilePhotoSrc } from '@/lib/profile-photo';

export function ProfileAvatar({ photoUrl, name, className = 'h-8 w-8' }: {
  photoUrl?: string | null;
  name?: string | null;
  className?: string;
}) {
  const src = profilePhotoSrc(photoUrl);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (src && !failed) {
    return <img src={src} alt="" className={`${className} rounded-full object-cover`} onError={() => setFailed(true)} />;
  }
  return (
    <div aria-label={`${name || 'Admin'} profile avatar`} className={`${className} flex shrink-0 items-center justify-center rounded-full bg-brand-navy/10 text-xs font-semibold text-brand-navy dark:bg-brand-gold/10 dark:text-brand-gold`}>
      {name?.trim()?.[0]?.toUpperCase() || '?'}
    </div>
  );
}
