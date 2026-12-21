export type StorefrontThemeId =
  | 'clean-light'
  | 'obsidian-dark'
  | 'titanium-steel'
  | 'ember-forge'
  | 'cobalt-precision';

export type StoreShopMode = 'accessories-shop' | 'account-shop';

export interface StoreShopModeSpec {
  id: StoreShopMode;
  name: string;
  tagline: string;
  description: string;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  defaultHeroImageUrl: string;
  featuredCategories: string[];
  recommendedThemeId: StorefrontThemeId;
  accentLight: string;
  accentDark: string;
  primaryBtnLight: string;
  primaryBtnDark: string;
  activeTabLight: string;
  activeTabDark: string;
}

export const STORE_SHOP_MODES: Record<StoreShopMode, StoreShopModeSpec> = {
  'accessories-shop': {
    id: 'accessories-shop',
    name: 'Accessories Shop',
    tagline: 'Mechanical keyboards, ultra-light mice, desk mats & audio gear.',
    description: 'Focus on physical gaming & desk accessories like keyboards, mice, mousepads, headsets, and cables.',
    heroEyebrow: 'Curated Desk & Gaming Peripherals',
    heroTitle: 'Tactile gear built for focus and play.',
    heroSubtitle: 'Mechanical keyboards, wireless gaming mice, stitched mousepads, and audio essentials ready to ship.',
    defaultHeroImageUrl: '/src/assets/images/hero_accessories_shop_1797816001806.jpg',
    featuredCategories: ['Keyboard', 'Mouse', 'Mousepad', 'Headset', 'Cables'],
    recommendedThemeId: 'clean-light',
    accentLight: 'text-slate-900',
    accentDark: 'text-slate-100',
    primaryBtnLight: 'bg-slate-900 text-white hover:bg-slate-800',
    primaryBtnDark: 'bg-slate-50 text-slate-950 hover:bg-slate-200',
    activeTabLight: 'bg-white text-slate-900 shadow-xs',
    activeTabDark: 'bg-slate-50 text-slate-950 shadow-xs',
  },
  'account-shop': {
    id: 'account-shop',
    name: 'Account Shop',
    tagline: 'Game top-ups, software licenses, gift cards & Steam balance.',
    description: 'Focus on digital accounts & credits like Valorant, MLBB, Free Fire, Steam balance, gift cards, and antivirus keys.',
    heroEyebrow: 'Instant Digital Accounts & Top-Ups',
    heroTitle: 'Game credits, keys & accounts delivered fast.',
    heroSubtitle: 'Valorant, MLBB, Free Fire, Steam balance, gift cards, and verified antivirus & software licenses.',
    defaultHeroImageUrl: '/src/assets/images/hero_account_shop_1797816004727.jpg',
    featuredCategories: ['Valorant', 'MLBB', 'Free Fire', 'Steam Balance', 'Antivirus', 'Gift Cards'],
    recommendedThemeId: 'obsidian-dark',
    accentLight: 'text-indigo-700',
    accentDark: 'text-cyan-300',
    primaryBtnLight: 'bg-indigo-600 text-white hover:bg-indigo-700',
    primaryBtnDark: 'bg-indigo-500 text-white hover:bg-indigo-400',
    activeTabLight: 'bg-indigo-600 text-white shadow-xs',
    activeTabDark: 'bg-indigo-500 text-white shadow-xs',
  },
};

export const BUILT_IN_HERO_URLS = new Set<string>([
  '/src/assets/images/hero_pc_hardware_1794829216467.jpg',
  '/src/assets/images/hero_accessories_shop_1797816001806.jpg',
  '/src/assets/images/hero_account_shop_1797816004727.jpg',
]);

export interface StorefrontThemeSpec {
  id: StorefrontThemeId;
  name: string;
  description: string;
  isDark: boolean;
  swatchBg: string;
  swatchSurface: string;
  swatchAccent: string;
  swatchText: string;
  classes: {
    pageBg: string;
    headerBg: string;
    heroBg: string;
    surfaceBg: string;
    surfaceMutedBg: string;
    cardBg: string;
    footerBg: string;
    border: string;
    divider: string;
    textPrimary: string;
    textSecondary: string;
    textMuted: string;
    primaryBtn: string;
    secondaryBtn: string;
    navLink: string;
    accentText: string;
    input: string;
    tabContainer: string;
    activeTab: string;
    inactiveTab: string;
    chipActive: string;
    chipInactive: string;
    stockOk: string;
    stockOut: string;
  };
}

