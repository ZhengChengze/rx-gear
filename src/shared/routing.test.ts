import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAppRoute, routeToPath } from './routing';
import {
  DEFAULT_STOREFRONT_CONFIG,
  STORE_SHOP_MODES,
  mergeStorefrontConfig,
  resolveEffectiveHeroImage,
  resolveShopMode,
} from './storeConfig';

test('detectAppRoute resolves all multi-page routes cleanly', () => {
  assert.equal(detectAppRoute('rx-gear.flexmc.lol', '/'), 'home');
  assert.equal(detectAppRoute('rx-gear.flexmc.lol', '/catalog'), 'catalog');
  assert.equal(detectAppRoute('rx-gear.flexmc.lol', '/catalog/'), 'catalog');
  assert.equal(detectAppRoute('rx-gear.flexmc.lol', '/track-order'), 'track-order');
  assert.equal(detectAppRoute('rx-gear.flexmc.lol', '/track'), 'track-order');
  assert.equal(detectAppRoute('rx-gear.flexmc.lol', '/options'), 'options');
  assert.equal(detectAppRoute('rx-gear.flexmc.lol', '/admin'), 'admin');
  assert.equal(detectAppRoute('admin.rx-gear.flexmc.lol', '/'), 'admin');
});

test('routeToPath maps each route to its canonical URL path', () => {
  assert.equal(routeToPath('home'), '/');
  assert.equal(routeToPath('catalog'), '/catalog');
  assert.equal(routeToPath('track-order'), '/track-order');
  assert.equal(routeToPath('options'), '/options');
  assert.equal(routeToPath('admin'), '/admin');
});

test('resolveShopMode and mergeStorefrontConfig support accessories-shop and account-shop', () => {
  assert.equal(DEFAULT_STOREFRONT_CONFIG.shopMode, 'accessories-shop');
  assert.equal(resolveShopMode('unknown').id, 'accessories-shop');
  assert.equal(resolveShopMode('account-shop').id, 'account-shop');

  const mergedDefault = mergeStorefrontConfig(null);
  assert.equal(mergedDefault.shopMode, 'accessories-shop');

  const mergedAccount = mergeStorefrontConfig({ shopMode: 'account-shop' });
  assert.equal(mergedAccount.shopMode, 'account-shop');
});

test('resolveEffectiveHeroImage switches built-in heroes by shop mode while preserving custom URLs', () => {
  assert.equal(
    resolveEffectiveHeroImage({
      shopMode: 'accessories-shop',
      heroImageUrl: STORE_SHOP_MODES['account-shop'].defaultHeroImageUrl,
    }),
    STORE_SHOP_MODES['accessories-shop'].defaultHeroImageUrl
  );
  assert.equal(
    resolveEffectiveHeroImage({
      shopMode: 'account-shop',
      heroImageUrl: '/src/assets/images/hero_pc_hardware_1794829216467.jpg',
    }),
    STORE_SHOP_MODES['account-shop'].defaultHeroImageUrl
  );
  assert.equal(
    resolveEffectiveHeroImage({
      shopMode: 'account-shop',
      heroImageUrl: 'https://example.com/custom-hero.jpg',
    }),
    'https://example.com/custom-hero.jpg'
  );
});
