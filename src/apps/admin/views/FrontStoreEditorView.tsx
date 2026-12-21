import React, { useEffect, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Gamepad2,
  Image as ImageIcon,
  Keyboard,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import { HardwareImage } from '../../../components/HardwareImage';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import {
  BUILT_IN_HERO_URLS,
  DEFAULT_STOREFRONT_ACTION_BUTTONS,
  DEFAULT_STOREFRONT_CONFIG,
  RX_GEAR_DEFAULT_INFO,
  STORE_SHOP_MODES,
  STOREFRONT_THEMES,
  StoreShopMode,
  StorefrontActionButton,
  StorefrontActionPlacement,
  StorefrontActionType,
  StorefrontActionVariant,
  StorefrontBanner,
  StorefrontConfigData,
  StorefrontThemeId,
  mergeStorefrontConfig,
} from '../../../shared/storeConfig';
import { CategoryItem, StoreSettingsData } from '../../../types/catalog';
import { readAndCompressImageFile } from '../../../utils/imageUpload';

interface FrontStoreEditorViewProps {
  settings: StoreSettingsData;
  categories: CategoryItem[];
  canManageSettings: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

const PRESET_HERO_IMAGES = [
  {
    label: 'Accessories Setup',
    url: '/src/assets/images/hero_accessories_shop_1797816001806.jpg',
  },
  {
    label: 'Digital Accounts Vault',
    url: '/src/assets/images/hero_account_shop_1797816004727.jpg',
  },
  {
    label: 'Workstation Workbench',
    url: '/src/assets/images/hero_pc_hardware_1794829216467.jpg',
  },
  {
    label: 'RTX Flagship GPU',
    url: '/src/assets/images/product_gpu_rtx_1794829217102.jpg',
  },
  {
    label: 'Desktop CPU',
    url: '/src/assets/images/product_cpu_processor_1794829217988.jpg',
  },
  {
    label: '4K OLED Display',
    url: '/src/assets/images/product_monitor_oled_1794829217332.jpg',
  },
  {
    label: 'Mechanical Keyboard',
    url: '/src/assets/images/product_keyboard_mech_1794829217109.jpg',
  },
  {
    label: 'NVMe & DDR5 RAM',
    url: '/src/assets/images/product_nvme_ram_1794829219154.jpg',
  },
];

export function FrontStoreEditorView({
  settings,
  categories,
  canManageSettings,
  getToken,
  onRefresh,
}: FrontStoreEditorViewProps) {
  const [storeName, setStoreName] = useState(settings.storeName || RX_GEAR_DEFAULT_INFO.storeName);
  const [tagline, setTagline] = useState(settings.tagline || RX_GEAR_DEFAULT_INFO.tagline);
  const [contactPhone, setContactPhone] = useState(
    settings.contactPhone || RX_GEAR_DEFAULT_INFO.contactPhone
  );
  const [telegramUsername, setTelegramUsername] = useState(
    settings.telegramUsername || RX_GEAR_DEFAULT_INFO.telegramUsername
  );
  const [storeAddress, setStoreAddress] = useState(
    settings.storeAddress || RX_GEAR_DEFAULT_INFO.storeAddress
  );

  const [config, setConfig] = useState<StorefrontConfigData>(() =>
    mergeStorefrontConfig(settings.storefrontConfig)
  );

  // Action button creator form
  const [newBtnLabel, setNewBtnLabel] = useState('');
  const [newBtnPlacement, setNewBtnPlacement] = useState<StorefrontActionPlacement>('hero');
  const [newBtnType, setNewBtnType] = useState<StorefrontActionType>('category');
  const [newBtnTarget, setNewBtnTarget] = useState('gpu');
  const [newBtnVariant, setNewBtnVariant] = useState<StorefrontActionVariant>('secondary');

  // Banner creation / edit form
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [bannerCtaLabel, setBannerCtaLabel] = useState('Shop Now');
  const [bannerCategorySlug, setBannerCategorySlug] = useState('');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setStoreName(settings.storeName || RX_GEAR_DEFAULT_INFO.storeName);
    setTagline(settings.tagline || RX_GEAR_DEFAULT_INFO.tagline);
    setContactPhone(settings.contactPhone || RX_GEAR_DEFAULT_INFO.contactPhone);
    setTelegramUsername(settings.telegramUsername || RX_GEAR_DEFAULT_INFO.telegramUsername);
    setStoreAddress(settings.storeAddress || RX_GEAR_DEFAULT_INFO.storeAddress);
    setConfig(mergeStorefrontConfig(settings.storefrontConfig));
  }, [settings]);

  const handleHeroFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const dataUrl = await readAndCompressImageFile(file, 1440, 0.85);
      setConfig((prev) => ({ ...prev, heroImageUrl: dataUrl }));
      setMsg('Hero image loaded. Click Save Front Store to publish.');
    } catch (error: any) {
      setErr(error.message || 'Could not process image file.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleBannerFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const dataUrl = await readAndCompressImageFile(file, 1200, 0.85);
      setBannerImageUrl(dataUrl);
    } catch (error: any) {
      setErr(error.message || 'Could not process banner image.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleAddActionButton = () => {
    setErr(null);
    if (!newBtnLabel.trim()) {
      setErr('Action button label is required.');
      return;
    }
    const created: StorefrontActionButton = {
      id: `btn-${Date.now()}`,
      label: newBtnLabel.trim(),
      placement: newBtnPlacement,
      actionType: newBtnType,
      target:
        newBtnType === 'compatibility'
          ? '#compatibility'
          : newBtnTarget.trim() || '#catalog',
      variant: newBtnPlacement === 'header' ? 'link' : newBtnVariant,
      visible: true,
    };
    setConfig((prev) => ({
      ...prev,
      actionButtons: [...prev.actionButtons, created],
    }));
    setNewBtnLabel('');
    setMsg(`Added "${created.label}" action button. Click Save Front Store to publish.`);
  };

  const handleUpdateActionButton = (
    id: string,
    patch: Partial<StorefrontActionButton>
  ) => {
    setConfig((prev) => ({
      ...prev,
      actionButtons: prev.actionButtons.map((b) =>
        b.id === id ? { ...b, ...patch } : b
      ),
    }));
  };

  const handleRemoveActionButton = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      actionButtons: prev.actionButtons.filter((b) => b.id !== id),
    }));
  };

  const handleRestoreDefaultButtons = () => {
    setConfig((prev) => ({
      ...prev,
      showCompatibilityCheck: true,
      showTrackOrder: true,
      showAddToCartButton: true,
      showSpecsButton: true,
      actionButtons: DEFAULT_STOREFRONT_ACTION_BUTTONS.map((b) => ({ ...b })),
    }));
    setMsg('Restored default action buttons. Click Save Front Store to publish.');
  };

  const resetBannerForm = () => {
    setEditingBannerId(null);
    setBannerTitle('');
    setBannerSubtitle('');
    setBannerImageUrl('');
    setBannerCtaLabel('Shop Now');
    setBannerCategorySlug('');
  };

  const handleSaveBannerItem = () => {
    setErr(null);
    if (!bannerTitle.trim() || !bannerImageUrl.trim()) {
      setErr('Banner title and image are required.');
      return;
    }
    const nextBanner: StorefrontBanner = {
      id: editingBannerId || `banner-${Date.now()}`,
      title: bannerTitle.trim(),
      subtitle: bannerSubtitle.trim() || 'In-stock PC hardware verified at RX Gear.',
      imageUrl: bannerImageUrl.trim(),
      ctaLabel: bannerCtaLabel.trim() || 'Browse Collection',
      categorySlug: bannerCategorySlug || undefined,
    };

    setConfig((prev) => {
      const exists = prev.promoBanners.some((b) => b.id === nextBanner.id);
      return {
        ...prev,
        promoBanners: exists
          ? prev.promoBanners.map((b) => (b.id === nextBanner.id ? nextBanner : b))
          : [...prev.promoBanners, nextBanner],
      };
    });
    resetBannerForm();
    setMsg('Banner queued in preview. Click Save Front Store to publish.');
  };

  const handleEditBanner = (b: StorefrontBanner) => {
    setEditingBannerId(b.id);
    setBannerTitle(b.title);
    setBannerSubtitle(b.subtitle);
    setBannerImageUrl(b.imageUrl);
    setBannerCtaLabel(b.ctaLabel);
    setBannerCategorySlug(b.categorySlug || '');
  };

  const handleRemoveBanner = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      promoBanners: prev.promoBanners.filter((b) => b.id !== id),
    }));
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch(apiUrl('/api/admin/settings'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          storeName: storeName.trim(),
          tagline: tagline.trim(),
          contactPhone: contactPhone.trim(),
          telegramUsername: telegramUsername.trim().replace(/^@/, ''),
          storeAddress: storeAddress.trim(),
          storefrontConfig: config,
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/settings');
      if (!res.ok) throw new Error(data.error || 'Failed to save storefront settings.');
      await onRefresh();
      setMsg('Front Store theme, action buttons, and banners published to public storefront.');
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const activeTheme = STOREFRONT_THEMES[config.themeId] || STOREFRONT_THEMES['clean-light'];
  const allThemes = Object.values(STOREFRONT_THEMES);

  return (
    <form onSubmit={handleSaveAll} className="space-y-6">
      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {err}
        </div>
      )}

      {/* 0. Store Style Option (Accessories Shop vs Account Shop) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 flex items-center justify-center shrink-0">
              <Store className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Shop Style Option
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Switch your public storefront between an Accessories Shop and a digital Account Shop.
              </p>
            </div>
          </div>
          {canManageSettings && (
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Publishing...' : 'Save Front Store'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(['accessories-shop', 'account-shop'] as StoreShopMode[]).map((modeId) => {
            const spec = STORE_SHOP_MODES[modeId];
            const selected = config.shopMode === modeId;
            const ModeIcon = modeId === 'accessories-shop' ? Keyboard : Gamepad2;
            return (
              <button
                key={modeId}
                type="button"
                disabled={!canManageSettings}
                data-testid={`shop-mode-${modeId}`}
                aria-pressed={selected}
                onClick={() => {
                  setConfig((prev) => ({
                    ...prev,
                    shopMode: modeId,
                    heroEyebrow: spec.heroEyebrow,
                    heroTitle: spec.heroTitle,
                    heroSubtitle: spec.heroSubtitle,
                    heroImageUrl:
                      !prev.heroImageUrl || BUILT_IN_HERO_URLS.has(prev.heroImageUrl)
                        ? spec.defaultHeroImageUrl
                        : prev.heroImageUrl,
                  }));
                  setTagline(spec.heroSubtitle);
                  setMsg(`Switched preview to ${spec.name}. Click Save Front Store to publish.`);
                }}
                className={`text-left rounded-xl border overflow-hidden transition-all flex flex-col ${
                  selected
                    ? modeId === 'account-shop'
                      ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/40 dark:bg-indigo-950/30'
                      : 'border-slate-900 dark:border-slate-100 ring-2 ring-slate-900/15 dark:ring-slate-100/20 bg-slate-50 dark:bg-[#182132]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1522] hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="aspect-[16/7] w-full bg-slate-900 overflow-hidden relative">
                  <HardwareImage
                    src={spec.defaultHeroImageUrl}
                    alt={spec.name}
                    className="w-full h-full object-cover"
                  />
                  {selected && (
                    <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900/90 text-white text-[11px] font-semibold">
                      <Check className="w-3 h-3" />
                      Active
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-2 flex-1">
                  <div className="flex items-center gap-2">
                    <ModeIcon
                      className={`w-4 h-4 shrink-0 ${
                        modeId === 'account-shop'
                          ? 'text-indigo-600 dark:text-cyan-300'
                          : 'text-slate-800 dark:text-slate-100'
                      }`}
                    />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {spec.name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {spec.description}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {spec.featuredCategories.map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Storefront Themes (5 Themes) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Front Store Theme Selector
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Choose from 5 calibrated hardware storefront themes and publish instantly.
              </p>
            </div>
          </div>
          {canManageSettings && (
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Publishing...' : 'Save Front Store'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {allThemes.map((t) => {
            const selected = config.themeId === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={!canManageSettings}
                onClick={() => setConfig((p) => ({ ...p, themeId: t.id as StorefrontThemeId }))}
                aria-pressed={selected}
                className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                  selected
                    ? 'border-slate-900 ring-2 ring-slate-900/15 bg-slate-50'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div className="space-y-2.5">
                  <div
                    className="h-14 rounded-lg border border-black/10 p-2 flex flex-col justify-between"
                    style={{ backgroundColor: t.swatchBg }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="h-2 w-10 rounded-xs"
                        style={{ backgroundColor: t.swatchText }}
                      />
                      <span
                        className="h-3 w-7 rounded-xs"
                        style={{ backgroundColor: t.swatchAccent }}
                      />
                    </div>
                    <div
                      className="h-5 rounded-xs border border-black/10"
                      style={{ backgroundColor: t.swatchSurface }}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-50">{t.name}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-slate-50 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                      {t.description}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Hero Section & Image Editor */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
            Public Storefront Hero & Image Control
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upload a custom hero photo, pick a studio hardware asset, or paste an image URL.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Hero Eyebrow Text
                </label>
                <input
                  disabled={!canManageSettings}
                  value={config.heroEyebrow}
                  onChange={(e) => setConfig((p) => ({ ...p, heroEyebrow: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Fallback Primary CTA Text
                </label>
                <input
                  disabled={!canManageSettings}
                  value={config.heroCtaLabel}
                  onChange={(e) => setConfig((p) => ({ ...p, heroCtaLabel: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                Hero Headline
              </label>
              <input
                disabled={!canManageSettings}
                value={config.heroTitle}
                onChange={(e) => setConfig((p) => ({ ...p, heroTitle: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                Hero Description / Subtitle
              </label>
              <textarea
                rows={2}
                disabled={!canManageSettings}
                value={config.heroSubtitle}
                onChange={(e) => {
                  setConfig((p) => ({ ...p, heroSubtitle: e.target.value }));
                  setTagline(e.target.value);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                Hero Image URL or Uploaded Image
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  disabled={!canManageSettings}
                  value={config.heroImageUrl}
                  onChange={(e) => setConfig((p) => ({ ...p, heroImageUrl: e.target.value }))}
                  placeholder="https://... or upload an image file"
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                {canManageSettings && (
                  <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-[#111827] hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Processing...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleHeroFileUpload}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-slate-500 dark:text-slate-400">Presets:</span>
                {PRESET_HERO_IMAGES.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    disabled={!canManageSettings}
                    onClick={() => setConfig((p) => ({ ...p, heroImageUrl: preset.url }))}
                    className="px-2.5 py-1 text-xs border border-slate-200 dark:border-slate-800 rounded-md text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!canManageSettings}
                  onClick={() =>
                    setConfig((p) => ({
                      ...p,
                      heroImageUrl: DEFAULT_STOREFRONT_CONFIG.heroImageUrl,
                    }))
                  }
                  className="px-2.5 py-1 text-xs border border-slate-200 dark:border-slate-800 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-800"
                >
                  Reset Default
                </button>
              </div>
            </div>
          </div>

          {/* Live Hero & Theme Preview */}
          <div className="lg:col-span-5 space-y-2">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Live Hero & Theme Preview ({activeTheme.name})
            </div>
            <div
              className="rounded-xl overflow-hidden border p-4 space-y-3"
              style={{
                backgroundColor: activeTheme.swatchBg,
                color: activeTheme.swatchText,
                borderColor: activeTheme.isDark ? '#1e293b' : '#e2e8f0',
              }}
            >
              <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-slate-900">
                <HardwareImage
                  src={config.heroImageUrl}
                  alt={config.heroTitle}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-1">
                <div className="text-[11px] opacity-75">{config.heroEyebrow}</div>
                <div className="text-sm font-bold">{config.heroTitle}</div>
                <div className="text-xs opacity-80 line-clamp-2">{config.heroSubtitle}</div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {config.actionButtons
                  .filter((b) => b.placement === 'hero' && b.visible)
                  .map((b) => (
                    <span
                      key={b.id}
                      className="px-2.5 py-1 rounded text-[11px] font-semibold"
                      style={
                        b.variant === 'primary'
                          ? {
                              backgroundColor: activeTheme.swatchAccent,
                              color: activeTheme.isDark && activeTheme.swatchAccent === '#F8FAFC' ? '#090D16' : '#FFFFFF',
                            }
                          : {
                              backgroundColor: activeTheme.swatchSurface,
                              color: activeTheme.swatchText,
                              border: '1px solid rgba(148,163,184,0.35)',
                            }
                      }
                    >
                      {b.label}
                    </span>
                  ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Storefront Action Buttons Manager (Hide / Add / Remove / Modify) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Storefront Action Buttons (Hide / Add / Remove / Modify)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Control top navigation links, hero action buttons, product card actions, and order
              tracking visibility.
            </p>
          </div>
          {canManageSettings && (
            <button
              type="button"
              onClick={handleRestoreDefaultButtons}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Defaults
            </button>
          )}
        </div>

        {/* Built-in Product & Section Action Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={config.showAddToCartButton}
              onChange={(e) =>
                setConfig((p) => ({ ...p, showAddToCartButton: e.target.checked }))
              }
            />
            <span>Show Add to Cart Button</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={config.showSpecsButton}
              onChange={(e) =>
                setConfig((p) => ({ ...p, showSpecsButton: e.target.checked }))
              }
            />
            <span>Show Product Specs Button</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={config.showCompatibilityCheck}
              onChange={(e) =>
                setConfig((p) => ({ ...p, showCompatibilityCheck: e.target.checked }))
              }
            />
            <span>Allow Compatibility Check</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-100">
            <input
              type="checkbox"
              disabled={!canManageSettings}
              checked={config.showTrackOrder}
              onChange={(e) =>
                setConfig((p) => ({ ...p, showTrackOrder: e.target.checked }))
              }
            />
            <span>Show Track Order Form</span>
          </label>
        </div>

        {/* Add New Action Button */}
        {canManageSettings && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">Add New Action Button</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <input
                value={newBtnLabel}
                onChange={(e) => setNewBtnLabel(e.target.value)}
                placeholder="Button Label (e.g. Shop GPUs)"
                aria-label="New action button label"
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              />
              <select
                value={newBtnPlacement}
                onChange={(e) => setNewBtnPlacement(e.target.value as StorefrontActionPlacement)}
                aria-label="New action button placement"
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              >
                <option value="hero">Hero CTA Area</option>
                <option value="header">Top Header Nav</option>
              </select>
              <select
                value={newBtnType}
                onChange={(e) => setNewBtnType(e.target.value as StorefrontActionType)}
                aria-label="New action button type"
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              >
                <option value="category">Filter Category</option>
                <option value="scroll">Scroll to Section</option>
                <option value="compatibility">Compatibility Modal</option>
                <option value="url">Open Link URL</option>
              </select>
              <input
                value={newBtnTarget}
                onChange={(e) => setNewBtnTarget(e.target.value)}
                placeholder="Target (#catalog, gpu, https://...)"
                aria-label="New action button target"
                disabled={newBtnType === 'compatibility'}
                className="px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] disabled:bg-slate-100"
              />
              <select
                value={newBtnVariant}
                onChange={(e) => setNewBtnVariant(e.target.value as StorefrontActionVariant)}
                aria-label="New action button style"
                disabled={newBtnPlacement === 'header'}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] disabled:bg-slate-100"
              >
                <option value="primary">Primary Solid</option>
                <option value="secondary">Secondary Outline</option>
                <option value="link">Text Link</option>
              </select>
              <button
                type="button"
                onClick={handleAddActionButton}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Button
              </button>
            </div>
          </div>
        )}

        {/* Existing Buttons List */}
        {config.actionButtons.length === 0 ? (
          <div className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            All custom header/hero action buttons removed. Add a button above or restore defaults.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {config.actionButtons.map((btn) => (
              <div
                key={btn.id}
                className="p-3.5 bg-white dark:bg-[#111827] grid grid-cols-1 lg:grid-cols-12 gap-3 items-center"
              >
                <div className="lg:col-span-3">
                  <input
                    disabled={!canManageSettings}
                    value={btn.label}
                    aria-label={`Label for ${btn.label}`}
                    onChange={(e) =>
                      handleUpdateActionButton(btn.id, { label: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-300 dark:border-slate-700 rounded-md"
                  />
                </div>
                <div className="lg:col-span-2">
                  <select
                    disabled={!canManageSettings}
                    value={btn.placement}
                    aria-label={`Placement for ${btn.label}`}
                    onChange={(e) =>
                      handleUpdateActionButton(btn.id, {
                        placement: e.target.value as StorefrontActionPlacement,
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#111827]"
                  >
                    <option value="header">Header Nav</option>
                    <option value="hero">Hero CTA</option>
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <select
                    disabled={!canManageSettings}
                    value={btn.actionType}
                    aria-label={`Action type for ${btn.label}`}
                    onChange={(e) =>
                      handleUpdateActionButton(btn.id, {
                        actionType: e.target.value as StorefrontActionType,
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#111827]"
                  >
                    <option value="scroll">Scroll Section</option>
                    <option value="category">Filter Category</option>
                    <option value="compatibility">Compatibility</option>
                    <option value="url">External URL</option>
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <input
                    disabled={!canManageSettings || btn.actionType === 'compatibility'}
                    value={btn.target}
                    aria-label={`Target for ${btn.label}`}
                    onChange={(e) =>
                      handleUpdateActionButton(btn.id, { target: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-md disabled:bg-slate-100"
                  />
                </div>
                <div className="lg:col-span-3 flex items-center justify-end gap-2">
                  <select
                    disabled={!canManageSettings || btn.placement === 'header'}
                    value={btn.variant}
                    aria-label={`Style for ${btn.label}`}
                    onChange={(e) =>
                      handleUpdateActionButton(btn.id, {
                        variant: e.target.value as StorefrontActionVariant,
                      })
                    }
                    className="px-2 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#111827] disabled:bg-slate-100"
                  >
                    <option value="primary">Primary</option>
                    <option value="secondary">Secondary</option>
                    <option value="link">Link</option>
                  </select>
                  {canManageSettings && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateActionButton(btn.id, { visible: !btn.visible })
                        }
                        aria-label={`${btn.visible ? 'Hide' : 'Show'} ${btn.label}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium border whitespace-nowrap ${
                          btn.visible
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-slate-300 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {btn.visible ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visible</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hidden</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveActionButton(btn.id)}
                        aria-label={`Remove button ${btn.label}`}
                        className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-md text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Storefront Promo Banners (Create / Modify / Remove) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Storefront Promotional Banners
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Create, modify, or remove visual banner cards displayed on the public storefront.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
            {config.promoBanners.length} active
          </span>
        </div>

        {canManageSettings && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {editingBannerId ? 'Modify Promotional Banner' : 'Create Promotional Banner'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="Banner Title (e.g. RTX 50 Series Arrival)"
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              />
              <input
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="Subtitle (e.g. Ready in Phnom Penh showroom)"
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              />
              <input
                value={bannerCtaLabel}
                onChange={(e) => setBannerCtaLabel(e.target.value)}
                placeholder="Button Text (e.g. Explore GPUs)"
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              />
              <select
                value={bannerCategorySlug}
                onChange={(e) => setBannerCategorySlug(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              >
                <option value="">Link to All Hardware</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    Filter: {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
                placeholder="Banner image URL or upload file..."
                className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              />
              <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-[#111827] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap">
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Upload Banner</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBannerFileUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={handleSaveBannerItem}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {editingBannerId ? 'Update Banner' : 'Add Banner'}
              </button>
              {editingBannerId && (
                <button
                  type="button"
                  onClick={resetBannerForm}
                  className="px-3 py-2 border border-slate-300 dark:border-slate-700 text-xs rounded-lg bg-white dark:bg-[#111827] text-slate-600 dark:text-slate-300"
                >
                  Cancel
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Banner Image Presets:</span>
              {PRESET_HERO_IMAGES.map((preset) => (
                <button
                  key={`banner-${preset.url}`}
                  type="button"
                  onClick={() => setBannerImageUrl(preset.url)}
                  className="px-2 py-1 text-[11px] border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {config.promoBanners.length === 0 ? (
          <div className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            No custom promotional banners added yet. Add one above to showcase featured hardware drops.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.promoBanners.map((b) => (
              <div
                key={b.id}
                className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col bg-white dark:bg-[#111827]"
              >
                <div className="aspect-[16/7] bg-slate-100 dark:bg-slate-800">
                  <HardwareImage
                    src={b.imageUrl}
                    alt={b.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-50">{b.title}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{b.subtitle}</div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1">
                      CTA: {b.ctaLabel} {b.categorySlug ? `· /#${b.categorySlug}` : ''}
                    </div>
                  </div>
                  {canManageSettings && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleEditBanner(b)}
                        className="px-2.5 py-1.5 border border-slate-200 dark:border-slate-800 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        Modify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveBanner(b.id)}
                        aria-label={`Remove banner ${b.title}`}
                        className="p-1.5 border border-slate-200 dark:border-slate-800 rounded-md text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Storefront Contact & Identity Strip */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
          Direct Hardware Desk & Identity Info
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Store Name</label>
            <input
              disabled={!canManageSettings}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Telegram</label>
            <input
              disabled={!canManageSettings}
              value={telegramUsername}
              onChange={(e) => setTelegramUsername(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Phone Number</label>
            <input
              disabled={!canManageSettings}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Address</label>
            <input
              disabled={!canManageSettings}
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>
        {canManageSettings && (
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Publishing...' : 'Publish Front Store Changes'}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
