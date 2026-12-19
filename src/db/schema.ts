import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// ============================================================================
// 1. AUTHENTICATION & RBAC
// ============================================================================

export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    avatarUrl: text('avatar_url'),
    phone: text('phone'),
    passwordHash: text('password_hash'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('profiles_email_idx').on(t.email)]
);

export const roles = pgTable('roles', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(), // 'Super Admin', 'Admin', 'Staff'
  description: text('description'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const permissions = pgTable('permissions', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: text('key').notNull().unique(),
  label: text('label').notNull(),
  description: text('description'),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionId: uuid('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
  },
  (t) => [uniqueIndex('role_permissions_unique_idx').on(t.roleId, t.permissionId)]
);

export const userRoles = pgTable(
  'user_roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    profileId: uuid('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    roleId: uuid('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    assignedAt: timestamp('assigned_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('user_roles_unique_idx').on(t.profileId, t.roleId)]
);

// ============================================================================
// 2. PRODUCTS, CATEGORIES, BRANDS
// ============================================================================

export const categories = pgTable('categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  sortOrder: integer('sort_order').notNull().default(0),
  isDefault: boolean('is_default').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const brands = pgTable('brands', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  website: text('website'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    sku: text('sku').notNull().unique(),
    barcode: text('barcode'),
    model: text('model').notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    brandId: uuid('brand_id')
      .notNull()
      .references(() => brands.id, { onDelete: 'restrict' }),
    description: text('description').notNull(),
    purchasePrice: numeric('purchase_price', { precision: 14, scale: 2 }).notNull(),
    sellingPrice: numeric('selling_price', { precision: 14, scale: 2 }).notNull(),
    discountPrice: numeric('discount_price', { precision: 14, scale: 2 }),
    currencyCode: text('currency_code').notNull().default('USD'),
    condition: text('condition').notNull().default('Brand New'), // Brand New | Used | Refurbished | Open Box
    serialTracked: boolean('serial_tracked').notNull().default(false),
    warrantyMonths: integer('warranty_months').notNull().default(12),
    warrantyTerms: text('warranty_terms'),
    minStockLevel: integer('min_stock_level').notNull().default(3),
    isPublic: boolean('is_public').notNull().default(true),
    isFeatured: boolean('is_featured').notNull().default(false),
    salesCount: integer('sales_count').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('products_category_idx').on(t.categoryId),
    index('products_brand_idx').on(t.brandId),
    index('products_public_featured_idx').on(t.isPublic, t.isFeatured),
  ]
);

export const productImages = pgTable(
  'product_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    url: text('url').notNull(),
    altText: text('alt_text'),
    isPrimary: boolean('is_primary').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [index('product_images_product_idx').on(t.productId)]
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    skuSuffix: text('sku_suffix').notNull(),
    priceDelta: numeric('price_delta', { precision: 14, scale: 2 }).notNull().default('0.00'),
    stockQty: integer('stock_qty').notNull().default(0),
  },
  (t) => [index('product_variants_product_idx').on(t.productId)]
);

export const productSpecifications = pgTable(
  'product_specifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    specKey: text('spec_key').notNull(),
    specValue: text('spec_value').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
  },
  (t) => [index('product_specs_product_idx').on(t.productId)]
);

// ============================================================================
// 3. INVENTORY & IMMUTABLE STOCK MOVEMENTS
// ============================================================================

export const inventoryLocations = pgTable('inventory_locations', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  code: text('code').notNull().unique(),
  address: text('address'),
  isDefault: boolean('is_default').notNull().default(false),
});

export const inventory = pgTable(
  'inventory',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    locationId: uuid('location_id')
      .notNull()
      .references(() => inventoryLocations.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull().default(0),
    reservedQty: integer('reserved_qty').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('inventory_product_location_idx').on(t.productId, t.locationId)]
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    locationId: uuid('location_id')
      .notNull()
      .references(() => inventoryLocations.id, { onDelete: 'restrict' }),
    movementType: text('movement_type').notNull(), // STOCK_IN | STOCK_OUT | LOST | DAMAGED | RETURN | ADJUSTMENT
    previousQty: integer('previous_qty').notNull(),
    newQty: integer('new_qty').notNull(),
    movementQty: integer('movement_qty').notNull(),
    unitCost: numeric('unit_cost', { precision: 14, scale: 2 }),
    referenceType: text('reference_type'),
    referenceId: uuid('reference_id'),
    adminProfileId: uuid('admin_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    adminName: text('admin_name').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('stock_movements_product_idx').on(t.productId),
    index('stock_movements_created_idx').on(t.createdAt),
  ]
);

