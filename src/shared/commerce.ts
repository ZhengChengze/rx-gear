export type CurrencyCode = 'USD' | 'KHR';
export type MovementType =
  | 'STOCK_IN'
  | 'STOCK_OUT'
  | 'LOST'
  | 'DAMAGED'
  | 'RETURN'
  | 'ADJUSTMENT';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Completed'
  | 'Cancelled';

export function roundMoney(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function convertUsdToCurrency(
  amountUsd: number | string,
  targetCurrency: CurrencyCode,
  exchangeRate: number | string,
  khrRounding = 100
): number {
  const usd = typeof amountUsd === 'string' ? parseFloat(amountUsd) : amountUsd;
  const rate = typeof exchangeRate === 'string' ? parseFloat(exchangeRate) : exchangeRate;
  if (!Number.isFinite(usd) || !Number.isFinite(rate) || rate <= 0) {
    return 0;
  }
  if (targetCurrency === 'USD') {
    return roundMoney(usd, 2);
  }
  const rawKhr = usd * rate;
  const increment = khrRounding > 0 ? khrRounding : 100;
  return Math.round(rawKhr / increment) * increment;
}

export function formatCurrencyValue(
  amountUsd: number | string,
  currencyCode: CurrencyCode,
  exchangeRate: number | string,
  khrRounding = 100
): string {
  const converted = convertUsdToCurrency(
    amountUsd,
    currencyCode,
    exchangeRate,
    khrRounding
  );
  if (currencyCode === 'KHR') {
    return `${converted.toLocaleString('en-US', { maximumFractionDigits: 0 })} ៛`;
  }
  return `$${converted.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function calculateProductMargin(
  purchasePrice: number | string,
  sellingPrice: number | string,
  discountPrice?: number | string | null
) {
  const cost = Number(purchasePrice) || 0;
  const baseSell = Number(sellingPrice) || 0;
  const discount = discountPrice !== null && discountPrice !== undefined && discountPrice !== ''
    ? Number(discountPrice)
    : null;
  const effectiveSelling =
    discount !== null && discount > 0 && discount < baseSell ? discount : baseSell;
  const grossProfit = roundMoney(effectiveSelling - cost, 2);
  const marginPercent =
    effectiveSelling > 0 ? roundMoney((grossProfit / effectiveSelling) * 100, 1) : 0;

  return {
    purchasePrice: roundMoney(cost, 2),
    sellingPrice: roundMoney(baseSell, 2),
    discountPrice: discount !== null ? roundMoney(discount, 2) : null,
    effectiveSelling: roundMoney(effectiveSelling, 2),
    grossProfit,
    marginPercent,
  };
}

export function computeStockTransition(
  currentQty: number,
  movementType: MovementType,
  quantityInput: number
): {
  previousQty: number;
  newQty: number;
  movementQty: number;
} {
  if (!Number.isInteger(currentQty) || currentQty < 0) {
    throw new Error('Current stock quantity must be a non-negative integer.');
  }
  if (!Number.isInteger(quantityInput)) {
    throw new Error('Movement quantity must be an integer.');
  }

  let newQty = currentQty;
  let movementQty = quantityInput;

  switch (movementType) {
    case 'STOCK_IN':
    case 'RETURN': {
      if (quantityInput <= 0) {
        throw new Error(`${movementType} requires a positive quantity.`);
      }
      newQty = currentQty + quantityInput;
      movementQty = quantityInput;
      break;
    }
    case 'STOCK_OUT':
    case 'LOST':
    case 'DAMAGED': {
      if (quantityInput <= 0) {
        throw new Error(`${movementType} requires a positive quantity.`);
      }
      newQty = currentQty - quantityInput;
      movementQty = -quantityInput;
      break;
    }
    case 'ADJUSTMENT': {
      // quantityInput is the target absolute quantity or signed delta;
      // here we treat quantityInput as the signed delta (cannot be 0)
      if (quantityInput === 0) {
        throw new Error('Adjustment delta cannot be zero.');
      }
      newQty = currentQty + quantityInput;
      movementQty = quantityInput;
      break;
    }
    default:
      throw new Error(`Unsupported movement type: ${String(movementType)}`);
  }

  if (newQty < 0) {
    throw new Error(
      `Insufficient stock: available ${currentQty}, attempted change ${movementQty}.`
    );
  }

  return {
    previousQty: currentQty,
    newQty,
    movementQty,
  };
}

export function computeOrderStatusTransition(
  current: {
    status: OrderStatus;
    stockDeducted: boolean;
    stockRestored: boolean;
  },
  targetStatus: OrderStatus
): {
  allowed: boolean;
  shouldDeductStock: boolean;
  shouldRestoreStock: boolean;
  reason?: string;
} {
  if (current.status === targetStatus) {
    return {
      allowed: false,
      shouldDeductStock: false,
      shouldRestoreStock: false,
      reason: `Order is already ${targetStatus}.`,
    };
  }
  if (current.status === 'Cancelled' || current.status === 'Completed') {
    return {
      allowed: false,
      shouldDeductStock: false,
      shouldRestoreStock: false,
      reason: `Cannot transition order from ${current.status}.`,
    };
  }

  if (targetStatus === 'Confirmed') {
    if (current.status !== 'Pending') {
      return {
        allowed: false,
        shouldDeductStock: false,
        shouldRestoreStock: false,
        reason: 'Only Pending orders can be confirmed.',
      };
    }
    return {
      allowed: true,
      shouldDeductStock: !current.stockDeducted,
      shouldRestoreStock: false,
    };
  }

  if (targetStatus === 'Processing') {
    if (current.status !== 'Confirmed') {
      return {
        allowed: false,
        shouldDeductStock: false,
        shouldRestoreStock: false,
        reason: 'Order must be Confirmed before Processing.',
      };
    }
    return {
      allowed: true,
      shouldDeductStock: !current.stockDeducted,
      shouldRestoreStock: false,
    };
  }

  if (targetStatus === 'Completed') {
    if (current.status !== 'Confirmed' && current.status !== 'Processing') {
      return {
        allowed: false,
        shouldDeductStock: false,
        shouldRestoreStock: false,
        reason: 'Order must be Confirmed or Processing before Completed.',
      };
    }
    return {
      allowed: true,
      shouldDeductStock: !current.stockDeducted,
      shouldRestoreStock: false,
    };
  }

  if (targetStatus === 'Cancelled') {
    return {
      allowed: true,
      shouldDeductStock: false,
      shouldRestoreStock: current.stockDeducted && !current.stockRestored,
    };
  }

  return {
    allowed: false,
    shouldDeductStock: false,
    shouldRestoreStock: false,
    reason: `Unsupported status transition to ${targetStatus}.`,
  };
}

export function calculateSaleLineTotals(
  items: Array<{
    quantity: number;
    unitPurchasePrice: number;
    unitSellingPrice: number;
    discountAmount?: number;
  }>,
  orderDiscount = 0
) {
  let subtotal = 0;
  let totalCost = 0;
  let itemDiscountSum = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    const sell = Number(item.unitSellingPrice) || 0;
    const cost = Number(item.unitPurchasePrice) || 0;
    const itemDisc = Math.max(0, Number(item.discountAmount) || 0);
    subtotal += qty * sell;
    totalCost += qty * cost;
    itemDiscountSum += itemDisc;
  }

  const totalDiscount = roundMoney(itemDiscountSum + Math.max(0, orderDiscount), 2);
  const totalAmount = roundMoney(Math.max(0, subtotal - totalDiscount), 2);
  const grossProfit = roundMoney(totalAmount - totalCost, 2);

  return {
    subtotal: roundMoney(subtotal, 2),
    discountAmount: totalDiscount,
    totalAmount,
    totalCost: roundMoney(totalCost, 2),
    grossProfit,
  };
}
