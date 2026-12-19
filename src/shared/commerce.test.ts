import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProductMargin,
  calculateSaleLineTotals,
  computeOrderStatusTransition,
  computeStockTransition,
  convertUsdToCurrency,
  formatCurrencyValue,
} from './commerce';

test('convertUsdToCurrency handles USD and KHR rounding accurately', () => {
  assert.equal(convertUsdToCurrency(199.99, 'USD', 4100, 100), 199.99);
  // 10 * 4105 = 41050 -> rounded to nearest 100 -> 41100
  assert.equal(convertUsdToCurrency(10, 'KHR', 4105, 100), 41100);
  // 12.34 * 4100 = 50594 -> nearest 1000 -> 51000
  assert.equal(convertUsdToCurrency(12.34, 'KHR', 4100, 1000), 51000);
  assert.equal(formatCurrencyValue(100, 'USD', 4100, 100), '$100.00');
  assert.equal(formatCurrencyValue(100, 'KHR', 4100, 100), '410,000 ៛');
});

test('calculateProductMargin uses discount price when lower than selling price', () => {
  const regular = calculateProductMargin(120, 180, null);
  assert.equal(regular.effectiveSelling, 180);
  assert.equal(regular.grossProfit, 60);
  assert.equal(regular.marginPercent, 33.3);

  const discounted = calculateProductMargin(120, 180, 150);
  assert.equal(discounted.effectiveSelling, 150);
  assert.equal(discounted.grossProfit, 30);
  assert.equal(discounted.marginPercent, 20);
});

test('computeStockTransition enforces non-negative stock and records exact delta', () => {
  assert.deepEqual(computeStockTransition(10, 'STOCK_IN', 5), {
    previousQty: 10,
    newQty: 15,
    movementQty: 5,
  });

  assert.deepEqual(computeStockTransition(10, 'STOCK_OUT', 2), {
    previousQty: 10,
    newQty: 8,
    movementQty: -2,
  });

  assert.deepEqual(computeStockTransition(8, 'LOST', 1), {
    previousQty: 8,
    newQty: 7,
    movementQty: -1,
  });

  assert.throws(
    () => computeStockTransition(3, 'STOCK_OUT', 4),
    /Insufficient stock/
  );
  assert.throws(
    () => computeStockTransition(5, 'ADJUSTMENT', -6),
    /Insufficient stock/
  );
});

test('computeOrderStatusTransition prevents double deduction and restores stock only when previously deducted', () => {
  const confirmPending = computeOrderStatusTransition(
    { status: 'Pending', stockDeducted: false, stockRestored: false },
    'Confirmed'
  );
  assert.equal(confirmPending.allowed, true);
  assert.equal(confirmPending.shouldDeductStock, true);
  assert.equal(confirmPending.shouldRestoreStock, false);

  const cancelPending = computeOrderStatusTransition(
    { status: 'Pending', stockDeducted: false, stockRestored: false },
    'Cancelled'
  );
  assert.equal(cancelPending.allowed, true);
  assert.equal(cancelPending.shouldRestoreStock, false);

  const cancelConfirmed = computeOrderStatusTransition(
    { status: 'Confirmed', stockDeducted: true, stockRestored: false },
    'Cancelled'
  );
  assert.equal(cancelConfirmed.allowed, true);
  assert.equal(cancelConfirmed.shouldRestoreStock, true);

  const completeConfirmed = computeOrderStatusTransition(
    { status: 'Confirmed', stockDeducted: true, stockRestored: false },
    'Completed'
  );
  assert.equal(completeConfirmed.allowed, true);
  assert.equal(completeConfirmed.shouldDeductStock, false);
});

test('calculateSaleLineTotals computes subtotal, discount, cost, and gross profit', () => {
  const res = calculateSaleLineTotals(
    [
      { quantity: 2, unitPurchasePrice: 100, unitSellingPrice: 150, discountAmount: 10 },
      { quantity: 1, unitPurchasePrice: 50, unitSellingPrice: 80 },
    ],
    20
  );
  assert.equal(res.subtotal, 380);
  assert.equal(res.discountAmount, 30);
  assert.equal(res.totalAmount, 350);
  assert.equal(res.totalCost, 250);
  assert.equal(res.grossProfit, 100);
});
