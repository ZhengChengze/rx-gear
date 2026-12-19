import { count, eq } from 'drizzle-orm';
import { db, isCloudSqlConfigured, pgliteClient } from './index.ts';
import { ensureLocalPgliteSchema } from './local-bootstrap.ts';
import { hashPassword } from '../lib/local-auth.ts';
import {
  DEFAULT_ADMIN_PANEL_MODULES,
  DEFAULT_STOREFRONT_CONFIG,
  RX_GEAR_DEFAULT_INFO,
} from '../shared/storeConfig.ts';
import {
  brands,
  categories,
  currencies,
  exchangeRates,
  expenseCategories,
  inventoryLocations,
  permissions,
  profiles,
  rolePermissions,
  roles,
  storeSettings,
  userRoles,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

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
  { key: 'manage_products', label: 'Manage Products', description: 'Create, edit, and archive catalog products, categories, and brands' },
  { key: 'manage_inventory', label: 'Manage Inventory', description: 'Execute Stock In, Stock Out, Loss, Damage, Return, and Adjustments' },
  { key: 'record_sales', label: 'Record Sales', description: 'Process POS sales, receipts, and customer returns' },
  { key: 'manage_orders', label: 'Manage Orders', description: 'Confirm, fulfill, and cancel storefront customer orders' },
  { key: 'manage_currency', label: 'Manage Currency', description: 'Update USD/KHR exchange rates and rounding rules' },
  { key: 'view_reports', label: 'View Reports', description: 'Access financial analytics, margin reports, and CSV/Excel/PDF exports' },
  { key: 'manage_users', label: 'Manage Staff & Permissions', description: 'Manage staff roles, profiles, and RBAC permission matrices' },
  { key: 'manage_settings', label: 'Manage Store Settings', description: 'Configure store identity, Front Store banners/images, and audit logs' },
];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

