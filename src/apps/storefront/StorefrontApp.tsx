import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Phone,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { HardwareImage } from '../../components/HardwareImage';
import { PreferencesControls } from '../../components/PreferencesControls';
import { useAdminAuth } from '../../contexts/AuthContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  translateCategory,
  translateCondition,
  translateDefaultCopy,
  translateOrderStatus,
} from '../../i18n/translations';
import { apiUrl, nonJsonApiError, readJsonSafe } from '../../lib/api';
import { CurrencyCode, formatCurrencyValue } from '../../shared/commerce';
import {
  RX_GEAR_DEFAULT_INFO,
  StorefrontActionButton,
  mergeStorefrontConfig,
  resolveStorefrontTheme,
} from '../../shared/storeConfig';
import {
  BrandItem,
  CategoryItem,
  OrderRecord,
  ProductItem,
  StoreSettingsData,
} from '../../types/catalog';
import { BuildCompatibilityModal } from './BuildCompatibilityModal';
import { CartCheckoutDrawer, CartLine } from './CartCheckoutDrawer';
import { CustomerLoginModal } from './CustomerLoginModal';
import { ProductDetailModal } from './ProductDetailModal';

interface StorefrontAppProps {
  onNavigateAdmin: () => void;
}

type CollectionTab = 'all' | 'featured' | 'latest' | 'best-selling' | 'offers';
type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'popularity';

