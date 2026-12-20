import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  Coins,
  Cpu,
  DollarSign,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sliders,
  Store,
  Tag,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAdminAuth } from '../../contexts/AuthContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { apiUrl, readJsonOrThrow } from '../../lib/api';
import { CurrencyCode } from '../../shared/commerce';
import {
  RX_GEAR_DEFAULT_INFO,
  filterModulesForRoles,
  mergeAdminPanelModules,
} from '../../shared/storeConfig';
import { AdminLogin } from './AdminLogin';
import { CatalogTaxonomyView } from './views/CatalogTaxonomyView';
import { CurrencyStaffSettingsView } from './views/CurrencyStaffSettingsView';
import { DashboardOverview } from './views/DashboardOverview';
import { ExpensesReportsView } from './views/ExpensesReportsView';
import { FrontStoreEditorView } from './views/FrontStoreEditorView';
import { InventoryView } from './views/InventoryView';
import { LossesCustomersView } from './views/LossesCustomersView';
import { OrdersManagerView } from './views/OrdersManagerView';
import { PosSalesView } from './views/PosSalesView';
import { ProductsManager } from './views/ProductsManager';
import { SerialsWarrantiesView } from './views/SerialsWarrantiesView';
import { SuperAdminPanelView } from './views/SuperAdminPanelView';

interface AdminDashboardAppProps {
  onNavigateStorefront: () => void;
}

const ICON_BY_MODULE_ID: Record<string, React.ComponentType<any>> = {
  dashboard: LayoutDashboard,
  products: Package,
  categories: FolderTree,
  brands: Tag,
  inventory: Boxes,
  'stock-movements': Activity,
  sales: Receipt,
  orders: ShoppingBag,
  losses: AlertTriangle,
  customers: Users,
  serials: Cpu,
  warranties: ShieldCheck,
  expenses: DollarSign,
  reports: BarChart3,
  currency: Coins,
  'front-store': Store,
  staff: Wrench,
  settings: Settings,
  'panel-control': Sliders,
};

