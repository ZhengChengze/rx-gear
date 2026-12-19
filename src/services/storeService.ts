import { and, desc, eq, gte, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { ensureDatabaseSeeded } from '../db/seed.ts';
import {
  auditLogs,
  brands,
  categories,
  currencies,
  customers,
  exchangeRates,
  expenseCategories,
  expenses,
  inventory,
  inventoryAdjustments,
  inventoryLocations,
  inventoryLosses,
  notifications,
  orderItems,
  orders,
  payments,
  permissions,
  productImages,
  products,
  productSerialNumbers,
  productSpecifications,
  productVariants,
  refunds,
  rolePermissions,
  roles,
  saleItems,
  sales,
  stockMovements,
  storeSettings,
  userRoles,
  profiles,
  warranties,
} from '../db/schema.ts';
import {
  calculateProductMargin,
  calculateSaleLineTotals,
  computeOrderStatusTransition,
  computeStockTransition,
  MovementType,
  OrderStatus,
} from '../shared/commerce.ts';
import { emitDomainEvent } from '../lib/events.ts';
import {
  RX_GEAR_DEFAULT_INFO,
  mergeAdminPanelModules,
  mergeStorefrontConfig,
} from '../shared/storeConfig.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export async function getStoreConfig() {
  try {
    await ensureDatabaseSeeded();
    const [settings] = await db.select().from(storeSettings).limit(1);
    const [latestRate] = await db
      .select()
      .from(exchangeRates)
      .orderBy(desc(exchangeRates.effectiveFrom))
      .limit(1);
    const allCurrencies = await db.select().from(currencies);
    const baseSettings = settings ?? RX_GEAR_DEFAULT_INFO;
    return {
      settings: {
        ...baseSettings,
        storefrontConfig: mergeStorefrontConfig((settings as any)?.storefrontConfig),
        adminPanelConfig: mergeAdminPanelModules((settings as any)?.adminPanelConfig),
      },
      exchangeRate: latestRate ? Number(latestRate.rate) : 4100,
      latestRateRecord: latestRate ?? null,
      currencies: allCurrencies,
    };
  } catch (error) {
    console.error('getStoreConfig failed:', error);
    throw new Error('Failed to load store configuration.', { cause: error });
  }
}

export async function listCatalogProducts(options: { includeHidden?: boolean } = {}) {
  try {
    await ensureDatabaseSeeded();
    const [allProducts, allCats, allBrands, allImgs, allSpecs, allInv, allLocs] =
      await Promise.all([
        options.includeHidden
          ? db.select().from(products).orderBy(desc(products.createdAt))
          : db
              .select()
              .from(products)
              .where(eq(products.isPublic, true))
              .orderBy(desc(products.isFeatured), desc(products.createdAt)),
        db.select().from(categories).orderBy(categories.sortOrder, categories.name),
        db.select().from(brands).orderBy(brands.name),
        db.select().from(productImages).orderBy(productImages.sortOrder),
        db.select().from(productSpecifications).orderBy(productSpecifications.sortOrder),
        db.select().from(inventory),
        db.select().from(inventoryLocations),
      ]);

    const catMap = new Map(allCats.map((c) => [c.id, c]));
    const brandMap = new Map(allBrands.map((b) => [b.id, b]));
    const locMap = new Map(allLocs.map((l) => [l.id, l]));

    const imgsByProduct = new Map<string, typeof allImgs>();
    for (const img of allImgs) {
      const list = imgsByProduct.get(img.productId) ?? [];
      list.push(img);
      imgsByProduct.set(img.productId, list);
    }

    const specsByProduct = new Map<string, typeof allSpecs>();
    for (const spec of allSpecs) {
      const list = specsByProduct.get(spec.productId) ?? [];
      list.push(spec);
      specsByProduct.set(spec.productId, list);
    }

    const invByProduct = new Map<
      string,
      Array<{ locationId: string; locationName: string; quantity: number; reservedQty: number }>
    >();
    const totalQtyByProduct = new Map<string, number>();

    for (const row of allInv) {
      const loc = locMap.get(row.locationId);
      const list = invByProduct.get(row.productId) ?? [];
      list.push({
        locationId: row.locationId,
        locationName: loc?.name ?? 'Warehouse',
        quantity: row.quantity,
        reservedQty: row.reservedQty,
      });
      invByProduct.set(row.productId, list);
      totalQtyByProduct.set(
        row.productId,
        (totalQtyByProduct.get(row.productId) ?? 0) + row.quantity
      );
    }

    return {
      categories: allCats,
      brands: allBrands,
      locations: allLocs,
      products: allProducts.map((p) => {
        const cat = catMap.get(p.categoryId);
        const brand = brandMap.get(p.brandId);
        const imgs = imgsByProduct.get(p.id) ?? [];
        const specs = specsByProduct.get(p.id) ?? [];
        const stockQuantity = totalQtyByProduct.get(p.id) ?? 0;
        const margin = calculateProductMargin(
          p.purchasePrice,
          p.sellingPrice,
          p.discountPrice
        );
        return {
          ...p,
          purchasePrice: Number(p.purchasePrice),
          sellingPrice: Number(p.sellingPrice),
          discountPrice: p.discountPrice ? Number(p.discountPrice) : null,
          effectiveSellingPrice: margin.effectiveSelling,
          grossProfit: margin.grossProfit,
          marginPercent: margin.marginPercent,
          categoryName: cat?.name ?? 'Other',
          categorySlug: cat?.slug ?? 'other',
          brandName: brand?.name ?? 'Generic',
          brandSlug: brand?.slug ?? 'generic',
          stockQuantity,
          inventoryByLocation: invByProduct.get(p.id) ?? [],
          images: imgs,
          primaryImage: imgs.find((i) => i.isPrimary)?.url ?? imgs[0]?.url ?? null,
          specifications: specs,
        };
      }),
    };
  } catch (error) {
    console.error('listCatalogProducts failed:', error);
    throw new Error('Failed to load product catalog.', { cause: error });
  }
}

