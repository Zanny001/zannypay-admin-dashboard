'use client';

import { useEffect, useState, FormEvent, useCallback } from 'react';
import { Download, Search, X, ArrowUpDown } from 'lucide-react';
import { apiFetch, ClientApiError } from '@/lib/client-api';
import { Card, Button, Select, Input, Badge, StatusBadge, ErrorBanner, EmptyState } from '@/components/ui';
import { useAdmin } from '@/components/admin-context';
import { StepUpModal } from '@/components/step-up-modal';
import { TransactionDrawer } from '@/components/transaction-drawer';
import { PaystackOtpApprovalModal } from '@/components/paystack-otp-approval-modal';

interface TxnRow {
  id: string;
  type: string;
  category: string;
  title: string;
  amount: string | number;
  status: string;
  providerStatus?: string | null;
  recipientAccount?: string | null;
  bank?: string | null;
  providerRequestId?: string | null;
  providerTransactionId?: string | null;
  providerTransferId?: string | null;
  providerLastCheckedAt?: string | null;
  flagged: boolean;
  reference: string;
  createdAt: string;
  reversedTransactionId?: string | null;
  user: { name: string; accountNumber: string; phone: string };
}

// Transaction search, date filters, pagination and sorting are server-side so
// operators can investigate the full transaction history, not only the first
// batch returned by the API. The same filters are applied to CSV export.
const PAGE_SIZE = 20;