export const inventoryAdjustments = pgTable(
  'inventory_adjustments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    locationId: uuid('location_id')
      .notNull()
      .references(() => inventoryLocations.id, { onDelete: 'restrict' }),
    previousQty: integer('previous_qty').notNull(),
    newQty: integer('new_qty').notNull(),
    reason: text('reason').notNull(),
    notes: text('notes'),
    adminProfileId: uuid('admin_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('inventory_adjustments_product_idx').on(t.productId)]
);

// ============================================================================
// 4. SERIAL NUMBERS & WARRANTIES
// ============================================================================

export const productSerialNumbers = pgTable(
  'product_serial_numbers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    serialNumber: text('serial_number').notNull().unique(),
    status: text('status').notNull().default('in_stock'), // in_stock | sold | returned | defective | lost
    locationId: uuid('location_id').references(() => inventoryLocations.id, {
      onDelete: 'set null',
    }),
    saleId: uuid('sale_id'),
    orderId: uuid('order_id'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('serial_numbers_product_idx').on(t.productId)]
);

export const warranties = pgTable(
  'warranties',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    serialNumberId: uuid('serial_number_id').references(() => productSerialNumbers.id, {
      onDelete: 'set null',
    }),
    customerId: uuid('customer_id'),
    saleId: uuid('sale_id'),
    orderId: uuid('order_id'),
    durationMonths: integer('duration_months').notNull(),
    startDate: timestamp('start_date').defaultNow().notNull(),
    endDate: timestamp('end_date').notNull(),
    status: text('status').notNull().default('active'), // active | expired | claimed | void
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('warranties_product_idx').on(t.productId)]
);

// ============================================================================
// 5. CURRENCY & STORE SETTINGS
// ============================================================================

export const currencies = pgTable('currencies', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: text('code').notNull().unique(), // USD | KHR
  symbol: text('symbol').notNull(),
  name: text('name').notNull(),
  decimalPlaces: integer('decimal_places').notNull().default(2),
  roundingIncrement: integer('rounding_increment').notNull().default(1),
  isActive: boolean('is_active').notNull().default(true),
});

export const exchangeRates = pgTable(
  'exchange_rates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    baseCurrency: text('base_currency').notNull().default('USD'),
    targetCurrency: text('target_currency').notNull().default('KHR'),
    rate: numeric('rate', { precision: 14, scale: 4 }).notNull(),
    effectiveFrom: timestamp('effective_from').defaultNow().notNull(),
    updatedByProfileId: uuid('updated_by_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    updatedByName: text('updated_by_name').notNull(),
    notes: text('notes'),
  },
  (t) => [index('exchange_rates_effective_idx').on(t.effectiveFrom)]
);

