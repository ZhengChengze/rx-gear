import {
  DEFAULT_ADMIN_PANEL_MODULES,
  DEFAULT_STOREFRONT_CONFIG,
  RX_GEAR_DEFAULT_INFO,
  mergeAdminPanelModules,
  mergeStorefrontConfig,
} from '../src/shared/storeConfig';
import { calculateProductMargin } from '../src/shared/commerce';
import { hashPassword } from './crypto';
import type { D1Database } from './types';

export const OWNER_SUPER_ADMIN_EMAIL = 'rithysith.ream@gmail.com';

const DEFAULT_CATEGORIES = [
  'Keyboard',
  'Mouse',
  'RAM',
  'CPU',
  'GPU',
  'Motherboard',
  'Laptop',
  'PC Case',
  'Monitor',
  'Speaker',
  'Headset',
  'SSD',
  'HDD',
  'Power Supply',
  'CPU Cooler',
  'Fans',
  'Accessories',
  'Other',
];

const DEFAULT_BRANDS = [
  { name: 'NVIDIA', website: 'https://www.nvidia.com' },
  { name: 'AMD', website: 'https://www.amd.com' },
  { name: 'Intel', website: 'https://www.intel.com' },
  { name: 'ASUS ROG', website: 'https://rog.asus.com' },
  { name: 'MSI', website: 'https://www.msi.com' },
  { name: 'Corsair', website: 'https://www.corsair.com' },
  { name: 'Samsung', website: 'https://www.samsung.com' },
  { name: 'Logitech G', website: 'https://www.logitechg.com' },
  { name: 'Keychron', website: 'https://www.keychron.com' },
  { name: 'LG UltraGear', website: 'https://www.lg.com' },
  { name: 'Noctua', website: 'https://noctua.at' },
  { name: 'Seasonic', website: 'https://seasonic.com' },
];

