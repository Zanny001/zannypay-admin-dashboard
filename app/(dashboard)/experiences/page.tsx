import Link from 'next/link';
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

  // The backend protects every /admin/campaigns endpoint with Require2faGuard.
  // Do not mount the client studio (which immediately calls those endpoints)
  // for an admin who has not completed 2FA enrollment.
  if (!twoFactorEnabled) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-slate-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-white">
        <h1 className="text-xl font-semibold">Two-factor authentication required</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          Experiences Studio is a privileged publishing and merchant-review area. Enable and verify two-factor authentication before opening it. The campaign API enforces this requirement for every request.
        </p>
        <Link
          href="/security"
          className="mt-5 inline-flex rounded-xl bg-[#06194A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B2865]"
        >
          Open Security settings
        </Link>
      </section>
    );
  }

  return <ExperiencesStudio twoFactorEnabled={twoFactorEnabled} />;
}