export const storeSettings = pgTable('store_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  storeName: text('store_name').notNull().default('RX Gear'),
  tagline: text('tagline'),
  primaryCurrency: text('primary_currency').notNull().default('USD'),
  storefrontCurrency: text('storefront_currency').notNull().default('USD'),
  khrRounding: integer('khr_rounding').notNull().default(100),
  contactPhone: text('contact_phone').notNull().default('+855 92 230 028'),
  telegramUsername: text('telegram_username').notNull().default('Rithysith_RXGear'),
  storeAddress: text('store_address'),
  receiptFooter: text('receipt_footer'),
  storefrontConfig: jsonb('storefront_config'),
  adminPanelConfig: jsonb('admin_panel_config'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ============================================================================
// 6. CUSTOMERS, SALES, ORDERS, PAYMENTS & REFUNDS
// ============================================================================

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull(),
    telegramUsername: text('telegram_username'),
    email: text('email'),
    address: text('address'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('customers_phone_idx').on(t.phone)]
);

export const sales = pgTable(
  'sales',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    receiptNumber: text('receipt_number').notNull().unique(),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    customerName: text('customer_name'),
    currencyCode: text('currency_code').notNull().default('USD'),
    exchangeRate: numeric('exchange_rate', { precision: 14, scale: 4 })
      .notNull()
      .default('4100.0000'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
    discountAmount: numeric('discount_amount', { precision: 14, scale: 2 })
      .notNull()
      .default('0.00'),
    totalAmount: numeric('total_amount', { precision: 14, scale: 2 }).notNull(),
    totalCost: numeric('total_cost', { precision: 14, scale: 2 }).notNull().default('0.00'),
    paymentMethod: text('payment_method').notNull().default('Cash'),
    status: text('status').notNull().default('completed'),
    cashierProfileId: uuid('cashier_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    cashierName: text('cashier_name').notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('sales_created_idx').on(t.createdAt)]
);

export const saleItems = pgTable(
  'sale_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    saleId: uuid('sale_id')
      .notNull()
      .references(() => sales.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productName: text('product_name').notNull(),
    sku: text('sku').notNull(),
    quantity: integer('quantity').notNull(),
    unitPurchasePrice: numeric('unit_purchase_price', { precision: 14, scale: 2 }).notNull(),
    unitSellingPrice: numeric('unit_selling_price', { precision: 14, scale: 2 }).notNull(),
    discountAmount: numeric('discount_amount', { precision: 14, scale: 2 })
      .notNull()
      .default('0.00'),
    lineTotal: numeric('line_total', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('sale_items_sale_idx').on(t.saleId)]
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    customerName: text('customer_name').notNull(),
    customerPhone: text('customer_phone').notNull(),
    telegramUsername: text('telegram_username'),
    deliveryAddress: text('delivery_address'),
    orderNotes: text('order_notes'),
    status: text('status').notNull().default('Pending'), // Pending | Confirmed | Processing | Completed | Cancelled
    currencyCode: text('currency_code').notNull().default('USD'),
    exchangeRate: numeric('exchange_rate', { precision: 14, scale: 4 })
      .notNull()
      .default('4100.0000'),
    subtotal: numeric('subtotal', { precision: 14, scale: 2 }).notNull(),
    totalAmount: numeric('total_amount', { precision: 14, scale: 2 }).notNull(),
    stockDeducted: boolean('stock_deducted').notNull().default(false),
    stockRestored: boolean('stock_restored').notNull().default(false),
    confirmedByProfileId: uuid('confirmed_by_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    confirmedAt: timestamp('confirmed_at'),
    cancelledAt: timestamp('cancelled_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('orders_status_idx').on(t.status),
    index('orders_created_idx').on(t.createdAt),
  ]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productName: text('product_name').notNull(),
    sku: text('sku').notNull(),
    quantity: integer('quantity').notNull(),
    unitPurchasePrice: numeric('unit_purchase_price', { precision: 14, scale: 2 }).notNull(),
    unitSellingPrice: numeric('unit_selling_price', { precision: 14, scale: 2 }).notNull(),
    lineTotal: numeric('line_total', { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)]
);

export const payments = pgTable('payments', {
  id: uuid('id').defaultRandom().primaryKey(),
  saleId: uuid('sale_id').references(() => sales.id, { onDelete: 'set null' }),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  exchangeRate: numeric('exchange_rate', { precision: 14, scale: 4 })
    .notNull()
    .default('4100.0000'),
  paymentMethod: text('payment_method').notNull(),
  status: text('status').notNull().default('paid'),
  referenceCode: text('reference_code'),
  paidAt: timestamp('paid_at').defaultNow().notNull(),
});

export const refunds = pgTable('refunds', {
  id: uuid('id').defaultRandom().primaryKey(),
  saleId: uuid('sale_id').references(() => sales.id, { onDelete: 'set null' }),
  orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'restrict' }),
  quantity: integer('quantity').notNull(),
  refundAmount: numeric('refund_amount', { precision: 14, scale: 2 }).notNull(),
  currencyCode: text('currency_code').notNull().default('USD'),
  reason: text('reason').notNull(),
  canResell: boolean('can_resell').notNull().default(true),
  processedByProfileId: uuid('processed_by_profile_id').references(() => profiles.id, {
    onDelete: 'set null',
  }),
  processedByName: text('processed_by_name').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ============================================================================
// 7. LOSSES & BUSINESS EXPENSES
// ============================================================================

export const inventoryLosses = pgTable(
  'inventory_losses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: uuid('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    locationId: uuid('location_id')
      .notNull()
      .references(() => inventoryLocations.id, { onDelete: 'restrict' }),
    lossType: text('loss_type').notNull(), // LOST | DAMAGED
    quantity: integer('quantity').notNull(),
    unitPurchaseCost: numeric('unit_purchase_cost', { precision: 14, scale: 2 }).notNull(),
    totalLossValue: numeric('total_loss_value', { precision: 14, scale: 2 }).notNull(),
    reason: text('reason').notNull(),
    staffProfileId: uuid('staff_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    staffName: text('staff_name').notNull(),
    lossDate: timestamp('loss_date').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('inventory_losses_product_idx').on(t.productId)]
);

export const expenseCategories = pgTable('expense_categories', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull().unique(),
  description: text('description'),
});

export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => expenseCategories.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    amount: numeric('amount', { precision: 14, scale: 2 }).notNull(),
    currencyCode: text('currency_code').notNull().default('USD'),
    exchangeRate: numeric('exchange_rate', { precision: 14, scale: 4 })
      .notNull()
      .default('4100.0000'),
    expenseDate: timestamp('expense_date').defaultNow().notNull(),
    notes: text('notes'),
    recordedByProfileId: uuid('recorded_by_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('expenses_date_idx').on(t.expenseDate)]
);

// ============================================================================
// 8. SYSTEM AUDIT LOGS & NOTIFICATIONS
// ============================================================================

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorProfileId: uuid('actor_profile_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    actorName: text('actor_name').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('audit_logs_created_idx').on(t.createdAt)]
);

export const notifications = pgTable('notifications', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  severity: text('severity').notNull().default('info'),
  isRead: boolean('is_read').notNull().default(false),
  linkSection: text('link_section'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
