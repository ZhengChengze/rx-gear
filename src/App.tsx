import { useEffect, useState } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { PreferencesProvider } from './contexts/PreferencesContext';
import { AdminDashboardApp } from './apps/admin/AdminDashboardApp';
import { StorefrontApp } from './apps/storefront/StorefrontApp';

function detectInitialMode(): 'admin' | 'storefront' {
  if (typeof window === 'undefined') return 'storefront';
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  if (host.startsWith('admin.') || path.startsWith('/admin')) {
    return 'admin';
  }
  return 'storefront';
}

export default function App() {
  const [mode, setMode] = useState<'admin' | 'storefront'>(detectInitialMode);

  useEffect(() => {
    const onPopState = () => {
      setMode(detectInitialMode());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (target: 'admin' | 'storefront') => {
    const nextPath = target === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setMode(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  return (
    <PreferencesProvider>
      <AuthProvider>
        {mode === 'admin' ? (
          <AdminDashboardApp onNavigateStorefront={() => navigateTo('storefront')} />
        ) : (
          <StorefrontApp onNavigateAdmin={() => navigateTo('admin')} />
        )}
      </AuthProvider>
    </PreferencesProvider>
  );
}
