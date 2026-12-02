import { Loader2, Sparkles } from 'lucide-react';

export function Spinner({ className = '' }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} />;
}

export function FullPageLoader({ label = 'Loading NEXO…' }: { label?: string }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 gap-3">
      <div className="flex items-center gap-3 text-slate-900 dark:text-white">
        <div className="w-11 h-11 rounded-2xl bg-brand-600 flex items-center justify-center text-white shadow-lg shadow-brand-600/20">
          <Sparkles className="w-6 h-6" />
        </div>
        <span className="text-lg font-bold tracking-[0.14em]">NE<span className="text-brand-400">X</span>O <span className="text-sm font-medium tracking-[0.1em] text-brand-300">AI</span></span>
      </div>
      <div className="flex items-center gap-2 text-brand-600 dark:text-brand-400">
        <Spinner className="w-4 h-4" />
        <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      </div>
    </div>
  );
}
