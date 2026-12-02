import { useState, type FormEvent } from 'react';
import { Sparkles, Mail, Lock, User, Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

type Mode = 'signin' | 'signup' | 'reset';

export function AuthPage() {
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);

    if (mode === 'reset') {
      const { error: err } = await resetPassword(email);
      setBusy(false);
      if (err) setError(err);
      else setInfo('Password reset link sent to your email.');
      return;
    }

    if (mode === 'signup') {
      const { error: err } = await signUp(email, password, fullName);
      setBusy(false);
      if (err) {
        setError(err);
        return;
      }
      setInfo('Account created! You are now signed in.');
      return;
    }

    // signin
    const { error: err } = await signIn(email, password);
    setBusy(false);
    if (err) setError(err);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setInfo(null);
    setPassword('');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
      {/* Left brand panel */}
      <div className="relative hidden lg:flex lg:w-1/2 items-center justify-center overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-brand-950 p-12">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 25% 25%, white 1px, transparent 1px), radial-gradient(circle at 75% 75%, white 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
        <div className="relative z-10 max-w-md text-white animate-slide-up">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <span className="text-2xl font-bold tracking-tight">NE<span className="text-brand-300">X</span>O <span className="text-base font-medium text-brand-100">AI</span></span>
          </div>
          <h1 className="text-4xl font-bold leading-tight mb-4">
            Your intelligent AI companion for everything
          </h1>
          <p className="text-lg text-brand-100 leading-relaxed mb-8">
            Chat, research, create, and collaborate with cutting-edge AI. One platform, endless possibilities.
          </p>
          <ul className="space-y-3">
            {['AI-powered conversations', 'Persistent chat history', 'Multi-model intelligence', 'Built for teams & individuals'].map((f) => (
              <li key={f} className="flex items-center gap-3 text-brand-100">
                <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs">✓</div>
                {f}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md animate-slide-up">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white">
              <Sparkles className="w-6 h-6" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">NE<span className="text-brand-600 dark:text-brand-400">X</span>O <span className="text-sm font-medium text-slate-500 dark:text-slate-400">AI</span></span>
          </div>

          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-1">
            {mode === 'signin' && 'Welcome back'}
            {mode === 'signup' && 'Create your account'}
            {mode === 'reset' && 'Reset your password'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">
            {mode === 'signin' && 'Sign in to continue to NEXO'}
            {mode === 'signup' && 'Start your 5-day free trial with NEXO'}
            {mode === 'reset' && 'Enter your email and we will send you a reset link'}
          </p>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-4 py-3 text-sm text-red-700 dark:text-red-300 animate-scale-in">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="mb-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 animate-scale-in">
              {info}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && (
              <Field label="Full name" icon={<User className="w-4 h-4" />}>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jane Doe"
                  required
                  className="w-full bg-transparent outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                />
              </Field>
            )}

            <Field label="Email" icon={<Mail className="w-4 h-4" />}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-transparent outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </Field>

            {mode !== 'reset' && (
              <Field label="Password" icon={<Lock className="w-4 h-4" />}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={6}
                  className="w-full bg-transparent outline-none text-slate-900 dark:text-white placeholder:text-slate-400"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </Field>
            )}

            {mode === 'signin' && (
              <div className="flex justify-end">
                <button type="button" onClick={() => switchMode('reset')} className="text-sm text-brand-600 dark:text-brand-400 hover:underline">
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold py-3 px-4 transition-all shadow-lg shadow-brand-600/20"
            >
              {busy ? 'Please wait…' : (
                <>
                  {mode === 'signin' && 'Sign in'}
                  {mode === 'signup' && 'Create account'}
                  {mode === 'reset' && 'Send reset link'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
            {mode === 'signin' && (
              <>
                Don't have an account?{' '}
                <button onClick={() => switchMode('signup')} className="text-brand-600 dark:text-brand-400 font-semibold hover:underline">
                  Sign up
                </button>
              </>
            )}
            {mode === 'signup' && (
              <>
                Already have an account?{' '}
                <button onClick={() => switchMode('signin')} className="text-brand-600 dark:text-brand-400 font-semibold hover:underline">
                  Sign in
                </button>
              </>
            )}
            {mode === 'reset' && (
              <>
                <button onClick={() => switchMode('signin')} className="text-brand-600 dark:text-brand-400 font-semibold hover:underline">
                  ← Back to sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">{label}</label>
      <div className="flex items-center gap-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 transition-all">
        <span className="text-slate-400">{icon}</span>
        {children}
      </div>
    </div>
  );
}
