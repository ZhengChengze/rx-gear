import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Coins,
  Gamepad2,
  Globe,
  Keyboard,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Phone,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  User,
  X,
} from 'lucide-react';
import { HardwareImage } from '../../components/HardwareImage';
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
import { AppRoute, routeToPath } from '../../shared/routing';
import {
  RX_GEAR_DEFAULT_INFO,
  mergeStorefrontConfig,
  resolveEffectiveHeroImage,
  resolveShopMode,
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
  route: Exclude<AppRoute, 'admin'>;
  onNavigateRoute: (route: AppRoute) => void;
  onNavigateAdmin: () => void;
}

type CollectionTab = 'all' | 'featured' | 'latest' | 'best-selling' | 'offers';
type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'popularity';

const CURRENCY_STORAGE_KEY = 'rx-gear-currency';

function readSavedCurrency(): CurrencyCode | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (val === 'USD' || val === 'KHR') return val;
  } catch {
    // ignore storage errors
  }
  return null;
}

export function StorefrontApp({
  route,
  onNavigateRoute,
  onNavigateAdmin,
}: StorefrontAppProps) {
  const { profile, isStaff, logout, settings: authSettings } = useAdminAuth();
  const { theme: userTheme, isDark, setTheme, language, setLanguage, t } = usePreferences();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [settings, setSettings] = useState<StoreSettingsData>(() =>
    authSettings || {
      ...RX_GEAR_DEFAULT_INFO,
      storefrontConfig: mergeStorefrontConfig(null),
    }
  );
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [displayCurrency, setDisplayCurrencyState] = useState<CurrencyCode>(
    () => readSavedCurrency() || 'USD'
  );
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);

  // Catalog Filters & search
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

  const setDisplayCurrency = useCallback((code: CurrencyCode) => {
    setDisplayCurrencyState(code);
    try {
      window.localStorage.setItem(CURRENCY_STORAGE_KEY, code);
    } catch {
      // ignore storage errors
    }
  }, []);

  const loadBootstrap = useCallback(async (preserveCurrencyChoice = false) => {
    try {
      const res = await fetch(apiUrl('/api/storefront/bootstrap'));
      const data = await readJsonSafe<any>(res);
      if (!data) throw new Error(nonJsonApiError('/api/storefront/bootstrap', res.status));
      if (!res.ok) throw new Error(data.error || 'Failed to load storefront catalog.');
      setSettings(data.settings);
      setExchangeRate(data.exchangeRate || 4100);
      if (!preserveCurrencyChoice && !readSavedCurrency() && data.settings?.storefrontCurrency) {
        setDisplayCurrencyState(data.settings.storefrontCurrency);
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

  const handleRealtimeEvent = useCallback(() => {
    loadBootstrap(true);
  }, [loadBootstrap]);
  useRealtimeSync(handleRealtimeEvent);

  const navigate = (target: AppRoute) => {
    setMobileNavOpen(false);
    onNavigateRoute(target);
  };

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

  const homeShowcaseProducts = useMemo(() => {
    const sorted = [...products].sort((a, b) => {
      if (Boolean(a.isFeatured) !== Boolean(b.isFeatured)) return a.isFeatured ? -1 : 1;
      const aIn = a.stockQuantity > 0 ? 1 : 0;
      const bIn = b.stockQuantity > 0 ? 1 : 0;
      if (aIn !== bIn) return bIn - aIn;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return sorted.slice(0, 6);
  }, [products]);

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
  const shopMode = useMemo(() => resolveShopMode(sfConfig.shopMode), [sfConfig.shopMode]);
  const isAccountShop = shopMode.id === 'account-shop';

  const theme = useMemo(() => {
    const adminTheme = resolveStorefrontTheme(sfConfig.themeId);
    if (isDark) {
      return adminTheme.isDark ? adminTheme : resolveStorefrontTheme('obsidian-dark');
    }
    return adminTheme.isDark ? resolveStorefrontTheme('clean-light') : adminTheme;
  }, [sfConfig.themeId, isDark]);
  const tc = theme.classes;

  // Shop-mode primary accent classes layered cleanly over light/dark surfaces
  const primaryBtnCls = isAccountShop
    ? isDark
      ? shopMode.primaryBtnDark
      : shopMode.primaryBtnLight
    : tc.primaryBtn;
  const activeTabCls = isAccountShop
    ? isDark
      ? shopMode.activeTabDark
      : shopMode.activeTabLight
    : tc.activeTab;
  const activeChipCls = isAccountShop
    ? isDark
      ? 'bg-indigo-500 text-white border-indigo-500'
      : 'bg-indigo-600 text-white border-indigo-600'
    : tc.chipActive;
  const accentTextCls = isAccountShop
    ? isDark
      ? shopMode.accentDark
      : shopMode.accentLight
    : tc.accentText;

  // Welcome copy follows active shop mode in English & Khmer (while honoring custom admin text when edited)
  const heroImageUrl = resolveEffectiveHeroImage(sfConfig);
  const modeKey = isAccountShop ? 'account' : 'accessories';
  const defaultWelcomeEyebrow = t(`shop.${modeKey}.eyebrow` as const);
  const defaultWelcomeTitle = t(`shop.${modeKey}.title` as const);
  const defaultWelcomeSubtitle = t(`shop.${modeKey}.subtitle` as const);

  const isBuiltinHeroText = (val: string, field: 'eyebrow' | 'title' | 'subtitle') => {
    const trimmed = val.trim();
    if (!trimmed) return true;
    const builtins = [
      'Phnom Penh Workstation & Component Supply',
      'Precision PC hardware, live showroom stock.',
      'Precision Workstations, Flagship GPUs & Custom Peripherals',
      'Curated Desk & Gaming Peripherals',
      'Tactile gear built for focus and play.',
      'Mechanical keyboards, wireless gaming mice, stitched mousepads, and audio essentials ready to ship.',
      'Instant Digital Accounts & Top-Ups',
      'Game credits, keys & accounts delivered fast.',
      'Valorant, MLBB, Free Fire, Steam balance, gift cards, and verified antivirus & software licenses.',
    ];
    return builtins.includes(trimmed) || (field === 'subtitle' && trimmed === settings.tagline);
  };

  const welcomeEyebrow = isBuiltinHeroText(sfConfig.heroEyebrow, 'eyebrow')
    ? defaultWelcomeEyebrow
    : translateDefaultCopy(language, sfConfig.heroEyebrow);
  const welcomeTitle = isBuiltinHeroText(sfConfig.heroTitle, 'title')
    ? defaultWelcomeTitle
    : translateDefaultCopy(language, sfConfig.heroTitle);
  const welcomeSubtitle = isBuiltinHeroText(sfConfig.heroSubtitle, 'subtitle')
    ? defaultWelcomeSubtitle
    : translateDefaultCopy(language, sfConfig.heroSubtitle);

  const navLinks: Array<{ route: Exclude<AppRoute, 'admin'>; label: string }> = [
    { route: 'home', label: t('nav.home') },
    { route: 'catalog', label: t('nav.catalog') },
    { route: 'track-order', label: t('nav.trackOrder') },
    { route: 'options', label: t('nav.options') },
  ];

  const renderProductCard = (product: ProductItem) => {
    const inStock = product.stockQuantity > 0;
    const hasDiscount =
      product.discountPrice !== null &&
      product.discountPrice > 0 &&
      product.discountPrice < product.sellingPrice;

    return (
      <article
        key={product.id}
        className={`group border rounded-xl overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
          isAccountShop
            ? isDark
              ? 'bg-[#101627] border-slate-800 hover:border-indigo-500/60'
              : 'bg-white border-slate-200 hover:border-indigo-300'
            : tc.cardBg
        }`}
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
            <div className={`flex flex-wrap items-center gap-1.5 text-xs ${tc.textMuted}`}>
              <span className="uppercase tracking-wider font-medium">{product.brandName}</span>
              <span aria-hidden="true">·</span>
              <span>{translateCategory(language, product.categorySlug, product.categoryName)}</span>
              {!isAccountShop && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{translateCondition(language, product.condition)}</span>
                </>
              )}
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
            <div className={`text-xs font-mono ${tc.textMuted}`}>SKU: {product.sku}</div>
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
                    className={`flex-1 px-4 py-2 text-xs font-semibold rounded-lg disabled:opacity-45 transition-colors whitespace-nowrap ${primaryBtnCls}`}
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
  };

  if (loading && !authSettings) {
    return (
      <div className="min-h-screen bg-[#F8F9FA] dark:bg-[#090D16] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        {t('common.loading', { name: settings.storeName })}
      </div>
    );
  }

  return (
    <div
      data-theme={theme.id}
      data-shop-mode={shopMode.id}
      className={`min-h-screen flex flex-col ${
        isAccountShop && isDark ? 'bg-[#080B14] text-slate-100' : tc.pageBg
      }`}
    >
      {/* Clean Minimal Top Bar */}
      <header
        className={`sticky top-0 z-30 backdrop-blur-sm border-b ${
          isAccountShop && isDark ? 'bg-[#0B1020]/95 border-slate-800' : tc.headerBg
        }`}
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a
            href={routeToPath('home')}
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
            }}
            className={`inline-flex items-center gap-2 text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 font-display ${tc.textPrimary}`}
          >
            <span>{settings.storeName}</span>
            {isAccountShop && (
              <Gamepad2 className={`w-4 h-4 shrink-0 ${accentTextCls}`} aria-hidden="true" />
            )}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Primary">
            {navLinks.map((item) => {
              const active = route === item.route;
              return (
                <a
                  key={item.route}
                  href={routeToPath(item.route)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.route);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
                    active
                      ? `font-semibold border-b-2 ${
                          isAccountShop
                            ? isDark
                              ? 'text-cyan-300 border-cyan-300'
                              : 'text-indigo-700 border-indigo-600'
                            : isDark
                            ? 'text-white border-white'
                            : 'text-slate-900 border-slate-900'
                        }`
                      : tc.navLink
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            {isStaff && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className={`transition-colors whitespace-nowrap shrink-0 font-semibold ${accentTextCls} hover:underline`}
              >
                {t('nav.adminPortal')}
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={t('nav.cart', { count: totalCartUnits })}
              className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${primaryBtnCls}`}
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
              className={`md:hidden p-2 rounded-lg transition-colors ${tc.secondaryBtn}`}
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className={`md:hidden border-t px-4 py-3 flex flex-col gap-1.5 text-sm font-medium ${tc.surfaceBg}`}
          >
            {navLinks.map((item) => {
              const active = route === item.route;
              return (
                <a
                  key={`mob-${item.route}`}
                  href={routeToPath(item.route)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.route);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`py-2 px-2 rounded-lg text-left ${
                    active
                      ? isDark
                        ? 'bg-slate-800 text-white font-semibold'
                        : 'bg-slate-100 text-slate-900 font-semibold'
                      : tc.navLink
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
            {isStaff && (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onNavigateAdmin();
                }}
                className={`py-2 px-2 text-left font-semibold ${accentTextCls}`}
              >
                {t('nav.adminPortal')}
              </button>
            )}
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* ================= PAGE 1: HOME (Welcome + Product Only) ================= */}
        {route === 'home' && (
          <>
            {/* Welcome Section */}
            <section
              className={`border-b ${
                isAccountShop
                  ? isDark
                    ? 'bg-gradient-to-br from-[#0B1020] via-[#0F1530] to-[#0B1324] border-slate-800'
                    : 'bg-gradient-to-br from-white via-indigo-50/40 to-cyan-50/30 border-slate-200'
                  : tc.heroBg
              }`}
            >
              <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                  <div className={`inline-flex items-center gap-2 text-xs font-semibold tracking-wide ${accentTextCls}`}>
                    {isAccountShop ? (
                      <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Keyboard className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{welcomeEyebrow}</span>
                  </div>
                  <h1
                    className={`font-bold tracking-tight ${
                      language === 'km'
                        ? 'text-[1.65rem] sm:text-[2.15rem] lg:text-[2.5rem] leading-[1.42]'
                        : 'text-3xl sm:text-4xl lg:text-5xl leading-[1.1] text-balance'
                    } ${tc.textPrimary}`}
                  >
                    {welcomeTitle}
                  </h1>
                  <p className={`text-base max-w-xl leading-relaxed ${tc.textSecondary}`}>
                    {welcomeSubtitle}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate('catalog')}
                      className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${primaryBtnCls}`}
                    >
                      <span>{t('home.exploreCatalog')}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('track-order')}
                      className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${tc.secondaryBtn}`}
                    >
                      <span>{t('nav.trackOrder')}</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div
                    className={`aspect-[16/10] w-full rounded-xl overflow-hidden border bg-slate-900 ${
                      isAccountShop
                        ? isDark
                          ? 'border-indigo-500/30 shadow-lg shadow-indigo-950/50'
                          : 'border-indigo-200 shadow-md shadow-indigo-100'
                        : tc.border
                    }`}
                  >
                    <HardwareImage
                      src={heroImageUrl}
                      alt={welcomeTitle}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Clean Product Showcase Section */}
            <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className={`text-2xl font-bold tracking-tight ${tc.textPrimary}`}>
                    {t(`shop.${modeKey}.productsHeading` as const)}
                  </h2>
                  <p className={`text-sm mt-1 ${tc.textMuted}`}>
                    {t(`shop.${modeKey}.productsSubtitle` as const)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('catalog')}
                  className={`inline-flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap shrink-0 hover:underline underline-offset-4 ${accentTextCls}`}
                >
                  <span>
                    {products.length > 0
                      ? t('home.viewAllCount', { count: products.length })
                      : t('home.viewAllCatalog')}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {errorMsg && (
                <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
                  {errorMsg}
                </div>
              )}

              {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 3 }).map((_, i) => (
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
              ) : homeShowcaseProducts.length === 0 ? (
                <div className={`border rounded-xl p-12 text-center space-y-2 ${tc.surfaceBg}`}>
                  <p className={`text-base font-semibold ${tc.textPrimary}`}>
                    {t('catalog.emptyTitle')}
                  </p>
                  <p className={`text-sm max-w-md mx-auto ${tc.textMuted}`}>
                    {t(`shop.${modeKey}.emptyDesc` as const, { storeName: settings.storeName })}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {homeShowcaseProducts.map(renderProductCard)}
                </div>
              )}
            </section>
          </>
        )}

        {/* ================= PAGE 2: CATALOG (Full Search, Categories, Filters) ================= */}
        {route === 'catalog' && (
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${tc.textPrimary}`}>
                  {t(`shop.${modeKey}.catalogTitle` as const)}
                </h1>
                <p className={`text-sm mt-1 ${tc.textSecondary}`}>
                  {t(`shop.${modeKey}.catalogSubtitle` as const)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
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
                      className={`px-2.5 py-1 text-xs font-mono font-semibold rounded-md transition-colors ${
                        displayCurrency === code ? activeTabCls : tc.inactiveTab
                      }`}
                    >
                      {code === 'USD' ? 'USD' : 'KHR'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Admin-Managed Promotional Banners */}
            {sfConfig.promoBanners.length > 0 && (
              <div
                className={`grid gap-6 ${
                  sfConfig.promoBanners.length === 1 ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'
                }`}
              >
                {sfConfig.promoBanners.map((banner) => (
                  <div
                    key={banner.id}
                    className={`relative rounded-xl overflow-hidden border ${tc.border} bg-slate-900 min-h-[200px] flex items-end`}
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
                        onClick={() => setSelectedCategory(banner.categorySlug || 'all')}
                        className="px-4 py-2 bg-white text-slate-900 text-xs font-semibold rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        {banner.ctaLabel}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Category Directory Strip */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className={`text-sm font-bold ${tc.textPrimary}`}>{t('categories.heading')}</h2>
                <span className={`text-xs font-mono ${tc.textMuted}`}>
                  {t('categories.count', { count: categories.length })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                    selectedCategory === 'all' ? activeChipCls : tc.chipInactive
                  }`}
                >
                  {t('categories.all')}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                      selectedCategory === cat.slug ? activeChipCls : tc.chipInactive
                    }`}
                  >
                    {translateCategory(language, cat.slug, cat.name)}
                  </button>
                ))}
              </div>
            </section>

            {/* Filter & Search Toolbar */}
            <div className={`border rounded-xl p-4 sm:p-5 space-y-4 ${tc.surfaceBg}`}>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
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
                        activeTab === tabKey ? activeTabCls : tc.inactiveTab
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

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
              <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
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
                  {t(`shop.${modeKey}.emptyDesc` as const, { storeName: settings.storeName })}
                </p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className={`border rounded-xl p-12 text-center ${tc.surfaceBg}`}>
                <p className={`text-base font-semibold ${tc.textPrimary}`}>
                  {t('catalog.noMatchTitle')}
                </p>
                <p className={`text-sm mt-1 ${tc.textMuted}`}>{t('catalog.noMatchDesc')}</p>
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
                  className={`mt-4 px-4 py-2 text-xs font-semibold rounded-lg ${primaryBtnCls}`}
                >
                  {t('filter.reset')}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProducts.map(renderProductCard)}
              </div>
            )}
          </div>
        )}

        {/* ================= PAGE 3: TRACK ORDER ================= */}
        {route === 'track-order' && (
          <div className="max-w-[900px] mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-8">
            <div className="space-y-2">
              <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${tc.textPrimary}`}>
                {t('track.title')}
              </h1>
              <p className={`text-sm ${tc.textSecondary}`}>
                {t('track.desc', { code: 'ORD-2026-4081' })}
              </p>
            </div>

            <div className={`border rounded-xl p-6 sm:p-8 space-y-5 ${tc.surfaceBg}`}>
              <form onSubmit={handleTrackOrder} className="flex flex-col sm:flex-row gap-3">
                <input
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder={t('track.placeholder')}
                  aria-label={t('track.placeholder')}
                  className={`w-full min-w-0 flex-1 px-4 py-3 text-sm font-mono border rounded-lg focus:outline-none focus:ring-2 ${tc.input}`}
                />
                <button
                  type="submit"
                  disabled={trackingLoading}
                  className={`px-6 py-3 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 ${primaryBtnCls}`}
                >
                  {trackingLoading ? t('track.checking') : t('track.checkStatus')}
                </button>
              </form>

              {trackError && (
                <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 font-medium">
                  {trackError}
                </div>
              )}

              {trackedOrder && (
                <div className={`p-5 rounded-xl border space-y-2.5 ${tc.surfaceMutedBg}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className={`font-mono font-bold ${tc.textPrimary}`}>
                      {trackedOrder.orderNumber}
                    </span>
                    <span className={`font-semibold ${accentTextCls}`}>
                      {t('track.status', {
                        status: translateOrderStatus(language, trackedOrder.status),
                      })}
                    </span>
                  </div>
                  <div className={`text-xs ${tc.textSecondary}`}>
                    {t('track.customerTotal', { name: trackedOrder.customerName })}{' '}
                    <span className="font-mono font-semibold">
                      {formatCurrencyValue(
                        Number(trackedOrder.totalAmount),
                        displayCurrency,
                        exchangeRate,
                        settings.khrRounding
                      )}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className={`border rounded-xl p-6 sm:p-8 space-y-4 ${tc.surfaceBg}`}>
              <h2 className={`text-lg font-bold ${tc.textPrimary}`}>{t('desk.title')}</h2>
              <p className={`text-sm ${tc.textSecondary}`}>{t('desk.desc')}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <a
                  href={`https://t.me/${settings.telegramUsername.replace(/^@/, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center gap-3 p-4 rounded-lg border transition-colors ${tc.surfaceMutedBg}`}
                >
                  <MessageCircle className="w-5 h-5 text-blue-500 shrink-0" />
                  <div className="min-w-0">
                    <div className={`font-semibold truncate ${tc.textPrimary}`}>
                      Telegram @{settings.telegramUsername.replace(/^@/, '')}
                    </div>
                    <div className={`text-xs ${tc.textMuted}`}>{t('desk.telegramHint')}</div>
                  </div>
                </a>
                <a
                  href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                  className={`flex items-center gap-3 p-4 rounded-lg border transition-colors ${tc.surfaceMutedBg}`}
                >
                  <Phone className={`w-5 h-5 shrink-0 ${tc.textSecondary}`} />
                  <div className="min-w-0">
                    <div className={`font-semibold font-mono ${tc.textPrimary}`}>
                      {settings.contactPhone}
                    </div>
                    <div className={`text-xs truncate ${tc.textMuted}`}>{settings.storeAddress}</div>
                  </div>
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ================= PAGE 4: OPTIONS (All Preferences & Settings) ================= */}
        {route === 'options' && (
          <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-8">
            <div className="space-y-2">
              <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${tc.textPrimary}`}>
                {t('options.title')}
              </h1>
              <p className={`text-sm ${tc.textSecondary}`}>{t('options.subtitle')}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Theme Option */}
              <div className={`border rounded-xl p-6 space-y-4 ${tc.surfaceBg}`}>
                <div>
                  <h2 className={`text-base font-bold ${tc.textPrimary}`}>
                    {t('options.appearanceTitle')}
                  </h2>
                  <p className={`text-xs mt-1 ${tc.textMuted}`}>{t('options.appearanceDesc')}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    data-testid="options-theme-light"
                    aria-pressed={userTheme === 'light'}
                    onClick={() => setTheme('light')}
                    className={`p-3.5 rounded-xl border text-left space-y-2 transition-colors ${
                      userTheme === 'light'
                        ? isAccountShop
                          ? 'border-indigo-600 ring-2 ring-indigo-600/20 bg-indigo-50/40 dark:bg-indigo-950/20'
                          : 'border-slate-900 ring-2 ring-slate-900/15 bg-slate-50 dark:bg-slate-800/50'
                        : `${tc.border} hover:border-slate-400`
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Sun className="w-4 h-4 text-amber-500" />
                      {userTheme === 'light' && <Check className={`w-4 h-4 ${accentTextCls}`} />}
                    </div>
                    <div>
                      <div className={`text-xs font-bold ${tc.textPrimary}`}>
                        {t('options.themeLight')}
                      </div>
                      <div className={`text-[11px] mt-0.5 leading-snug ${tc.textMuted}`}>
                        {t('options.themeLightDesc')}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="options-theme-dark"
                    aria-pressed={userTheme === 'dark'}
                    onClick={() => setTheme('dark')}
                    className={`p-3.5 rounded-xl border text-left space-y-2 transition-colors ${
                      userTheme === 'dark'
                        ? isAccountShop
                          ? 'border-cyan-400 ring-2 ring-cyan-400/20 bg-indigo-950/40'
                          : 'border-slate-100 ring-2 ring-slate-100/20 bg-slate-800/80'
                        : `${tc.border} hover:border-slate-400`
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Moon className={`w-4 h-4 ${isDark ? 'text-cyan-300' : 'text-slate-700'}`} />
                      {userTheme === 'dark' && <Check className={`w-4 h-4 ${accentTextCls}`} />}
                    </div>
                    <div>
                      <div className={`text-xs font-bold ${tc.textPrimary}`}>
                        {t('options.themeDark')}
                      </div>
                      <div className={`text-[11px] mt-0.5 leading-snug ${tc.textMuted}`}>
                        {t('options.themeDarkDesc')}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Language Option */}
              <div className={`border rounded-xl p-6 space-y-4 ${tc.surfaceBg}`}>
                <div>
                  <h2 className={`text-base font-bold ${tc.textPrimary}`}>
                    {t('options.languageTitle')}
                  </h2>
                  <p className={`text-xs mt-1 ${tc.textMuted}`}>{t('options.languageDesc')}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ['en', 'English (EN)', t('options.langEnDesc')],
                      ['km', 'ភាសាខ្មែរ (KM)', t('options.langKmDesc')],
                    ] as const
                  ).map(([code, label, desc]) => {
                    const active = language === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        data-testid={`options-lang-${code}`}
                        aria-pressed={active}
                        onClick={() => setLanguage(code)}
                        className={`p-3.5 rounded-xl border text-left space-y-2 transition-colors ${
                          active
                            ? isAccountShop
                              ? isDark
                                ? 'border-cyan-400 ring-2 ring-cyan-400/20 bg-indigo-950/40'
                                : 'border-indigo-600 ring-2 ring-indigo-600/20 bg-indigo-50/40'
                              : isDark
                              ? 'border-slate-100 ring-2 ring-slate-100/20 bg-slate-800/80'
                              : 'border-slate-900 ring-2 ring-slate-900/15 bg-slate-50'
                            : `${tc.border} hover:border-slate-400`
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Globe className={`w-4 h-4 ${active ? accentTextCls : tc.textMuted}`} />
                          {active && <Check className={`w-4 h-4 ${accentTextCls}`} />}
                        </div>
                        <div>
                          <div className={`text-xs font-bold ${tc.textPrimary}`}>{label}</div>
                          <div className={`text-[11px] mt-0.5 leading-snug ${tc.textMuted}`}>
                            {desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Currency Option */}
              <div className={`border rounded-xl p-6 space-y-4 ${tc.surfaceBg}`}>
                <div>
                  <h2 className={`text-base font-bold ${tc.textPrimary}`}>
                    {t('options.currencyTitle')}
                  </h2>
                  <p className={`text-xs mt-1 ${tc.textMuted}`}>
                    {t('options.currencyDesc', { rate: exchangeRate.toLocaleString() })}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ['USD', 'USD ($)', 'US Dollar'],
                      ['KHR', 'KHR (៛)', 'Khmer Riel'],
                    ] as const
                  ).map(([code, label, desc]) => {
                    const active = displayCurrency === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDisplayCurrency(code)}
                        className={`p-3.5 rounded-xl border text-left space-y-2 transition-colors ${
                          active
                            ? isAccountShop
                              ? isDark
                                ? 'border-cyan-400 ring-2 ring-cyan-400/20 bg-indigo-950/40'
                                : 'border-indigo-600 ring-2 ring-indigo-600/20 bg-indigo-50/40'
                              : isDark
                              ? 'border-slate-100 ring-2 ring-slate-100/20 bg-slate-800/80'
                              : 'border-slate-900 ring-2 ring-slate-900/15 bg-slate-50'
                            : `${tc.border} hover:border-slate-400`
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Coins className={`w-4 h-4 ${active ? accentTextCls : tc.textMuted}`} />
                          {active && <Check className={`w-4 h-4 ${accentTextCls}`} />}
                        </div>
                        <div>
                          <div className={`text-xs font-bold font-mono ${tc.textPrimary}`}>
                            {label}
                          </div>
                          <div className={`text-[11px] mt-0.5 ${tc.textMuted}`}>{desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Account & Session Option */}
              <div className={`border rounded-xl p-6 space-y-4 flex flex-col justify-between ${tc.surfaceBg}`}>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <User className={`w-4 h-4 ${accentTextCls}`} />
                    <h2 className={`text-base font-bold ${tc.textPrimary}`}>
                      {t('options.accountTitle')}
                    </h2>
                  </div>
                  <p className={`text-xs leading-relaxed ${tc.textSecondary}`}>
                    {profile
                      ? t('options.signedInAs', { name: profile.fullName, email: profile.email })
                      : t('options.notSignedIn')}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {!profile ? (
                    <button
                      type="button"
                      onClick={() => openLoginPrompt()}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg ${primaryBtnCls}`}
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{t('nav.loginOrCreate')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => logout()}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg ${tc.secondaryBtn}`}
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>{t('nav.logout')}</span>
                    </button>
                  )}
                  {isStaff && (
                    <button
                      type="button"
                      onClick={onNavigateAdmin}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg ${tc.secondaryBtn}`}
                    >
                      <span>{t('nav.adminPortal')}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Active Store Style Card */}
            <div className={`border rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${tc.surfaceBg}`}>
              <div className="flex items-start gap-3.5">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${tc.surfaceMutedBg} border`}>
                  {isAccountShop ? (
                    <Gamepad2 className={`w-5 h-5 ${accentTextCls}`} />
                  ) : (
                    <Keyboard className={`w-5 h-5 ${accentTextCls}`} />
                  )}
                </div>
                <div>
                  <div className={`text-xs font-medium ${tc.textMuted}`}>
                    {t('options.shopModeTitle')}
                  </div>
                  <div className={`text-base font-bold mt-0.5 ${tc.textPrimary}`}>
                    {t(`shop.${modeKey}.name` as const)}
                  </div>
                  <p className={`text-xs mt-1 ${tc.textSecondary}`}>
                    {isStaff ? t('options.shopModeStaffHint') : t('options.shopModeGuestHint')}
                  </p>
                </div>
              </div>
              {isStaff && (
                <button
                  type="button"
                  onClick={onNavigateAdmin}
                  className={`px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 ${primaryBtnCls}`}
                >
                  {t('options.manageInAdmin')}
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Clean End Bar (Footer) */}
      <footer
        className={`border-t py-7 ${
          isAccountShop && isDark ? 'bg-[#0B1020] border-slate-800' : tc.footerBg
        }`}
      >
        <div
          className={`max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${tc.textMuted}`}
        >
          <div>
            {t('footer.rights', {
              year: new Date().getFullYear(),
              storeName: settings.storeName,
              rate: exchangeRate.toLocaleString(),
            })}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            {navLinks.map((item) => (
              <a
                key={`ftr-${item.route}`}
                href={routeToPath(item.route)}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.route);
                }}
                className={tc.navLink}
              >
                {item.label}
              </a>
            ))}
            {isStaff && (
              <button type="button" onClick={onNavigateAdmin} className={tc.navLink}>
                {t('nav.adminPortal')}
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
