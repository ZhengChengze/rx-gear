import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useAdminAuth } from '../../contexts/AuthContext';

interface AdminLoginProps {
  onBackToStorefront: () => void;
}

export function AdminLogin({ onBackToStorefront }: AdminLoginProps) {
  const { signInWithGoogle, signInWithCredentials, authError, loading } = useAdminAuth();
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

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-6 py-12">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight font-display">
            RX Gear Admin Console
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Authorized staff sign-in for store inventory, sales, and storefront management.
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
          >
            {authError}
          </div>
        )}

        <form onSubmit={handleCredentialSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="block text-xs font-medium text-slate-700">
              Email Address
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter staff or admin email"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-xs font-medium text-slate-700">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={loading || submitting}
            className="w-full py-3 px-4 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-200" />
          <span className="shrink-0 px-3 text-xs text-slate-400">or continue with</span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={loading || submitting}
            onClick={() => signInWithGoogle()}
            className="w-full py-2.5 px-4 border border-slate-300 bg-white text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors flex items-center justify-center gap-2.5"
          >
            <ShieldCheck className="w-4 h-4 text-slate-700" />
            <span>{loading ? 'Checking Session...' : 'Sign in with Google'}</span>
          </button>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Super Admin Google Sync:{' '}
            <span className="font-mono font-semibold text-slate-900">
              rithysith.ream@gmail.com
            </span>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-1.5 text-slate-600 hover:text-slate-900 font-medium"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Public Storefront
          </button>
          <span className="font-mono text-slate-400">{activeHost}/admin</span>
        </div>
      </div>
    </div>
  );
}
