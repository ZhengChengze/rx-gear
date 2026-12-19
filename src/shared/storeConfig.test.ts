import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADMIN_PANEL_MODULES,
  DEFAULT_STOREFRONT_CONFIG,
  STOREFRONT_THEMES,
  filterModulesForRoles,
  isStaffOrAdminProfile,
  mergeAdminPanelModules,
  mergeStorefrontConfig,
  resolveStorefrontTheme,
} from './storeConfig';

test('mergeStorefrontConfig preserves defaults and accepts custom hero image, theme, actionButtons, and promo banners', () => {
  const merged = mergeStorefrontConfig({
    themeId: 'obsidian-dark',
    heroTitle: 'Custom RX Gear Workstation Launch',
    heroImageUrl: 'data:image/jpeg;base64,abc123',
    showAddToCartButton: false,
    actionButtons: [
      {
        id: 'hdr-catalog',
        label: 'Hardware',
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
        visible: false,
      },
      {
        id: 'custom-gpu-cta',
        label: 'RTX GPUs',
        placement: 'hero',
        actionType: 'category',
        target: 'gpu',
        variant: 'primary',
        visible: true,
      },
    ],
    promoBanners: [
      {
        id: 'b1',
        title: 'RTX 50 Series Preorder',
        subtitle: 'Phnom Penh showroom allocation open',
        imageUrl: '/src/assets/images/product_gpu_rtx_1794829217102.jpg',
        ctaLabel: 'Browse GPUs',
        categorySlug: 'gpu',
      },
    ],
  });

  assert.equal(merged.themeId, 'obsidian-dark');
  assert.equal(merged.heroTitle, 'Custom RX Gear Workstation Launch');
  assert.equal(merged.heroImageUrl, 'data:image/jpeg;base64,abc123');
  assert.equal(merged.heroEyebrow, DEFAULT_STOREFRONT_CONFIG.heroEyebrow);
  assert.equal(merged.showAddToCartButton, false);
  assert.equal(merged.showSpecsButton, true);
  assert.equal(merged.actionButtons.length, 3);
  assert.equal(merged.actionButtons[1].visible, false);
  assert.equal(merged.actionButtons[2].target, 'gpu');
  assert.equal(merged.promoBanners.length, 1);
  assert.equal(merged.promoBanners[0].ctaLabel, 'Browse GPUs');
});

test('STOREFRONT_THEMES provides 5 distinct themes with clean fallback', () => {
  assert.equal(Object.keys(STOREFRONT_THEMES).length, 5);
  assert.equal(resolveStorefrontTheme('ember-forge').id, 'ember-forge');
  assert.equal(resolveStorefrontTheme('unknown-theme').id, 'clean-light');
});

test('isStaffOrAdminProfile restricts Admin Portal visibility for Customer accounts', () => {
  assert.equal(isStaffOrAdminProfile(['Customer'], []), false);
  assert.equal(isStaffOrAdminProfile([], []), false);
  assert.equal(isStaffOrAdminProfile(['Staff'], ['record_sales']), true);
  assert.equal(isStaffOrAdminProfile(['Admin'], []), true);
  assert.equal(isStaffOrAdminProfile(['Super Admin'], []), true);
});

test('mergeAdminPanelModules and filterModulesForRoles control visibility and custom modules per role', () => {
  const raw = [
    ...DEFAULT_ADMIN_PANEL_MODULES.map((m) =>
      m.id === 'products' ? { ...m, label: 'Hardware Catalog', rolesAllowed: ['Super Admin'] } : m
    ),
    {
      id: 'custom-suppliers',
      label: 'Supplier Portal',
      enabled: true,
      rolesAllowed: ['Super Admin', 'Admin'],
      sortOrder: 99,
      isCustom: true,
      customTitle: 'Distributor Contacts',
    },
  ];

  const merged = mergeAdminPanelModules(raw);
  const superModules = filterModulesForRoles(merged, ['Super Admin']);
  const adminModules = filterModulesForRoles(merged, ['Admin']);
  const staffModules = filterModulesForRoles(merged, ['Staff']);

  assert.equal(superModules.find((m) => m.id === 'products')?.label, 'Hardware Catalog');
  assert.equal(adminModules.some((m) => m.id === 'products'), false);
  assert.equal(adminModules.some((m) => m.id === 'custom-suppliers'), true);
  assert.equal(staffModules.some((m) => m.id === 'custom-suppliers'), false);
});