export const STOREFRONT_THEMES: Record<StorefrontThemeId, StorefrontThemeSpec> = {
  'clean-light': {
    id: 'clean-light',
    name: 'Clean Light Studio',
    description: 'Crisp studio white surfaces with slate typography.',
    isDark: false,
    swatchBg: '#F8F9FA',
    swatchSurface: '#FFFFFF',
    swatchAccent: '#0F172A',
    swatchText: '#0F172A',
    classes: {
      pageBg: 'bg-[#F8F9FA] text-slate-900',
      headerBg: 'bg-white/95 border-slate-200',
      heroBg: 'bg-white border-slate-200',
      surfaceBg: 'bg-white border-slate-200',
      surfaceMutedBg: 'bg-slate-50 border-slate-200',
      cardBg: 'bg-white border-slate-200',
      footerBg: 'bg-white border-slate-200',
      border: 'border-slate-200',
      divider: 'border-slate-100',
      textPrimary: 'text-slate-900',
      textSecondary: 'text-slate-600',
      textMuted: 'text-slate-500',
      primaryBtn: 'bg-slate-900 text-white hover:bg-slate-800',
      secondaryBtn: 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
      navLink: 'text-slate-600 hover:text-slate-900',
      accentText: 'text-slate-900',
      input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-slate-900',
      tabContainer: 'bg-slate-100',
      activeTab: 'bg-white text-slate-900 shadow-xs',
      inactiveTab: 'text-slate-600 hover:text-slate-900',
      chipActive: 'bg-slate-900 text-white border-slate-900',
      chipInactive: 'bg-white text-slate-700 border-slate-200 hover:border-slate-400',
      stockOk: 'text-emerald-700',
      stockOut: 'text-red-600',
    },
  },
  'obsidian-dark': {
    id: 'obsidian-dark',
    name: 'Obsidian Dark Pro',
    description: 'Deep matte charcoal canvas engineered for flagship GPUs.',
    isDark: true,
    swatchBg: '#090D16',
    swatchSurface: '#111827',
    swatchAccent: '#F8FAFC',
    swatchText: '#F8FAFC',
    classes: {
      pageBg: 'bg-[#090D16] text-slate-100',
      headerBg: 'bg-[#0F1522]/95 border-slate-800',
      heroBg: 'bg-[#0F1522] border-slate-800',
      surfaceBg: 'bg-[#111827] border-slate-800',
      surfaceMutedBg: 'bg-[#182132] border-slate-700',
      cardBg: 'bg-[#111827] border-slate-800',
      footerBg: 'bg-[#0F1522] border-slate-800',
      border: 'border-slate-800',
      divider: 'border-slate-800',
      textPrimary: 'text-slate-50',
      textSecondary: 'text-slate-300',
      textMuted: 'text-slate-400',
      primaryBtn: 'bg-slate-50 text-slate-950 hover:bg-slate-200',
      secondaryBtn: 'border border-slate-700 bg-[#182132] text-slate-100 hover:bg-slate-800',
      navLink: 'text-slate-300 hover:text-white',
      accentText: 'text-slate-100',
      input: 'bg-[#0B101B] border-slate-700 text-slate-100 placeholder:text-slate-500 focus:ring-slate-400',
      tabContainer: 'bg-[#182132]',
      activeTab: 'bg-slate-50 text-slate-950 shadow-xs',
      inactiveTab: 'text-slate-300 hover:text-white',
      chipActive: 'bg-slate-50 text-slate-950 border-slate-50',
      chipInactive: 'bg-[#111827] text-slate-200 border-slate-700 hover:border-slate-500',
      stockOk: 'text-emerald-400',
      stockOut: 'text-rose-400',
    },
  },
  'titanium-steel': {
    id: 'titanium-steel',
    name: 'Titanium Steel',
    description: 'Cool machined aluminum tones with sharp structural contrast.',
    isDark: false,
    swatchBg: '#E6EAF0',
    swatchSurface: '#F4F6F9',
    swatchAccent: '#1E293B',
    swatchText: '#0F172A',
    classes: {
      pageBg: 'bg-[#E6EAF0] text-slate-900',
      headerBg: 'bg-[#F4F6F9]/95 border-slate-300',
      heroBg: 'bg-[#F4F6F9] border-slate-300',
      surfaceBg: 'bg-[#F4F6F9] border-slate-300',
      surfaceMutedBg: 'bg-[#DCE2EC] border-slate-300',
      cardBg: 'bg-white border-slate-300',
      footerBg: 'bg-[#F4F6F9] border-slate-300',
      border: 'border-slate-300',
      divider: 'border-slate-200',
      textPrimary: 'text-slate-900',
      textSecondary: 'text-slate-700',
      textMuted: 'text-slate-600',
      primaryBtn: 'bg-slate-800 text-white hover:bg-slate-700',
      secondaryBtn: 'border border-slate-400 bg-white text-slate-800 hover:bg-slate-100',
      navLink: 'text-slate-700 hover:text-slate-950',
      accentText: 'text-slate-800',
      input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-slate-800',
      tabContainer: 'bg-[#DCE2EC]',
      activeTab: 'bg-white text-slate-900 shadow-xs',
      inactiveTab: 'text-slate-700 hover:text-slate-950',
      chipActive: 'bg-slate-800 text-white border-slate-800',
      chipInactive: 'bg-white text-slate-800 border-slate-300 hover:border-slate-500',
      stockOk: 'text-emerald-700',
      stockOut: 'text-red-700',
    },
  },
  'ember-forge': {
    id: 'ember-forge',
    name: 'Ember Hardware',
    description: 'Graphite studio surface paired with disciplined amber actions.',
    isDark: true,
    swatchBg: '#141312',
    swatchSurface: '#1E1C1A',
    swatchAccent: '#EA580C',
    swatchText: '#FAF7F5',
    classes: {
      pageBg: 'bg-[#141312] text-stone-100',
      headerBg: 'bg-[#1C1A18]/95 border-stone-800',
      heroBg: 'bg-[#1C1A18] border-stone-800',
      surfaceBg: 'bg-[#1E1C1A] border-stone-800',
      surfaceMutedBg: 'bg-[#292522] border-stone-700',
      cardBg: 'bg-[#1E1C1A] border-stone-800',
      footerBg: 'bg-[#1C1A18] border-stone-800',
      border: 'border-stone-800',
      divider: 'border-stone-800',
      textPrimary: 'text-stone-50',
      textSecondary: 'text-stone-300',
      textMuted: 'text-stone-400',
      primaryBtn: 'bg-orange-600 text-white hover:bg-orange-500',
      secondaryBtn: 'border border-stone-700 bg-[#292522] text-stone-100 hover:bg-stone-800',
      navLink: 'text-stone-300 hover:text-white',
      accentText: 'text-orange-400',
      input: 'bg-[#141312] border-stone-700 text-stone-100 placeholder:text-stone-500 focus:ring-orange-500',
      tabContainer: 'bg-[#292522]',
      activeTab: 'bg-orange-600 text-white shadow-xs',
      inactiveTab: 'text-stone-300 hover:text-white',
      chipActive: 'bg-orange-600 text-white border-orange-600',
      chipInactive: 'bg-[#1E1C1A] text-stone-200 border-stone-700 hover:border-stone-500',
      stockOk: 'text-emerald-400',
      stockOut: 'text-rose-400',
    },
  },
  'cobalt-precision': {
    id: 'cobalt-precision',
    name: 'Cobalt Blueprint',
    description: 'High-clarity technical white with disciplined cobalt blue CTAs.',
    isDark: false,
    swatchBg: '#F4F7FB',
    swatchSurface: '#FFFFFF',
    swatchAccent: '#1D4ED8',
    swatchText: '#0F172A',
    classes: {
      pageBg: 'bg-[#F4F7FB] text-slate-900',
      headerBg: 'bg-white/95 border-blue-100',
      heroBg: 'bg-white border-blue-100',
      surfaceBg: 'bg-white border-slate-200',
      surfaceMutedBg: 'bg-blue-50/60 border-blue-100',
      cardBg: 'bg-white border-slate-200',
      footerBg: 'bg-white border-slate-200',
      border: 'border-slate-200',
      divider: 'border-slate-100',
      textPrimary: 'text-slate-900',
      textSecondary: 'text-slate-600',
      textMuted: 'text-slate-500',
      primaryBtn: 'bg-blue-700 text-white hover:bg-blue-800',
      secondaryBtn: 'border border-blue-200 bg-white text-blue-900 hover:bg-blue-50',
      navLink: 'text-slate-600 hover:text-blue-700',
      accentText: 'text-blue-700',
      input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:ring-blue-700',
      tabContainer: 'bg-slate-100',
      activeTab: 'bg-blue-700 text-white shadow-xs',
      inactiveTab: 'text-slate-600 hover:text-slate-900',
      chipActive: 'bg-blue-700 text-white border-blue-700',
      chipInactive: 'bg-white text-slate-700 border-slate-200 hover:border-blue-400',
      stockOk: 'text-emerald-700',
      stockOut: 'text-red-600',
    },
  },
};