export async function createStorefrontOrder(input: {
  customerName: string;
  customerPhone: string;
  telegramUsername?: string | null;
  deliveryAddress?: string | null;
  orderNotes?: string | null;
  currencyCode: 'USD' | 'KHR';
  items: Array<{ productId: string; quantity: number }>;
}) {
  try {
    await ensureDatabaseSeeded();

    const createdOrder = await db.transaction(async (tx) => {
      const [latestRateRow] = await tx
        .select()
        .from(exchangeRates)
        .orderBy(desc(exchangeRates.effectiveFrom))
        .limit(1);
      const rate = latestRateRow ? latestRateRow.rate : '4100.0000';

      const productIds = input.items.map((i) => i.productId);
      const dbProducts = await tx
        .select()
        .from(products)
        .where(and(inArray(products.id, productIds), eq(products.isPublic, true)));

      const prodMap = new Map(dbProducts.map((p) => [p.id, p]));
      const invRows = await tx
        .select()
        .from(inventory)
        .where(inArray(inventory.productId, productIds));

      const qtyByProduct = new Map<string, number>();
      for (const r of invRows) {
        qtyByProduct.set(r.productId, (qtyByProduct.get(r.productId) ?? 0) + r.quantity);
      }

      const lineItems: Array<{
        productId: string;
        productName: string;
        sku: string;
        quantity: number;
        unitPurchasePrice: string;
        unitSellingPrice: string;
        lineTotal: string;
      }> = [];

      let subtotal = 0;

      for (const reqItem of input.items) {
        const prod = prodMap.get(reqItem.productId);
        if (!prod) {
          throw new Error('One or more products are unavailable or no longer active.');
        }
        const available = qtyByProduct.get(prod.id) ?? 0;
        if (available < reqItem.quantity) {
          throw new Error(
            `Insufficient stock for ${prod.name} (${available} available, requested ${reqItem.quantity}).`
          );
        }

        const unitSell = prod.discountPrice && Number(prod.discountPrice) > 0 && Number(prod.discountPrice) < Number(prod.sellingPrice)
          ? Number(prod.discountPrice)
          : Number(prod.sellingPrice);
        const lineTotal = Number((unitSell * reqItem.quantity).toFixed(2));
        subtotal += lineTotal;

        lineItems.push({
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          quantity: reqItem.quantity,
          unitPurchasePrice: Number(prod.purchasePrice).toFixed(2),
          unitSellingPrice: unitSell.toFixed(2),
          lineTotal: lineTotal.toFixed(2),
        });
      }

      // Create or find customer by phone
      const [existingCust] = await tx
        .select()
        .from(customers)
        .where(eq(customers.phone, input.customerPhone))
        .limit(1);

      let customerId = existingCust?.id;
      if (!customerId) {
        const [newCust] = await tx
          .insert(customers)
          .values({
            fullName: input.customerName,
            phone: input.customerPhone,
            telegramUsername: input.telegramUsername || null,
            address: input.deliveryAddress || null,
          })
          .returning();
        customerId = newCust.id;
      } else {
        await tx
          .update(customers)
          .set({
            fullName: input.customerName,
            telegramUsername: input.telegramUsername || existingCust.telegramUsername,
            address: input.deliveryAddress || existingCust.address,
            updatedAt: new Date(),
          })
          .where(eq(customers.id, customerId));
      }

      const suffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `ORD-${new Date().getFullYear()}-${suffix}`;

      // NOTE: Stock is NOT deducted here per spec; deducted only when Admin confirms the order.
      const [insertedOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          customerId,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          telegramUsername: input.telegramUsername || null,
          deliveryAddress: input.deliveryAddress || null,
          orderNotes: input.orderNotes || null,
          status: 'Pending',
          currencyCode: input.currencyCode,
          exchangeRate: rate,
          subtotal: subtotal.toFixed(2),
          totalAmount: subtotal.toFixed(2),
          stockDeducted: false,
          stockRestored: false,
        })
        .returning();

      await tx.insert(orderItems).values(
        lineItems.map((li) => ({
          orderId: insertedOrder.id,
          ...li,
        }))
      );

      await tx.insert(notifications).values({
        title: `New Storefront Order ${orderNumber}`,
        message: `${input.customerName} submitted an order totaling $${subtotal.toFixed(2)}.`,
        severity: 'info',
        linkSection: 'orders',
      });

      return {
        ...insertedOrder,
        items: lineItems,
      };
    });

    emitDomainEvent('order_updated', {
      orderId: createdOrder.id,
      orderNumber: createdOrder.orderNumber,
      status: createdOrder.status,
    });

    return createdOrder;
  } catch (error: any) {
    console.error('createStorefrontOrder failed:', error);
    throw new Error(error.message || 'Failed to submit order.', { cause: error });
  }
}