export default function TransactionsPage() {
  const admin = useAdmin();
  const canManage = admin.role === 'SUPER_ADMIN' || admin.role === 'FINANCE_OFFICER';
  const canFlag = canManage || admin.role === 'COMPLIANCE_OFFICER';

  const [status, setStatus] = useState('');
  const [flagged, setFlagged] = useState('');
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortDesc, setSortDesc] = useState(true);
  const [page, setPage] = useState(1);

  const [txns, setTxns] = useState<TxnRow[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reversingId, setReversingId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [pendingReversal, setPendingReversal] = useState<string | null>(null); // txnId awaiting step-up confirmation
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drawerTxnId, setDrawerTxnId] = useState<string | null>(null);
  const [paystackApprovalReference, setPaystackApprovalReference] = useState<string | null>(null);
  const [approvalNotice, setApprovalNotice] = useState<{ kind: 'success' | 'warning'; message: string } | null>(null);

  const buildParams = useCallback(
    (targetPage?: number, targetSortDesc = sortDesc, includePagination = true) => {
      const params = new URLSearchParams();
      if (status) params.set('status', status);
      if (flagged) params.set('flagged', flagged);
      if (type) params.set('type', type);
      if (search.trim()) params.set('q', search.trim());
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      params.set('sort', targetSortDesc ? 'desc' : 'asc');
      if (includePagination) {
        params.set('page', String(targetPage ?? page));
        params.set('pageSize', String(PAGE_SIZE));
      }
      return params;
    },
    [status, flagged, type, search, dateFrom, dateTo, sortDesc, page],
  );

  const load = useCallback(
    (targetPage = page, targetSortDesc = sortDesc) => {
      setLoading(true);
      setError(null);
      const params = buildParams(targetPage, targetSortDesc);
      apiFetch(`/admin/transactions?${params.toString()}`)
        .then((data) => {
          const rows: TxnRow[] = data.transactions || [];
          setTxns(rows);
          setTotal(Number(data.total ?? rows.length));
          setPage(Number(data.page ?? targetPage));
        })
        .catch((err: ClientApiError) => setError(err.message))
        .finally(() => setLoading(false));
    },
    [buildParams, page, sortDesc],
  );

  useEffect(() => {
    setPage(1);
    load(1);
    // Search/date filters are intentionally submitted by the Filter action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, flagged, type]);

  function handleFilter(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    load(1);
  }

  const pagedTxns = txns;
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  async function toggleFlag(txn: TxnRow) {
    setBusyId(txn.id);
    setError(null);
    try {
      await apiFetch(`/admin/transactions/${txn.id}/flag`, { method: 'PATCH', body: JSON.stringify({ flagged: !txn.flagged }) });
      setTxns((prev) => prev.map((t) => (t.id === txn.id ? { ...t, flagged: !t.flagged } : t)));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function bulkFlag(nextFlagged: boolean) {
    setError(null);
    const ids = Array.from(selectedIds);
    for (const id of ids) {
      try {
        await apiFetch(`/admin/transactions/${id}/flag`, { method: 'PATCH', body: JSON.stringify({ flagged: nextFlagged }) });
      } catch (err: any) {
        setError(err.message);
        break;
      }
    }
    setTxns((prev) => prev.map((t) => (selectedIds.has(t.id) ? { ...t, flagged: nextFlagged } : t)));
    setSelectedIds(new Set());
  }

  async function submitReversal(txnId: string, stepUp: { stepUpCode?: string; stepUpPassword?: string }) {
    if (reverseReason.trim().length < 5) {
      throw new Error('A reversal reason of at least 5 characters is required.');
    }
    setBusyId(txnId);
    try {
      await apiFetch(`/admin/transactions/${txnId}/reverse`, {
        method: 'POST',
        body: JSON.stringify({ reason: reverseReason, ...stepUp }),
      });
      setReversingId(null);
      setReverseReason('');
      setPendingReversal(null);
      load();
    } finally {
      setBusyId(null);
    }
  }

  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  const exportUrl = `/api/proxy/admin/transactions/export?${buildParams(undefined, sortDesc, false).toString()}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Search name, account, phone, recipient or reference…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { setPage(1); load(1); } }}
            className="w-64 pl-8"
          />
        </div>
        <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="w-auto" title="From date" />
        <span className="text-xs text-slate-400 dark:text-slate-500">to</span>
        <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="w-auto" title="To date" />

        <form onSubmit={handleFilter} className="flex flex-wrap gap-2">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="reversed">Reversed</option>
          </Select>
          <Select value={flagged} onChange={(e) => setFlagged(e.target.value)}>
            <option value="">Flagged: any</option>
            <option value="true">Flagged only</option>
            <option value="false">Not flagged</option>
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Any type</option>
            <option value="debit">Debit</option>
            <option value="credit">Credit</option>
          </Select>
          <Button type="submit">Filter</Button>
        </form>

        <Button variant="secondary" onClick={() => { const next = !sortDesc; setSortDesc(next); setPage(1); load(1, next); }} className="ml-auto">
          <ArrowUpDown size={14} />
          {sortDesc ? 'Newest first' : 'Oldest first'}
        </Button>
        <a href={exportUrl} target="_blank" rel="noreferrer">
          <Button variant="secondary">
            <Download size={14} />
            Export CSV
          </Button>
        </a>
      </div>

      {error && <ErrorBanner message={error} />}
      {approvalNotice && (
        <div role="status" aria-live="polite" className={approvalNotice.kind === 'success' ? 'rounded-lg border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-950 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-200' : 'rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200'}>
          <div className="flex items-start justify-between gap-3">
            <p className="font-medium">{approvalNotice.message}</p>
            <button type="button" onClick={() => setApprovalNotice(null)} className="shrink-0 font-medium underline">Dismiss</button>
          </div>
        </div>
      )}

      {selectedIds.size > 0 && canFlag && (
        <div className="flex items-center gap-3 rounded-lg bg-brand-navy/5 px-4 py-2.5 text-sm dark:bg-brand-gold/5">
          <span className="font-medium text-slate-700 dark:text-slate-200">{selectedIds.size} selected</span>
          <Button variant="secondary" className="text-xs" onClick={() => bulkFlag(true)}>Flag all</Button>
          <Button variant="secondary" className="text-xs" onClick={() => bulkFlag(false)}>Unflag all</Button>
          <button onClick={() => setSelectedIds(new Set())} className="ml-auto text-slate-400 hover:text-slate-600 dark:hover:text-slate-200" aria-label="Clear selection">
            <X size={16} />
          </button>
        </div>
      )}

      <Card>
        {loading ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : pagedTxns.length === 0 ? (
          <EmptyState message="No transactions match these filters." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
                {canFlag && <th className="w-10 px-5 py-3" />}
                <th className="px-5 py-3 font-medium">User</th>
                <th className="px-5 py-3 font-medium">Description</th>
                <th className="px-5 py-3 font-medium">Amount</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pagedTxns.map((t) => (
                <tr
                  key={t.id}
                  className="cursor-pointer border-b border-slate-50 align-top last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40"
                  onClick={() => setDrawerTxnId(t.id)}
                >
                  {canFlag && (
                    <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selectedIds.has(t.id)} onChange={() => toggleSelect(t.id)} className="rounded" />
                    </td>
                  )}
                  <td className="px-5 py-3">
                    <p className="font-medium text-slate-800 dark:text-slate-100">{t.user?.name || '—'}</p>
                    <p className="tabular text-xs text-slate-400 dark:text-slate-500">{t.user?.accountNumber}</p>
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-slate-700 dark:text-slate-200">{t.title} {t.flagged && <Badge tone="red">Flagged</Badge>}</p>
                    <p className="tabular text-xs text-slate-400 dark:text-slate-500">{t.reference} · {new Date(t.createdAt).toLocaleString()}</p>
                  </td>
                  <td className={`tabular px-5 py-3 font-medium ${t.type === 'credit' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-100'}`}>
                    {t.type === 'credit' ? '+' : '-'}₦{Number(t.amount).toLocaleString()}
                  </td>
                  <td className="px-5 py-3"><StatusBadge status={t.status} /></td>
                  <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-col gap-2">
                      {canFlag && (
                        <Button variant="secondary" disabled={busyId === t.id} onClick={() => toggleFlag(t)} className="text-xs">
                          {t.flagged ? 'Unflag' : 'Flag'}
                        </Button>
                      )}
                      {canManage && t.category === 'external_bank_transfer' && t.status === 'pending' && t.providerStatus === 'otp' && (
                        <Button
                          variant="secondary"
                          className="text-xs"
                          onClick={() => setPaystackApprovalReference(t.reference)}
                        >
                          Approve Paystack OTP
                        </Button>
                      )}
                      {canManage && t.status !== 'reversed' && t.category !== 'external_bank_transfer' && (
                        reversingId === t.id ? (
                          <div className="w-48 space-y-1.5">
                            <Input placeholder="Reversal reason" value={reverseReason} onChange={(e) => setReverseReason(e.target.value)} />
                            <div className="flex gap-1.5">
                              <Button
                                className="flex-1 text-xs"
                                disabled={busyId === t.id}
                                onClick={() => {
                                  if (reverseReason.trim().length < 5) {
                                    setError('A reversal reason of at least 5 characters is required.');
                                    return;
                                  }
                                  setPendingReversal(t.id);
                                }}
                              >
                                Confirm
                              </Button>
                              <Button variant="ghost" className="text-xs" onClick={() => setReversingId(null)}>Cancel</Button>
                            </div>
                          </div>
                        ) : (
                          <Button variant="danger" className="text-xs" onClick={() => { setReversingId(t.id); setReverseReason(''); }}>
                            Reverse
                          </Button>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <div className="flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
        <p>{total} matching transaction{total === 1 ? '' : 's'}{search || dateFrom || dateTo ? ' (filtered)' : ''}.</p>
        {pageCount > 1 && (
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="text-xs" disabled={page <= 1} onClick={() => { const next = page - 1; setPage(next); load(next); }}>Previous</Button>
            <span>Page {page} of {pageCount}</span>
            <Button variant="ghost" className="text-xs" disabled={page >= pageCount} onClick={() => { const next = page + 1; setPage(next); load(next); }}>Next</Button>
          </div>
        )}
      </div>

      {pendingReversal && (
        <StepUpModal
          title="Confirm Transaction Reversal"
          description="This moves money and can't be undone with another click — please re-verify it's you."
          confirmLabel="Reverse Transaction"
          danger
          onCancel={() => setPendingReversal(null)}
          onConfirm={(stepUp) => submitReversal(pendingReversal, stepUp)}
        />
      )}

      {drawerTxnId && <TransactionDrawer txnId={drawerTxnId} onClose={() => setDrawerTxnId(null)} />}
      {paystackApprovalReference && (
        <PaystackOtpApprovalModal
          reference={paystackApprovalReference}
          onClose={() => setPaystackApprovalReference(null)}
          onComplete={(result) => {
            setPaystackApprovalReference(null);
            const status = String(result.status || '').toLowerCase();
            const completed = result.success === true && ['completed', 'success'].includes(status);
            const terminalFailure = ['failed', 'reversed', 'rejected', 'blocked', 'abandoned'].includes(status);
            const fallback = completed
              ? 'Paystack verified the transfer as completed. The transaction list is being refreshed.'
              : terminalFailure
                ? `Paystack confirmed the transfer status as ${status}. Review the refreshed transaction record before taking further action.`
                : 'Paystack has not confirmed the final transfer status. The transaction remains under review. Do not submit another payout.';
            setApprovalNotice({ kind: completed ? 'success' : 'warning', message: result.message || fallback });
            load();
          }}
        />
      )}
    </div>
  );
}
