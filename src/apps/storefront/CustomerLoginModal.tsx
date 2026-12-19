import React, { useState } from 'react';
import { KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useAdminAuth } from '../../contexts/AuthContext';

interface CustomerLoginModalProps {
  open: boolean;
  reasonMessage?: string | null;
  onClose: () => void;
  onAuthenticated: () => void;
}

export function CustomerLoginModal({
  open,
  reasonMessage,
  onClose,
  onAuthenticated,
}: CustomerLoginModalProps) {
  const { signInWithCredentials, registerCustomer, signInWithGoogle, authError, loading } =
    useAdminAuth();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSubmitting(true);
    try {
      if (tab === 'login') {
        await signInWithCredentials(email.trim(), password);
      } else {
        await registerCustomer({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          phone: phone.trim() || undefined,
        });
      }
      onAuthenticated();
      onClose();
    } catch (err: any) {
      setLocalError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setLocalError(null);
    const prof = await signInWithGoogle();
    if (prof) {
      onAuthenticated();
      onClose();
    }
  };

  const displayError = localError || authError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="customer-login-title"
    >
      <div className="bg-white text-slate-900 border border-slate-200 rounded-xl w-full max-w-md p-6 sm:p-7 space-y-5 shadow-xl my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="customer-login-title" className="text-xl font-bold text-slate-900 font-display">
              {tab === 'login' ? 'Sign in to RX Gear' : 'Create Customer Account'}
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              {reasonMessage ||
                'Sign in with your account or create a customer profile to place hardware orders.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login modal"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setLocalError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'login'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setLocalError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'register'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Create Account
          </button>
        </div>

        {displayError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
          >
            {displayError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === 'register' && (
            <>
              <div>
                <label htmlFor="cust-fullname" className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  id="cust-fullname"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Sokha Dara"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
              <div>
                <label htmlFor="cust-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  id="cust-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+855 12 345 678"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="cust-email" className="block text-xs font-medium text-slate-700 mb-1">
              Email Address *
            </label>
            <input
              id="cust-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label htmlFor="cust-password" className="block text-xs font-medium text-slate-700 mb-1">
              Password *
            </label>
            <input
              id="cust-password"
              type="password"
              required
              minLength={6}
              autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tab === 'register' ? 'At least 6 characters' : 'Enter password'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || loading}
            className="w-full py-2.5 px-4 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            {tab === 'login' ? <KeyRound className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>
              {submitting
                ? 'Please wait...'
                : tab === 'login'
                ? 'Sign In'
                : 'Create Account & Continue'}
            </span>
          </button>
        </form>

        <div className="relative flex items-center">
          <div className="flex-grow border-t border-slate-200" />
          <span className="shrink-0 px-3 text-xs text-slate-400">or</span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <button
          type="button"
          disabled={submitting || loading}
          onClick={handleGoogle}
          className="w-full py-2.5 px-4 border border-slate-300 bg-white text-slate-800 text-sm font-semibold rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 text-slate-700" />
          <span>Continue with Google</span>
        </button>
      </div>
    </div>
  );
}