export async function lookupOrderByNumber(orderNumber: string) {
  try {
    await ensureDatabaseSeeded();
    const normalized = orderNumber.trim().toUpperCase();
    const [orderRow] = await db
      .select()
      .from(orders)
      .where(ilike(orders.orderNumber, normalized))
      .limit(1);
    if (!orderRow) return null;
    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderRow.id));
    return { ...orderRow, items };
  } catch (error) {
    console.error('lookupOrderByNumber failed:', error);
    throw new Error('Failed to look up order status.', { cause: error });
  }
}

export async function executeStockMovement(params: {
  productId: string;
  locationId?: string;
  movementType: MovementType;
  quantity: number;
  reason?: string;
  notes?: string;
  unitCost?: number;
  adminProfileId: string;
  adminName: string;
}) {
  try {
    await ensureDatabaseSeeded();

    const result = await db.transaction(async (tx) => {
      const [product] = await tx
        .select()
        .from(products)
        .where(eq(products.id, params.productId));
      if (!product) {
        throw new Error('Product not found.');
      }

      let locationId = params.locationId;
      if (!locationId) {
        const [defaultLoc] = await tx
          .select()
          .from(inventoryLocations)
          .where(eq(inventoryLocations.isDefault, true))
          .limit(1);
        if (!defaultLoc) throw new Error('No default inventory location configured.');
        locationId = defaultLoc.id;
      }

      // Lock inventory row inside transaction to prevent concurrent overselling
      const lockRes = await tx.execute(
        sql`SELECT id, quantity FROM inventory WHERE product_id = ${params.productId} AND location_id = ${locationId} FOR UPDATE`
      );

      let currentQty = 0;
      let invId: string | null = null;
      if (lockRes.rows.length > 0) {
        invId = String(lockRes.rows[0].id);
        currentQty = Number(lockRes.rows[0].quantity);
      }

      const transition = computeStockTransition(
        currentQty,
        params.movementType,
        params.quantity
      );

      if (invId) {
        await tx
          .update(inventory)
          .set({ quantity: transition.newQty, updatedAt: new Date() })
          .where(eq(inventory.id, invId));
      } else {
        await tx.insert(inventory).values({
          productId: params.productId,
          locationId,
          quantity: transition.newQty,
          reservedQty: 0,
        });
      }

      const cost =
        params.unitCost !== undefined ? params.unitCost : Number(product.purchasePrice);

      const [movement] = await tx
        .insert(stockMovements)
        .values({
          productId: params.productId,
          locationId,
          movementType: params.movementType,
          previousQty: transition.previousQty,
          newQty: transition.newQty,
          movementQty: transition.movementQty,
          unitCost: cost.toFixed(2),
          referenceType: 'manual_operation',
          adminProfileId: params.adminProfileId,
          adminName: params.adminName,
          notes: params.notes || params.reason || null,
        })
        .returning();

      if (params.movementType === 'ADJUSTMENT') {
        await tx.insert(inventoryAdjustments).values({
          productId: params.productId,
          locationId,
          previousQty: transition.previousQty,
          newQty: transition.newQty,
          reason: params.reason || 'Manual count reconciliation',
          notes: params.notes || null,
          adminProfileId: params.adminProfileId,
        });
      }

      if (params.movementType === 'LOST' || params.movementType === 'DAMAGED') {
        const lostQty = Math.abs(transition.movementQty);
        const totalLoss = Number((lostQty * cost).toFixed(2));
        await tx.insert(inventoryLosses).values({
          productId: params.productId,
          locationId,
          lossType: params.movementType,
          quantity: lostQty,
          unitPurchaseCost: cost.toFixed(2),
          totalLossValue: totalLoss.toFixed(2),
          reason: params.reason || params.notes || 'Recorded by administrator',
          staffProfileId: params.adminProfileId,
          staffName: params.adminName,
        });
      }

      if (transition.newQty <= product.minStockLevel) {
        await tx.insert(notifications).values({
          title:
            transition.newQty === 0
              ? `Out of Stock: ${product.name}`
              : `Low Stock Alert: ${product.name}`,
          message: `Stock is now ${transition.newQty} (min threshold ${product.minStockLevel}).`,
          severity: transition.newQty === 0 ? 'critical' : 'warning',
          linkSection: 'inventory',
        });
      }

      await tx.insert(auditLogs).values({
        actorProfileId: params.adminProfileId,
        actorName: params.adminName,
        action: `INVENTORY_${params.movementType}`,
        entityType: 'product',
        entityId: params.productId,
        details: {
          sku: product.sku,
          previousQty: transition.previousQty,
          newQty: transition.newQty,
          delta: transition.movementQty,
          reason: params.reason,
        },
      });

      return movement;
    });

    emitDomainEvent('inventory_updated', {
      productId: params.productId,
      movementType: params.movementType,
    });

    return result;
  } catch (error: any) {
    console.error('executeStockMovement failed:', error);
    throw new Error(error.message || 'Failed to update inventory.', { cause: error });
  }
}

