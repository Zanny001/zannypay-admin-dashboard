import { redirect } from 'next/navigation';
import { backendFetch } from '@/lib/api';
import { ExperiencesStudio } from '@/components/experiences-studio';

export default async function ExperiencesPage() {
  let twoFactorEnabled = false;
  try {
    const admin = await backendFetch('/admin-auth/me');
    if (admin?.role !== 'SUPER_ADMIN') redirect('/dashboard');
    twoFactorEnabled = Boolean(admin?.twoFactorEnabled);
  } catch {
    redirect('/dashboard');
  }
  return <ExperiencesStudio twoFactorEnabled={twoFactorEnabled} />;
}