async function runSeed() {
  if (!isCloudSqlConfigured && pgliteClient) {
    await ensureLocalPgliteSchema(pgliteClient);
  }

  // 1. Seed Roles & Permissions (idempotent for Customer role on existing DBs)
  const [{ value: roleCount }] = await db.select({ value: count() }).from(roles);
  if (roleCount === 0) {
    const insertedRoles = await db
      .insert(roles)
      .values([
        { name: 'Super Admin', description: 'Full unrestricted system & panel ownership' },
        { name: 'Admin', description: 'Store operations, inventory, orders, and reporting' },
        { name: 'Staff', description: 'Front-desk POS sales and order processing' },
        { name: 'Customer', description: 'Registered storefront buyer account without admin portal access' },
      ])
      .returning();

    const insertedPerms = await db
      .insert(permissions)
      .values(DEFAULT_PERMISSIONS)
      .returning();

    const roleByName = Object.fromEntries(insertedRoles.map((r) => [r.name, r.id]));
    const permByKey = Object.fromEntries(insertedPerms.map((p) => [p.key, p.id]));

    const rpRows: Array<{ roleId: string; permissionId: string }> = [];
    for (const p of insertedPerms) {
      rpRows.push({ roleId: roleByName['Super Admin'], permissionId: p.id });
    }
    for (const key of [
      'manage_products',
      'manage_inventory',
      'record_sales',
      'manage_orders',
      'manage_currency',
      'view_reports',
      'manage_settings',
    ]) {
      rpRows.push({ roleId: roleByName['Admin'], permissionId: permByKey[key] });
    }
    for (const key of ['record_sales', 'manage_orders']) {
      rpRows.push({ roleId: roleByName['Staff'], permissionId: permByKey[key] });
    }
    await db.insert(rolePermissions).values(rpRows).onConflictDoNothing();
  } else {
    const [existingCustomerRole] = await db
      .select()
      .from(roles)
      .where(eq(roles.name, 'Customer'));
    if (!existingCustomerRole) {
      await db
        .insert(roles)
        .values({
          name: 'Customer',
          description: 'Registered storefront buyer account without admin portal access',
        })
        .onConflictDoNothing();
    }
  }

  // 2. Seed Currencies, Exchange Rate & RX Gear Store Settings
  const [{ value: currCount }] = await db.select({ value: count() }).from(currencies);
  if (currCount === 0) {
    await db.insert(currencies).values([
      {
        code: 'USD',
        symbol: '$',
        name: 'US Dollar',
        decimalPlaces: 2,
        roundingIncrement: 1,
        isActive: true,
      },
      {
        code: 'KHR',
        symbol: '៛',
        name: 'Cambodian Riel',
        decimalPlaces: 0,
        roundingIncrement: 100,
        isActive: true,
      },
    ]);

    await db.insert(exchangeRates).values({
      baseCurrency: 'USD',
      targetCurrency: 'KHR',
      rate: '4100.0000',
      updatedByName: 'System Initializer',
      notes: 'Standard retail baseline rate',
    });
  }

  const [{ value: settingsCount }] = await db.select({ value: count() }).from(storeSettings);
  if (settingsCount === 0) {
    await db.insert(storeSettings).values({
      storeName: RX_GEAR_DEFAULT_INFO.storeName,
      tagline: RX_GEAR_DEFAULT_INFO.tagline,
      primaryCurrency: RX_GEAR_DEFAULT_INFO.primaryCurrency,
      storefrontCurrency: RX_GEAR_DEFAULT_INFO.storefrontCurrency,
      khrRounding: RX_GEAR_DEFAULT_INFO.khrRounding,
      contactPhone: RX_GEAR_DEFAULT_INFO.contactPhone,
      telegramUsername: RX_GEAR_DEFAULT_INFO.telegramUsername,
      storeAddress: RX_GEAR_DEFAULT_INFO.storeAddress,
      receiptFooter: RX_GEAR_DEFAULT_INFO.receiptFooter,
      storefrontConfig: DEFAULT_STOREFRONT_CONFIG,
      adminPanelConfig: DEFAULT_ADMIN_PANEL_MODULES,
    });
  }

  // 3. Seed Hardware Categories (Taxonomy ready at 0 products)
  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  if (catCount === 0) {
    await db.insert(categories).values(
      DEFAULT_CATEGORIES.map((name, idx) => ({
        name,
        slug: slugify(name),
        description: `Authentic ${name} hardware & components`,
        sortOrder: idx + 1,
        isDefault: true,
      }))
    );
  }

  // 4. Seed Default Hardware Brands (Taxonomy ready at 0 products)
  const [{ value: brandCount }] = await db.select({ value: count() }).from(brands);
  if (brandCount === 0) {
    await db.insert(brands).values(
      DEFAULT_BRANDS.map((b) => ({
        name: b.name,
        slug: slugify(b.name),
        website: b.website,
      }))
    );
  }

  // 5. Seed Default Showroom Location & Expense Categories (0 operational records)
  const [{ value: locCount }] = await db.select({ value: count() }).from(inventoryLocations);
  if (locCount === 0) {
    await db.insert(inventoryLocations).values([
      {
        name: 'RX Gear Showroom & Warehouse',
        code: 'MAIN',
        address: RX_GEAR_DEFAULT_INFO.storeAddress,
        isDefault: true,
      },
    ]);
  }

  const [{ value: expCatCount }] = await db.select({ value: count() }).from(expenseCategories);
  if (expCatCount === 0) {
    await db.insert(expenseCategories).values([
      { name: 'Storefront Rent & Utilities', description: 'Monthly lease, electricity, and internet' },
      { name: 'Shipping & Customs', description: 'Supplier freight and hardware customs duties' },
      { name: 'Staff Payroll & Commissions', description: 'Salaries and sales incentives' },
      { name: 'Marketing & Packaging', description: 'Courier bags, electrostatic shielding, and ads' },
    ]);
  }

  // 6. Seed Super Admin (Google Account Sync: rithysith.ream@gmail.com) + Local Test Accounts
  const accountsToEnsure = [
    {
      uid: 'google-pending-rithysith-ream',
      email: 'rithysith.ream@gmail.com',
      fullName: 'Rithysith Ream (Super Admin)',
      passwordPlain: null as string | null,
      roleName: 'Super Admin',
    },
    {
      uid: 'local-super-admin',
      email: 'admin@rxgear.local',
      fullName: 'RX Gear Super Admin',
      passwordPlain: 'admin1234',
      roleName: 'Super Admin',
    },
    {
      uid: 'local-staff-operator',
      email: 'staff@rxgear.local',
      fullName: 'RX Gear Front Desk',
      passwordPlain: 'staff1234',
      roleName: 'Staff',
    },
  ];

  for (const acct of accountsToEnsure) {
    const [existingByEmail] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, acct.email));

    let profileId = existingByEmail?.id;
    if (!existingByEmail) {
      const [inserted] = await db
        .insert(profiles)
        .values({
          uid: acct.uid,
          email: acct.email,
          fullName: acct.fullName,
          passwordHash: acct.passwordPlain ? hashPassword(acct.passwordPlain) : null,
          isActive: true,
        })
        .onConflictDoNothing()
        .returning();
      profileId = inserted?.id;
    }

    if (profileId) {
      const [roleRow] = await db
        .select()
        .from(roles)
        .where(eq(roles.name, acct.roleName));
      if (roleRow) {
        await db
          .insert(userRoles)
          .values({ profileId, roleId: roleRow.id })
          .onConflictDoNothing();
      }
    }
  }
}

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