export async function transitionOrderStatus(params: {
  orderId: string;
  targetStatus: OrderStatus;
  adminProfileId: string;
  adminName: string;
}) {
  try {
    await ensureDatabaseSeeded();

    const updated = await db.transaction(async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, params.orderId));
      if (!order) throw new Error('Order not found.');

      const transition = computeOrderStatusTransition(
        {
          status: order.status as OrderStatus,
          stockDeducted: order.stockDeducted,
          stockRestored: order.stockRestored,
        },
        params.targetStatus
      );

      if (!transition.allowed) {
        throw new Error(transition.reason || 'Invalid order transition.');
      }

      const items = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, order.id));

      const [defaultLoc] = await tx
        .select()
        .from(inventoryLocations)
        .where(eq(inventoryLocations.isDefault, true))
        .limit(1);
      if (!defaultLoc) throw new Error('No default inventory location found.');

      let nextDeducted = order.stockDeducted;
      let nextRestored = order.stockRestored;

      if (transition.shouldDeductStock) {
        for (const item of items) {
          const lockRes = await tx.execute(
            sql`SELECT id, quantity FROM inventory WHERE product_id = ${item.productId} AND location_id = ${defaultLoc.id} FOR UPDATE`
          );
          const currentQty = lockRes.rows.length > 0 ? Number(lockRes.rows[0].quantity) : 0;
          const stockStep = computeStockTransition(currentQty, 'STOCK_OUT', item.quantity);

          if (lockRes.rows.length > 0) {
            await tx
              .update(inventory)
              .set({ quantity: stockStep.newQty, updatedAt: new Date() })
              .where(eq(inventory.id, String(lockRes.rows[0].id)));
          } else {
            throw new Error(`No inventory record for ${item.productName}.`);
          }

          await tx
            .update(products)
            .set({ salesCount: sql`${products.salesCount} + ${item.quantity}` })
            .where(eq(products.id, item.productId));

          await tx.insert(stockMovements).values({
            productId: item.productId,
            locationId: defaultLoc.id,
            movementType: 'STOCK_OUT',
            previousQty: stockStep.previousQty,
            newQty: stockStep.newQty,
            movementQty: stockStep.movementQty,
            unitCost: item.unitPurchasePrice,
            referenceType: 'order_confirm',
            referenceId: order.id,
            adminProfileId: params.adminProfileId,
            adminName: params.adminName,
            notes: `Order ${order.orderNumber} confirmed`,
          });
        }
        nextDeducted = true;
      }

      if (transition.shouldRestoreStock) {
        for (const item of items) {
          const lockRes = await tx.execute(
            sql`SELECT id, quantity FROM inventory WHERE product_id = ${item.productId} AND location_id = ${defaultLoc.id} FOR UPDATE`
          );
          const currentQty = lockRes.rows.length > 0 ? Number(lockRes.rows[0].quantity) : 0;
          const stockStep = computeStockTransition(currentQty, 'RETURN', item.quantity);

          if (lockRes.rows.length > 0) {
            await tx
              .update(inventory)
              .set({ quantity: stockStep.newQty, updatedAt: new Date() })
              .where(eq(inventory.id, String(lockRes.rows[0].id)));
          }

          await tx.insert(stockMovements).values({
            productId: item.productId,
            locationId: defaultLoc.id,
            movementType: 'RETURN',
            previousQty: stockStep.previousQty,
            newQty: stockStep.newQty,
            movementQty: stockStep.movementQty,
            unitCost: item.unitPurchasePrice,
            referenceType: 'order_cancel_restore',
            referenceId: order.id,
            adminProfileId: params.adminProfileId,
            adminName: params.adminName,
            notes: `Stock restored on cancellation of ${order.orderNumber}`,
          });
        }
        nextRestored = true;
      }

      const [updatedOrder] = await tx
        .update(orders)
        .set({
          status: params.targetStatus,
          stockDeducted: nextDeducted,
          stockRestored: nextRestored,
          confirmedByProfileId:
            params.targetStatus === 'Confirmed'
              ? params.adminProfileId
              : order.confirmedByProfileId,
          confirmedAt:
            params.targetStatus === 'Confirmed' ? new Date() : order.confirmedAt,
          cancelledAt:
            params.targetStatus === 'Cancelled' ? new Date() : order.cancelledAt,
          completedAt:
            params.targetStatus === 'Completed' ? new Date() : order.completedAt,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id))
        .returning();

      if (params.targetStatus === 'Completed') {
        await tx.insert(payments).values({
          orderId: order.id,
          amount: order.totalAmount,
          currencyCode: order.currencyCode,
          exchangeRate: order.exchangeRate,
          paymentMethod: 'Storefront Order Payment',
          status: 'paid',
          referenceCode: order.orderNumber,
        });
      }

      await tx.insert(auditLogs).values({
        actorProfileId: params.adminProfileId,
        actorName: params.adminName,
        action: `ORDER_${params.targetStatus.toUpperCase()}`,
        entityType: 'order',
        entityId: order.id,
        details: {
          orderNumber: order.orderNumber,
          fromStatus: order.status,
          toStatus: params.targetStatus,
          stockDeducted: nextDeducted,
          stockRestored: nextRestored,
        },
      });

      return updatedOrder;
    });

    emitDomainEvent('order_updated', {
      orderId: updated.id,
      status: updated.status,
    });
    emitDomainEvent('inventory_updated', { orderId: updated.id });

    return updated;
  } catch (error: any) {
    console.error('transitionOrderStatus failed:', error);
    throw new Error(error.message || 'Failed to update order status.', { cause: error });
  }
}

