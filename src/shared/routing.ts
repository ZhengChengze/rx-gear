export type AppRoute = 'home' | 'catalog' | 'track-order' | 'options' | 'admin';

export function detectAppRoute(hostname: string, pathname: string): AppRoute {
  const host = hostname.toLowerCase();
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';

  if (host.startsWith('admin.') || path === '/admin' || path.startsWith('/admin/')) {
    return 'admin';
  }
  if (path === '/catalog' || path.startsWith('/catalog/')) {
    return 'catalog';
  }
  if (
    path === '/track-order' ||
    path.startsWith('/track-order/') ||
    path === '/track' ||
    path.startsWith('/track/')
  ) {
    return 'track-order';
  }
  if (
    path === '/options' ||
    path.startsWith('/options/') ||
    path === '/settings' ||
    path.startsWith('/settings/')
  ) {
    return 'options';
  }
  return 'home';
}

export function routeToPath(route: AppRoute): string {
  switch (route) {
    case 'catalog':
      return '/catalog';
    case 'track-order':
      return '/track-order';
    case 'options':
      return '/options';
    case 'admin':
      return '/admin';
    case 'home':
    default:
      return '/';
  }
}
