'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, CalendarClock, Megaphone, Plus, RefreshCw, Send, ShieldCheck, X } from 'lucide-react';

type Announcement = {
  id: string;
  title: string;
  message: string;
  type: string;
  priority: string;
  status: string;
  targetPlatform: string;
  startsAt?: string | null;
  endsAt?: string | null;
  latestVersion?: string | null;
  minimumVersion?: string | null;
  forceUpdate: boolean;
  actionLabel?: string | null;
  actionUrl?: string | null;
  createdAt: string;
};

const emptyForm = {
  title: '', message: '', type: 'general', priority: 'normal',
  targetPlatform: 'all', startsAt: '', endsAt: '', latestVersion: '',
  minimumVersion: '', forceUpdate: false, actionLabel: '', actionUrl: '',
};

const inputClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-4 focus:ring-cyan-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white';
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';

export function AnnouncementManager({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingAction, setPendingAction] = useState<{ id: string; name: 'publish' | 'archive' } | null>(null);
  const [stepUpCode, setStepUpCode] = useState('');
  const [stepUpPassword, setStepUpPassword] = useState('');
  const actionDialogRef = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/announcements', { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Could not load announcements.');
      setItems(Array.isArray(data) ? data : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const dialog = actionDialogRef.current;
    if (!dialog) return;
    if (pendingAction && !dialog.open) dialog.showModal();
    if (!pendingAction && dialog.open) dialog.close();
  }, [pendingAction]);

  function update<K extends keyof typeof emptyForm>(key: K, value: (typeof emptyForm)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function beginEdit(item: Announcement) {
    setEditing(item.id);
    setForm({
      title: item.title, message: item.message, type: item.type, priority: item.priority,
      targetPlatform: item.targetPlatform,
      startsAt: item.startsAt ? item.startsAt.slice(0, 16) : '',
      endsAt: item.endsAt ? item.endsAt.slice(0, 16) : '',
      latestVersion: item.latestVersion || '', minimumVersion: item.minimumVersion || '',
      forceUpdate: item.forceUpdate, actionLabel: item.actionLabel || '', actionUrl: item.actionUrl || '',
    });
    setNotice('');
  }

  function reset() {
    setEditing(null);
    setForm(emptyForm);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    const payload = {
      ...form,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : undefined,
      latestVersion: form.latestVersion || undefined,
      minimumVersion: form.minimumVersion || undefined,
      actionLabel: form.actionLabel || undefined,
      actionUrl: form.actionUrl || undefined,
    };
    try {
      const response = await fetch(editing ? `/api/announcements/${editing}` : '/api/announcements', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Could not save announcement.');
      setNotice(editing ? 'Announcement changes saved.' : 'Draft created successfully.');
      reset();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save announcement.');
    } finally {
      setSaving(false);
    }
  }

  async function permanentlyDeleteAnnouncement(item: Announcement) {
    if (item.status !== 'archived') return;
    const credential = window.prompt(twoFactorEnabled ? 'Enter your current authenticator or recovery code.' : 'Enter your admin password.');
    if (!credential) return;
    if (!window.confirm(`Permanently delete “${item.title}”? This cannot be undone.`)) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/announcements/${encodeURIComponent(item.id)}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(twoFactorEnabled ? { stepUpCode: credential.trim() } : { stepUpPassword: credential }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || 'Could not permanently delete announcement.');
      setNotice('Archived announcement permanently deleted.'); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Permanent deletion failed.'); }
    finally { setSaving(false); }
  }

  function beginAction(id: string, name: 'publish' | 'archive') {
    setPendingAction({ id, name });
    setStepUpCode('');
    setStepUpPassword('');
    setError('');
    setNotice('');
  }

  async function confirmAction() {
    if (!pendingAction) return;
    const credential = twoFactorEnabled
      ? { stepUpCode: stepUpCode.trim() }
      : { stepUpPassword };
    if (twoFactorEnabled ? !stepUpCode.trim() : !stepUpPassword) {
      setError(twoFactorEnabled ? 'Enter your current authenticator code.' : 'Enter your admin password.');
      return;
    }
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const response = await fetch(`/api/announcements/${pendingAction.id}/${pendingAction.name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credential),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || `Could not ${pendingAction.name} announcement.`);
      setNotice(pendingAction.name === 'publish' ? 'Announcement scheduled or published.' : 'Announcement removed from customer feeds. Its administrative history is retained.');
      setPendingAction(null);
      setStepUpCode('');
      setStepUpPassword('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Action failed.');
    } finally {
      setSaving(false);
    }
  }

  const statusStyle: Record<string, string> = {
    published: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
    scheduled: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300',
    archived: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    draft: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  };

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#06194A] via-[#0B2865] to-[#0C4B78] p-6 text-white shadow-xl shadow-blue-950/10 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs font-semibold tracking-wide text-cyan-100">
              <Megaphone size={14} /> CUSTOMER COMMUNICATIONS
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Announcement Center</h1>
            <p className="mt-2 text-sm leading-6 text-blue-100/80">Create polished product updates, service notices and app upgrade campaigns. Schedule precisely, target platforms and keep a complete operational record.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/10 p-4">
            <div className="text-xs text-blue-100/70">Total campaigns</div>
            <div className="mt-1 text-3xl font-bold tabular-nums">{items.length}</div>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[['Published', items.filter(x => x.status === 'published').length], ['Scheduled', items.filter(x => x.status === 'scheduled').length], ['Drafts', items.filter(x => x.status === 'draft').length]].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3">
              <div className="text-xs text-blue-100/70">{label}</div><div className="mt-1 text-xl font-semibold">{value}</div>
            </div>
          ))}
        </div>
      </div>

      {(error || notice) && <div role="status" className={`rounded-xl border px-4 py-3 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200' : 'border-cyan-200 bg-cyan-50 text-cyan-800 dark:border-cyan-900 dark:bg-cyan-950/30 dark:text-cyan-200'}`}>{error || notice}</div>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
        <div className="xl:col-span-2 flex justify-end"><button type="button" onClick={() => setShowArchived(value => !value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">{showArchived ? 'Hide archived' : 'Show archived'}</button></div>
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div><h2 className="text-lg font-semibold text-slate-900 dark:text-white">{editing ? 'Edit announcement' : 'Create announcement'}</h2><p className="mt-1 text-xs text-slate-500">Draft first, then publish with a fresh admin step-up check.</p></div>
            {editing ? <button onClick={reset} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Cancel editing"><X size={18}/></button> : <span className="rounded-xl bg-cyan-50 p-2.5 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300"><Plus size={19}/></span>}
          </div>
          <form onSubmit={submit} className="space-y-4">
            <div><label className={labelClass}>Headline</label><input required maxLength={90} className={inputClass} value={form.title} onChange={e => update('title', e.target.value)} placeholder="A better ZannyPay experience is here"/></div>
            <div><label className={labelClass}>Message</label><textarea required maxLength={500} rows={3} className={inputClass} value={form.message} onChange={e => update('message', e.target.value)} placeholder="Tell customers what is new and why it matters."/></div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><label className={labelClass}>Campaign type</label><select className={inputClass} value={form.type} onChange={e => update('type', e.target.value)}>{['general','feature','maintenance','app_update','promotion'].map(v => <option key={v} value={v}>{v.replace('_',' ')}</option>)}</select></div>
              <div><label className={labelClass}>Priority</label><select className={inputClass} value={form.priority} onChange={e => update('priority', e.target.value)}>{['low','normal','high','critical'].map(v => <option key={v}>{v}</option>)}</select></div>
              <div><label className={labelClass}>Audience</label><select className={inputClass} value={form.targetPlatform} onChange={e => update('targetPlatform', e.target.value)}>{['all','android','ios','web'].map(v => <option key={v} value={v}>{v === 'all' ? 'All platforms' : v.toUpperCase()}</option>)}</select></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass}>Start date & time</label><input type="datetime-local" className={inputClass} value={form.startsAt} onChange={e => update('startsAt', e.target.value)}/></div>
              <div><label className={labelClass}>Expiry date & time</label><input type="datetime-local" className={inputClass} value={form.endsAt} onChange={e => update('endsAt', e.target.value)}/></div>
            </div>
            <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-white"><ShieldCheck size={16} className="text-cyan-600"/> App version policy</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className={labelClass}>Latest version</label><input className={inputClass} value={form.latestVersion} onChange={e => update('latestVersion', e.target.value)} placeholder="1.2.0"/></div>
                <div><label className={labelClass}>Minimum supported</label><input className={inputClass} value={form.minimumVersion} onChange={e => update('minimumVersion', e.target.value)} placeholder="1.1.0"/></div>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200"><input type="checkbox" checked={form.forceUpdate} onChange={e => update('forceUpdate', e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"/> Require update below minimum supported version (cannot dismiss)</label>
            </div>
            <div className="grid gap-3 sm:grid-cols-[0.7fr_1.3fr]">
              <div><label className={labelClass}>Button label</label><input maxLength={32} className={inputClass} value={form.actionLabel} onChange={e => update('actionLabel', e.target.value)} placeholder="Explore now"/></div>
              <div><label className={labelClass}>Secure destination URL</label><input type="url" className={inputClass} value={form.actionUrl} onChange={e => update('actionUrl', e.target.value)} placeholder="https://..."/></div>
            </div>
            <button disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#087EB5] to-[#22B8E6] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-700/15 transition hover:brightness-105 disabled:opacity-60">{saving ? 'Saving…' : editing ? 'Save changes' : 'Save as draft'} <Send size={15}/></button>
          </form>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900 dark:text-white">Campaign library</h2><p className="text-xs text-slate-500">Manage publication lifecycle and timing</p></div><button onClick={() => void load()} className="rounded-xl border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" aria-label="Refresh"><RefreshCw size={16}/></button></div>
          {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">Loading campaigns…</div> : items.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900"><BellRing className="mx-auto text-cyan-600" size={28}/><p className="mt-3 font-semibold text-slate-800 dark:text-white">No announcements yet</p><p className="mt-1 text-sm text-slate-500">Create your first customer update.</p></div> : items.filter(item => showArchived || item.status !== 'archived').map(item => (
            <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="mb-2 flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${statusStyle[item.status] || statusStyle.draft}`}>{item.status}</span><span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{item.type.replace('_',' ')} · {item.priority}</span></div><h3 className="font-semibold text-slate-900 dark:text-white">{item.title}</h3><p className="mt-1 line-clamp-3 text-sm leading-5 text-slate-500 dark:text-slate-400">{item.message}</p></div><button onClick={() => beginEdit(item)} className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Edit</button></div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-400"><span className="flex items-center gap-1"><CalendarClock size={12}/>{item.startsAt ? new Date(item.startsAt).toLocaleString() : 'Immediate'}</span><span>{item.targetPlatform.toUpperCase()}</span>{item.latestVersion && <span>Latest {item.latestVersion}</span>}{item.forceUpdate && <span className="font-semibold text-rose-600">Mandatory update</span>}</div>
              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">{item.status !== 'published' && item.status !== 'archived' && <button onClick={() => beginAction(item.id,'publish')} className="flex-1 rounded-lg bg-[#06194A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0b2865]">Publish / schedule</button>}{item.status !== 'archived' && <button onClick={() => beginAction(item.id,'archive')} className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30">{['published','scheduled'].includes(item.status) ? 'Remove from live' : 'Archive'}</button>}{item.status === 'archived' && <button onClick={() => void permanentlyDeleteAnnouncement(item)} disabled={saving} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:text-rose-300">Delete permanently</button>}</div>
            </article>
          ))}
        </section>
      </div>

      <dialog
        ref={actionDialogRef}
        role="alertdialog"
        aria-labelledby="announcement-step-up-title"
        aria-describedby="announcement-step-up-description"
        onClose={() => { setPendingAction(null); setStepUpCode(''); setStepUpPassword(''); }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/65 backdrop:backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        {pendingAction && (
          <section className="p-6">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-50 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300"><ShieldCheck size={23}/></div>
            <h2 id="announcement-step-up-title" className="text-xl font-bold text-slate-900 dark:text-white">{pendingAction.name === 'archive' ? 'Remove announcement from live?' : 'Publish announcement?'}</h2>
            <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">{items.find(item => item.id === pendingAction.id)?.title || 'Selected announcement'}</p>
            <p id="announcement-step-up-description" className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{pendingAction.name === 'publish' ? 'Publishing makes this announcement visible to customers at its scheduled start time.' : 'This immediately removes the announcement from customer feeds while preserving its administrative record.'} Re-authenticate to continue.</p>
            <label className={`${labelClass} mt-5 block`}>{twoFactorEnabled ? 'Authenticator or recovery code' : 'Admin password'}</label>
            {twoFactorEnabled ? (
              <input inputMode="numeric" autoComplete="one-time-code" maxLength={8} className={inputClass} value={stepUpCode} onChange={e => setStepUpCode(e.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 8))} placeholder="Enter current code"/>
            ) : (
              <input type="password" autoComplete="current-password" className={inputClass} value={stepUpPassword} onChange={e => setStepUpPassword(e.target.value)} placeholder="Enter your admin password"/>
            )}
            {error && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
            <div className="mt-5 flex gap-3">
              <button autoFocus type="button" onClick={() => actionDialogRef.current?.close()} className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Cancel</button>
              <button type="button" disabled={saving} onClick={() => void confirmAction()} className="flex-1 rounded-xl bg-gradient-to-r from-[#087EB5] to-[#22B8E6] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-700/15 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Working…' : pendingAction.name === 'archive' ? 'Remove securely' : 'Publish securely'}</button>
            </div>
          </section>
        )}
      </dialog>
    </div>
  );
}