const DEFAULT_PERMISSIONS = [
  {
    id: 'perm-manage-products',
    key: 'manage_products',
    label: 'Manage Products',
    description: 'Create, edit, and archive catalog products, categories, and brands',
  },
  {
    id: 'perm-manage-inventory',
    key: 'manage_inventory',
    label: 'Manage Inventory',
    description: 'Execute Stock In, Stock Out, Loss, Damage, Return, and Adjustments',
  },
  {
    id: 'perm-record-sales',
    key: 'record_sales',
    label: 'Record Sales',
    description: 'Process POS sales, receipts, and customer returns',
  },
  {
    id: 'perm-manage-orders',
    key: 'manage_orders',
    label: 'Manage Orders',
    description: 'Confirm, fulfill, and cancel storefront customer orders',
  },
  {
    id: 'perm-manage-currency',
    key: 'manage_currency',
    label: 'Manage Currency',
    description: 'Update USD/KHR exchange rates and rounding rules',
  },
  {
    id: 'perm-view-reports',
    key: 'view_reports',
    label: 'View Reports',
    description: 'Access financial analytics, margin reports, and CSV/Excel/PDF exports',
  },
  {
    id: 'perm-manage-users',
    key: 'manage_users',
    label: 'Manage Staff & Permissions',
    description: 'Manage staff roles, profiles, and RBAC permission matrices',
  },
  {
    id: 'perm-manage-settings',
    key: 'manage_settings',
    label: 'Manage Store Settings',
    description: 'Configure store identity, Front Store banners/images, and audit logs',
  },
];

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS permissions (
    id TEXT PRIMARY KEY,
    key TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    description TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS role_permissions (
    role_id TEXT NOT NULL,
    permission_id TEXT NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    uid TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    avatar_url TEXT,
    password_hash TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email)`,
  `CREATE TABLE IF NOT EXISTS user_roles (
    profile_id TEXT NOT NULL,
    role_id TEXT NOT NULL,
    PRIMARY KEY (profile_id, role_id),
    FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS currencies (
    code TEXT PRIMARY KEY,
    symbol TEXT NOT NULL,
    name TEXT NOT NULL,
    decimal_places INTEGER NOT NULL DEFAULT 2,
    rounding_increment INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1
  )`,
  `CREATE TABLE IF NOT EXISTS exchange_rates (
    id TEXT PRIMARY KEY,
    base_currency TEXT NOT NULL DEFAULT 'USD',
    target_currency TEXT NOT NULL DEFAULT 'KHR',
    rate REAL NOT NULL,
    updated_by_profile_id TEXT,
    updated_by_name TEXT,
    notes TEXT,
    effective_from TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS store_settings (
    id TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    tagline TEXT,
    primary_currency TEXT NOT NULL DEFAULT 'USD',
    storefront_currency TEXT NOT NULL DEFAULT 'USD',
    khr_rounding INTEGER NOT NULL DEFAULT 100,
    contact_phone TEXT NOT NULL,
    telegram_username TEXT NOT NULL,
    store_address TEXT,
    receipt_footer TEXT,
    storefront_config TEXT,
    admin_panel_config TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS brands (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    website TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS inventory_locations (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    address TEXT,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sku TEXT NOT NULL UNIQUE,
    barcode TEXT,
    model TEXT NOT NULL,
    category_id TEXT NOT NULL,
    brand_id TEXT NOT NULL,
    description TEXT NOT NULL,
    purchase_price REAL NOT NULL DEFAULT 0,
    selling_price REAL NOT NULL DEFAULT 0,
    discount_price REAL,
    currency_code TEXT NOT NULL DEFAULT 'USD',
    condition TEXT NOT NULL DEFAULT 'Brand New',
    serial_tracked INTEGER NOT NULL DEFAULT 0,
    warranty_months INTEGER NOT NULL DEFAULT 12,
    warranty_terms TEXT,
    min_stock_level INTEGER NOT NULL DEFAULT 3,
    is_public INTEGER NOT NULL DEFAULT 1,
    is_featured INTEGER NOT NULL DEFAULT 0,
    sales_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (category_id) REFERENCES categories(id),
    FOREIGN KEY (brand_id) REFERENCES brands(id)
  )`,
  `CREATE TABLE IF NOT EXISTS product_images (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    url TEXT NOT NULL,
    alt_text TEXT,
    is_primary INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS product_specifications (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    spec_key TEXT NOT NULL,
    spec_value TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    location_id TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    reserved_qty INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (product_id, location_id),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (location_id) REFERENCES inventory_locations(id)
  )`,
  `CREATE TABLE IF NOT EXISTS stock_movements (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    location_id TEXT NOT NULL,
    movement_type TEXT NOT NULL,
    previous_qty INTEGER NOT NULL,
    new_qty INTEGER NOT NULL,
    movement_qty INTEGER NOT NULL,
    unit_cost REAL,
    reference_type TEXT,
    reference_id TEXT,
    admin_profile_id TEXT,
    admin_name TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT,
    telegram_username TEXT,
    address TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    customer_id TEXT,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    telegram_username TEXT,
    delivery_address TEXT,
    order_notes TEXT,
    currency_code TEXT NOT NULL DEFAULT 'USD',
    exchange_rate REAL NOT NULL DEFAULT 4100,
    subtotal REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Pending',
    stock_deducted INTEGER NOT NULL DEFAULT 0,
    stock_restored INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    sku TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_purchase_price REAL NOT NULL,
    unit_selling_price REAL NOT NULL,
    line_total REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS sales (
    id TEXT PRIMARY KEY,
    invoice_number TEXT NOT NULL UNIQUE,
    customer_id TEXT,
    customer_name TEXT,
    customer_phone TEXT,
    payment_method TEXT NOT NULL DEFAULT 'Cash',
    currency_code TEXT NOT NULL DEFAULT 'USD',
    exchange_rate REAL NOT NULL DEFAULT 4100,
    subtotal REAL NOT NULL DEFAULT 0,
    discount_amount REAL NOT NULL DEFAULT 0,
    total_amount REAL NOT NULL DEFAULT 0,
    total_cost REAL NOT NULL DEFAULT 0,
    gross_profit REAL NOT NULL DEFAULT 0,
    cashier_profile_id TEXT,
    cashier_name TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS sale_items (
    id TEXT PRIMARY KEY,
    sale_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    sku TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_purchase_price REAL NOT NULL,
    unit_selling_price REAL NOT NULL,
    discount_amount REAL NOT NULL DEFAULT 0,
    line_total REAL NOT NULL,
    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS refunds (
    id TEXT PRIMARY KEY,
    sale_id TEXT,
    order_id TEXT,
    product_id TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    refund_amount REAL NOT NULL,
    reason TEXT NOT NULL,
    can_resell INTEGER NOT NULL DEFAULT 1,
    admin_profile_id TEXT,
    admin_name TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS inventory_losses (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    location_id TEXT,
    loss_type TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_purchase_cost REAL NOT NULL,
    total_loss_value REAL NOT NULL,
    reason TEXT NOT NULL,
    staff_profile_id TEXT,
    staff_name TEXT,
    loss_date TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS product_serial_numbers (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    serial_number TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'in_stock',
    location_id TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS warranties (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    serial_number_id TEXT,
    customer_name TEXT,
    order_number TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    starts_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS expense_categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL,
    title TEXT NOT NULL,
    amount REAL NOT NULL,
    currency_code TEXT NOT NULL DEFAULT 'USD',
    exchange_rate REAL NOT NULL DEFAULT 4100,
    notes TEXT,
    recorded_by_profile_id TEXT,
    expense_date TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_profile_id TEXT,
    actor_name TEXT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

const seededDbs = new WeakSet<D1Database>();
const seedingPromises = new WeakMap<D1Database, Promise<void>>();

export function genId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function toIso(val: unknown): string {
  if (!val) return nowIso();
  const s = String(val);
  if (s.includes('T')) return s;
  return `${s.replace(' ', 'T')}Z`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function safeJsonParse<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val as T;
  if (typeof val !== 'string' || !val.trim()) return fallback;
  try {
    return JSON.parse(val) as T;
  } catch {
    return fallback;
  }
}

export async function ensureD1Seeded(db: D1Database): Promise<void> {
  if (seededDbs.has(db)) return;
  const existing = seedingPromises.get(db);
  if (existing) return existing;

  const task = (async () => {
    await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

    const now = nowIso();
    const roleDefs = [
      { id: 'role-super-admin', name: 'Super Admin', description: 'Full unrestricted system & panel ownership' },
      { id: 'role-admin', name: 'Admin', description: 'Store operations, inventory, orders, and reporting' },
      { id: 'role-staff', name: 'Staff', description: 'Front-desk POS sales and order processing' },
      {
        id: 'role-customer',
        name: 'Customer',
        description: 'Registered storefront buyer account without admin portal access',
      },
    ];

    const seedStmts = [
      ...roleDefs.map((r) =>
        db
          .prepare('INSERT OR IGNORE INTO roles (id, name, description, created_at) VALUES (?, ?, ?, ?)')
          .bind(r.id, r.name, r.description, now)
      ),
      ...DEFAULT_PERMISSIONS.map((p) =>
        db
          .prepare('INSERT OR IGNORE INTO permissions (id, key, label, description) VALUES (?, ?, ?, ?)')
          .bind(p.id, p.key, p.label, p.description)
      ),
      db
        .prepare(
          'INSERT OR IGNORE INTO currencies (code, symbol, name, decimal_places, rounding_increment, is_active) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind('USD', '$', 'US Dollar', 2, 1, 1),
      db
        .prepare(
          'INSERT OR IGNORE INTO currencies (code, symbol, name, decimal_places, rounding_increment, is_active) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind('KHR', '៛', 'Cambodian Riel', 0, 100, 1),
      db
        .prepare(
          'INSERT OR IGNORE INTO inventory_locations (id, name, code, address, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind('loc-main', 'RX Gear Showroom & Warehouse', 'MAIN', RX_GEAR_DEFAULT_INFO.storeAddress, 1, now),
    ];

    // Check existing role_permissions count before seeding defaults so admin edits are preserved
    const rpCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM role_permissions').first<{ cnt: number }>();
    if (!rpCountRow || Number(rpCountRow.cnt) === 0) {
      for (const p of DEFAULT_PERMISSIONS) {
        seedStmts.push(
          db
            .prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)')
            .bind('role-super-admin', p.id)
        );
      }
      for (const permId of [
        'perm-manage-products',
        'perm-manage-inventory',
        'perm-record-sales',
        'perm-manage-orders',
        'perm-manage-currency',
        'perm-view-reports',
        'perm-manage-settings',
      ]) {
        seedStmts.push(
          db
            .prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)')
            .bind('role-admin', permId)
        );
      }
      for (const permId of ['perm-record-sales', 'perm-manage-orders']) {
        seedStmts.push(
          db
            .prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)')
            .bind('role-staff', permId)
        );
      }
    }

    const rateCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM exchange_rates').first<{ cnt: number }>();
    if (!rateCountRow || Number(rateCountRow.cnt) === 0) {
      seedStmts.push(
        db
          .prepare(
            'INSERT INTO exchange_rates (id, base_currency, target_currency, rate, updated_by_name, notes, effective_from) VALUES (?, ?, ?, ?, ?, ?, ?)'
          )
          .bind('rate-initial', 'USD', 'KHR', 4100, 'System Initializer', 'Standard retail baseline rate', now)
      );
    }

    const settingsCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM store_settings').first<{ cnt: number }>();
    if (!settingsCountRow || Number(settingsCountRow.cnt) === 0) {
      seedStmts.push(
        db
          .prepare(
            `INSERT INTO store_settings (
              id, store_name, tagline, primary_currency, storefront_currency, khr_rounding,
              contact_phone, telegram_username, store_address, receipt_footer,
              storefront_config, admin_panel_config, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            'settings-main',
            RX_GEAR_DEFAULT_INFO.storeName,
            RX_GEAR_DEFAULT_INFO.tagline,
            RX_GEAR_DEFAULT_INFO.primaryCurrency,
            RX_GEAR_DEFAULT_INFO.storefrontCurrency,
            RX_GEAR_DEFAULT_INFO.khrRounding,
            RX_GEAR_DEFAULT_INFO.contactPhone,
            RX_GEAR_DEFAULT_INFO.telegramUsername,
            RX_GEAR_DEFAULT_INFO.storeAddress,
            RX_GEAR_DEFAULT_INFO.receiptFooter,
            JSON.stringify(DEFAULT_STOREFRONT_CONFIG),
            JSON.stringify(DEFAULT_ADMIN_PANEL_MODULES),
            now
          )
      );
    }

    const catCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM categories').first<{ cnt: number }>();
    if (!catCountRow || Number(catCountRow.cnt) === 0) {
      DEFAULT_CATEGORIES.forEach((name, idx) => {
        const slug = slugify(name);
        seedStmts.push(
          db
            .prepare(
              'INSERT OR IGNORE INTO categories (id, name, slug, description, sort_order, is_default, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
            )
            .bind(`cat-${slug}`, name, slug, `Authentic ${name} hardware & components`, idx + 1, 1, now)
        );
      });
    }

    const brandCountRow = await db.prepare('SELECT COUNT(*) as cnt FROM brands').first<{ cnt: number }>();
    if (!brandCountRow || Number(brandCountRow.cnt) === 0) {
      DEFAULT_BRANDS.forEach((b) => {
        const slug = slugify(b.name);
        seedStmts.push(
          db
            .prepare(
              'INSERT OR IGNORE INTO brands (id, name, slug, website, created_at) VALUES (?, ?, ?, ?, ?)'
            )
            .bind(`brand-${slug}`, b.name, slug, b.website, now)
        );
      });
    }

    const expCatCountRow = await db
      .prepare('SELECT COUNT(*) as cnt FROM expense_categories')
      .first<{ cnt: number }>();
    if (!expCatCountRow || Number(expCatCountRow.cnt) === 0) {
      const defaults = [
        ['expcat-rent', 'Storefront Rent & Utilities', 'Monthly lease, electricity, and internet'],
        ['expcat-shipping', 'Shipping & Customs', 'Supplier freight and hardware customs duties'],
        ['expcat-payroll', 'Staff Payroll & Commissions', 'Salaries and sales incentives'],
        ['expcat-marketing', 'Marketing & Packaging', 'Courier bags, electrostatic shielding, and ads'],
      ];
      for (const [id, name, description] of defaults) {
        seedStmts.push(
          db
            .prepare('INSERT OR IGNORE INTO expense_categories (id, name, description) VALUES (?, ?, ?)')
            .bind(id, name, description)
        );
      }
    }

    await db.batch(seedStmts);

    // Ensure owner Super Admin + local test accounts
    const accountsToEnsure = [
      {
        id: 'prof-owner-super-admin',
        uid: 'google-pending-rithysith-ream',
        email: OWNER_SUPER_ADMIN_EMAIL,
        fullName: 'Rithysith Ream (Super Admin)',
        passwordPlain: null as string | null,
        roleId: 'role-super-admin',
      },
      {
        id: 'prof-local-admin',
        uid: 'local-super-admin',
        email: 'admin@rxgear.local',
        fullName: 'RX Gear Super Admin',
        passwordPlain: 'admin1234',
        roleId: 'role-super-admin',
      },
      {
        id: 'prof-local-staff',
        uid: 'local-staff-operator',
        email: 'staff@rxgear.local',
        fullName: 'RX Gear Front Desk',
        passwordPlain: 'staff1234',
        roleId: 'role-staff',
      },
    ];

    for (const acct of accountsToEnsure) {
      const existingProf = await db
        .prepare('SELECT id FROM profiles WHERE lower(email) = ? LIMIT 1')
        .bind(acct.email)
        .first<{ id: string }>();

      let profileId = existingProf?.id;
      if (!profileId) {
        const pwHash = acct.passwordPlain ? await hashPassword(acct.passwordPlain) : null;
        await db
          .prepare(
            `INSERT OR IGNORE INTO profiles (id, uid, email, full_name, password_hash, is_active, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
          )
          .bind(acct.id, acct.uid, acct.email, acct.fullName, pwHash, now, now)
          .run();
        const reloaded = await db
          .prepare('SELECT id FROM profiles WHERE lower(email) = ? LIMIT 1')
          .bind(acct.email)
          .first<{ id: string }>();
        profileId = reloaded?.id;
      }

      if (profileId) {
        await db
          .prepare('INSERT OR IGNORE INTO user_roles (profile_id, role_id) VALUES (?, ?)')
          .bind(profileId, acct.roleId)
          .run();
      }
    }

    seededDbs.add(db);
  })();

  seedingPromises.set(db, task);
  try {
    await task;
  } finally {
    seedingPromises.delete(db);
  }
}

export async function getDefaultLocation(db: D1Database) {
  const row = await db
    .prepare('SELECT * FROM inventory_locations WHERE is_default = 1 LIMIT 1')
    .first<Record<string, unknown>>();
  if (row) return mapLocation(row);
  const first = await db.prepare('SELECT * FROM inventory_locations LIMIT 1').first<Record<string, unknown>>();
  return first ? mapLocation(first) : null;
}

export async function getLatestExchangeRate(db: D1Database) {
  const row = await db
    .prepare('SELECT * FROM exchange_rates ORDER BY effective_from DESC LIMIT 1')
    .first<Record<string, unknown>>();
  return row ? mapExchangeRate(row) : null;
}

export function mapCurrency(row: Record<string, unknown>) {
  return {
    code: String(row.code),
    symbol: String(row.symbol),
    name: String(row.name),
    decimalPlaces: Number(row.decimal_places ?? 2),
    roundingIncrement: Number(row.rounding_increment ?? 1),
    isActive: Boolean(row.is_active),
  };
}

export function mapExchangeRate(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    baseCurrency: String(row.base_currency || 'USD'),
    targetCurrency: String(row.target_currency || 'KHR'),
    rate: Number(row.rate ?? 4100),
    updatedByProfileId: row.updated_by_profile_id ? String(row.updated_by_profile_id) : null,
    updatedByName: row.updated_by_name ? String(row.updated_by_name) : null,
    notes: row.notes ? String(row.notes) : null,
    effectiveFrom: toIso(row.effective_from),
  };
}

export function mapStoreSettings(row: Record<string, unknown> | null) {
  if (!row) {
    return {
      ...RX_GEAR_DEFAULT_INFO,
      storefrontConfig: mergeStorefrontConfig(DEFAULT_STOREFRONT_CONFIG),
      adminPanelConfig: mergeAdminPanelModules(DEFAULT_ADMIN_PANEL_MODULES),
    };
  }
  return {
    id: String(row.id),
    storeName: String(row.store_name || RX_GEAR_DEFAULT_INFO.storeName),
    tagline: row.tagline ? String(row.tagline) : RX_GEAR_DEFAULT_INFO.tagline,
    primaryCurrency: String(row.primary_currency || 'USD') as 'USD' | 'KHR',
    storefrontCurrency: String(row.storefront_currency || 'USD') as 'USD' | 'KHR',
    khrRounding: Number(row.khr_rounding ?? 100),
    contactPhone: String(row.contact_phone || RX_GEAR_DEFAULT_INFO.contactPhone),
    telegramUsername: String(row.telegram_username || RX_GEAR_DEFAULT_INFO.telegramUsername),
    storeAddress: row.store_address ? String(row.store_address) : RX_GEAR_DEFAULT_INFO.storeAddress,
    receiptFooter: row.receipt_footer ? String(row.receipt_footer) : RX_GEAR_DEFAULT_INFO.receiptFooter,
    storefrontConfig: mergeStorefrontConfig(safeJsonParse(row.storefront_config, DEFAULT_STOREFRONT_CONFIG)),
    adminPanelConfig: mergeAdminPanelModules(safeJsonParse(row.admin_panel_config, DEFAULT_ADMIN_PANEL_MODULES)),
    updatedAt: toIso(row.updated_at),
  };
}

export function mapCategory(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: row.description ? String(row.description) : null,
    sortOrder: Number(row.sort_order ?? 0),
    isDefault: Boolean(row.is_default),
    createdAt: toIso(row.created_at),
  };
}

export function mapBrand(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    slug: String(row.slug),
    website: row.website ? String(row.website) : null,
    createdAt: toIso(row.created_at),
  };
}

export function mapLocation(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    code: String(row.code),
    address: row.address ? String(row.address) : null,
    isDefault: Boolean(row.is_default),
    createdAt: toIso(row.created_at),
  };
}

export function mapProductBase(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    name: String(row.name),
    sku: String(row.sku),
    barcode: row.barcode ? String(row.barcode) : null,
    model: String(row.model),
    categoryId: String(row.category_id),
    brandId: String(row.brand_id),
    description: String(row.description),
    purchasePrice: Number(row.purchase_price ?? 0),
    sellingPrice: Number(row.selling_price ?? 0),
    discountPrice:
      row.discount_price !== null && row.discount_price !== undefined ? Number(row.discount_price) : null,
    currencyCode: String(row.currency_code || 'USD'),
    condition: String(row.condition || 'Brand New'),
    serialTracked: Boolean(row.serial_tracked),
    warrantyMonths: Number(row.warranty_months ?? 12),
    warrantyTerms: row.warranty_terms ? String(row.warranty_terms) : null,
    minStockLevel: Number(row.min_stock_level ?? 3),
    isPublic: Boolean(row.is_public),
    isFeatured: Boolean(row.is_featured),
    salesCount: Number(row.sales_count ?? 0),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export function mapStockMovement(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    locationId: String(row.location_id),
    movementType: String(row.movement_type),
    previousQty: Number(row.previous_qty ?? 0),
    newQty: Number(row.new_qty ?? 0),
    movementQty: Number(row.movement_qty ?? 0),
    unitCost: row.unit_cost !== null && row.unit_cost !== undefined ? Number(row.unit_cost) : null,
    referenceType: row.reference_type ? String(row.reference_type) : null,
    referenceId: row.reference_id ? String(row.reference_id) : null,
    adminProfileId: row.admin_profile_id ? String(row.admin_profile_id) : null,
    adminName: row.admin_name ? String(row.admin_name) : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: toIso(row.created_at),
  };
}

export function mapCustomer(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    phone: String(row.phone),
    email: row.email ? String(row.email) : null,
    telegramUsername: row.telegram_username ? String(row.telegram_username) : null,
    address: row.address ? String(row.address) : null,
    createdAt: toIso(row.created_at),
  };
}

export function mapOrder(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    orderNumber: String(row.order_number),
    customerId: row.customer_id ? String(row.customer_id) : null,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    telegramUsername: row.telegram_username ? String(row.telegram_username) : null,
    deliveryAddress: row.delivery_address ? String(row.delivery_address) : null,
    orderNotes: row.order_notes ? String(row.order_notes) : null,
    currencyCode: String(row.currency_code || 'USD'),
    exchangeRate: Number(row.exchange_rate ?? 4100),
    subtotal: Number(row.subtotal ?? 0),
    discountAmount: Number(row.discount_amount ?? 0),
    totalAmount: Number(row.total_amount ?? 0),
    status: String(row.status || 'Pending'),
    stockDeducted: Boolean(row.stock_deducted),
    stockRestored: Boolean(row.stock_restored),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export function mapOrderItem(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    productId: String(row.product_id),
    productName: String(row.product_name),
    sku: String(row.sku),
    quantity: Number(row.quantity ?? 0),
    unitPurchasePrice: Number(row.unit_purchase_price ?? 0),
    unitSellingPrice: Number(row.unit_selling_price ?? 0),
    lineTotal: Number(row.line_total ?? 0),
  };
}

export function mapSale(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    receiptNumber: String(row.invoice_number),
    invoiceNumber: String(row.invoice_number),
    customerId: row.customer_id ? String(row.customer_id) : null,
    customerName: row.customer_name ? String(row.customer_name) : 'Walk-in Customer',
    customerPhone: row.customer_phone ? String(row.customer_phone) : null,
    paymentMethod: String(row.payment_method || 'Cash'),
    currencyCode: String(row.currency_code || 'USD'),
    exchangeRate: Number(row.exchange_rate ?? 4100),
    subtotal: Number(row.subtotal ?? 0),
    discountAmount: Number(row.discount_amount ?? 0),
    totalAmount: Number(row.total_amount ?? 0),
    totalCost: Number(row.total_cost ?? 0),
    grossProfit: Number(row.gross_profit ?? 0),
    status: 'completed',
    cashierProfileId: row.cashier_profile_id ? String(row.cashier_profile_id) : null,
    cashierName: row.cashier_name ? String(row.cashier_name) : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: toIso(row.created_at),
  };
}

export function mapSaleItem(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    saleId: String(row.sale_id),
    productId: String(row.product_id),
    productName: String(row.product_name),
    sku: String(row.sku),
    quantity: Number(row.quantity ?? 0),
    unitPurchasePrice: Number(row.unit_purchase_price ?? 0),
    unitSellingPrice: Number(row.unit_selling_price ?? 0),
    discountAmount: Number(row.discount_amount ?? 0),
    lineTotal: Number(row.line_total ?? 0),
  };
}

export function mapRefund(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    saleId: row.sale_id ? String(row.sale_id) : null,
    orderId: row.order_id ? String(row.order_id) : null,
    productId: String(row.product_id),
    quantity: Number(row.quantity ?? 0),
    refundAmount: Number(row.refund_amount ?? 0),
    currencyCode: 'USD',
    reason: String(row.reason),
    canResell: Boolean(row.can_resell),
    processedByProfileId: row.admin_profile_id ? String(row.admin_profile_id) : null,
    processedByName: row.admin_name ? String(row.admin_name) : null,
    createdAt: toIso(row.created_at),
  };
}

export function mapLoss(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    locationId: row.location_id ? String(row.location_id) : null,
    lossType: String(row.loss_type),
    quantity: Number(row.quantity ?? 0),
    unitPurchaseCost: Number(row.unit_purchase_cost ?? 0),
    totalLossValue: Number(row.total_loss_value ?? 0),
    reason: String(row.reason),
    staffProfileId: row.staff_profile_id ? String(row.staff_profile_id) : null,
    staffName: row.staff_name ? String(row.staff_name) : null,
    lossDate: toIso(row.loss_date),
  };
}

export function mapSerial(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    productId: String(row.product_id),
    serialNumber: String(row.serial_number),
    status: String(row.status || 'in_stock'),
    locationId: row.location_id ? String(row.location_id) : null,
    notes: row.notes ? String(row.notes) : null,
    createdAt: toIso(row.created_at),
  };
}

export function mapWarranty(row: Record<string, unknown>) {
  const startsAt = toIso(row.starts_at);
  const expiresAt = row.expires_at ? toIso(row.expires_at) : startsAt;
  const startDate = new Date(startsAt);
  const endDate = new Date(expiresAt);
  const months = Math.max(
    0,
    Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30.4375))
  );
  return {
    id: String(row.id),
    productId: String(row.product_id),
    serialNumberId: row.serial_number_id ? String(row.serial_number_id) : null,
    customerName: row.customer_name ? String(row.customer_name) : null,
    orderNumber: row.order_number ? String(row.order_number) : null,
    status: String(row.status || 'active'),
    startsAt,
    endDate: expiresAt,
    expiresAt,
    durationMonths: months,
    notes: row.notes ? String(row.notes) : null,
    createdAt: toIso(row.created_at),
  };
}

export function mapExpense(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    categoryId: String(row.category_id),
    title: String(row.title),
    amount: Number(row.amount ?? 0),
    currencyCode: String(row.currency_code || 'USD'),
    exchangeRate: Number(row.exchange_rate ?? 4100),
    notes: row.notes ? String(row.notes) : null,
    recordedByProfileId: row.recorded_by_profile_id ? String(row.recorded_by_profile_id) : null,
    expenseDate: toIso(row.expense_date),
  };
}

export function mapNotification(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    title: String(row.title),
    message: String(row.message),
    severity: String(row.type || 'info'),
    type: String(row.type || 'info'),
    isRead: Boolean(row.is_read),
    createdAt: toIso(row.created_at),
  };
}