export interface StorefrontBanner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  categorySlug?: string;
}

export type StorefrontActionPlacement = 'header' | 'hero';
export type StorefrontActionType = 'scroll' | 'compatibility' | 'category' | 'url';
export type StorefrontActionVariant = 'primary' | 'secondary' | 'link';

export interface StorefrontActionButton {
  id: string;
  label: string;
  placement: StorefrontActionPlacement;
  actionType: StorefrontActionType;
  target: string;
  variant: StorefrontActionVariant;
  visible: boolean;
}

export interface StorefrontConfigData {
  shopMode: StoreShopMode;
  themeId: StorefrontThemeId;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroCtaLabel: string;
  showCompatibilityCheck: boolean;
  showTrackOrder: boolean;
  showAddToCartButton: boolean;
  showSpecsButton: boolean;
  actionButtons: StorefrontActionButton[];
  promoBanners: StorefrontBanner[];
}

export interface AdminPanelModuleItem {
  id: string;
  label: string;
  enabled: boolean;
  rolesAllowed: string[];
  sortOrder: number;
  isCustom?: boolean;
  customTitle?: string;
  customNotes?: string;
  customLink?: string;
}

export const RX_GEAR_DEFAULT_INFO = {
  storeName: 'RX Gear',
  tagline: 'Precision Workstations, Flagship GPUs & Custom Peripherals',
  primaryCurrency: 'USD' as const,
  storefrontCurrency: 'USD' as const,
  khrRounding: 100,
  contactPhone: '+855 92 230 028',
  telegramUsername: 'Rithysith_RXGear',
  storeAddress: 'Street Sunset, Phum AngkorChey, Sangkat Snaor, Khan Kamboul, Phnom Penh',
  receiptFooter:
    'Thank you for building with RX Gear. Warranty claims require original serial verification.',
};