export function StorefrontApp({ onNavigateAdmin }: StorefrontAppProps) {
  const { profile, isStaff, logout, settings: authSettings } = useAdminAuth();
  const { isDark, language, t } = usePreferences();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState<StoreSettingsData>(() =>
    authSettings || {
      ...RX_GEAR_DEFAULT_INFO,
      storefrontConfig: mergeStorefrontConfig(null),
    }
  );
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>('USD');
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedCondition, setSelectedCondition] = useState<string>('all');
  const [maxPriceUsd, setMaxPriceUsd] = useState<string>('');
  const [activeTab, setActiveTab] = useState<CollectionTab>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [compatOpen, setCompatOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);

  // Customer Login Gate
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [loginReason, setLoginReason] = useState<string | null>(null);
  const [pendingCartAdd, setPendingCartAdd] = useState<{ product: ProductItem; qty: number } | null>(
    null
  );

  // Order Tracker
  const [trackInput, setTrackInput] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const loadBootstrap = useCallback(async (preserveCurrencyChoice = false) => {
    try {
      const res = await fetch(apiUrl('/api/storefront/bootstrap'));
      const data = await readJsonSafe<any>(res);
      if (!data) throw new Error(nonJsonApiError('/api/storefront/bootstrap', res.status));
      if (!res.ok) throw new Error(data.error || 'Failed to load storefront catalog.');
      setSettings(data.settings);
      setExchangeRate(data.exchangeRate || 4100);
      if (!preserveCurrencyChoice && data.settings?.storefrontCurrency) {
        setDisplayCurrency(data.settings.storefrontCurrency);
      }
      setCategories(data.categories || []);
      setBrands(data.brands || []);
      setProducts(data.products || []);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap(false);
  }, [loadBootstrap]);

  // Real-time automatic synchronization from shared DB
  const handleRealtimeEvent = useCallback(() => {
    loadBootstrap(true);
  }, [loadBootstrap]);
  useRealtimeSync(handleRealtimeEvent);

  const commitAddToCart = useCallback((product: ProductItem, qty = 1) => {
    if (product.stockQuantity <= 0) return;
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stockQuantity, i.quantity + qty) }
            : i
        );
      }
      return [...prev, { product, quantity: Math.min(product.stockQuantity, qty) }];
    });
    setCartOpen(true);
  }, []);

  const addToCart = (product: ProductItem, qty = 1) => {
    if (product.stockQuantity <= 0) return;
    if (!profile) {
      setPendingCartAdd({ product, qty });
      setLoginReason(t('cart.loginPromptAdd'));
      setLoginModalOpen(true);
      return;
    }
    commitAddToCart(product, qty);
  };

  const handleAuthenticatedSuccess = () => {
    if (pendingCartAdd) {
      commitAddToCart(pendingCartAdd.product, pendingCartAdd.qty);
      setPendingCartAdd(null);
    }
    setLoginReason(null);
  };

  const openLoginPrompt = (reason?: string) => {
    setLoginReason(reason || null);
    setLoginModalOpen(true);
  };

  const updateCartQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));
    } else {
      setCart((prev) =>
        prev.map((i) => (i.product.id === productId ? { ...i, quantity: qty } : i))
      );
    }
  };

  const removeCartItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const priceCap = maxPriceUsd ? Number(maxPriceUsd) : null;

    let list = products.filter((p) => {
      if (activeTab === 'featured' && !p.isFeatured) return false;
      if (
        activeTab === 'offers' &&
        !(p.discountPrice !== null && p.discountPrice > 0 && p.discountPrice < p.sellingPrice)
      ) {
        return false;
      }
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
      if (selectedBrand !== 'all' && p.brandSlug !== selectedBrand) return false;
      if (selectedCondition !== 'all' && p.condition !== selectedCondition) return false;
      if (priceCap && p.effectiveSellingPrice > priceCap) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.model} ${p.brandName} ${p.categoryName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (activeTab === 'best-selling' || sortBy === 'popularity') {
      list = [...list].sort((a, b) => b.salesCount - a.salesCount);
    } else if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.effectiveSellingPrice - b.effectiveSellingPrice);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.effectiveSellingPrice - a.effectiveSellingPrice);
    } else {
      list = [...list].sort((a, b) => {
        const aInStock = a.stockQuantity > 0 ? 1 : 0;
        const bInStock = b.stockQuantity > 0 ? 1 : 0;
        if (aInStock !== bInStock) return bInStock - aInStock;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    return list;
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedBrand,
    selectedCondition,
    maxPriceUsd,
    activeTab,
    sortBy,
  ]);

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackInput.trim()) return;
    setTrackingLoading(true);
    setTrackError(null);
    setTrackedOrder(null);
    try {
      const path = `/api/storefront/orders/${encodeURIComponent(trackInput.trim())}`;
      const res = await fetch(apiUrl(path));
      const data = await readJsonSafe<any>(res);
      if (!data) throw new Error(nonJsonApiError(path, res.status));
      if (!res.ok) throw new Error(data.error || 'Order not found.');
      setTrackedOrder(data.order);
    } catch (err: any) {
      setTrackError(err.message);
    } finally {
      setTrackingLoading(false);
    }
  };

  const totalCartUnits = cart.reduce((acc, item) => acc + item.quantity, 0);
  const sfConfig = useMemo(
    () => mergeStorefrontConfig(settings.storefrontConfig),
    [settings.storefrontConfig]
  );
  const theme = useMemo(() => {
    const adminTheme = resolveStorefrontTheme(sfConfig.themeId);
    if (isDark) {
      return adminTheme.isDark ? adminTheme : resolveStorefrontTheme('obsidian-dark');
    }
    return adminTheme.isDark ? resolveStorefrontTheme('clean-light') : adminTheme;
  }, [sfConfig.themeId, isDark]);
  const tc = theme.classes;

  const visibleHeaderButtons = sfConfig.actionButtons.filter(
    (b) => b.placement === 'header' && b.visible
  );
  const visibleHeroButtons = sfConfig.actionButtons.filter(
    (b) =>
      b.placement === 'hero' &&
      b.visible &&
      (b.actionType !== 'compatibility' || sfConfig.showCompatibilityCheck)
  );

  const executeActionButton = (btn: StorefrontActionButton) => {
    setMobileNavOpen(false);
    if (btn.actionType === 'compatibility') {
      setCompatOpen(true);
      return;
    }
    if (btn.actionType === 'category') {
      setSelectedCategory(btn.target || 'all');
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (btn.actionType === 'url') {
      const safeTarget = btn.target.trim();
      if (/^https?:\/\//i.test(safeTarget)) {
        window.location.assign(safeTarget);
      }
      return;
    }
    const elId = btn.target.replace(/^#/, '');
    document.getElementById(elId)?.scrollIntoView({ behavior: 'smooth' });
  };

  if (loading && !authSettings) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#090D16] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        {t('common.loading', { name: settings.storeName })}
      </div>
    );
  }

  return (
    <div data-theme={theme.id} className={`min-h-screen flex flex-col ${tc.pageBg}`}>
      {/* Strict 3-Zone Top Bar Contract */}
      <header className={`sticky top-0 z-30 backdrop-blur-sm border-b ${tc.headerBg}`}>
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          <a
            href="/"
            className={`text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 font-display ${tc.textPrimary}`}
          >
            {settings.storeName}
          </a>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium" aria-label="Primary">
            {visibleHeaderButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => executeActionButton(btn)}
                className={`transition-colors whitespace-nowrap shrink-0 ${tc.navLink}`}
              >
                {translateDefaultCopy(language, btn.label)}
              </button>
            ))}
            {isStaff && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className={`transition-colors whitespace-nowrap shrink-0 font-semibold ${tc.accentText} hover:underline`}
              >
                {t('nav.adminPortal')}
              </button>
            )}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PreferencesControls compact displayClass="inline-flex sm:hidden" />
            <PreferencesControls displayClass="hidden sm:inline-flex" />

            {!profile ? (
              <button
                type="button"
                onClick={() => openLoginPrompt()}
                className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${tc.secondaryBtn}`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t('nav.login')}</span>
              </button>
            ) : (
              <div className="hidden md:flex items-center gap-2">
                <span
                  className={`text-xs font-medium max-w-[120px] truncate ${tc.textSecondary}`}
                  title={profile.email}
                >
                  {profile.fullName}
                </span>
                <button
                  type="button"
                  onClick={() => logout()}
                  aria-label={t('nav.logout')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${tc.secondaryBtn}`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t('nav.logout')}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={t('nav.cart', { count: totalCartUnits })}
              className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${tc.primaryBtn}`}
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span className="sm:hidden font-mono tabular-nums">{totalCartUnits}</span>
              <span className="hidden sm:inline">{t('nav.cart', { count: totalCartUnits })}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={mobileNavOpen}
              className={`lg:hidden p-1.5 sm:p-2 rounded-lg transition-colors ${tc.secondaryBtn}`}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className={`lg:hidden border-t px-4 py-3 flex flex-col gap-2 text-sm font-medium ${tc.surfaceBg}`}
          >
            {visibleHeaderButtons.map((btn) => (
              <button
                key={`mob-${btn.id}`}
                type="button"
                onClick={() => executeActionButton(btn)}
                className={`py-1.5 text-left ${tc.navLink}`}
              >
                {translateDefaultCopy(language, btn.label)}
              </button>
            ))}
            {isStaff && (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onNavigateAdmin();
                }}
                className={`py-1.5 text-left font-semibold ${tc.accentText}`}
              >
                {t('nav.adminPortal')}
              </button>
            )}
            {!profile ? (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  openLoginPrompt();
                }}
                className={`py-1.5 text-left font-semibold ${tc.textPrimary}`}
              >
                {t('nav.loginOrCreate')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  logout();
                }}
                className={`py-1.5 text-left ${tc.navLink}`}
              >
                {t('nav.logout')} ({profile.fullName})
              </button>
            )}
            <div className={`pt-2 mt-1 border-t flex items-center justify-between ${tc.divider}`}>
              <PreferencesControls />
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* Section 1: Architectural Hardware Hero */}
        <section className={`border-b ${tc.heroBg}`}>
          <div className="max-w-[1280px] mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className={`text-xs font-medium tracking-wide ${tc.textMuted}`}>
                {translateDefaultCopy(language, sfConfig.heroEyebrow)}
              </div>
              <h1
                className={`font-bold tracking-tight ${
                  language === 'km'
                    ? 'text-[1.65rem] sm:text-[2.15rem] lg:text-[2.5rem] leading-[1.42]'
                    : 'text-3xl sm:text-4xl lg:text-5xl leading-[1.1] text-balance'
                } ${tc.textPrimary}`}
              >
                {translateDefaultCopy(language, sfConfig.heroTitle)}
              </h1>
              <p className={`text-base max-w-xl leading-relaxed ${tc.textSecondary}`}>
                {translateDefaultCopy(language, sfConfig.heroSubtitle || settings.tagline || '')}
              </p>

              {visibleHeroButtons.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {visibleHeroButtons.map((btn) => {
                    const cls =
                      btn.variant === 'primary'
                        ? `inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${tc.primaryBtn}`
                        : btn.variant === 'link'
                        ? `inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold transition-colors whitespace-nowrap underline-offset-4 hover:underline ${tc.textPrimary}`
                        : `inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${tc.secondaryBtn}`;
                    return (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => executeActionButton(btn)}
                        className={cls}
                      >
                        {btn.actionType === 'compatibility' && <Cpu className="w-4 h-4" />}
                        <span>{translateDefaultCopy(language, btn.label)}</span>
                        {btn.variant === 'primary' && <ArrowRight className="w-4 h-4" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-6">
              <div className={`h-full min-h-[280px] rounded-xl overflow-hidden border ${tc.border} bg-slate-900`}>
                <HardwareImage
                  src={sfConfig.heroImageUrl}
                  alt={translateDefaultCopy(language, sfConfig.heroTitle)}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Admin-Managed Promotional Banners */}
        {sfConfig.promoBanners.length > 0 && (
          <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10">
            <div
              className={`grid gap-6 ${
                sfConfig.promoBanners.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {sfConfig.promoBanners.map((banner) => (
                <div
                  key={banner.id}
                  className={`relative rounded-xl overflow-hidden border ${tc.border} bg-slate-900 min-h-[220px] flex items-end`}
                >
                  <HardwareImage
                    src={banner.imageUrl}
                    alt={banner.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                  <div className="relative p-6 text-white space-y-2 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                    <div>
                      <h2 className="text-lg font-bold leading-snug">{banner.title}</h2>
                      <p className="text-xs text-slate-200 mt-0.5">{banner.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory(banner.categorySlug || 'all');
                        document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="px-4 py-2 bg-white text-slate-900 text-xs font-semibold rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      {banner.ctaLabel}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Section 2: Category Directory Strip */}
        <section id="categories" className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 pb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-lg font-bold ${tc.textPrimary}`}>{t('categories.heading')}</h2>
            <span className={`text-xs font-mono ${tc.textMuted}`}>
              {t('categories.count', { count: categories.length })}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('all');
                document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                selectedCategory === 'all' ? tc.chipActive : tc.chipInactive
              }`}
            >
              {t('categories.all')}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.slug);
                  document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                  selectedCategory === cat.slug ? tc.chipActive : tc.chipInactive
                }`}
              >
                {translateCategory(language, cat.slug, cat.name)}
              </button>
            ))}
          </div>
        </section>

        {/* Section 3: Product Catalog with Live Search, Filters & Currency Switch */}
        <section id="catalog" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-8">
          <div className={`border rounded-xl p-4 sm:p-5 mb-8 space-y-4 ${tc.surfaceBg}`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
              {/* Collection Tabs */}
              <div className={`flex items-center gap-1 p-1 rounded-lg overflow-x-auto max-w-full ${tc.tabContainer}`}>
                {(
                  [
                    ['all', t('tab.all')],
                    ['featured', t('tab.featured')],
                    ['latest', t('tab.latest')],
                    ['best-selling', t('tab.bestSelling')],
                    ['offers', t('tab.offers')],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setActiveTab(tabKey)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === tabKey ? tc.activeTab : tc.inactiveTab
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {/* Currency Switcher */}
              <div className="flex items-center gap-3">
                <span className={`text-xs font-mono ${tc.textMuted}`}>
                  1 USD = {exchangeRate.toLocaleString()} KHR
                </span>
                <div
                  className={`inline-flex items-center p-1 rounded-lg ${tc.tabContainer}`}
                  role="group"
                  aria-label="Display currency"
                >
                  {(['USD', 'KHR'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setDisplayCurrency(code)}
                      className={`px-3 py-1 text-xs font-mono font-semibold rounded-md transition-colors ${
                        displayCurrency === code ? tc.activeTab : tc.inactiveTab
                      }`}
                    >
                      {code === 'USD' ? 'USD ($)' : 'KHR (៛)'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Search & Detailed Filters */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-2 border-t ${tc.divider}`}>
              <div className="lg:col-span-2 relative">
                <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${tc.textMuted}`} />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('filter.searchPlaceholder')}
                  aria-label={t('filter.searchPlaceholder')}
                  className={`w-full pl-9 pr-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${tc.input}`}
                />
              </div>

              <select
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value)}
                aria-label={t('filter.allBrands')}
                className={`px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${tc.input}`}
              >
                <option value="all">{t('filter.allBrands')}</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.slug}>
                    {b.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                aria-label={t('filter.allConditions')}
                className={`px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${tc.input}`}
              >
                <option value="all">{t('filter.allConditions')}</option>
                <option value="Brand New">{translateCondition(language, 'Brand New')}</option>
                <option value="Open Box">{translateCondition(language, 'Open Box')}</option>
                <option value="Refurbished">{translateCondition(language, 'Refurbished')}</option>
                <option value="Used">{translateCondition(language, 'Used')}</option>
              </select>

              <input
                type="number"
                min={0}
                value={maxPriceUsd}
                onChange={(e) => setMaxPriceUsd(e.target.value)}
                placeholder={t('filter.maxPrice')}
                aria-label={t('filter.maxPrice')}
                className={`px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${tc.input}`}
              />

              <div className="flex items-center gap-2">
                <SlidersHorizontal className={`w-4 h-4 shrink-0 ${tc.textMuted}`} />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort products"
                  className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${tc.input}`}
                >
                  <option value="newest">{t('filter.sortNewest')}</option>
                  <option value="price-asc">{t('filter.sortPriceAsc')}</option>
                  <option value="price-desc">{t('filter.sortPriceDesc')}</option>
                  <option value="popularity">{t('filter.sortPopularity')}</option>
                </select>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-4 mb-6 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className={`border rounded-xl overflow-hidden animate-pulse ${tc.cardBg}`}
                >
                  <div className="aspect-[4/3] bg-slate-200/40 dark:bg-slate-800/70" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-24 bg-slate-200/40 dark:bg-slate-800/70 rounded" />
                    <div className="h-5 w-3/4 bg-slate-200/40 dark:bg-slate-800/70 rounded" />
                    <div className="h-4 w-1/3 bg-slate-200/40 dark:bg-slate-800/70 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className={`border rounded-xl p-12 text-center space-y-2 ${tc.surfaceBg}`}>
              <p className={`text-base font-semibold ${tc.textPrimary}`}>
                {t('catalog.emptyTitle')}
              </p>
              <p className={`text-sm max-w-md mx-auto ${tc.textMuted}`}>
                {t('catalog.emptyDesc', { storeName: settings.storeName })}
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className={`border rounded-xl p-12 text-center ${tc.surfaceBg}`}>
              <p className={`text-base font-semibold ${tc.textPrimary}`}>
                {t('catalog.noMatchTitle')}
              </p>
              <p className={`text-sm mt-1 ${tc.textMuted}`}>
                {t('catalog.noMatchDesc')}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                  setSelectedBrand('all');
                  setSelectedCondition('all');
                  setMaxPriceUsd('');
                  setActiveTab('all');
                }}
                className={`mt-4 px-4 py-2 text-xs font-semibold rounded-lg ${tc.primaryBtn}`}
              >
                {t('filter.reset')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProducts.map((product) => {
                const inStock = product.stockQuantity > 0;
                const hasDiscount =
                  product.discountPrice !== null &&
                  product.discountPrice > 0 &&
                  product.discountPrice < product.sellingPrice;

                return (
                  <article
                    key={product.id}
                    className={`group border rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-sm ${tc.cardBg}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="aspect-[4/3] w-full bg-slate-900/10 overflow-hidden text-left block"
                    >
                      <HardwareImage
                        src={product.primaryImage}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className={`flex items-center gap-2 text-xs ${tc.textMuted}`}>
                          <span className="uppercase tracking-wider font-medium">
                            {product.brandName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{translateCategory(language, product.categorySlug, product.categoryName)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{translateCondition(language, product.condition)}</span>
                        </div>
                        <h3 className={`text-base font-semibold leading-snug ${tc.textPrimary}`}>
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            className="text-left hover:underline"
                          >
                            {product.name}
                          </button>
                        </h3>
                        <div className={`text-xs font-mono ${tc.textMuted}`}>
                          SKU: {product.sku}
                        </div>
                      </div>

                      <div className={`space-y-3 pt-3 border-t ${tc.divider}`}>
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className={`text-lg font-bold font-mono tabular-nums ${tc.textPrimary}`}>
                              {formatCurrencyValue(
                                product.effectiveSellingPrice,
                                displayCurrency,
                                exchangeRate,
                                settings.khrRounding
                              )}
                            </span>
                            {hasDiscount && (
                              <span className={`text-xs font-mono tabular-nums line-through ${tc.textMuted}`}>
                                {formatCurrencyValue(
                                  product.sellingPrice,
                                  displayCurrency,
                                  exchangeRate,
                                  settings.khrRounding
                                )}
                              </span>
                            )}
                          </div>
                          <span
                            className={`text-xs font-medium font-mono tabular-nums ${
                              inStock ? tc.stockOk : tc.stockOut
                            }`}
                          >
                            {inStock
                              ? t('product.inStock', { count: product.stockQuantity })
                              : t('product.outOfStock')}
                          </span>
                        </div>

                        {(sfConfig.showAddToCartButton || sfConfig.showSpecsButton) && (
                          <div className="flex items-center gap-2">
                            {sfConfig.showAddToCartButton && (
                              <button
                                type="button"
                                disabled={!inStock}
                                onClick={() => addToCart(product, 1)}
                                className={`flex-1 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-45 transition-colors whitespace-nowrap ${tc.primaryBtn}`}
                              >
                                {inStock ? t('product.addToCart') : t('product.outOfStockBtn')}
                              </button>
                            )}
                            {sfConfig.showSpecsButton && (
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(product)}
                                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${tc.secondaryBtn}`}
                              >
                                {t('product.specs')}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 4: Order Tracking & Direct Store Contact */}
        <section id="track-order" className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
          <div className={`border rounded-xl p-5 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 ${tc.surfaceBg}`}>
            {sfConfig.showTrackOrder && (
              <div className="lg:col-span-7 space-y-4 min-w-0">
                <h2 className={`text-xl font-bold ${tc.textPrimary}`}>{t('track.title')}</h2>
                <p className={`text-sm ${tc.textSecondary}`}>
                  {t('track.desc', { code: 'ORD-2026-4081' })}
                </p>
                <form onSubmit={handleTrackOrder} className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={trackInput}
                    onChange={(e) => setTrackInput(e.target.value)}
                    placeholder={t('track.placeholder')}
                    aria-label={t('track.placeholder')}
                    className={`w-full min-w-0 flex-1 px-3.5 py-2.5 text-sm font-mono border rounded-lg focus:outline-none focus:ring-2 ${tc.input}`}
                  />
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className={`px-5 py-2.5 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 ${tc.primaryBtn}`}
                  >
                    {trackingLoading ? t('track.checking') : t('track.checkStatus')}
                  </button>
                </form>

                {trackError && (
                  <div className="text-xs text-red-500 font-medium">{trackError}</div>
                )}

                {trackedOrder && (
                  <div className={`p-4 rounded-lg border space-y-2 ${tc.surfaceMutedBg}`}>
                    <div className="flex items-center justify-between text-sm">
                      <span className={`font-mono font-bold ${tc.textPrimary}`}>
                        {trackedOrder.orderNumber}
                      </span>
                      <span className={`font-semibold ${tc.textPrimary}`}>
                        {t('track.status', { status: translateOrderStatus(language, trackedOrder.status) })}
                      </span>
                    </div>
                    <div className={`text-xs ${tc.textSecondary}`}>
                      {t('track.customerTotal', { name: trackedOrder.customerName })}{' '}
                      <span className="font-mono">
                        ${Number(trackedOrder.totalAmount).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div
              className={
                sfConfig.showTrackOrder
                  ? `lg:col-span-5 lg:border-l lg:pl-8 space-y-4 ${tc.border}`
                  : 'lg:col-span-12 space-y-4'
              }
            >
              <h2 className={`text-xl font-bold ${tc.textPrimary}`}>{t('desk.title')}</h2>
              <p className={`text-sm ${tc.textSecondary}`}>
                {t('desk.desc')}
              </p>
              <div className="space-y-2.5 text-sm">
                <a
                  href={`https://t.me/${settings.telegramUsername.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${tc.surfaceMutedBg}`}
                >
                  <MessageCircle className="w-5 h-5 text-blue-500 shrink-0" />
                  <div>
                    <div className={`font-semibold ${tc.textPrimary}`}>
                      Telegram @{settings.telegramUsername.replace(/^@/, '')}
                    </div>
                    <div className={`text-xs ${tc.textMuted}`}>{t('desk.telegramHint')}</div>
                  </div>
                </a>
                <a
                  href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                  className={`flex items-center gap-3 p-3 rounded-lg border transition-colors ${tc.surfaceMutedBg}`}
                >
                  <Phone className={`w-5 h-5 shrink-0 ${tc.textSecondary}`} />
                  <div>
                    <div className={`font-semibold font-mono ${tc.textPrimary}`}>
                      {settings.contactPhone}
                    </div>
                    <div className={`text-xs ${tc.textMuted}`}>{settings.storeAddress}</div>
                  </div>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className={`border-t py-8 ${tc.footerBg}`}>
        <div className={`max-w-[1280px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${tc.textMuted}`}>
          <div>
            {t('footer.rights', {
              year: new Date().getFullYear(),
              storeName: settings.storeName,
              rate: exchangeRate.toLocaleString(),
            })}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#catalog" className={tc.navLink}>
              {t('footer.catalog')}
            </a>
            <a href="#track-order" className={tc.navLink}>
              {t('footer.orderTracking')}
            </a>
            {isStaff ? (
              <button type="button" onClick={onNavigateAdmin} className={tc.navLink}>
                {t('nav.adminPortal')}
              </button>
            ) : !profile ? (
              <button type="button" onClick={() => openLoginPrompt()} className={tc.navLink}>
                {t('nav.login')}
              </button>
            ) : (
              <button type="button" onClick={() => logout()} className={tc.navLink}>
                {t('nav.logout')}
              </button>
            )}
          </div>
        </div>
      </footer>

      <ProductDetailModal
        product={selectedProduct}
        currency={displayCurrency}
        exchangeRate={exchangeRate}
        khrRounding={settings.khrRounding}
        settings={settings}
        showAddToCartButton={sfConfig.showAddToCartButton}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
      />

      <CartCheckoutDrawer
        open={cartOpen}
        items={cart}
        currency={displayCurrency}
        exchangeRate={exchangeRate}
        khrRounding={settings.khrRounding}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={() => setCart([])}
        onRequireLogin={openLoginPrompt}
      />

      <CustomerLoginModal
        open={loginModalOpen}
        reasonMessage={loginReason}
        onClose={() => {
          setLoginModalOpen(false);
          setPendingCartAdd(null);
        }}
        onAuthenticated={handleAuthenticatedSuccess}
      />

      <BuildCompatibilityModal open={compatOpen} onClose={() => setCompatOpen(false)} />
    </div>
  );
}
