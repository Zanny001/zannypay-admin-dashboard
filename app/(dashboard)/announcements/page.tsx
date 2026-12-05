import { redirect } from 'next/navigation';
import { backendFetch } from '@/lib/api';
import { AnnouncementManager } from '@/components/announcement-manager';

export default async function AnnouncementsPage() {
  let twoFactorEnabled = false;
  try {
    const admin = await backendFetch('/admin-auth/me');
    if (admin?.role !== 'SUPER_ADMIN') redirect('/dashboard');
    twoFactorEnabled = Boolean(admin?.twoFactorEnabled);
  } catch {
    redirect('/dashboard');
  }

  return <AnnouncementManager twoFactorEnabled={twoFactorEnabled} />;
}