export const DEFAULT_STOREFRONT_ACTION_BUTTONS: StorefrontActionButton[] = [
  {
    id: 'hdr-catalog',
    label: 'Catalog',
    placement: 'header',
    actionType: 'scroll',
    target: '#catalog',
    variant: 'link',
    visible: true,
  },
  {
    id: 'hdr-categories',
    label: 'Categories',
    placement: 'header',
    actionType: 'scroll',
    target: '#categories',
    variant: 'link',
    visible: true,
  },
  {
    id: 'hdr-track',
    label: 'Track Order',
    placement: 'header',
    actionType: 'scroll',
    target: '#track-order',
    variant: 'link',
    visible: true,
  },
  {
    id: 'hero-browse',
    label: 'Browse Hardware',
    placement: 'hero',
    actionType: 'scroll',
    target: '#catalog',
    variant: 'primary',
    visible: true,
  },
  {
    id: 'hero-compat',
    label: 'Build Compatibility Check',
    placement: 'hero',
    actionType: 'compatibility',
    target: '#compatibility',
    variant: 'secondary',
    visible: true,
  },
];

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfigData = {
  shopMode: 'accessories-shop',
  themeId: 'clean-light',
  heroEyebrow: 'Phnom Penh Workstation & Component Supply',
  heroTitle: 'Precision PC hardware, live showroom stock.',
  heroSubtitle: 'Precision Workstations, Flagship GPUs & Custom Peripherals',
  heroImageUrl: '/src/assets/images/hero_accessories_shop_1797816001806.jpg',
  heroCtaLabel: 'Browse Hardware',
  showCompatibilityCheck: true,
  showTrackOrder: true,
  showAddToCartButton: true,
  showSpecsButton: true,
  actionButtons: DEFAULT_STOREFRONT_ACTION_BUTTONS.map((b) => ({ ...b })),
  promoBanners: [],
};

