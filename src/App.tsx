import { useCallback, useEffect, useState } from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { PreferencesProvider } from './contexts/PreferencesContext';
import { AdminDashboardApp } from './apps/admin/AdminDashboardApp';
import { StorefrontApp } from './apps/storefront/StorefrontApp';
import { AppRoute, detectAppRoute, routeToPath } from './shared/routing';

function getCurrentRoute(): AppRoute {
  if (typeof window === 'undefined') return 'home';
  return detectAppRoute(window.location.hostname, window.location.pathname);
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getCurrentRoute);

  useEffect(() => {
    const onPopState = () => {
      setRoute(getCurrentRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = useCallback((target: AppRoute) => {
    const nextPath = routeToPath(target);
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <PreferencesProvider>
      <AuthProvider>
        {route === 'admin' ? (
          <AdminDashboardApp onNavigateStorefront={() => navigateTo('home')} />
        ) : (
          <StorefrontApp
            route={route}
            onNavigateRoute={navigateTo}
            onNavigateAdmin={() => navigateTo('admin')}
          />
        )}
      </AuthProvider>
    </PreferencesProvider>
  );
}