export function AdminDashboardApp({ onNavigateStorefront }: AdminDashboardAppProps) {
  const {
    profile,
    isStaff,
    loading,
    settings,
    exchangeRate,
    logout,
    getToken,
    refreshProfile,
    hasPermission,
  } = useAdminAuth();

  const [section, setSection] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [notifOpen, setNotifOpen] = useState(false);

  // Admin Data States
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [catalog, setCatalog] = useState<{ products: any[]; categories: any[]; brands: any[] }>({
    products: [],
    categories: [],
    brands: [],
  });
  const [movements, setMovements] = useState<any[]>([]);
  const [salesData, setSalesData] = useState<{ sales: any[]; refunds: any[] }>({
    sales: [],
    refunds: [],
  });
  const [ordersData, setOrdersData] = useState<any[]>([]);
  const [lossesData, setLossesData] = useState<any[]>([]);
  const [customersData, setCustomersData] = useState<any[]>([]);
  const [serialsData, setSerialsData] = useState<{ serials: any[]; warranties: any[] }>({
    serials: [],
    warranties: [],
  });
  const [expensesData, setExpensesData] = useState<{ categories: any[]; expenses: any[] }>({
    categories: [],
    expenses: [],
  });
  const [currencyData, setCurrencyData] = useState<{
    history: any[];
    exchangeRate: number;
    settings: any;
  } | null>(null);
  const [staffData, setStaffData] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const loadAllAdminData = useCallback(
    async (reportFilters?: { categoryId?: string; startDate?: string; endDate?: string }) => {
      const token = await getToken();
      if (!token) return;
      const headers = { Authorization: `Bearer ${token}` };

      const qs = new URLSearchParams();
      if (reportFilters?.categoryId) qs.set('categoryId', reportFilters.categoryId);
      if (reportFilters?.startDate) qs.set('startDate', reportFilters.startDate);
      if (reportFilters?.endDate) qs.set('endDate', reportFilters.endDate);

      const [
        dashRes,
        prodRes,
        movRes,
        salesRes,
        ordRes,
        lossRes,
        custRes,
        serRes,
        expRes,
        currRes,
        setRes,
      ] = await Promise.all([
        fetch(apiUrl(`/api/admin/dashboard?${qs.toString()}`), { headers }),
        fetch(apiUrl('/api/admin/products'), { headers }),
        fetch(apiUrl('/api/admin/stock-movements'), { headers }),
        fetch(apiUrl('/api/admin/sales'), { headers }),
        fetch(apiUrl('/api/admin/orders'), { headers }),
        fetch(apiUrl('/api/admin/losses'), { headers }),
        fetch(apiUrl('/api/admin/customers'), { headers }),
        fetch(apiUrl('/api/admin/serials'), { headers }),
        fetch(apiUrl('/api/admin/expenses'), { headers }),
        fetch(apiUrl('/api/admin/currency'), { headers }),
        fetch(apiUrl('/api/admin/settings'), { headers }),
      ]);

      if (dashRes.ok) setDashboardData(await readJsonOrThrow(dashRes, '/api/admin/dashboard'));
      if (prodRes.ok) setCatalog(await readJsonOrThrow(prodRes, '/api/admin/products'));
      if (movRes.ok) setMovements((await readJsonOrThrow(movRes, '/api/admin/stock-movements')).movements || []);
      if (salesRes.ok) setSalesData(await readJsonOrThrow(salesRes, '/api/admin/sales'));
      if (ordRes.ok) setOrdersData((await readJsonOrThrow(ordRes, '/api/admin/orders')).orders || []);
      if (lossRes.ok) setLossesData((await readJsonOrThrow(lossRes, '/api/admin/losses')).losses || []);
      if (custRes.ok) setCustomersData((await readJsonOrThrow(custRes, '/api/admin/customers')).customers || []);
      if (serRes.ok) setSerialsData(await readJsonOrThrow(serRes, '/api/admin/serials'));
      if (expRes.ok) setExpensesData(await readJsonOrThrow(expRes, '/api/admin/expenses'));
      if (currRes.ok) setCurrencyData(await readJsonOrThrow(currRes, '/api/admin/currency'));
      if (setRes.ok) setAuditLogs((await readJsonOrThrow(setRes, '/api/admin/settings')).auditLogs || []);

      if (hasPermission('manage_users')) {
        const stRes = await fetch(apiUrl('/api/admin/staff'), { headers });
        if (stRes.ok) setStaffData(await readJsonOrThrow(stRes, '/api/admin/staff'));
      }
    },
    [getToken, hasPermission]
  );

  useEffect(() => {
    if (profile && isStaff) {
      loadAllAdminData();
    }
  }, [profile, isStaff, loadAllAdminData]);

  useEffect(() => {
    if (settings?.primaryCurrency) {
      setCurrency(settings.primaryCurrency);
    }
  }, [settings]);

  const handleRealtime = useCallback(() => {
    if (profile && isStaff) {
      loadAllAdminData();
      refreshProfile();
    }
  }, [profile, isStaff, loadAllAdminData, refreshProfile]);
  useRealtimeSync(handleRealtime);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-sm text-slate-600">
        Verifying administrator session...
      </div>
    );
  }

  if (!profile) {
    return <AdminLogin onBackToStorefront={onNavigateStorefront} />;
  }

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-6 py-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-5">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 font-display">
              Staff Permission Required
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Signed in as <span className="font-mono text-slate-900">{profile.email}</span>{' '}
              ({profile.roles.join(', ')}). Only authorized RX Gear staff or administrators can
              open the Admin Portal.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="flex-1 px-4 py-2.5 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800 whitespace-nowrap"
            >
              Return to Storefront
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2.5 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = profile.roles.includes('Super Admin');
  const activeSettings = currencyData?.settings || settings || RX_GEAR_DEFAULT_INFO;
  const allConfiguredModules = mergeAdminPanelModules(activeSettings.adminPanelConfig);
  const roleFilteredModules = filterModulesForRoles(allConfiguredModules, profile.roles);

  const visibleNavItems = [
    ...roleFilteredModules.map((mod) => ({
      id: mod.id,
      label: mod.label,
      icon: ICON_BY_MODULE_ID[mod.id] || Wrench,
      moduleMeta: mod,
    })),
    ...(isSuperAdmin
      ? [
          {
            id: 'panel-control',
            label: 'Panel Control',
            icon: Sliders,
            moduleMeta: null,
          },
        ]
      : []),
  ];

  const activeNav =
    visibleNavItems.find((n) => n.id === section) || visibleNavItems[0] || {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      moduleMeta: null,
    };
  const effectiveSection = visibleNavItems.some((n) => n.id === section) ? section : 'dashboard';
  const activeCustomModule = activeNav.moduleMeta?.isCustom ? activeNav.moduleMeta : null;
  const activeRate = currencyData?.exchangeRate || exchangeRate || 4100;
  const unreadCount = (dashboardData?.notifications || []).filter((n: any) => !n.isRead).length;

  const markNotificationsRead = async () => {
    setNotifOpen((o) => !o);
    if (unreadCount > 0) {
      const token = await getToken();
      if (token) {
        await fetch(apiUrl('/api/admin/notifications/read'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        await loadAllAdminData();
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
          <span className="font-display font-bold text-base tracking-tight text-slate-900">
            RX Gear Admin
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded text-slate-500"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5" aria-label="Admin sections">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = effectiveSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <button
            type="button"
            onClick={onNavigateStorefront}
            className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <span>Open Public Storefront</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-medium text-slate-500">
              Admin <span className="mx-1.5">/</span>
              <span className="font-semibold text-slate-900">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex items-center p-0.5 bg-slate-100 rounded-lg">
              {(['USD', 'KHR'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md ${
                    currency === code
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={markNotificationsRead}
                aria-label="Toggle notifications"
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-red-600 text-white text-[10px] font-mono rounded-full">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-lg p-3 space-y-2 z-30">
                  <div className="text-xs font-bold text-slate-900 pb-1 border-b border-slate-100">
                    System Notifications
                  </div>
                  {(dashboardData?.notifications || []).slice(0, 5).map((n: any) => (
                    <div key={n.id} className="text-xs p-2 rounded bg-slate-50">
                      <div className="font-semibold text-slate-900">{n.title}</div>
                      <div className="text-slate-600 mt-0.5">{n.message}</div>
                    </div>
                  ))}
                  {(!dashboardData?.notifications || dashboardData.notifications.length === 0) && (
                    <div className="text-xs text-slate-500 py-3 text-center">No notifications</div>
                  )}
                </div>
              )}
            </div>

            <div className="hidden md:block text-right">
              <div className="text-xs font-semibold text-slate-900">{profile.fullName}</div>
              <div className="text-[11px] font-mono text-slate-500">
                {profile.roles.join(', ')}
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1400px] w-full mx-auto">
          {effectiveSection === 'dashboard' && (
            <DashboardOverview
              data={dashboardData}
              currency={currency}
              exchangeRate={activeRate}
              khrRounding={activeSettings.khrRounding}
              onNavigateSection={setSection}
            />
          )}

          {effectiveSection === 'products' && (
            <ProductsManager
              products={catalog.products}
              categories={catalog.categories}
              brands={catalog.brands}
              currency={currency}
              exchangeRate={activeRate}
              khrRounding={activeSettings.khrRounding}
              canManage={hasPermission('manage_products')}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
            />
          )}

          {(effectiveSection === 'categories' || effectiveSection === 'brands') && (
            <CatalogTaxonomyView
              mode={effectiveSection}
              categories={catalog.categories}
              brands={catalog.brands}
              canManage={hasPermission('manage_products')}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
            />
          )}

          {(effectiveSection === 'inventory' || effectiveSection === 'stock-movements') && (
            <InventoryView
              mode={effectiveSection}
              products={catalog.products}
              movements={movements}
              canManage={hasPermission('manage_inventory')}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
            />
          )}

          {effectiveSection === 'sales' && (
            <PosSalesView
              products={catalog.products}
              sales={salesData.sales}
              refunds={salesData.refunds}
              currency={currency}
              exchangeRate={activeRate}
              khrRounding={activeSettings.khrRounding}
              canRecordSales={hasPermission('record_sales')}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
            />
          )}

          {effectiveSection === 'orders' && (
            <OrdersManagerView
              orders={ordersData}
              currency={currency}
              exchangeRate={activeRate}
              khrRounding={activeSettings.khrRounding}
              canManageOrders={hasPermission('manage_orders')}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
            />
          )}

          {(effectiveSection === 'losses' || effectiveSection === 'customers') && (
            <LossesCustomersView
              mode={effectiveSection}
              losses={lossesData}
              customers={customersData}
              products={catalog.products}
              currency={currency}
              exchangeRate={activeRate}
              khrRounding={activeSettings.khrRounding}
              canManageInventory={hasPermission('manage_inventory')}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
            />
          )}

          {(effectiveSection === 'serials' || effectiveSection === 'warranties') && (
            <SerialsWarrantiesView
              mode={effectiveSection}
              serials={serialsData.serials}
              warranties={serialsData.warranties}
              products={catalog.products}
              canManage={hasPermission('manage_inventory')}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
            />
          )}

          {(effectiveSection === 'expenses' || effectiveSection === 'reports') && (
            <ExpensesReportsView
              mode={effectiveSection}
              expenses={expensesData.expenses}
              expenseCategories={expensesData.categories}
              dashboardData={dashboardData}
              products={catalog.products}
              categories={catalog.categories}
              currency={currency}
              exchangeRate={activeRate}
              khrRounding={activeSettings.khrRounding}
              getToken={getToken}
              onRefresh={() => loadAllAdminData()}
              onFilterReports={(f) => loadAllAdminData(f)}
            />
          )}

          {effectiveSection === 'front-store' && (
            <FrontStoreEditorView
              settings={activeSettings}
              categories={catalog.categories}
              canManageSettings={hasPermission('manage_settings')}
              getToken={getToken}
              onRefresh={async () => {
                await refreshProfile();
                await loadAllAdminData();
              }}
            />
          )}

          {effectiveSection === 'panel-control' && isSuperAdmin && (
            <SuperAdminPanelView
              currentProfile={profile}
              panelModules={allConfiguredModules}
              staffData={staffData}
              getToken={getToken}
              onRefresh={async () => {
                await refreshProfile();
                await loadAllAdminData();
              }}
            />
          )}

          {(effectiveSection === 'currency' ||
            effectiveSection === 'staff' ||
            effectiveSection === 'settings') && (
            <CurrencyStaffSettingsView
              mode={effectiveSection}
              settings={activeSettings}
              exchangeRate={activeRate}
              rateHistory={currencyData?.history || []}
              staffData={staffData}
              auditLogs={auditLogs}
              canManageCurrency={hasPermission('manage_currency')}
              canManageUsers={hasPermission('manage_users')}
              canManageSettings={hasPermission('manage_settings')}
              getToken={getToken}
              onRefresh={async () => {
                await refreshProfile();
                await loadAllAdminData();
              }}
            />
          )}

          {activeCustomModule && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-mono text-slate-500">Custom Admin Module</div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {activeCustomModule.customTitle || activeCustomModule.label}
                  </h2>
                </div>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setSection('panel-control')}
                    className="px-3.5 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Modify in Panel Control
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
                {activeCustomModule.customNotes ||
                  'No notes added yet. Super Admin can customize this panel from Panel Control.'}
              </p>
              {activeCustomModule.customLink && (
                <div>
                  <a
                    href={activeCustomModule.customLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
                  >
                    <span>Open Linked Resource</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