export const DEFAULT_ADMIN_PANEL_MODULES: AdminPanelModuleItem[] = [
  { id: 'dashboard', label: 'Dashboard', enabled: true, rolesAllowed: ['Super Admin', 'Admin', 'Staff'], sortOrder: 1 },
  { id: 'products', label: 'Products', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 2 },
  { id: 'categories', label: 'Categories', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 3 },
  { id: 'brands', label: 'Brands', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 4 },
  { id: 'inventory', label: 'Inventory', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 5 },
  { id: 'stock-movements', label: 'Stock Movements', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 6 },
  { id: 'sales', label: 'Sales', enabled: true, rolesAllowed: ['Super Admin', 'Admin', 'Staff'], sortOrder: 7 },
  { id: 'orders', label: 'Orders', enabled: true, rolesAllowed: ['Super Admin', 'Admin', 'Staff'], sortOrder: 8 },
  { id: 'losses', label: 'Lost & Damaged', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 9 },
  { id: 'customers', label: 'Customers', enabled: true, rolesAllowed: ['Super Admin', 'Admin', 'Staff'], sortOrder: 10 },
  { id: 'serials', label: 'Serial Numbers', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 11 },
  { id: 'warranties', label: 'Warranties', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 12 },
  { id: 'expenses', label: 'Expenses', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 13 },
  { id: 'reports', label: 'Reports', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 14 },
  { id: 'currency', label: 'Currency', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 15 },
  { id: 'front-store', label: 'Front Store', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 16 },
  { id: 'staff', label: 'Staff & Permissions', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 17 },
  { id: 'settings', label: 'Settings', enabled: true, rolesAllowed: ['Super Admin', 'Admin'], sortOrder: 18 },
];

export function resolveStorefrontTheme(themeId: unknown): StorefrontThemeSpec {
  if (typeof themeId === 'string' && themeId in STOREFRONT_THEMES) {
    return STOREFRONT_THEMES[themeId as StorefrontThemeId];
  }
  return STOREFRONT_THEMES['clean-light'];
}

export function resolveShopMode(mode: unknown): StoreShopModeSpec {
  if (typeof mode === 'string' && mode in STORE_SHOP_MODES) {
    return STORE_SHOP_MODES[mode as StoreShopMode];
  }
  return STORE_SHOP_MODES['accessories-shop'];
}

export function resolveEffectiveHeroImage(config: Pick<StorefrontConfigData, 'shopMode' | 'heroImageUrl'>): string {
  const modeSpec = resolveShopMode(config.shopMode);
  const url = (config.heroImageUrl || '').trim();
  if (!url || BUILT_IN_HERO_URLS.has(url)) {
    return modeSpec.defaultHeroImageUrl;
  }
  return url;
}

export function isStaffOrAdminProfile(
  roles: string[] = [],
  permissions: string[] = []
): boolean {
  if (permissions.length > 0) return true;
  return roles.some((r) => r === 'Super Admin' || r === 'Admin' || r === 'Staff');
}

function normalizeActionButtons(
  rawButtons: unknown,
  fallbackHeroCta: string,
  fallbackShowCompat: boolean
): StorefrontActionButton[] {
  if (Array.isArray(rawButtons)) {
    return rawButtons
      .filter((item) => item && typeof item === 'object' && typeof (item as any).label === 'string')
      .map((item, idx) => {
        const b = item as Partial<StorefrontActionButton>;
        const placement: StorefrontActionPlacement =
          b.placement === 'header' || b.placement === 'hero' ? b.placement : 'hero';
        const actionType: StorefrontActionType =
          b.actionType === 'scroll' ||
          b.actionType === 'compatibility' ||
          b.actionType === 'category' ||
          b.actionType === 'url'
            ? b.actionType
            : 'scroll';
        const variant: StorefrontActionVariant =
          b.variant === 'primary' || b.variant === 'secondary' || b.variant === 'link'
            ? b.variant
            : placement === 'header'
            ? 'link'
            : 'secondary';
        return {
          id: typeof b.id === 'string' && b.id.trim() ? b.id.trim() : `btn-${idx + 1}`,
          label: String(b.label || '').trim() || 'Action',
          placement,
          actionType,
          target: typeof b.target === 'string' && b.target.trim() ? b.target.trim() : '#catalog',
          variant,
          visible: typeof b.visible === 'boolean' ? b.visible : true,
        };
      });
  }

  return DEFAULT_STOREFRONT_ACTION_BUTTONS.map((btn) => {
    if (btn.id === 'hero-browse') {
      return { ...btn, label: fallbackHeroCta || btn.label };
    }
    if (btn.id === 'hero-compat') {
      return { ...btn, visible: fallbackShowCompat };
    }
    return { ...btn };
  });
}

