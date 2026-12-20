import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { PreferencesControls } from '../../components/PreferencesControls';
import { useAdminAuth } from '../../contexts/AuthContext';
import { usePreferences } from '../../contexts/PreferencesContext';

interface AdminLoginProps {
  onBackToStorefront: () => void;
}

export function AdminLogin({ onBackToStorefront }: AdminLoginProps) {
  const { signInWithGoogle, signInWithCredentials, authError, loading } = useAdminAuth();
  const { t } = usePreferences();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      await signInWithCredentials(email.trim(), password);
    } catch {
      // Error surfaced via authError banner
    } finally {
      setSubmitting(false);
    }
  };

  const activeHost =
    typeof window !== 'undefined' ? window.location.host : 'localhost:3000';

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0B101B] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center px-6 py-12 relative">
      <div className="w-full max-w-md flex justify-end mb-3">
        <PreferencesControls />
      </div>

      <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 tracking-tight font-display">
            {t('admin.consoleTitle')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {t('admin.consoleDesc')}
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300"
          >
            {authError}
          </div>
        )}

        <form onSubmit={handleCredentialSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('admin.emailLabel')}
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('admin.emailPlaceholder')}
              className={inputCls}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {t('admin.passwordLabel')}
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('auth.passwordHint')}
              className={inputCls}
            />
          </div>

          <button
            type="submit"
            disabled={loading || submitting}
            className="w-full py-3 px-4 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-sm font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>{submitting ? t('admin.signingIn') : t('admin.signIn')}</span>
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
          <span className="shrink-0 px-3 text-xs text-slate-400 dark:text-slate-500">
            {t('admin.orContinue')}
          </span>
          <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={loading || submitting}
            onClick={() => signInWithGoogle()}
            className="w-full py-2.5 px-4 border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182132] text-slate-800 dark:text-slate-100 text-sm font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2.5"
          >
            <ShieldCheck className="w-4 h-4 text-slate-700 dark:text-slate-300" />
            <span>{loading ? t('admin.checkingSession') : t('admin.googleSignIn')}</span>
          </button>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
            {t('admin.superSync')}{' '}
            <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
              rithysith.ream@gmail.com
            </span>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t('admin.backToStore')}
          </button>
          <span className="font-mono text-slate-400 dark:text-slate-500">{activeHost}/admin</span>
        </div>
      </div>
    </div>
  );
}