export async function createPosSale(params: {
  customerName?: string | null;
  customerPhone?: string | null;
  paymentMethod: string;
  discountAmount: number;
  currencyCode: 'USD' | 'KHR';
  notes?: string | null;
  items: Array<{
    productId: string;
    quantity: number;
    discountAmount?: number;
    serialNumberIds?: string[];
  }>;
  cashierProfileId: string;
  cashierName: string;
}) {
  try {
    await ensureDatabaseSeeded();

    const saleResult = await db.transaction(async (tx) => {
      const [latestRateRow] = await tx
        .select()
        .from(exchangeRates)
        .orderBy(desc(exchangeRates.effectiveFrom))
        .limit(1);
      const rate = latestRateRow ? latestRateRow.rate : '4100.0000';

      const [defaultLoc] = await tx
        .select()
        .from(inventoryLocations)
        .where(eq(inventoryLocations.isDefault, true))
        .limit(1);
      if (!defaultLoc) throw new Error('Default inventory location missing.');

      let customerId: string | null = null;
      if (params.customerName && params.customerPhone) {
        const [existingCust] = await tx
          .select()
          .from(customers)
          .where(eq(customers.phone, params.customerPhone))
          .limit(1);
        if (existingCust) {
          customerId = existingCust.id;
        } else {
          const [newCust] = await tx
            .insert(customers)
            .values({
              fullName: params.customerName,
              phone: params.customerPhone,
            })
            .returning();
          customerId = newCust.id;
        }
      }

      const lineCalculations: Array<{
        product: typeof products.$inferSelect;
        quantity: number;
        unitPurchasePrice: number;
        unitSellingPrice: number;
        discountAmount: number;
        lineTotal: number;
        serialNumberIds?: string[];
      }> = [];

      for (const reqItem of params.items) {
        const [prod] = await tx
          .select()
          .from(products)
          .where(eq(products.id, reqItem.productId));
        if (!prod) throw new Error('Selected product not found.');

        const lockRes = await tx.execute(
          sql`SELECT id, quantity FROM inventory WHERE product_id = ${prod.id} AND location_id = ${defaultLoc.id} FOR UPDATE`
        );
        const currentQty = lockRes.rows.length > 0 ? Number(lockRes.rows[0].quantity) : 0;
        const transition = computeStockTransition(currentQty, 'STOCK_OUT', reqItem.quantity);

        if (lockRes.rows.length > 0) {
          await tx
            .update(inventory)
            .set({ quantity: transition.newQty, updatedAt: new Date() })
            .where(eq(inventory.id, String(lockRes.rows[0].id)));
        }

        const margin = calculateProductMargin(
          prod.purchasePrice,
          prod.sellingPrice,
          prod.discountPrice
        );
        const itemDisc = Math.max(0, reqItem.discountAmount || 0);
        const lineTotal = Math.max(0, margin.effectiveSelling * reqItem.quantity - itemDisc);

        lineCalculations.push({
          product: prod,
          quantity: reqItem.quantity,
          unitPurchasePrice: margin.purchasePrice,
          unitSellingPrice: margin.effectiveSelling,
          discountAmount: itemDisc,
          lineTotal,
          serialNumberIds: reqItem.serialNumberIds,
        });

        await tx
          .update(products)
          .set({ salesCount: sql`${products.salesCount} + ${reqItem.quantity}` })
          .where(eq(products.id, prod.id));

        await tx.insert(stockMovements).values({
          productId: prod.id,
          locationId: defaultLoc.id,
          movementType: 'STOCK_OUT',
          previousQty: transition.previousQty,
          newQty: transition.newQty,
          movementQty: transition.movementQty,
          unitCost: margin.purchasePrice.toFixed(2),
          referenceType: 'pos_sale',
          adminProfileId: params.cashierProfileId,
          adminName: params.cashierName,
          notes: `POS sale deduction`,
        });
      }

      const totals = calculateSaleLineTotals(
        lineCalculations.map((l) => ({
          quantity: l.quantity,
          unitPurchasePrice: l.unitPurchasePrice,
          unitSellingPrice: l.unitSellingPrice,
          discountAmount: l.discountAmount,
        })),
        params.discountAmount
      );

      const receiptNumber = `INV-${new Date().getFullYear()}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;

      const [saleRow] = await tx
        .insert(sales)
        .values({
          receiptNumber,
          customerId,
          customerName: params.customerName || 'Walk-in Customer',
          currencyCode: params.currencyCode,
          exchangeRate: rate,
          subtotal: totals.subtotal.toFixed(2),
          discountAmount: totals.discountAmount.toFixed(2),
          totalAmount: totals.totalAmount.toFixed(2),
          totalCost: totals.totalCost.toFixed(2),
          paymentMethod: params.paymentMethod,
          status: 'completed',
          cashierProfileId: params.cashierProfileId,
          cashierName: params.cashierName,
          notes: params.notes || null,
        })
        .returning();

      await tx.insert(saleItems).values(
        lineCalculations.map((l) => ({
          saleId: saleRow.id,
          productId: l.product.id,
          productName: l.product.name,
          sku: l.product.sku,
          quantity: l.quantity,
          unitPurchasePrice: l.unitPurchasePrice.toFixed(2),
          unitSellingPrice: l.unitSellingPrice.toFixed(2),
          discountAmount: l.discountAmount.toFixed(2),
          lineTotal: l.lineTotal.toFixed(2),
        }))
      );

      await tx.insert(payments).values({
        saleId: saleRow.id,
        amount: totals.totalAmount.toFixed(2),
        currencyCode: params.currencyCode,
        exchangeRate: rate,
        paymentMethod: params.paymentMethod,
        status: 'paid',
        referenceCode: receiptNumber,
      });

      // Mark serials sold & create warranties
      for (const l of lineCalculations) {
        if (l.serialNumberIds && l.serialNumberIds.length > 0) {
          for (const snId of l.serialNumberIds) {
            await tx
              .update(productSerialNumbers)
              .set({ status: 'sold', saleId: saleRow.id, updatedAt: new Date() })
              .where(eq(productSerialNumbers.id, snId));

            if (l.product.warrantyMonths > 0) {
              const endDate = new Date();
              endDate.setMonth(endDate.getMonth() + l.product.warrantyMonths);
              await tx.insert(warranties).values({
                productId: l.product.id,
                serialNumberId: snId,
                customerId,
                saleId: saleRow.id,
                durationMonths: l.product.warrantyMonths,
                endDate,
                status: 'active',
                notes: `POS Receipt ${receiptNumber}`,
              });
            }
          }
        } else if (l.product.warrantyMonths > 0) {
          const endDate = new Date();
          endDate.setMonth(endDate.getMonth() + l.product.warrantyMonths);
          await tx.insert(warranties).values({
            productId: l.product.id,
            customerId,
            saleId: saleRow.id,
            durationMonths: l.product.warrantyMonths,
            endDate,
            status: 'active',
            notes: `POS Receipt ${receiptNumber}`,
          });
        }
      }

      await tx.insert(auditLogs).values({
        actorProfileId: params.cashierProfileId,
        actorName: params.cashierName,
        action: 'POS_SALE_CREATED',
        entityType: 'sale',
        entityId: saleRow.id,
        details: {
          receiptNumber,
          totalAmount: totals.totalAmount,
          grossProfit: totals.grossProfit,
          itemCount: lineCalculations.length,
        },
      });

      return { ...saleRow, items: lineCalculations };
    });

    emitDomainEvent('sale_created', { saleId: saleResult.id });
    emitDomainEvent('inventory_updated', { saleId: saleResult.id });

    return saleResult;
  } catch (error: any) {
    console.error('createPosSale failed:', error);
    throw new Error(error.message || 'Failed to record sale.', { cause: error });
  }
}

export async function processProductRefund(params: {
  saleId?: string | null;
  orderId?: string | null;
  productId: string;
  quantity: number;
  refundAmount: number;
  reason: string;
  canResell: boolean;
  adminProfileId: string;
  adminName: string;
}) {
  try {
    await ensureDatabaseSeeded();
    const res = await db.transaction(async (tx) => {
      const [prod] = await tx
        .select()
        .from(products)
        .where(eq(products.id, params.productId));
      if (!prod) throw new Error('Product not found.');

      const [defaultLoc] = await tx
        .select()
        .from(inventoryLocations)
        .where(eq(inventoryLocations.isDefault, true))
        .limit(1);
      if (!defaultLoc) throw new Error('Default inventory location missing.');

      const [refundRow] = await tx
        .insert(refunds)
        .values({
          saleId: params.saleId || null,
          orderId: params.orderId || null,
          productId: params.productId,
          quantity: params.quantity,
          refundAmount: params.refundAmount.toFixed(2),
          currencyCode: 'USD',
          reason: params.reason,
          canResell: params.canResell,
          processedByProfileId: params.adminProfileId,
          processedByName: params.adminName,
        })
        .returning();

      const lockRes = await tx.execute(
        sql`SELECT id, quantity FROM inventory WHERE product_id = ${params.productId} AND location_id = ${defaultLoc.id} FOR UPDATE`
      );
      const currentQty = lockRes.rows.length > 0 ? Number(lockRes.rows[0].quantity) : 0;

      if (params.canResell) {
        const transition = computeStockTransition(currentQty, 'RETURN', params.quantity);
        if (lockRes.rows.length > 0) {
          await tx
            .update(inventory)
            .set({ quantity: transition.newQty, updatedAt: new Date() })
            .where(eq(inventory.id, String(lockRes.rows[0].id)));
        }
        await tx.insert(stockMovements).values({
          productId: params.productId,
          locationId: defaultLoc.id,
          movementType: 'RETURN',
          previousQty: transition.previousQty,
          newQty: transition.newQty,
          movementQty: transition.movementQty,
          unitCost: prod.purchasePrice,
          referenceType: 'refund',
          referenceId: refundRow.id,
          adminProfileId: params.adminProfileId,
          adminName: params.adminName,
          notes: `Resellable return: ${params.reason}`,
        });
      } else {
        const lossCost = Number(prod.purchasePrice);
        await tx.insert(inventoryLosses).values({
          productId: params.productId,
          locationId: defaultLoc.id,
          lossType: 'DAMAGED',
          quantity: params.quantity,
          unitPurchaseCost: lossCost.toFixed(2),
          totalLossValue: (lossCost * params.quantity).toFixed(2),
          reason: `Non-resellable return: ${params.reason}`,
          staffProfileId: params.adminProfileId,
          staffName: params.adminName,
        });
        await tx.insert(stockMovements).values({
          productId: params.productId,
          locationId: defaultLoc.id,
          movementType: 'RETURN',
          previousQty: currentQty,
          newQty: currentQty,
          movementQty: 0,
          unitCost: prod.purchasePrice,
          referenceType: 'refund_defective',
          referenceId: refundRow.id,
          adminProfileId: params.adminProfileId,
          adminName: params.adminName,
          notes: `Defective return (not restocked): ${params.reason}`,
        });
      }

      await tx.insert(auditLogs).values({
        actorProfileId: params.adminProfileId,
        actorName: params.adminName,
        action: 'REFUND_PROCESSED',
        entityType: 'refund',
        entityId: refundRow.id,
        details: {
          productId: params.productId,
          quantity: params.quantity,
          refundAmount: params.refundAmount,
          canResell: params.canResell,
        },
      });

      return refundRow;
    });

    emitDomainEvent('inventory_updated', { refundId: res.id });
    return res;
  } catch (error: any) {
    console.error('processProductRefund failed:', error);
    throw new Error(error.message || 'Failed to process refund.', { cause: error });
  }
}

export async function getAdminDashboardAnalytics(filters?: {
  categoryId?: string;
  startDate?: string;
  endDate?: string;
}) {
  try {
    await ensureDatabaseSeeded();
    const catalog = await listCatalogProducts({ includeHidden: true });
    const [allSales, allSaleItems, allOrders, allLosses, allExpenses, recentMovements, recentLogs, unreadNotifs] =
      await Promise.all([
        db.select().from(sales).orderBy(desc(sales.createdAt)),
        db.select().from(saleItems),
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(inventoryLosses).orderBy(desc(inventoryLosses.lossDate)),
        db.select().from(expenses).orderBy(desc(expenses.expenseDate)),
        db.select().from(stockMovements).orderBy(desc(stockMovements.createdAt)).limit(40),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(25),
        db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(20),
      ]);

    const filteredProducts = filters?.categoryId
      ? catalog.products.filter((p) => p.categoryId === filters.categoryId)
      : catalog.products;

    const totalProducts = filteredProducts.length;
    const totalStockQuantity = filteredProducts.reduce((acc, p) => acc + p.stockQuantity, 0);
    const totalPurchaseValue = filteredProducts.reduce(
      (acc, p) => acc + p.purchasePrice * p.stockQuantity,
      0
    );
    const estimatedSellingValue = filteredProducts.reduce(
      (acc, p) => acc + p.effectiveSellingPrice * p.stockQuantity,
      0
    );
    const lowStockProducts = filteredProducts.filter(
      (p) => p.stockQuantity > 0 && p.stockQuantity <= p.minStockLevel
    );
    const outOfStockProducts = filteredProducts.filter((p) => p.stockQuantity === 0);

    const startMs = filters?.startDate ? new Date(filters.startDate).getTime() : null;
    const endMs = filters?.endDate ? new Date(filters.endDate).getTime() + 86400000 : null;

    const inDateWindow = (d: Date) => {
      const t = new Date(d).getTime();
      if (startMs && t < startMs) return false;
      if (endMs && t > endMs) return false;
      return true;
    };

    const filteredSales = allSales.filter((s) => inDateWindow(s.createdAt));
    const completedOrders = allOrders.filter(
      (o) => o.status === 'Completed' && inDateWindow(o.createdAt)
    );
    const filteredLosses = allLosses.filter((l) => inDateWindow(l.lossDate));
    const filteredExpenses = allExpenses.filter((e) => inDateWindow(e.expenseDate));

    const posRevenue = filteredSales.reduce((acc, s) => acc + Number(s.totalAmount), 0);
    const posCost = filteredSales.reduce((acc, s) => acc + Number(s.totalCost), 0);
    const posDiscounts = filteredSales.reduce((acc, s) => acc + Number(s.discountAmount), 0);

    const orderRevenue = completedOrders.reduce((acc, o) => acc + Number(o.totalAmount), 0);
    const totalRevenue = Number((posRevenue + orderRevenue).toFixed(2));
    const estimatedGrossProfit = Number((posRevenue - posCost).toFixed(2));
    const totalLostValue = Number(
      filteredLosses.reduce((acc, l) => acc + Number(l.totalLossValue), 0).toFixed(2)
    );
    const totalOperatingExpenses = Number(
      filteredExpenses.reduce((acc, e) => acc + Number(e.amount), 0).toFixed(2)
    );
    const estimatedNetProfit = Number(
      (estimatedGrossProfit - totalLostValue - totalOperatingExpenses).toFixed(2)
    );

    // Revenue by category from saleItems + completed orders
    const productById = new Map(catalog.products.map((p) => [p.id, p]));
    const revenueByCategoryMap = new Map<string, number>();
    for (const si of allSaleItems) {
      const p = productById.get(si.productId);
      const catName = p?.categoryName ?? 'Other';
      revenueByCategoryMap.set(
        catName,
        (revenueByCategoryMap.get(catName) ?? 0) + Number(si.lineTotal)
      );
    }

    // Inventory value by category
    const stockValueByCategory = new Map<string, { category: string; value: number; units: number }>();
    for (const p of filteredProducts) {
      const entry = stockValueByCategory.get(p.categoryName) ?? {
        category: p.categoryName,
        value: 0,
        units: 0,
      };
      entry.value += p.purchasePrice * p.stockQuantity;
      entry.units += p.stockQuantity;
      stockValueByCategory.set(p.categoryName, entry);
    }

    return {
      kpis: {
        totalProducts,
        totalStockQuantity,
        totalPurchaseValue: Number(totalPurchaseValue.toFixed(2)),
        estimatedSellingValue: Number(estimatedSellingValue.toFixed(2)),
        totalSalesCount: filteredSales.length + completedOrders.length,
        totalRevenue,
        totalDiscounts: Number(posDiscounts.toFixed(2)),
        estimatedGrossProfit,
        totalLostValue,
        totalOperatingExpenses,
        estimatedNetProfit,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
        pendingOrdersCount: allOrders.filter((o) => o.status === 'Pending').length,
      },
      lowStockProducts,
      outOfStockProducts,
      recentMovements: recentMovements.map((m) => ({
        ...m,
        productName: productById.get(m.productId)?.name ?? 'Unknown SKU',
        sku: productById.get(m.productId)?.sku ?? '',
      })),
      recentLogs,
      notifications: unreadNotifs,
      charts: {
        revenueByCategory: Array.from(revenueByCategoryMap.entries()).map(
          ([category, revenue]) => ({ category, revenue: Number(revenue.toFixed(2)) })
        ),
        inventoryByCategory: Array.from(stockValueByCategory.values())
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
      },
      salesHistory: filteredSales,
    };
  } catch (error) {
    console.error('getAdminDashboardAnalytics failed:', error);
    throw new Error('Failed to load dashboard analytics.', { cause: error });
  }
}

export async function clearAllOperationalData(actor: { id: string; fullName: string }) {
  try {
    await ensureDatabaseSeeded();
    await db.transaction(async (tx) => {
      await tx.delete(refunds);
      await tx.delete(payments);
      await tx.delete(orderItems);
      await tx.delete(orders);
      await tx.delete(saleItems);
      await tx.delete(sales);
      await tx.delete(warranties);
      await tx.delete(productSerialNumbers);
      await tx.delete(inventoryLosses);
      await tx.delete(inventoryAdjustments);
      await tx.delete(stockMovements);
      await tx.delete(inventory);
      await tx.delete(productSpecifications);
      await tx.delete(productVariants);
      await tx.delete(productImages);
      await tx.delete(products);
      await tx.delete(customers);
      await tx.delete(expenses);
      await tx.delete(notifications);
      await tx.delete(auditLogs);

      await tx.insert(auditLogs).values({
        actorProfileId: actor.id,
        actorName: actor.fullName,
        action: 'SYSTEM_DATA_RESET_TO_ZERO',
        entityType: 'system',
        details: { clearedAt: new Date().toISOString() },
      });
    });

    emitDomainEvent('product_updated', { reset: true });
    emitDomainEvent('inventory_updated', { reset: true });
    emitDomainEvent('order_updated', { reset: true });
    emitDomainEvent('sale_created', { reset: true });
    return { reset: true };
  } catch (error: any) {
    console.error('clearAllOperationalData failed:', error);
    throw new Error(error.message || 'Failed to reset operational data.', { cause: error });
  }
}

export { slugify };
