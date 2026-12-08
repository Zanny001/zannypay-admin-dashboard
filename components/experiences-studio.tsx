'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, CheckCircle2, Eye, ImagePlus, Pause, Play, Plus, RefreshCw, ShieldCheck, ShoppingBag, Video, Trash2,
  Sparkles, Store, X,
} from 'lucide-react';

type Campaign = {
  id: string; title: string; summary?: string | null; body?: string | null; kind?: string; channel: string; merchantProfileId?: string | null; createdByAdminId?: string | null;
  status: string; style: string; presentation: string; targetPlatform?: string; priority?: number;
  frequencyCap?: number; cooldownHours?: number; startsAt?: string | null;
  endsAt?: string | null; actionLabel?: string | null; actionUrl?: string | null; placements: { pageKey: string; slotKey: string }[];
  assets?: { kind: string; url: string; mimeType: string }[];
  approvals?: { decision: string; notes?: string | null; reviewedAt: string }[];
};
type Merchant = { id: string; businessName: string; status: string; ownerUserId?: string | null };
type Settings = { enabled: boolean; floatingEnabled: boolean };
type AnalyticsRow = { campaignId: string; type: string; _count: { _all: number } };
type Listing = {
  id: string; merchantProfileId: string; kind: 'PRODUCT' | 'SERVICE'; status: string;
  title: string; description?: string | null; category: string; price?: number | string | null;
  currency: string; imageUrl?: string | null; actionLabel?: string | null; actionUrl?: string | null;
  merchantProfile?: Merchant;
};
type FormState = {
  title: string; summary: string; body: string; kind: string; channel: string; merchantProfileId: string; style: string; presentation: string;
  targetPlatform: string; priority: number; frequencyCap: number; cooldownHours: number;
  startsAt: string; endsAt: string; actionLabel: string; actionUrl: string;
  placements: string[]; assetUrl: string; assetKind: string; assetMime: string;
};
const EMPTY: FormState = {
  title: '', summary: '', body: '', kind: 'PROMOTION', channel: 'ZANNYPAY', merchantProfileId: '', style: 'BALANCED', presentation: 'INLINE',
  targetPlatform: 'all', priority: 0, frequencyCap: 1, cooldownHours: 24,
  startsAt: '', endsAt: '', actionLabel: '', actionUrl: '',
  placements: ['HOME:HOME_INLINE'], assetUrl: '', assetKind: 'image', assetMime: 'image/webp',
};
const PLACEMENTS = [
  { value: 'HOME:HOME_HERO', label: 'Home · Hero' },
  { value: 'HOME:HOME_INLINE', label: 'Home · Inline' },
  { value: 'HOME:HOME_FLOATING', label: 'Home · Floating' },
  { value: 'AIRTIME:AIRTIME_INLINE', label: 'Airtime · Inline' },
  { value: 'BILLS:BILLS_INLINE', label: 'Bills · Inline' },
  { value: 'MORE:MORE_DISCOVERY', label: 'More · Discovery' },
  { value: 'MORE:MORE_FLOATING', label: 'More · Floating' },
  { value: 'NOTIFICATIONS:NOTIFICATIONS_INLINE', label: 'Notifications · Inline' },
  { value: 'BUSINESS_DISCOVERY:BUSINESS_FEATURED', label: 'Business · Featured' },
  { value: 'BUSINESS_DISCOVERY:BUSINESS_INLINE', label: 'Business · Inline' },
];
const inputClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-4 focus:ring-cyan-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white';
const labelClass = 'text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400';
const cardClass = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900';

