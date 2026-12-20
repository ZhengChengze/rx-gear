import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { apiUrl, nonJsonApiError, readJsonSafe } from '../lib/api';
import { auth, googleAuthProvider } from '../lib/firebase';
import { isStaffOrAdminProfile } from '../shared/storeConfig';
import { AdminProfile, StoreSettingsData } from '../types/catalog';

interface RegisterCustomerInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

interface AuthContextValue {
  firebaseUser: User | null;
  profile: AdminProfile | null;
  isStaff: boolean;
  loading: boolean;
  authError: string | null;
  settings: StoreSettingsData | null;
  exchangeRate: number;
  signInWithGoogle: () => Promise<AdminProfile | null>;
  signInWithCredentials: (email: string, password: string) => Promise<AdminProfile>;
  registerCustomer: (input: RegisterCustomerInput) => Promise<AdminProfile>;
  logout: () => Promise<void>;
  getToken: () => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  hasPermission: (key: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function formatFirebaseAuthError(err: any): string {
  const code = err?.code || '';
  const msg = String(err?.message || '');
  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Google Sign-In is blocked for "${host}". Add it in Firebase Console → Authentication → Settings → Authorized domains, or sign in with Email & Password below.`;
  }
  if (code === 'auth/popup-blocked') {
    return 'Google Sign-In popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Google Sign-In was cancelled.';
  }
  return msg || 'Google sign-in was cancelled or failed.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [localToken, setLocalToken] = useState<string | null>(null);
  const localTokenRef = useRef<string | null>(null);
  localTokenRef.current = localToken;
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [settings, setSettings] = useState<StoreSettingsData | null>(null);
  const [exchangeRate, setExchangeRate] = useState<number>(4100);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfileByToken = useCallback(async (token: string): Promise<AdminProfile> => {
    const res = await fetch(apiUrl('/api/auth/me'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    const body = await readJsonSafe<any>(res);
    if (!body) {
      throw new Error(nonJsonApiError('/api/auth/me', res.status));
    }
    if (!res.ok) {
      throw new Error(body.error || 'Failed to verify account session.');
    }
    if (!body.profile) {
      throw new Error('Failed to verify account session.');
    }
    setProfile(body.profile);
    setSettings(body.settings);
    setExchangeRate(body.exchangeRate || 4100);
    setAuthError(null);
    return body.profile as AdminProfile;
  }, []);

  const loadAuthenticatedProfile = useCallback(
    async (user: User): Promise<AdminProfile | null> => {
      try {
        const token = await user.getIdToken();
        return await loadProfileByToken(token);
      } catch (err: any) {
        setAuthError(err.message || 'Authentication verification failed.');
        setProfile(null);
        return null;
      }
    },
    [loadProfileByToken]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setLocalToken(null);
        await loadAuthenticatedProfile(user);
      } else {
        setProfile((prev) => (localTokenRef.current ? prev : null));
      }
      setLoading(false);
    });
    return () => unsub();
  }, [loadAuthenticatedProfile]);

  const signInWithGoogle = async (): Promise<AdminProfile | null> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      setLocalToken(null);
      return await loadAuthenticatedProfile(cred.user);
    } catch (err: any) {
      setAuthError(formatFirebaseAuthError(err));
      return null;
    }
  };

  const signInWithCredentials = async (
    email: string,
    password: string
  ): Promise<AdminProfile> => {
    setAuthError(null);
    try {
      const res = await fetch(apiUrl('/api/auth/local-login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await readJsonSafe<any>(res);
      if (!data) {
        throw new Error(nonJsonApiError('/api/auth/local-login', res.status));
      }
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Invalid email or password.');
      }
      setLocalToken(data.token);
      setProfile(data.profile);
      setSettings(data.settings);
      setExchangeRate(data.exchangeRate || 4100);
      setAuthError(null);
      return data.profile as AdminProfile;
    } catch (err: any) {
      setAuthError(err.message || 'Sign-in failed.');
      throw err;
    }
  };

  const registerCustomer = async (
    input: RegisterCustomerInput
  ): Promise<AdminProfile> => {
    setAuthError(null);
    try {
      const res = await fetch(apiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const data = await readJsonSafe<any>(res);
      if (!data) {
        throw new Error(nonJsonApiError('/api/auth/register', res.status));
      }
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Could not create account.');
      }
      setLocalToken(data.token);
      setProfile(data.profile);
      setSettings(data.settings);
      setExchangeRate(data.exchangeRate || 4100);
      setAuthError(null);
      return data.profile as AdminProfile;
    } catch (err: any) {
      setAuthError(err.message || 'Account registration failed.');
      throw err;
    }
  };

  const logout = async () => {
    setLocalToken(null);
    setProfile(null);
    setFirebaseUser(null);
    setAuthError(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const getToken = useCallback(async () => {
    if (localToken) return localToken;
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  }, [localToken]);

  const refreshProfile = useCallback(async () => {
    if (localToken) {
      await loadProfileByToken(localToken);
    } else if (auth.currentUser) {
      await loadAuthenticatedProfile(auth.currentUser);
    }
  }, [localToken, loadProfileByToken, loadAuthenticatedProfile]);

  const isStaff = Boolean(
    profile && isStaffOrAdminProfile(profile.roles, profile.permissions)
  );

  const hasPermission = useCallback(
    (key: string) => {
      if (!profile) return false;
      return (
        profile.roles.includes('Super Admin') || profile.permissions.includes(key)
      );
    },
    [profile]
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        isStaff,
        loading,
        authError,
        settings,
        exchangeRate,
        signInWithGoogle,
        signInWithCredentials,
        registerCustomer,
        logout,
        getToken,
        refreshProfile,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used inside AuthProvider');
  return ctx;
}