export function mapAuditLog(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    actorProfileId: row.actor_profile_id ? String(row.actor_profile_id) : null,
    actorName: row.actor_name ? String(row.actor_name) : null,
    action: String(row.action),
    entityType: String(row.entity_type),
    entityId: row.entity_id ? String(row.entity_id) : null,
    details: safeJsonParse<Record<string, unknown> | null>(row.details, null),
    createdAt: toIso(row.created_at),
  };
}

export function mapProfileSafe(row: Record<string, unknown>) {
  return {
    id: String(row.id),
    uid: String(row.uid),
    email: String(row.email),
    fullName: String(row.full_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    isActive: Boolean(row.is_active),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

export async function logAuditD1(
  db: D1Database,
  entry: {
    actorProfileId?: string | null;
    actorName?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: Record<string, unknown> | null;
  }
) {
  await db
    .prepare(
      `INSERT INTO audit_logs (id, actor_profile_id, actor_name, action, entity_type, entity_id, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      genId(),
      entry.actorProfileId ?? null,
      entry.actorName ?? null,
      entry.action,
      entry.entityType,
      entry.entityId ?? null,
      entry.details ? JSON.stringify(entry.details) : null,
      nowIso()
    )
    .run();
}

export async function createNotificationD1(
  db: D1Database,
  entry: {
    title: string;
    message: string;
    type?: string;
  }
) {
  await db
    .prepare(
      'INSERT INTO notifications (id, title, message, type, is_read, created_at) VALUES (?, ?, ?, ?, 0, ?)'
    )
    .bind(genId(), entry.title, entry.message, entry.type || 'info', nowIso())
    .run();
}

export async function getStoreConfigD1(db: D1Database) {
  await ensureD1Seeded(db);
  const [settingsRow, rateRow, currRes] = await Promise.all([
    db.prepare('SELECT * FROM store_settings LIMIT 1').first<Record<string, unknown>>(),
    db
      .prepare('SELECT * FROM exchange_rates ORDER BY effective_from DESC LIMIT 1')
      .first<Record<string, unknown>>(),
    db.prepare('SELECT * FROM currencies').all<Record<string, unknown>>(),
  ]);

  const latestRate = rateRow ? mapExchangeRate(rateRow) : null;
  return {
    settings: mapStoreSettings(settingsRow),
    exchangeRate: latestRate ? latestRate.rate : 4100,
    latestRateRecord: latestRate,
    currencies: currRes.results.map(mapCurrency),
  };
}

export async function listCatalogProductsD1(
  db: D1Database,
  options: { includeHidden?: boolean } = {}
) {
  await ensureD1Seeded(db);

  const productsQuery = options.includeHidden
    ? db.prepare('SELECT * FROM products ORDER BY created_at DESC').all<Record<string, unknown>>()
    : db
        .prepare('SELECT * FROM products WHERE is_public = 1 ORDER BY is_featured DESC, created_at DESC')
        .all<Record<string, unknown>>();

  const [prodRes, catRes, brandRes, imgRes, specRes, invRes, locRes] = await Promise.all([
    productsQuery,
    db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, name ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM brands ORDER BY name ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM product_images ORDER BY sort_order ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM product_specifications ORDER BY sort_order ASC').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM inventory').all<Record<string, unknown>>(),
    db.prepare('SELECT * FROM inventory_locations').all<Record<string, unknown>>(),
  ]);

  const allCats = catRes.results.map(mapCategory);
  const allBrands = brandRes.results.map(mapBrand);
  const allLocs = locRes.results.map(mapLocation);

  const catMap = new Map(allCats.map((c) => [c.id, c]));
  const brandMap = new Map(allBrands.map((b) => [b.id, b]));
  const locMap = new Map(allLocs.map((l) => [l.id, l]));

  const imgsByProduct = new Map<
    string,
    Array<{ id: string; productId: string; url: string; altText: string | null; isPrimary: boolean; sortOrder: number }>
  >();
  for (const row of imgRes.results) {
    const pid = String(row.product_id);
    const list = imgsByProduct.get(pid) ?? [];
    list.push({
      id: String(row.id),
      productId: pid,
      url: String(row.url),
      altText: row.alt_text ? String(row.alt_text) : null,
      isPrimary: Boolean(row.is_primary),
      sortOrder: Number(row.sort_order ?? 0),
    });
    imgsByProduct.set(pid, list);
  }

  const specsByProduct = new Map<
    string,
    Array<{ id: string; productId: string; specKey: string; specValue: string; sortOrder: number }>
  >();
  for (const row of specRes.results) {
    const pid = String(row.product_id);
    const list = specsByProduct.get(pid) ?? [];
    list.push({
      id: String(row.id),
      productId: pid,
      specKey: String(row.spec_key),
      specValue: String(row.spec_value),
      sortOrder: Number(row.sort_order ?? 0),
    });
    specsByProduct.set(pid, list);
  }

  const invByProduct = new Map<
    string,
    Array<{ locationId: string; locationName: string; quantity: number; reservedQty: number }>
  >();
  const totalQtyByProduct = new Map<string, number>();

  for (const row of invRes.results) {
    const pid = String(row.product_id);
    const lid = String(row.location_id);
    const qty = Number(row.quantity ?? 0);
    const loc = locMap.get(lid);
    const list = invByProduct.get(pid) ?? [];
    list.push({
      locationId: lid,
      locationName: loc?.name ?? 'Warehouse',
      quantity: qty,
      reservedQty: Number(row.reserved_qty ?? 0),
    });
    invByProduct.set(pid, list);
    totalQtyByProduct.set(pid, (totalQtyByProduct.get(pid) ?? 0) + qty);
  }

  return {
    categories: allCats,
    brands: allBrands,
    locations: allLocs,
    products: prodRes.results.map((raw) => {
      const p = mapProductBase(raw);
      const cat = catMap.get(p.categoryId);
      const brand = brandMap.get(p.brandId);
      const imgs = imgsByProduct.get(p.id) ?? [];
      const specs = specsByProduct.get(p.id) ?? [];
      const stockQuantity = totalQtyByProduct.get(p.id) ?? 0;
      const margin = calculateProductMargin(p.purchasePrice, p.sellingPrice, p.discountPrice);
      return {
        ...p,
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
}

export async function getAdminDashboardAnalyticsD1(
  db: D1Database,
  filters?: { categoryId?: string; startDate?: string; endDate?: string }
) {
  await ensureD1Seeded(db);
  const catalog = await listCatalogProductsD1(db, { includeHidden: true });

  const [salesRes, saleItemsRes, ordersRes, lossesRes, expensesRes, movesRes, logsRes, notifsRes] =
    await Promise.all([
      db.prepare('SELECT * FROM sales ORDER BY created_at DESC').all<Record<string, unknown>>(),
      db.prepare('SELECT * FROM sale_items').all<Record<string, unknown>>(),
      db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all<Record<string, unknown>>(),
      db.prepare('SELECT * FROM inventory_losses ORDER BY loss_date DESC').all<Record<string, unknown>>(),
      db.prepare('SELECT * FROM expenses ORDER BY expense_date DESC').all<Record<string, unknown>>(),
      db
        .prepare('SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 40')
        .all<Record<string, unknown>>(),
      db
        .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 25')
        .all<Record<string, unknown>>(),
      db
        .prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 20')
        .all<Record<string, unknown>>(),
    ]);

  const allSales = salesRes.results.map(mapSale);
  const allSaleItems = saleItemsRes.results.map(mapSaleItem);
  const allOrders = ordersRes.results.map(mapOrder);
  const allLosses = lossesRes.results.map(mapLoss);
  const allExpenses = expensesRes.results.map(mapExpense);
  const recentMovements = movesRes.results.map(mapStockMovement);
  const recentLogs = logsRes.results.map(mapAuditLog);
  const notifList = notifsRes.results.map(mapNotification);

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

  const inDateWindow = (dateStr: string) => {
    const t = new Date(dateStr).getTime();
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

  const posRevenue = filteredSales.reduce((acc, s) => acc + s.totalAmount, 0);
  const posCost = filteredSales.reduce((acc, s) => acc + s.totalCost, 0);
  const posDiscounts = filteredSales.reduce((acc, s) => acc + s.discountAmount, 0);

  const orderRevenue = completedOrders.reduce((acc, o) => acc + o.totalAmount, 0);
  const totalRevenue = Number((posRevenue + orderRevenue).toFixed(2));
  const estimatedGrossProfit = Number((posRevenue - posCost).toFixed(2));
  const totalLostValue = Number(
    filteredLosses.reduce((acc, l) => acc + l.totalLossValue, 0).toFixed(2)
  );
  const totalOperatingExpenses = Number(
    filteredExpenses.reduce((acc, e) => acc + e.amount, 0).toFixed(2)
  );
  const estimatedNetProfit = Number(
    (estimatedGrossProfit - totalLostValue - totalOperatingExpenses).toFixed(2)
  );

  const productById = new Map(catalog.products.map((p) => [p.id, p]));
  const revenueByCategoryMap = new Map<string, number>();
  for (const si of allSaleItems) {
    const p = productById.get(si.productId);
    const catName = p?.categoryName ?? 'Other';
    revenueByCategoryMap.set(catName, (revenueByCategoryMap.get(catName) ?? 0) + si.lineTotal);
  }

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
    notifications: notifList,
    charts: {
      revenueByCategory: Array.from(revenueByCategoryMap.entries()).map(([category, revenue]) => ({
        category,
        revenue: Number(revenue.toFixed(2)),
      })),
      inventoryByCategory: Array.from(stockValueByCategory.values())
        .sort((a, b) => b.value - a.value)
        .slice(0, 8),
    },
    salesHistory: filteredSales,
  };
}
