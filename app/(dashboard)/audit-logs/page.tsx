'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiFetch, ClientApiError } from '@/lib/client-api';
import { Card, Badge, ErrorBanner, EmptyState, Input, Button } from '@/components/ui';

interface AuditEntry {
  id: string;
  adminId: string | null;
  actorType: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, any> | null;
  ipAddress: string | null;
  createdAt: string;
  admin: { name: string; email: string; role: string } | null;
}

function renderAuditMetadata(entry: AuditEntry) {
  const metadata = entry.metadata;
  if (!metadata || Object.keys(metadata).length === 0) return null;

  if (entry.action === 'PAYSTACK_TRANSFER_INITIATION_REJECTED') {
    const status =
      typeof metadata.httpStatus === 'number'
        ? `HTTP ${metadata.httpStatus}`
        : 'HTTP status unavailable';
    const category =
      metadata.errorCategory === 'starter_business_restriction'
        ? 'Paystack Starter-plan restriction'
        : metadata.errorCategory === 'provider_rejected'
          ? 'Provider rejected the instruction'
          : 'Unclassified provider rejection';
    const transferCode =
      metadata.transferCodePresent === true
        ? 'Provider transfer code present'
        : metadata.transferCodePresent === false
          ? 'No provider transfer code returned'
          : null;

    return (
      <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
        <p><span className="font-medium text-slate-700 dark:text-slate-200">Paystack:</span> {category}</p>
        <p>{status}{transferCode ? ` · ${transferCode}` : ''}</p>
      </div>
    );
  }

  return (
    <pre className="tabular mt-1 max-w-xs overflow-x-auto text-xs text-slate-400 dark:text-slate-500">
      {JSON.stringify(metadata)}
    </pre>
  );
}

export default function AuditLogsPage() {
  const [targetId, setTargetId] = useState('');
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [error, setError] = useState<string | null>(null);

  function load(id: string) {
    apiFetch(`/admin/audit-logs${id ? `?targetId=${encodeURIComponent(id)}` : ''}`)
      .then(setLogs)
      .catch((err: ClientApiError) => setError(err.message));
  }

  useEffect(() => load(''), []);

  const exportUrl = `/api/proxy/admin/audit-logs/export${targetId ? `?targetId=${encodeURIComponent(targetId)}` : ''}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder="Filter by target ID (user, transaction, etc.)" value={targetId} onChange={(e) => setTargetId(e.target.value)} className="max-w-md" />
        <Button onClick={() => load(targetId)}>Filter</Button>
        {targetId && <Button variant="ghost" onClick={() => { setTargetId(''); load(''); }}>Clear</Button>}
        <a href={exportUrl} target="_blank" rel="noreferrer" className="ml-auto">
          <Button variant="secondary">
            <Download size={14} /> Export CSV
          </Button>
        </a>
      </div>

      {error && <ErrorBanner message={error} />}

      <Card>
        {logs.length === 0 ? (
          <EmptyState message="No audit log entries found." />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:text-slate-500">
                <th className="px-5 py-3 font-medium">When</th>
                <th className="px-5 py-3 font-medium">Actor</th>
                <th className="px-5 py-3 font-medium">Action</th>
                <th className="px-5 py-3 font-medium">Target</th>
                <th className="px-5 py-3 font-medium">IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-b border-slate-50 last:border-0 align-top hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 text-slate-500 dark:text-slate-400">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-5 py-3">
                    {l.actorType === 'SYSTEM' ? (
                      <Badge tone="navy">System (automated)</Badge>
                    ) : (
                      <>
                        <p className="font-medium text-slate-800 dark:text-slate-100">{l.admin?.name || 'Unknown admin'}</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500">{l.admin?.role}</p>
                      </>
                    )}
                  </td>
                  <td className="px-5 py-3 font-medium text-slate-700 dark:text-slate-200">{l.action.replace(/_/g, ' ')}</td>
                  <td className="px-5 py-3">
                    <p className="text-slate-700 dark:text-slate-200">{l.targetType}</p>
                    <p className="tabular text-xs text-slate-400 dark:text-slate-500">{l.targetId}</p>
                    {renderAuditMetadata(l)}
                  </td>
                  <td className="tabular px-5 py-3 text-slate-500 dark:text-slate-400">{l.ipAddress || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
