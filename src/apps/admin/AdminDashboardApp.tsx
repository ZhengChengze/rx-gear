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
import { PreferencesControls } from '../../components/PreferencesControls';
import { useAdminAuth } from '../../contexts/AuthContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import { type TranslationKey } from '../../i18n/translations';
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
  const { t } = usePreferences();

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
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16] flex items-center justify-center text-sm text-slate-600 dark:text-slate-300">
        {t('admin.verifying')}
      </div>
    );
  }

  if (!profile) {
    return <AdminLogin onBackToStorefront={onNavigateStorefront} />;
  }

  if (!isStaff) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center px-6 py-12">
        <div className="w-full max-w-md flex justify-end mb-3">
          <PreferencesControls />
        </div>
        <div className="w-full max-w-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-8 space-y-5">
          <div className="w-10 h-10 rounded-lg bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50 font-display">
              {t('admin.permRequired')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t('admin.permDesc', { email: profile.email, roles: profile.roles.join(', ') })}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              onClick={onNavigateStorefront}
              className="flex-1 px-4 py-2.5 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              {t('admin.backToStore')}
            </button>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2.5 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {t('admin.signOut')}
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

  const moduleLabel = (id: string, fallback: string) => {
    const key = `mod.${id}` as TranslationKey;
    return id in ICON_BY_MODULE_ID ? t(key) : fallback;
  };

  const visibleNavItems = [
    ...roleFilteredModules.map((mod) => ({
      id: mod.id,
      label: mod.isCustom ? mod.label : moduleLabel(mod.id, mod.label),
      icon: ICON_BY_MODULE_ID[mod.id] || Wrench,
      moduleMeta: mod,
    })),
    ...(isSuperAdmin
      ? [
          {
            id: 'panel-control',
            label: t('mod.panel-control'),
            icon: Sliders,
            moduleMeta: null,
          },
        ]
      : []),
  ];

  const activeNav =
    visibleNavItems.find((n) => n.id === section) || visibleNavItems[0] || {
      id: 'dashboard',
      label: t('mod.dashboard'),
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
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#0F1522] border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-slate-50">
            {t('admin.title')}
          </span>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded text-slate-500 dark:text-slate-400"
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
                    ? 'bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <button
            type="button"
            onClick={onNavigateStorefront}
            className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <span>{t('admin.openStore')}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-[#0F1522] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
              aria-label={t('nav.openMenu')}
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-sm font-medium text-slate-500 dark:text-slate-400 truncate">
              {t('admin.breadcrumb')} <span className="mx-1.5">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-50">{activeNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <PreferencesControls compact displayClass="inline-flex md:hidden" />
            <PreferencesControls displayClass="hidden md:inline-flex" />

            <div className="hidden sm:inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#182132] rounded-lg">
              {(['USD', 'KHR'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setCurrency(code)}
                  className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md ${
                    currency === code
                      ? 'bg-white dark:bg-slate-50 text-slate-900 dark:text-slate-950 shadow-xs'
                      : 'text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                aria-label={t('admin.notifications')}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.2 bg-red-600 text-white text-[10px] font-mono rounded-full">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg p-3 space-y-2 z-30">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-50 pb-1 border-b border-slate-100 dark:border-slate-800">
                    {t('admin.notifications')}
                  </div>
                  {(dashboardData?.notifications || []).slice(0, 5).map((n: any) => (
                    <div key={n.id} className="text-xs p-2 rounded bg-slate-50 dark:bg-[#182132]">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</div>
                      <div className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</div>
                    </div>
                  ))}
                  {(!dashboardData?.notifications || dashboardData.notifications.length === 0) && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
                      {t('admin.noNotifications')}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="hidden xl:block text-right">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{profile.fullName}</div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {profile.roles.join(', ')}
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              aria-label={t('admin.signOut')}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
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
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">Custom Admin Module</div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                    {activeCustomModule.customTitle || activeCustomModule.label}
                  </h2>
                </div>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setSection('panel-control')}
                    className="px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Modify in Panel Control
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                {activeCustomModule.customNotes ||
                  'No notes added yet. Super Admin can customize this panel from Panel Control.'}
              </p>
              {activeCustomModule.customLink && (
                <div>
                  <a
                    href={activeCustomModule.customLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200"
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
