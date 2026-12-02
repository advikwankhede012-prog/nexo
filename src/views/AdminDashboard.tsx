import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock3, DollarSign, Gauge, RefreshCw, Server, ShieldCheck, XCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { fetchAdminMetrics, type AdminMetrics, type ProviderHealth } from '@/lib/adminService';
import { Spinner } from '@/components/ui/Spinner';

export function AdminDashboard() {
  const { session } = useAuth();
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async (isRefresh = false) => {
    if (!session?.access_token) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      setMetrics(await fetchAdminMetrics(session.access_token));
    } catch {
      setError('Admin data is temporarily unavailable.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  if (loading) {
    return <div className="flex-1 flex items-center justify-center"><Spinner className="w-6 h-6 text-brand-500" /></div>;
  }

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
        <div className="flex items-start justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400 mb-2">
              <ShieldCheck className="w-5 h-5" />
              <span className="text-xs font-semibold uppercase tracking-[0.16em]">Admin console</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">AI provider health</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Routing performance and usage over the last 24 hours.</p>
          </div>
          <button onClick={() => loadMetrics(true)} disabled={refreshing} className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:border-brand-400 transition-colors disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-5 text-sm text-red-700 dark:text-red-300">{error}</div>
        ) : metrics ? (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <MetricCard icon={<Server className="w-5 h-5" />} label="Active provider" value={providerLabel(metrics.providers, metrics.activeProvider)} detail="Priority routing" tone="brand" />
              <MetricCard icon={<Activity className="w-5 h-5" />} label="Requests · 24h" value={metrics.totals.requests.toLocaleString()} detail={`${metrics.totals.errors} failed attempts`} tone="green" />
              <MetricCard icon={<Gauge className="w-5 h-5" />} label="Healthy providers" value={`${metrics.providers.filter((provider) => provider.status === 'available').length}/${metrics.providers.length}`} detail="Ready for failover" tone="amber" />
              <MetricCard icon={<DollarSign className="w-5 h-5" />} label="Estimated cost · 24h" value={`$${metrics.totals.costUsd.toFixed(4)}`} detail="Based on provider usage" tone="rose" />
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold text-slate-900 dark:text-white">Provider status</h2>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Secrets remain server-side and are never displayed.</p>
                </div>
                <span className="text-xs text-slate-400 dark:text-slate-500">Updated {formatTime(metrics.generatedAt)}</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {metrics.providers.map((provider) => <ProviderRow key={provider.id} provider={provider} />)}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

function MetricCard({ icon, label, value, detail, tone }: { icon: React.ReactNode; label: string; value: string; detail: string; tone: 'brand' | 'green' | 'amber' | 'rose' }) {
  const colors = {
    brand: 'bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400',
    green: 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400',
    amber: 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400',
    rose: 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400',
  };
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${colors[tone]}`}>{icon}</div>
      <p className="text-xs font-medium text-slate-400 dark:text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{value}</p>
      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{detail}</p>
    </div>
  );
}

function ProviderRow({ provider }: { provider: ProviderHealth }) {
  const status = provider.status === 'available'
    ? { label: 'Available', icon: <CheckCircle2 className="w-4 h-4" />, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40' }
    : provider.status === 'degraded'
      ? { label: 'Degraded', icon: <AlertTriangle className="w-4 h-4" />, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40' }
      : { label: 'Not configured', icon: <XCircle className="w-4 h-4" />, color: 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800' };
  return (
    <div className="px-5 py-4 flex flex-col lg:flex-row lg:items-center gap-4">
      <div className="flex items-center gap-3 lg:w-64">
        <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400"><Server className="w-4 h-4" /></div>
        <div className="min-w-0"><p className="font-medium text-sm text-slate-900 dark:text-white">{provider.label}</p><p className="text-xs text-slate-400 truncate">{provider.model}</p></div>
      </div>
      <div className={`inline-flex items-center gap-1.5 w-fit rounded-full px-2.5 py-1 text-xs font-medium ${status.color}`}>{status.icon}{status.label}</div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1 lg:ml-auto text-sm">
        <Stat label="Success" value={provider.successRate === null ? '—' : `${provider.successRate}%`} />
        <Stat label="Latency" value={provider.averageLatencyMs === null ? '—' : `${provider.averageLatencyMs}ms`} icon={<Clock3 className="w-3 h-3" />} />
        <Stat label="Requests" value={provider.requests24h.toLocaleString()} />
        <Stat label="Cost" value={`$${provider.costUsd24h.toFixed(4)}`} />
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return <div><p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{label}</p><p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">{icon}{value}</p></div>;
}

function providerLabel(providers: ProviderHealth[], id: string | null): string {
  return providers.find((provider) => provider.id === id)?.label ?? 'No provider';
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
