import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRANSLATIONS,
  getNextLanguage,
  getNextTheme,
  interpolate,
  translate,
  translateCategory,
  translateCondition,
  translateDefaultCopy,
  translateOrderStatus,
} from './translations';

test('English and Khmer dictionaries have identical non-empty keys', () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const kmKeys = Object.keys(TRANSLATIONS.km).sort();
  assert.deepEqual(kmKeys, enKeys);

  for (const key of enKeys) {
    const enVal = TRANSLATIONS.en[key as keyof typeof TRANSLATIONS.en];
    const kmVal = TRANSLATIONS.km[key as keyof typeof TRANSLATIONS.km];
    assert.ok(enVal.trim().length > 0, `Empty EN translation for ${key}`);
    assert.ok(kmVal.trim().length > 0, `Empty KM translation for ${key}`);
  }
});

test('interpolate substitutes variables and preserves unknown placeholders', () => {
  assert.equal(interpolate('Cart ({count})', { count: 3 }), 'Cart (3)');
  assert.equal(interpolate('Hello {name}', {}), 'Hello {name}');
});

test('translate handles both languages with variable substitution', () => {
  assert.equal(translate('en', 'nav.cart', { count: 2 }), 'Cart (2)');
  assert.equal(translate('km', 'nav.cart', { count: 2 }), 'កន្ត្រក (2)');
  assert.equal(translate('km', 'theme.switchToDark'), 'ងងឹត');
  assert.equal(translate('km', 'theme.switchToLight'), 'ស');
});

test('category, condition, order status, and default copy translate in Khmer and preserve English', () => {
  assert.equal(translateCategory('en', 'keyboard', 'Keyboard'), 'Keyboard');
  assert.equal(translateCategory('km', 'keyboard', 'Keyboard'), 'ក្ដារចុច (Keyboard)');
  assert.equal(translateCategory('km', 'custom-slug', 'Custom'), 'Custom');

  assert.equal(translateCondition('km', 'Brand New'), 'ថ្មីសន្លាង');
  assert.equal(translateCondition('en', 'Brand New'), 'Brand New');

  assert.equal(translateOrderStatus('km', 'Pending'), 'រង់ចាំបញ្ជាក់');
  assert.equal(translateOrderStatus('en', 'Pending'), 'Pending');

  assert.equal(translateDefaultCopy('km', 'Browse Hardware'), 'មើលផលិតផល');
  assert.equal(translateDefaultCopy('km', 'Custom Store Title'), 'Custom Store Title');
});

test('theme and language toggle helpers alternate cleanly', () => {
  assert.equal(getNextTheme('light'), 'dark');
  assert.equal(getNextTheme('dark'), 'light');
  assert.equal(getNextLanguage('en'), 'km');
  assert.equal(getNextLanguage('km'), 'en');
});
