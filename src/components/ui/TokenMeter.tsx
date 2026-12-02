import { Zap } from 'lucide-react';

interface TokenMeterProps {
  used: number;
  quota: number;
  periodEnd: string;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 100) / 10}k`;
  return String(n);
}

export function TokenMeter({ used, quota, periodEnd }: TokenMeterProps) {
  const pct = quota > 0 ? Math.min((used / quota) * 100, 100) : 0;
  const remaining = Math.max(quota - used, 0);
  const low = pct >= 90;
  const resetLabel = new Date(periodEnd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 animate-slide-up">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${low ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400' : 'bg-brand-100 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400'}`}>
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Tokens left</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">Resets {resetLabel}</p>
          </div>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          <span className={`font-semibold ${low ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'}`}>{formatTokens(remaining)}</span>
          {' / '}{formatTokens(quota)}
        </p>
      </div>
      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${low ? 'bg-amber-500' : 'bg-brand-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