export function mergeStorefrontConfig(raw: unknown): StorefrontConfigData {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_STOREFRONT_CONFIG,
      actionButtons: DEFAULT_STOREFRONT_ACTION_BUTTONS.map((b) => ({ ...b })),
      promoBanners: [],
    };
  }
  const obj = raw as Partial<StorefrontConfigData>;
  const heroCtaLabel = obj.heroCtaLabel?.trim() || DEFAULT_STOREFRONT_CONFIG.heroCtaLabel;
  const showCompatibilityCheck =
    typeof obj.showCompatibilityCheck === 'boolean'
      ? obj.showCompatibilityCheck
      : DEFAULT_STOREFRONT_CONFIG.showCompatibilityCheck;

  return {
    shopMode: resolveShopMode(obj.shopMode).id,
    themeId: resolveStorefrontTheme(obj.themeId).id,
    heroEyebrow: obj.heroEyebrow?.trim() || DEFAULT_STOREFRONT_CONFIG.heroEyebrow,
    heroTitle: obj.heroTitle?.trim() || DEFAULT_STOREFRONT_CONFIG.heroTitle,
    heroSubtitle: obj.heroSubtitle?.trim() || DEFAULT_STOREFRONT_CONFIG.heroSubtitle,
    heroImageUrl: obj.heroImageUrl?.trim() || DEFAULT_STOREFRONT_CONFIG.heroImageUrl,
    heroCtaLabel,
    showCompatibilityCheck,
    showTrackOrder:
      typeof obj.showTrackOrder === 'boolean'
        ? obj.showTrackOrder
        : DEFAULT_STOREFRONT_CONFIG.showTrackOrder,
    showAddToCartButton:
      typeof obj.showAddToCartButton === 'boolean'
        ? obj.showAddToCartButton
        : DEFAULT_STOREFRONT_CONFIG.showAddToCartButton,
    showSpecsButton:
      typeof obj.showSpecsButton === 'boolean'
        ? obj.showSpecsButton
        : DEFAULT_STOREFRONT_CONFIG.showSpecsButton,
    actionButtons: normalizeActionButtons(obj.actionButtons, heroCtaLabel, showCompatibilityCheck),
    promoBanners: Array.isArray(obj.promoBanners)
      ? obj.promoBanners.filter((b) => b && b.id && b.title && b.imageUrl)
      : [],
  };
}

export function mergeAdminPanelModules(raw: unknown): AdminPanelModuleItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_ADMIN_PANEL_MODULES.map((m) => ({ ...m }));
  }
  const savedMap = new Map<string, AdminPanelModuleItem>();
  for (const item of raw) {
    if (item && typeof item === 'object' && typeof (item as any).id === 'string') {
      const m = item as AdminPanelModuleItem;
      savedMap.set(m.id, {
        id: m.id,
        label: String(m.label || m.id),
        enabled: typeof m.enabled === 'boolean' ? m.enabled : true,
        rolesAllowed: Array.isArray(m.rolesAllowed) && m.rolesAllowed.length > 0
          ? m.rolesAllowed
          : ['Super Admin', 'Admin'],
        sortOrder: typeof m.sortOrder === 'number' ? m.sortOrder : 99,
        isCustom: Boolean(m.isCustom),
        customTitle: m.customTitle,
        customNotes: m.customNotes,
        customLink: m.customLink,
      });
    }
  }

  const merged: AdminPanelModuleItem[] = [];
  for (const def of DEFAULT_ADMIN_PANEL_MODULES) {
    const override = savedMap.get(def.id);
    merged.push(override ? { ...def, ...override, isCustom: false } : { ...def });
    savedMap.delete(def.id);
  }
  for (const extra of savedMap.values()) {
    merged.push({ ...extra, isCustom: true });
  }
  return merged.sort((a, b) => a.sortOrder - b.sortOrder);
}

export function filterModulesForRoles(
  modules: AdminPanelModuleItem[],
  userRoles: string[]
): AdminPanelModuleItem[] {
  const isSuper = userRoles.includes('Super Admin');
  return modules.filter((mod) => {
    if (!mod.enabled) return false;
    if (isSuper) return true;
    return mod.rolesAllowed.some((r) => userRoles.includes(r));
  });
}
