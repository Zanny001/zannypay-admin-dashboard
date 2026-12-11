'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert, Bug } from 'lucide-react';
import { apiFetch, ClientApiError } from '@/lib/client-api';
import { Badge, Button, Card, ErrorBanner } from '@/components/ui';

type Integration = { configured: boolean; status: 'configured' | 'missing_credentials' | 'not_integrated'; note: string };
type Diagnostics = { generatedAt: string; disclaimer: string; integrations: Record<string, Integration> };
type HealthStatus = { status: 'ok' | 'error'; database: 'connected' | 'unreachable'; timestamp: string };
type BankNetworkStatus = { status: 'operational' | 'degraded' | 'unavailable'; latencyMs: number | null; checkedAt: string; message: string };
type ClientFault = {
  id: string;
  properties: Record<string, unknown>;
  createdAt: string;
};

const faultText = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : '';

const label = (value: string) => value.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());

export default function DiagnosticsPage() {
  const [data, setData] = useState<Diagnostics | null>(null);
  const [faults, setFaults] = useState<ClientFault[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [bankNetwork, setBankNetwork] = useState<BankNetworkStatus | null>(null);
  const [bankNetworkError, setBankNetworkError] = useState<string | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [faultError, setFaultError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setFaultError(null);
    setHealthError(null);
    setBankNetworkError(null);
    const [statusResult, faultResult, healthResult, bankNetworkResult] = await Promise.allSettled([
      apiFetch('/system/integrations/status'),
      apiFetch('/admin/analytics/events/faults?limit=50'),
      apiFetch('/health'),
      apiFetch('/system/integrations/bank-network'),
    ]);

    if (statusResult.status === 'fulfilled') {
      setData(statusResult.value as Diagnostics);
    } else {
      const failure = statusResult.reason as ClientApiError;
      setError(failure.message || 'Could not load integration diagnostics.');
    }

    if (faultResult.status === 'fulfilled') {
      setFaults(Array.isArray(faultResult.value) ? faultResult.value as ClientFault[] : []);
    } else {
      const failure = faultResult.reason as ClientApiError;
      setFaultError(failure.message || 'Could not load recent client faults.');
    }

    if (healthResult.status === 'fulfilled') {
      setHealth(healthResult.value as HealthStatus);
    } else {
      setHealth(null);
      setHealthError('Backend or database health check could not be reached.');
    }

    if (bankNetworkResult.status === 'fulfilled') {
      setBankNetwork(bankNetworkResult.value as BankNetworkStatus);
    } else {
      setBankNetwork(null);
      const failure = bankNetworkResult.reason as ClientApiError;
      setBankNetworkError(failure.message || 'Bank provider network probe failed.');
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);
  const items = Object.entries(data?.integrations || {});
  const missing = items.filter(([, item]) => item.status === 'missing_credentials').length;
  const notIntegrated = items.filter(([, item]) => item.status === 'not_integrated').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">System Diagnostics</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Integration readiness and connection faults across ZannyPay.</p>
        </div>
        <Button onClick={() => void load()} disabled={loading}><RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh</Button>
      </div>
      {error && <ErrorBanner message={error} />}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div>
            <p className="font-medium text-slate-800 dark:text-slate-100">Backend and database health</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{healthError || (health ? `Backend: ${health.status} · Database: ${health.database}` : 'Checking backend connectivity…')}</p>
          </div>
          <Badge tone={health?.status === 'ok' && health.database === 'connected' ? 'green' : healthError ? 'red' : 'slate'}>
            {health?.status === 'ok' && health.database === 'connected' ? 'healthy' : healthError ? 'unreachable' : 'checking'}
          </Badge>
        </div>
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="font-medium text-slate-800 dark:text-slate-100">Bank provider network · Paystack</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{bankNetwork?.message || bankNetworkError || 'Checking bank provider connectivity…'}</p>
            {bankNetwork?.latencyMs != null && <p className="mt-1 text-xs text-slate-400">Response: {bankNetwork.latencyMs} ms · Checked {new Date(bankNetwork.checkedAt).toLocaleString()}</p>}
            <p className="mt-1 text-xs text-slate-400">This probe checks the provider’s bank-directory API, not every bank’s core network.</p>
          </div>
          <Badge tone={bankNetwork?.status === 'operational' ? 'green' : bankNetwork?.status === 'degraded' ? 'amber' : 'red'}>{bankNetwork?.status || (bankNetworkError ? 'unavailable' : 'checking')}</Badge>
        </div>
      </Card>
      <div className="grid gap-3 sm:grid-cols-3">
        <Card><div className="flex items-center gap-2 text-sm text-slate-500"><Activity size={16} /> Integrations checked</div><p className="mt-2 text-2xl font-semibold">{items.length}</p></Card>
        <Card><div className="flex items-center gap-2 text-sm text-amber-600"><AlertTriangle size={16} /> Missing credentials</div><p className="mt-2 text-2xl font-semibold">{missing}</p></Card>
        <Card><div className="flex items-center gap-2 text-sm text-slate-500"><ShieldAlert size={16} /> Not integrated</div><p className="mt-2 text-2xl font-semibold">{notIntegrated}</p></Card>
      </div>
      <Card>
        {loading && !data ? <p className="p-5 text-sm text-slate-500">Checking integration configuration…</p> : items.length === 0 ? <p className="p-5 text-sm text-slate-500">No diagnostic data available.</p> : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {items.map(([key, item]) => (
              <div key={key} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-100">{label(key)}</p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{item.note}</p>
                </div>
                <Badge tone={item.status === 'configured' ? 'green' : item.status === 'missing_credentials' ? 'amber' : 'slate'}>{item.status.replace(/_/g, ' ')}</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
      {data && <p className="text-xs text-slate-400">Updated {new Date(data.generatedAt).toLocaleString()}. {data.disclaimer}</p>}

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Bug size={18} className="text-slate-500" />
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Recent client faults</h2>
          <Badge>{faults.length}</Badge>
        </div>
        {faultError && <ErrorBanner message={faultError} />}
        <Card>
          {loading && faults.length === 0 ? <p className="p-5 text-sm text-slate-500">Loading recent faults…</p> : faults.length === 0 ? <p className="p-5 text-sm text-slate-500">No client faults have been reported.</p> : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {faults.map((fault) => (
                <div key={fault.id} className="space-y-2 px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-800 dark:text-slate-100">{faultText(fault.properties.errorName) || 'Client error'} · {faultText(fault.properties.screen) || 'Unknown screen'}</p>
                      <Badge tone={fault.properties.method || fault.properties.path || fault.properties.statusCode ? 'red' : 'slate'}>{fault.properties.method || fault.properties.path || fault.properties.statusCode ? 'Backend API fault' : 'Client fault'}</Badge>
                    </div>
                    <span className="text-xs text-slate-400">{new Date(fault.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="font-mono text-xs text-slate-500">Request ID: {faultText(fault.properties.requestId) || 'Unavailable'}</p>
                  {Boolean(fault.properties.method || fault.properties.path || fault.properties.statusCode) && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      {Boolean(fault.properties.method) && <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-200">{faultText(fault.properties.method)}</span>}
                      {Boolean(fault.properties.path) && <span className="rounded-md bg-slate-100 px-2 py-1 font-mono text-slate-700 dark:bg-slate-800 dark:text-slate-200">{faultText(fault.properties.path)}</span>}
                      {Boolean(fault.properties.statusCode) && <span className="rounded-md bg-rose-50 px-2 py-1 font-mono text-rose-700 dark:bg-rose-950 dark:text-rose-200">HTTP {faultText(fault.properties.statusCode)}</span>}
                    </div>
                  )}
                  {Boolean(fault.properties.componentStack || fault.properties.stackTrace) && <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-300">{faultText(fault.properties.componentStack || fault.properties.stackTrace)}</pre>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
      <Card><div className="flex items-start gap-3 p-4"><CheckCircle2 className="mt-0.5 shrink-0 text-slate-400" size={18} /><div><p className="font-medium text-slate-800 dark:text-slate-100">Request-level fault tracing</p><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">API failures return an X-Request-ID correlation value. Match it with backend api_fault logs to locate the route, HTTP status and stack trace. Client fault history stores only screen and error diagnostics, not request payloads, PINs, credentials or account details.</p></div></div></Card>
    </div>
  );
}