export function ExperiencesStudio({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [settings, setSettings] = useState<Settings>({ enabled: false, floatingEnabled: false });
  const [analytics, setAnalytics] = useState<AnalyticsRow[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [listingForm, setListingForm] = useState({ merchantProfileId: '', kind: 'PRODUCT', title: '', description: '', category: '', price: '', imageUrl: '', actionLabel: 'View details', actionUrl: '' });
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [merchantForm, setMerchantForm] = useState({ businessName: '', ownerUserId: '', websiteUrl: '', contactEmail: '' });
  const [stepUp, setStepUp] = useState('');
  const [password, setPassword] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [pendingArchive, setPendingArchive] = useState<Campaign | null>(null);
  const [archiveCode, setArchiveCode] = useState('');
  const [archivePassword, setArchivePassword] = useState('');
  const [archiveError, setArchiveError] = useState('');
  const archiveDialogRef = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [campaignResponse, merchantResponse, settingsResponse, analyticsResponse, listingResponse] = await Promise.all([
        fetch('/api/experiences/campaigns', { cache: 'no-store' }),
        fetch('/api/experiences/merchants', { cache: 'no-store' }),
        fetch('/api/experiences/settings', { cache: 'no-store' }),
        fetch('/api/experiences/analytics', { cache: 'no-store' }),
        fetch('/api/experiences/listings', { cache: 'no-store' }),
      ]);
      const [campaignData, merchantData, settingsData, analyticsData, listingData] = await Promise.all([
        campaignResponse.json(), merchantResponse.json(), settingsResponse.json(), analyticsResponse.json(), listingResponse.json(),
      ]);
      if (!campaignResponse.ok) throw new Error(campaignData?.message || 'Could not load campaigns.');
      if (!merchantResponse.ok) throw new Error(merchantData?.message || 'Could not load merchants.');
      if (!settingsResponse.ok) throw new Error(settingsData?.message || 'Could not load experience settings.');
      if (!analyticsResponse.ok) throw new Error(analyticsData?.message || 'Could not load campaign analytics.');
      if (!listingResponse.ok) throw new Error(listingData?.message || 'Could not load merchant listings.');
      setCampaigns(Array.isArray(campaignData) ? campaignData : []);
      setMerchants(Array.isArray(merchantData) ? merchantData : []);
      setSettings({ enabled: !!settingsData.enabled, floatingEnabled: !!settingsData.floatingEnabled });
      setAnalytics(Array.isArray(analyticsData) ? analyticsData : []);
      setListings(Array.isArray(listingData) ? listingData : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Experiences Studio could not load.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    const dialog = archiveDialogRef.current;
    if (!dialog) return;
    if (pendingArchive && !dialog.open) dialog.showModal();
    if (!pendingArchive && dialog.open) dialog.close();
  }, [pendingArchive]);
  const pendingCount = useMemo(() => campaigns.filter((item) => item.status === 'PENDING_REVIEW').length, [campaigns]);
  const publishedCount = useMemo(() => campaigns.filter((item) => item.status === 'PUBLISHED').length, [campaigns]);
  const mediaAssets = useMemo(() => campaigns.flatMap((campaign) => (campaign.assets || []).map((asset) => ({ ...asset, campaignId: campaign.id, campaignTitle: campaign.title }))), [campaigns]);
  const metric = (type: string) => analytics.filter((row) => row.type === type).reduce((total, row) => total + row._count._all, 0);

  function beginEdit(item: Campaign) {
    setEditingId(item.id);
    setForm({
      ...EMPTY,
      title: item.title,
      summary: item.summary || '',
      body: item.body || '',
      kind: item.kind || 'PROMOTION',
      channel: item.channel || 'ZANNYPAY',
      merchantProfileId: item.merchantProfileId || '',
      style: item.style || 'BALANCED',
      presentation: item.presentation || 'INLINE',
      targetPlatform: item.targetPlatform || 'all',
      priority: item.priority ?? 0,
      frequencyCap: item.frequencyCap ?? 1,
      cooldownHours: item.cooldownHours ?? 24,
      startsAt: item.startsAt ? new Date(item.startsAt).toISOString().slice(0, 16) : '',
      endsAt: item.endsAt ? new Date(item.endsAt).toISOString().slice(0, 16) : '',
      actionLabel: item.actionLabel || '',
      actionUrl: item.actionUrl || '',
      placements: item.placements.map((placement) => `${placement.pageKey}:${placement.slotKey}`),
      assetUrl: item.assets?.[0]?.url || '',
      assetKind: item.assets?.[0]?.kind === 'video' ? 'video' : 'image',
      assetMime: item.assets?.[0]?.mimeType || 'image/webp',
    });
    setNotice('');
  }

  function resetEditor() {
    setEditingId(null);
    setForm(EMPTY);
  }

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function togglePlacement(value: string) {
    setForm((current) => ({
      ...current,
      placements: current.placements.includes(value)
        ? current.placements.filter((item) => item !== value)
        : [...current.placements, value],
    }));
  }

  async function handleMediaFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(''); setNotice(''); setUploadingMedia(true);
    let uploadStage = 'validating the selected file';
    try {
      const allowed = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4'];
      if (!allowed.includes(file.type)) throw new Error('Choose a JPEG, PNG, WebP or MP4 file.');
      if (file.size < 1 || file.size > 50 * 1024 * 1024) throw new Error('Campaign media must be 50 MB or smaller.');

      uploadStage = 'requesting upload authorization from the ZannyPay backend';
      const authResponse = await fetch('/api/experiences/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentType: file.type, contentLength: file.size }),
      });
      const upload = await authResponse.json().catch(() => null);
      if (!authResponse.ok) {
        throw new Error(upload?.message || `Upload authorization failed (HTTP ${authResponse.status}). Check the admin backend connection and administrator permissions.`);
      }

      let publicUrl = typeof upload?.publicUrl === 'string' ? upload.publicUrl : '';
      if (!publicUrl) throw new Error('Storage did not return a public media URL.');
      if (upload.method === 'PUT') {
        let uploadTarget: URL;
        try {
          uploadTarget = new URL(upload.uploadUrl);
        } catch {
          throw new Error('Storage returned an invalid upload URL. The upload was stopped before sending the file.');
        }
        if (uploadTarget.protocol !== 'https:') {
          throw new Error('Storage returned a non-HTTPS upload URL. The upload was stopped for security.');
        }
        uploadStage = 'uploading the file directly to object storage';
        try {
          const putResponse = await fetch(uploadTarget.toString(), {
            method: 'PUT',
            headers: { 'Content-Type': file.type },
            body: file,
          });
          if (!putResponse.ok) {
            const responseDetails = (await putResponse.text().catch(() => '')).trim().slice(0, 500);
            throw new Error(
              [
                `Object storage returned HTTP ${putResponse.status} ${putResponse.statusText}.`,
                `Upload host: ${uploadTarget.host}`,
                responseDetails ? `Storage response: ${responseDetails}` : '',
                'The browser reached the storage endpoint, so inspect the response and presigned request permissions. Do not share the full presigned URL.',
              ].filter(Boolean).join('\\n'),
            );
          }
        } catch (cause) {
          const originalFailure = cause instanceof Error ? cause.message : 'Unknown browser upload failure';
          if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
            const origin = typeof window !== 'undefined' ? window.location.origin : 'unknown';
            throw new Error(
              [
                'The direct object-storage upload failed; this file is too large or is a video, so the small-image fallback is not available.',
                originalFailure,
                `Dashboard origin: ${origin}`,
                `Upload host: ${uploadTarget.host}`,
                'For large media, inspect the OPTIONS/PUT request in the browser Network panel. Do not share the full presigned URL or its query string.',
              ].join('\\n'),
            );
          }
          uploadStage = 'sending the small image through the authenticated ZannyPay backend fallback';
          const dataUri = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Could not read the selected image for fallback upload.'));
            reader.onload = () => resolve(String(reader.result || ''));
            reader.readAsDataURL(file);
          });
          const fallbackResponse = await fetch('/api/experiences/media/fallback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataUri }),
          });
          const fallbackResult = await fallbackResponse.json().catch(() => null);
          if (!fallbackResponse.ok || typeof fallbackResult?.url !== 'string') {
            throw new Error(
              [
                'Direct R2 upload failed and the protected backend fallback could not complete the upload.',
                originalFailure,
                fallbackResult?.message || `Fallback upload failed (HTTP ${fallbackResponse.status}).`,
              ].join('\\n'),
            );
          }
          publicUrl = fallbackResult.url;
        }
      } else if (upload.method === 'LOCAL') {
        uploadStage = 'reading the selected file for local storage';
        const dataUri = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('Could not read the selected media file.'));
          reader.onload = () => resolve(String(reader.result || ''));
          reader.readAsDataURL(file);
        });
        uploadStage = 'sending the file to the ZannyPay backend local-storage endpoint';
        const localResponse = await fetch('/api/experiences/media/local', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: upload.key, dataUri }),
        });
        const localResult = await localResponse.json().catch(() => null);
        if (!localResponse.ok) throw new Error(localResult?.message || `Local media upload failed (HTTP ${localResponse.status}).`);
        publicUrl = localResult?.url || publicUrl;
      } else {
        throw new Error('Storage returned an unsupported upload method.');
      }

      setForm((current) => ({
        ...current,
        assetUrl: publicUrl,
        assetKind: file.type.startsWith('video/') ? 'video' : 'image',
        assetMime: file.type,
      }));
      setNotice('Media uploaded. The campaign draft will reference this asset when saved.');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Campaign media upload failed.';
      setError(cause instanceof TypeError
        ? `Network error while ${uploadStage}. Check the dashboard connection and browser network policy, then retry.`
        : message);
    } finally {
      setUploadingMedia(false);
      event.target.value = '';
    }
  }

  async function submitCampaign(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    if (form.channel === 'APPROVED_BUSINESS' && !form.merchantProfileId) { setError('Select an approved merchant before creating this campaign.'); setSaving(false); return; }
    if (!form.placements.length) { setError('Select at least one page placement.'); setSaving(false); return; }
    if (form.presentation === 'FLOATING' && form.placements.some((item) => !item.endsWith('_FLOATING'))) {
      setError('Floating campaigns can only use floating placements.'); setSaving(false); return;
    }
    const payload = {
      title: form.title.trim(), summary: form.summary || undefined, body: form.body || undefined,
      kind: form.kind, channel: form.channel, merchantProfileId: form.channel === 'APPROVED_BUSINESS' ? form.merchantProfileId : undefined, style: form.style, presentation: form.presentation, targetPlatform: form.targetPlatform,
      priority: Number(form.priority), frequencyCap: Number(form.frequencyCap), cooldownHours: Number(form.cooldownHours),
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : undefined,
      actionLabel: form.actionLabel || undefined, actionUrl: form.actionUrl || undefined,
      dismissible: true, minimizeAllowed: form.presentation === 'FLOATING',
      placements: form.placements.map((value) => {
        const [pageKey, slotKey] = value.split(':'); return { pageKey, slotKey, platform: form.targetPlatform };
      }),
      assets: form.assetUrl ? [{ kind: form.assetKind, url: form.assetUrl, mimeType: form.assetMime, sortOrder: 0 }] : [],
    };
    try {
      const response = await fetch(editingId ? `/api/experiences/campaigns/${encodeURIComponent(editingId)}` : '/api/experiences/campaigns', { method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Could not create campaign.');
      setNotice(editingId ? (form.channel === 'APPROVED_BUSINESS' ? 'Merchant campaign updated and returned to mandatory review.' : 'Campaign draft updated.') : form.channel === 'APPROVED_BUSINESS' ? 'External business campaign created in the mandatory review queue.' : 'Campaign draft created. Review the mobile preview and publish only when ready.');
      setEditingId(null); setForm(EMPTY); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not create campaign.'); }
    finally { setSaving(false); }
  }

  async function permanentlyDeleteCampaign(item: Campaign) {
    if (item.status !== 'ARCHIVED') return;
    const credential = window.prompt(twoFactorEnabled ? 'Enter your current authenticator or recovery code.' : 'Enter your admin password.');
    if (!credential) return;
    if (!window.confirm(`Permanently delete “${item.title}”? This also deletes its campaign analytics and cannot be undone.`)) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/experiences/campaigns/${encodeURIComponent(item.id)}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(twoFactorEnabled ? { stepUpCode: credential.trim() } : { stepUpPassword: credential }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.message || 'Could not permanently delete campaign.');
      setNotice('Archived campaign permanently deleted.'); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Permanent deletion failed.'); }
    finally { setSaving(false); }
  }

  function stepUpPayload() {
    return twoFactorEnabled ? { stepUpCode: stepUp.trim() } : { stepUpPassword: password };
  }
  function hasStepUp() { return twoFactorEnabled ? !!stepUp.trim() : !!password; }

  async function campaignAction(id: string, action: 'publish' | 'pause' | 'review' | 'archive', decision?: string) {
    if (!hasStepUp()) { setError(twoFactorEnabled ? 'Enter your current authenticator code before this action.' : 'Enter your admin password before this action.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/experiences/campaigns/${encodeURIComponent(id)}/${action}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...stepUpPayload(), ...(decision ? { decision, notes: reviewNotes || undefined } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || `Could not ${action} campaign.`);
      setNotice(action === 'review' ? `Campaign review recorded: ${decision}.` : action === 'publish' ? 'Campaign published or scheduled.' : action === 'archive' ? 'Campaign archived.' : 'Campaign paused.');
      setStepUp(''); setPassword(''); if (decision) setReviewNotes(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Campaign action failed.'); }
    finally { setSaving(false); }
  }

  async function saveSettings() {
    if (saving) return;
    if (!hasStepUp()) { setError(twoFactorEnabled ? 'Enter your current authenticator code.' : 'Enter your admin password.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/experiences/settings', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...settings, ...stepUpPayload() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Could not update experience settings.');
      setSettings({ enabled: !!data.enabled, floatingEnabled: !!data.floatingEnabled });
      setNotice('Experience safety settings updated.'); setStepUp(''); setPassword('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Settings update failed.'); }
    finally { setSaving(false); }
  }

  async function submitListing(event: React.FormEvent) {
    event.preventDefault();
    if (!hasStepUp()) { setError(twoFactorEnabled ? 'Enter your current authenticator code.' : 'Enter your admin password.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/experiences/listings', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...stepUpPayload(),
          merchantProfileId: listingForm.merchantProfileId,
          kind: listingForm.kind,
          title: listingForm.title,
          description: listingForm.description || undefined,
          category: listingForm.category,
          price: listingForm.price === '' ? undefined : Number(listingForm.price),
          currency: 'NGN',
          imageUrl: listingForm.imageUrl || undefined,
          actionLabel: listingForm.actionLabel || undefined,
          actionUrl: listingForm.actionUrl || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || 'Could not create merchant listing.');
      setNotice('Merchant listing created and sent to the mandatory review queue.');
      setListingForm({ merchantProfileId: '', kind: 'PRODUCT', title: '', description: '', category: '', price: '', imageUrl: '', actionLabel: 'View details', actionUrl: '' });
      setStepUp(''); setPassword(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Merchant listing could not be created.'); }
    finally { setSaving(false); }
  }

  async function reviewListing(id: string, decision: 'APPROVED' | 'REJECTED' | 'CHANGES_REQUESTED') {
    if (!hasStepUp()) { setError(twoFactorEnabled ? 'Enter your current authenticator code.' : 'Enter your admin password.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/experiences/listings/${encodeURIComponent(id)}/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...stepUpPayload(), decision, notes: reviewNotes || undefined }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || 'Could not review listing.');
      setNotice(`Merchant listing review recorded: ${decision}.`);
      setStepUp(''); setPassword(''); setReviewNotes(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Listing review failed.'); }
    finally { setSaving(false); }
  }

  async function archiveListing(id: string) {
    if (!hasStepUp()) { setError(twoFactorEnabled ? 'Enter your current authenticator code.' : 'Enter your admin password.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/experiences/listings/${encodeURIComponent(id)}/archive`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stepUpPayload()),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.message || 'Could not archive listing.');
      setNotice('Merchant listing archived.'); setStepUp(''); setPassword(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Listing archive failed.'); }
    finally { setSaving(false); }
  }

  async function createMerchant(event: React.FormEvent) {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/experiences/merchants', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          businessName: merchantForm.businessName, ownerUserId: merchantForm.ownerUserId || undefined,
          websiteUrl: merchantForm.websiteUrl || undefined, contactEmail: merchantForm.contactEmail || undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Could not create merchant profile.');
      setNotice('Merchant profile submitted for approval.'); setMerchantForm({ businessName: '', ownerUserId: '', websiteUrl: '', contactEmail: '' }); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Merchant profile creation failed.'); }
    finally { setSaving(false); }
  }

  async function reviewMerchant(id: string, decision: 'approve' | 'reject' | 'suspend') {
    if (!hasStepUp()) { setError(twoFactorEnabled ? 'Enter your current authenticator code.' : 'Enter your admin password.'); return; }
    setSaving(true); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/experiences/merchants/${encodeURIComponent(id)}/${decision}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(stepUpPayload()),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.message || 'Could not review merchant.');
      setNotice(decision === 'suspend' ? 'Merchant suspended.' : `Merchant ${decision}d.`); setStepUp(''); setPassword(''); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Merchant review failed.'); }
    finally { setSaving(false); }
  }

  const statusClass = (status: string) => status === 'PUBLISHED' ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
    : status === 'PENDING_REVIEW' ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
    : status === 'REJECTED' ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#06194A] via-[#0B2865] to-[#075B83] p-6 text-white shadow-xl shadow-blue-950/10 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-xs font-semibold tracking-wide text-cyan-100"><Sparkles size={14}/> PUBLISHING & DISCOVERY</div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Experiences Studio</h1>
            <p className="mt-2 text-sm leading-6 text-blue-100/80">Create polished ZannyPay campaigns, control page placements, review merchant submissions and manage non-intrusive customer experiences.</p>
          </div>
          <button onClick={() => setPreview((value) => !value)} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-medium hover:bg-white/15"><Eye size={16}/>{preview ? 'Hide preview' : 'Show preview'}</button>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-4">
          {[['Campaigns', campaigns.length], ['Published', publishedCount], ['Awaiting review', pendingCount], ['Merchants', merchants.length]].map(([label, value]) => (
            <div key={String(label)} className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3"><div className="text-xs text-blue-100/70">{label}</div><div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div></div>
          ))}
        </div>
      </section>

      {(error || notice) && <div role="status" className={`rounded-xl border px-4 py-3 text-sm ${error ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200' : 'border-cyan-200 bg-cyan-50 text-cyan-800 dark:border-cyan-900 dark:bg-cyan-950/30 dark:text-cyan-200'}`}>{error || notice}</div>}

      <section className={cardClass}>
        <div className="mb-4 flex items-center gap-2"><ShieldCheck className="text-cyan-600" size={19}/><div><h2 className="font-semibold text-slate-900 dark:text-white">Global experience controls</h2><p className="text-xs text-slate-500">Emergency switches. Both are off until explicitly enabled by an administrator.</p></div></div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-950"><span><span className="block text-sm font-semibold">Campaign delivery</span><span className="text-xs text-slate-500">Allow approved campaigns to appear in the app</span></span><input type="checkbox" checked={settings.enabled} onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked, floatingEnabled: e.target.checked ? s.floatingEnabled : false }))} className="h-5 w-5 accent-cyan-600"/></label>
          <label className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4 dark:bg-slate-950"><span><span className="block text-sm font-semibold">Floating experiences</span><span className="text-xs text-slate-500">Allow admin-approved floating placements</span></span><input type="checkbox" checked={settings.floatingEnabled} disabled={!settings.enabled} onChange={(e) => setSettings((s) => ({ ...s, floatingEnabled: e.target.checked }))} className="h-5 w-5 accent-cyan-600"/></label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_auto]">
          <StepUpFields twoFactorEnabled={twoFactorEnabled} stepUp={stepUp} password={password} setStepUp={setStepUp} setPassword={setPassword}/>
          <button disabled={saving} onClick={saveSettings} className="rounded-xl bg-[#06194A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B2865] disabled:opacity-50">Save safety controls</button>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
        <section className={cardClass}>
          <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900 dark:text-white">{editingId ? 'Edit campaign' : 'Create a campaign'}</h2><p className="mt-1 text-xs text-slate-500">{editingId ? 'Corrections are saved to this campaign. Business campaigns return to mandatory review.' : 'New campaigns are drafts and never publish automatically.'}</p></div><button type="button" onClick={resetEditor} className="rounded-xl bg-cyan-50 p-2.5 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300" aria-label="Reset campaign editor">{editingId ? <X size={19}/> : <Plus size={19}/>}</button></div>
          <form onSubmit={submitCampaign} className="space-y-4">
            <div><label className={labelClass}>Campaign headline</label><input required maxLength={100} className={inputClass} value={form.title} onChange={(e) => update('title', e.target.value)} placeholder="Discover something exceptional"/></div>
            <div><label className={labelClass}>Short description</label><input maxLength={240} className={inputClass} value={form.summary} onChange={(e) => update('summary', e.target.value)} placeholder="A concise customer-facing message"/></div>
            <div><label className={labelClass}>Campaign details</label><textarea rows={3} maxLength={4000} className={inputClass} value={form.body} onChange={(e) => update('body', e.target.value)} placeholder="Tell customers what this is and why it matters."/></div>
            <div><label className={labelClass}>Publishing channel</label><select className={inputClass} value={form.channel} onChange={(e) => update('channel', e.target.value)}><option value="ZANNYPAY">Official ZannyPay content</option><option value="APPROVED_BUSINESS">Approved external business</option></select></div>
            {form.channel === 'APPROVED_BUSINESS' && <div><label className={labelClass}>Approved merchant</label><select required className={inputClass} value={form.merchantProfileId} onChange={(e) => update('merchantProfileId', e.target.value)}><option value="">Select approved merchant</option>{merchants.filter((merchant) => merchant.status === 'APPROVED').map((merchant) => <option key={merchant.id} value={merchant.id}>{merchant.businessName}</option>)}</select></div>}
            <div><label className={labelClass}>Content category</label><select className={inputClass} value={form.kind} onChange={(e) => update('kind', e.target.value)}>{[['ADVERT','Advertisement'],['SALE','Sale'],['PROMOTION','Promotion'],['INFORMATION','Information'],['ANNOUNCEMENT','Announcement'],['EVENT','Event'],['PRODUCT','Product'],['SERVICE','Service'],['VIDEO','Video campaign'],['TRADE','Trade'],['UPDATE','Update']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass}>Visual experience</label><select className={inputClass} value={form.style} onChange={(e) => update('style', e.target.value)}><option value="CINEMATIC">Cinematic</option><option value="BALANCED">Balanced</option><option value="MINIMAL">Minimal</option></select></div>
              <div><label className={labelClass}>Presentation</label><select className={inputClass} value={form.presentation} onChange={(e) => { update('presentation', e.target.value); update('placements', e.target.value === 'FLOATING' ? ['HOME:HOME_FLOATING'] : ['HOME:HOME_INLINE']); }}><option value="INLINE">Inline</option><option value="BANNER">Banner</option><option value="CAROUSEL">Carousel</option><option value="FLOATING">Floating panel</option><option value="BOTTOM_SHEET">Bottom sheet</option><option value="IMMERSIVE">Immersive</option></select></div>
            </div>
            <div><label className={labelClass}>Eligible page placements</label><div className="mt-2 grid gap-2 sm:grid-cols-2">{PLACEMENTS.filter((item) => form.presentation !== 'FLOATING' ? !item.value.endsWith('_FLOATING') : item.value.endsWith('_FLOATING')).map((item) => <label key={item.value} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-700"><input type="checkbox" checked={form.placements.includes(item.value)} onChange={() => togglePlacement(item.value)} className="accent-cyan-600"/>{item.label}</label>)}</div></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass}>Platform</label><select className={inputClass} value={form.targetPlatform} onChange={(e) => update('targetPlatform', e.target.value)}><option value="all">All platforms</option><option value="android">Android</option><option value="ios">iOS</option><option value="web">Web</option></select></div>
              <div><label className={labelClass}>Priority (0–100)</label><input type="number" min={0} max={100} className={inputClass} value={form.priority} onChange={(e) => update('priority', Number(e.target.value))}/></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass}>Starts at</label><input type="datetime-local" className={inputClass} value={form.startsAt} onChange={(e) => update('startsAt', e.target.value)}/></div>
              <div><label className={labelClass}>Expires at</label><input type="datetime-local" className={inputClass} value={form.endsAt} onChange={(e) => update('endsAt', e.target.value)}/></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass}>Views per user / 24h</label><input type="number" min={1} max={20} className={inputClass} value={form.frequencyCap} onChange={(e) => update('frequencyCap', Number(e.target.value))}/></div>
              <div><label className={labelClass}>Cooldown hours</label><input type="number" min={0} max={720} className={inputClass} value={form.cooldownHours} onChange={(e) => update('cooldownHours', Number(e.target.value))}/></div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className={labelClass}>Button label</label><input maxLength={40} className={inputClass} value={form.actionLabel} onChange={(e) => update('actionLabel', e.target.value)} placeholder="Explore offer"/></div>
              <div><label className={labelClass}>HTTPS destination</label><input type="url" className={inputClass} value={form.actionUrl} onChange={(e) => update('actionUrl', e.target.value)} placeholder="https://example.com"/></div>
            </div>
            <div className="rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><ImagePlus size={16}/> Campaign media</div>
              <label className="block text-xs font-medium text-slate-500">Upload an image or video (S3 up to 50 MB; local storage up to 4 MB)<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4" disabled={uploadingMedia} onChange={handleMediaFile} className="mt-2 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-50 file:px-3 file:py-2 file:font-semibold file:text-cyan-800 disabled:opacity-50"/></label>
              <div className="mt-3 text-xs text-slate-500">Or use an existing HTTPS media URL:</div>
              <input type="url" className={inputClass} value={form.assetUrl} onChange={(e) => update('assetUrl', e.target.value)} placeholder="HTTPS image or video URL (approved storage integration follows)"/>
              {uploadingMedia && <p className="mt-2 text-xs font-medium text-cyan-700">Uploading media securely…</p>}
              {form.assetUrl && <div className="mt-3 grid grid-cols-2 gap-3"><select className={inputClass} value={form.assetKind} onChange={(e) => { update('assetKind', e.target.value); update('assetMime', e.target.value === 'video' ? 'video/mp4' : 'image/webp'); }}><option value="image">Image</option><option value="video">Video</option></select><select className={inputClass} value={form.assetMime} onChange={(e) => update('assetMime', e.target.value)}>{(form.assetKind === 'video' ? ['video/mp4'] : ['image/webp','image/jpeg','image/png']).map((mime) => <option key={mime}>{mime}</option>)}</select></div>}
            </div>
            <button disabled={saving || uploadingMedia} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#06194A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0B2865] disabled:opacity-50">{saving ? <RefreshCw size={16} className="animate-spin"/> : editingId ? <CheckCircle2 size={16}/> : <Plus size={16}/>} {editingId ? 'Save draft changes' : 'Create campaign draft'}</button>
          </form>
        </section>

        <div className="space-y-6">
          {preview && (
            <section className={cardClass}>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-slate-900 dark:text-white">Mobile-aligned creative preview</h2>
                  <p className="text-xs text-slate-500">Live preview of campaign content, visual style and placement treatment.</p>
                </div>
                <Eye size={18} className="text-cyan-600"/>
              </div>
              <div className="mx-auto max-w-[390px] rounded-[30px] border-[8px] border-slate-900 bg-slate-100 p-3 shadow-xl">
                <div className="mb-3 flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs font-extrabold text-[#06194A]">
                  <span>ZannyPay</span><span className="tracking-widest">•••</span>
                </div>
                <div className="relative min-h-[330px] overflow-hidden rounded-2xl bg-gradient-to-b from-slate-200 to-slate-100 p-3">
                  {form.presentation === 'FLOATING' ? (
                    <div className="space-y-3 opacity-50">
                      <div className="h-16 rounded-xl bg-white"/>
                      <div className="h-24 rounded-xl bg-white"/>
                      <div className="h-12 rounded-xl bg-white"/>
                    </div>
                  ) : null}
                  {form.presentation === 'CAROUSEL' ? (
                    <div className="absolute inset-y-16 right-[-82px] w-24 rounded-2xl bg-white/70 shadow-sm"/>
                  ) : null}
                  {form.presentation === 'BOTTOM_SHEET' ? (
                    <div className="absolute inset-0 bg-[#06194A]/20"/>
                  ) : null}
                  <div className={`relative overflow-hidden rounded-2xl border p-4 shadow-sm transition-all ${
                    form.style === 'MINIMAL'
                      ? 'border-slate-200 bg-white text-[#06194A]'
                      : form.style === 'CINEMATIC'
                        ? 'border-cyan-200/40 bg-gradient-to-br from-[#06194A] via-[#0B2865] to-[#075078] text-white shadow-cyan-900/20'
                        : 'border-cyan-200/30 bg-gradient-to-br from-[#06194A] to-[#075078] text-white'
                  } ${
                    form.presentation === 'FLOATING' ? 'absolute bottom-4 right-3 z-10 w-[82%] shadow-2xl' : ''
                  } ${form.presentation === 'BOTTOM_SHEET' ? 'absolute inset-x-0 bottom-0 z-10 rounded-t-3xl shadow-2xl' : ''} ${
                    form.presentation === 'BANNER' ? 'flex items-center gap-3' : ''
                  } ${
                    form.presentation === 'IMMERSIVE' ? 'flex min-h-[300px] flex-col justify-center' : ''
                  }`}>
                    <div className="flex items-start justify-between gap-3">
                      <span className={`rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${
                        form.style === 'MINIMAL' ? 'bg-cyan-50 text-cyan-800' : 'border border-cyan-200/30 bg-cyan-200/10 text-cyan-100'
                      }`}>{form.style} · {form.presentation}</span>
                      <X size={15} className={form.style === 'MINIMAL' ? 'text-slate-400' : 'text-white/70'}/>
                    </div>
                    <div className={form.presentation === 'BANNER' ? 'min-w-0 flex-1' : 'mt-3'}>
                      <div className={`text-lg font-extrabold tracking-tight ${
                        form.style === 'MINIMAL' ? 'text-[#06194A]' : 'text-white'
                      }`}>{form.title || 'Your campaign headline'}</div>
                      <p className={`mt-2 text-xs leading-5 ${
                        form.style === 'MINIMAL' ? 'text-slate-600' : 'text-blue-100/85'
                      }`}>{form.summary || 'A beautiful, non-intrusive customer experience preview.'}</p>
                      {form.body && form.style !== 'MINIMAL' && form.presentation !== 'FLOATING' ? (
                        <p className="mt-2 line-clamp-3 text-[11px] leading-5 text-blue-100/80">{form.body}</p>
                      ) : null}
                    </div>
                    {form.assetUrl && form.assetKind === 'image' ? (
                      <div className={`mt-4 h-28 rounded-xl border border-cyan-200/20 bg-cover bg-center ${
                        form.presentation === 'BANNER' ? 'w-24 shrink-0' : 'w-full'
                      }`} role="img" aria-label="Campaign image preview" style={{ backgroundImage: `url("${form.assetUrl}")` }}/>
                    ) : null}
                    {form.assetUrl && form.assetKind === 'video' ? (
                      <video
                        className={`mt-4 max-h-40 rounded-xl border border-cyan-200/20 bg-black object-contain ${
                          form.presentation === 'BANNER' ? 'w-24 shrink-0' : 'w-full'
                        }`}
                        src={form.assetUrl}
                        controls
                        playsInline
                        preload="metadata"
                        aria-label="Campaign video preview"
                      />
                    ) : null}
                    {form.style === 'CINEMATIC' ? (
                      <div className="mt-4 flex h-10 items-center justify-center rounded-xl border border-cyan-200/20 bg-cyan-300/10">
                        <Sparkles className="text-cyan-200" size={21}/>
                      </div>
                    ) : null}
                    {form.actionLabel ? (
                      <span className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-3 py-2 text-[10px] font-extrabold text-[#06194A]">
                        {form.actionLabel}<span aria-hidden="true">→</span>
                      </span>
                    ) : null}
                  </div>
                  {form.presentation === 'CAROUSEL' ? (
                    <div className="mt-3 flex justify-center gap-1.5">
                      <span className="h-1.5 w-5 rounded-full bg-[#22B8E6]"/>
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400"/>
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400"/>
                    </div>
                  ) : null}
                </div>
                <p className="mt-2 text-center text-[9px] text-slate-500">Illustrative device frame · final sizing adapts to device and platform</p>
              </div>
            </section>
          )}

          <section className={cardClass}>
            <div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold text-slate-900 dark:text-white">Step-up authorization</h2><p className="text-xs text-slate-500">Required for publish, review and global safety changes.</p></div><ShieldCheck className="text-cyan-600" size={19}/></div>
            <StepUpFields twoFactorEnabled={twoFactorEnabled} stepUp={stepUp} password={password} setStepUp={setStepUp} setPassword={setPassword}/>
            <div className="mt-3"><label className={labelClass}>Merchant review notes (optional)</label><textarea rows={2} maxLength={1000} className={inputClass} value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Explain any changes required or the reason for rejection."/></div>
          </section>
          <section className={cardClass}>
            <div className="mb-4 flex items-center gap-2"><Store className="text-cyan-600" size={19}/><div><h2 className="font-semibold text-slate-900 dark:text-white">Merchant onboarding</h2><p className="text-xs text-slate-500">External businesses require manual approval before submitting campaigns.</p></div></div>
            <form onSubmit={createMerchant} className="space-y-3">
              <input required maxLength={120} className={inputClass} placeholder="Business name" value={merchantForm.businessName} onChange={(e) => setMerchantForm((v) => ({ ...v, businessName: e.target.value }))}/>
              <input required className={inputClass} placeholder="Existing customer user UUID (required)" value={merchantForm.ownerUserId} onChange={(e) => setMerchantForm((v) => ({ ...v, ownerUserId: e.target.value }))}/>
              <input type="url" className={inputClass} placeholder="Business website (HTTPS)" value={merchantForm.websiteUrl} onChange={(e) => setMerchantForm((v) => ({ ...v, websiteUrl: e.target.value }))}/>
              <input type="email" className={inputClass} placeholder="Business contact email" value={merchantForm.contactEmail} onChange={(e) => setMerchantForm((v) => ({ ...v, contactEmail: e.target.value }))}/>
              <button disabled={saving} className="w-full rounded-xl border border-cyan-600 px-4 py-2.5 text-sm font-semibold text-cyan-700 hover:bg-cyan-50 disabled:opacity-50 dark:text-cyan-300 dark:hover:bg-cyan-950/30">Create merchant review record</button>
            </form>
          </section>
        </div>
      </div>

      <section className={cardClass}>
        <div className="mb-4 flex items-center justify-between"><div><h2 className="text-lg font-semibold text-slate-900 dark:text-white">Campaign review & publishing queue</h2><p className="text-xs text-slate-500">External campaigns cannot publish until approved by an administrator.</p></div><div className="flex items-center gap-2"><button type="button" onClick={() => setShowArchived((value) => !value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">{showArchived ? "Hide archived" : "Show archived"}</button><button onClick={() => void load()} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Refresh"><RefreshCw size={17}/></button></div></div>
        {loading ? <div className="py-10 text-center text-sm text-slate-500">Loading campaign records…</div> : campaigns.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-slate-700">No campaigns created yet.</div> : <div className="space-y-3">{campaigns.filter((item) => showArchived || item.status !== 'ARCHIVED').map((item) => <article key={item.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-slate-900 dark:text-white">{item.title}</h3><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusClass(item.status)}`}>{item.status.replaceAll('_',' ')}</span></div><p className="mt-1 text-xs text-slate-500">{item.channel.replaceAll('_',' ')} · {item.style} · {item.presentation}</p><p className="mt-2 text-xs text-slate-500">{item.placements.map((p) => `${p.pageKey} / ${p.slotKey}`).join(' · ')}</p></div>
          <div className="flex flex-wrap gap-2">
            {['ZANNYPAY','APPROVED_BUSINESS'].includes(item.channel) && !['ARCHIVED','EXPIRED','REJECTED','PENDING_REVIEW'].includes(item.status) && <button onClick={() => beginEdit(item)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200">Edit</button>}
            {item.status === 'PENDING_REVIEW' && <><button disabled={saving} onClick={() => void campaignAction(item.id, 'review', 'APPROVED')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Approve</button><button disabled={saving} onClick={() => void campaignAction(item.id, 'review', 'CHANGES_REQUESTED')} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-700 dark:border-amber-900 dark:text-amber-300">Request changes</button><button disabled={saving} onClick={() => void campaignAction(item.id, 'review', 'REJECTED')} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white">Reject</button></>}
            {(item.status === 'DRAFT' || item.status === 'APPROVED' || item.status === 'SCHEDULED') && <button disabled={saving} onClick={() => void campaignAction(item.id, 'publish')} className="inline-flex items-center gap-1 rounded-lg bg-[#06194A] px-3 py-2 text-xs font-semibold text-white"><Play size={13}/>Publish</button>}
            {item.status === 'PUBLISHED' && <button disabled={saving} onClick={() => void campaignAction(item.id, 'pause')} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"><Pause size={13}/>Pause</button>}
            {item.status !== 'ARCHIVED' && <button disabled={saving} onClick={() => { setPendingArchive(item); setArchiveCode(''); setArchivePassword(''); setArchiveError(''); }} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30"><Trash2 size={13}/>{['PUBLISHED','SCHEDULED'].includes(item.status) ? 'Remove from live' : 'Archive'}</button>}
            {item.status === 'ARCHIVED' && <button disabled={saving} onClick={() => void permanentlyDeleteCampaign(item)} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:text-rose-300">Delete permanently</button>}
          </div></div>
        </article>)}</div>}
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex items-center gap-2"><Activity className="text-cyan-600" size={19}/><div><h2 className="font-semibold text-slate-900 dark:text-white">Campaign performance</h2><p className="text-xs text-slate-500">Recorded campaign events. Clicks are not counted as completed purchases.</p></div></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[['Impressions', metric('IMPRESSION')], ['Clicks', metric('CLICK')], ['Dismissals', metric('DISMISS')], ['Video launches', metric('VIDEO_START')], ['Asset errors', metric('ASSET_ERROR')], ['Action errors', metric('ACTION_ERROR')]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{Number(value).toLocaleString()}</div></div>)}
        </div>
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex items-center gap-2"><ImagePlus className="text-cyan-600" size={19}/><div><h2 className="font-semibold text-slate-900 dark:text-white">Campaign media library</h2><p className="text-xs text-slate-500">Assets currently attached to campaign records.</p></div></div>
        {mediaAssets.length === 0 ? <p className="text-sm text-slate-500">No campaign media uploaded yet.</p> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{mediaAssets.map((asset, index) => <a key={`${asset.campaignId}-${index}`} href={asset.url} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3 hover:border-cyan-400 dark:border-slate-800"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300">{asset.kind === 'video' ? <Play size={16}/> : <ImagePlus size={16}/>}</span><span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{asset.campaignTitle}</span><span className="block truncate text-xs text-slate-500">{asset.kind} · {asset.mimeType}</span></span></a>)}</div>}
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex items-center gap-2"><ShoppingBag className="text-cyan-600" size={19}/><div><h2 className="font-semibold text-slate-900 dark:text-white">Marketplace product and service listings</h2><p className="text-xs text-slate-500">Listings are discovery-only. No checkout, payment or settlement is enabled.</p></div></div>
        <form onSubmit={submitListing} className="grid gap-3 md:grid-cols-2">
          <div><label className={labelClass}>Approved merchant</label><select required className={inputClass} value={listingForm.merchantProfileId} onChange={(e) => setListingForm((v) => ({...v, merchantProfileId:e.target.value}))}><option value="">Select merchant</option>{merchants.filter((merchant) => merchant.status === 'APPROVED').map((merchant) => <option key={merchant.id} value={merchant.id}>{merchant.businessName}</option>)}</select></div>
          <div><label className={labelClass}>Listing type</label><select className={inputClass} value={listingForm.kind} onChange={(e) => setListingForm((v) => ({...v, kind:e.target.value}))}><option value="PRODUCT">Product</option><option value="SERVICE">Service</option></select></div>
          <div><label className={labelClass}>Title</label><input required maxLength={120} className={inputClass} value={listingForm.title} onChange={(e) => setListingForm((v) => ({...v, title:e.target.value}))}/></div>
          <div><label className={labelClass}>Category</label><input required maxLength={80} className={inputClass} value={listingForm.category} onChange={(e) => setListingForm((v) => ({...v, category:e.target.value}))}/></div>
          <div><label className={labelClass}>Price (NGN, optional)</label><input type="number" min="0" step="0.01" className={inputClass} value={listingForm.price} onChange={(e) => setListingForm((v) => ({...v, price:e.target.value}))}/></div>
          <div><label className={labelClass}>Image HTTPS URL (optional)</label><input type="url" className={inputClass} value={listingForm.imageUrl} onChange={(e) => setListingForm((v) => ({...v, imageUrl:e.target.value}))}/></div>
          <div className="md:col-span-2"><label className={labelClass}>Description</label><textarea rows={2} maxLength={2000} className={inputClass} value={listingForm.description} onChange={(e) => setListingForm((v) => ({...v, description:e.target.value}))}/></div>
          <div><label className={labelClass}>Action label</label><input maxLength={40} className={inputClass} value={listingForm.actionLabel} onChange={(e) => setListingForm((v) => ({...v, actionLabel:e.target.value}))}/></div>
          <div><label className={labelClass}>External details / enquiry URL</label><input type="url" className={inputClass} value={listingForm.actionUrl} onChange={(e) => setListingForm((v) => ({...v, actionUrl:e.target.value}))}/></div>
          <div className="md:col-span-2"><StepUpFields twoFactorEnabled={twoFactorEnabled} stepUp={stepUp} password={password} setStepUp={setStepUp} setPassword={setPassword}/></div>
          <div className="md:col-span-2"><button disabled={saving || !merchants.some((merchant) => merchant.id === listingForm.merchantProfileId && merchant.status === 'APPROVED')} className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"><Plus size={16}/>Create listing for review</button></div>
        </form>
        <div className="mt-4"><label className={labelClass}>Merchant listing review notes (optional)</label><textarea rows={2} maxLength={1000} className={inputClass} value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} placeholder="Add notes before approving, rejecting or requesting changes"/></div>
        <div className="mt-5 space-y-3">{listings.map((listing) => <div key={listing.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{listing.title} · {listing.kind}</p><p className="text-xs text-slate-500">{listing.merchantProfile?.businessName || 'Merchant'} · {listing.category} · {listing.price == null ? 'Price on enquiry' : `₦${Number(listing.price).toLocaleString()}`}</p><p className="text-xs text-slate-500">Status: {listing.status}</p></div><div className="flex gap-2">{listing.status === 'PENDING_REVIEW' && <><button disabled={saving} onClick={() => void reviewListing(listing.id, 'APPROVED')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Approve</button><button disabled={saving} onClick={() => void reviewListing(listing.id, 'CHANGES_REQUESTED')} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-700">Request changes</button><button disabled={saving} onClick={() => void reviewListing(listing.id, 'REJECTED')} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white">Reject</button></>}{listing.status !== 'ARCHIVED' && <button disabled={saving} onClick={() => void archiveListing(listing.id)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold">Archive</button>}</div></div>)}</div>
      </section>

      <section className={cardClass}>
        <div className="mb-4 flex items-center gap-2"><Store className="text-cyan-600" size={19}/><div><h2 className="font-semibold text-slate-900 dark:text-white">Merchant approval queue</h2><p className="text-xs text-slate-500">Approved status allows campaign submission, not automatic campaign publication.</p></div></div>
        {merchants.length === 0 ? <p className="text-sm text-slate-500">No merchant profiles.</p> : <div className="space-y-2">{merchants.map((merchant) => <div key={merchant.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"><div><div className="text-sm font-semibold text-slate-900 dark:text-white">{merchant.businessName}</div><div className="text-xs text-slate-500">{merchant.status.replaceAll('_',' ')}{merchant.ownerUserId ? ' · owner linked' : ' · no owner linked'}</div></div>{merchant.status === 'PENDING_REVIEW' && <div className="flex gap-2"><button disabled={saving} onClick={() => void reviewMerchant(merchant.id, 'approve')} className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Approve</button><button disabled={saving} onClick={() => void reviewMerchant(merchant.id, 'reject')} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white">Reject</button></div>}{merchant.status === 'APPROVED' && <button disabled={saving} onClick={() => void reviewMerchant(merchant.id, 'suspend')} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:text-rose-300">Suspend</button>}</div>)}</div>}
      </section>
      <dialog
        role="alertdialog"
        ref={archiveDialogRef}
        aria-labelledby="campaign-archive-title"
        aria-describedby="campaign-archive-description"
        onClose={() => { setPendingArchive(null); setArchiveCode(''); setArchivePassword(''); setArchiveError(''); }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/70 backdrop:backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        {pendingArchive && (
          <div className="p-6 sm:p-7">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300"><Trash2 size={22}/></div>
            <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-700 dark:text-cyan-300">Campaign lifecycle control</p>
            <h2 id="campaign-archive-title" className="mt-2 text-xl font-bold tracking-tight">Remove this campaign?</h2>
            <p id="campaign-archive-description" className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              <strong className="text-slate-800 dark:text-slate-100">{pendingArchive.title}</strong> will stop appearing in customer experiences immediately. Its analytics, approvals and audit history will be retained in your archive.
            </p>
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs leading-5 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/20 dark:text-rose-200">
              Current status: <strong>{pendingArchive.status.replaceAll('_', ' ')}</strong>. This action is recorded in the administrator audit log.
            </div>
            <div className="mt-5">
              <label className={labelClass}>{twoFactorEnabled ? 'Authenticator / recovery code' : 'Admin password'}</label>
              {twoFactorEnabled ? (
                <input autoComplete="one-time-code" inputMode="numeric" maxLength={8} className={inputClass} value={archiveCode} onChange={(event) => setArchiveCode(event.target.value.replace(/[^0-9A-Za-z]/g, '').slice(0, 8))} placeholder="Enter your current code"/>
              ) : (
                <input type="password" autoComplete="current-password" className={inputClass} value={archivePassword} onChange={(event) => setArchivePassword(event.target.value)} placeholder="Confirm your admin password"/>
              )}
            </div>
            {archiveError && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-200">{archiveError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button autoFocus type="button" onClick={() => archiveDialogRef.current?.close()} className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cyan-500/20 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Keep campaign</button>
              <button type="button" disabled={saving || (twoFactorEnabled ? !archiveCode.trim() : !archivePassword)} onClick={() => void (async () => {
                if (!pendingArchive) return;
                setSaving(true); setArchiveError('');
                try {
                  const credentials = twoFactorEnabled ? { stepUpCode: archiveCode.trim() } : { stepUpPassword: archivePassword };
                  const response = await fetch(`/api/experiences/campaigns/${encodeURIComponent(pendingArchive.id)}/archive`, {
                    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(credentials),
                  });
                  const data = await response.json().catch(() => ({}));
                  if (!response.ok) throw new Error(data?.message || 'Could not remove this campaign.');
                  setNotice('Campaign removed from customer experiences. History retained.');
                  setStepUp(''); setPassword('');
                  archiveDialogRef.current?.close();
                  await load();
                } catch (cause) {
                  setArchiveError(cause instanceof Error ? cause.message : 'Campaign removal failed.');
                } finally { setSaving(false); }
              })()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-900/10 transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-500/25">
                <Trash2 size={15}/>{saving ? 'Removing…' : 'Confirm removal'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

function StepUpFields({ twoFactorEnabled, stepUp, password, setStepUp, setPassword }: {
  twoFactorEnabled: boolean; stepUp: string; password: string;
  setStepUp: (value: string) => void; setPassword: (value: string) => void;
}) {
  return twoFactorEnabled
    ? <div><label className={labelClass}>Current authenticator code</label><input inputMode="numeric" autoComplete="one-time-code" maxLength={8} className={inputClass} value={stepUp} onChange={(e) => setStepUp(e.target.value)} placeholder="6-digit code"/></div>
    : <div><label className={labelClass}>Admin password</label><input type="password" autoComplete="current-password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Confirm your password"/></div>;
}
