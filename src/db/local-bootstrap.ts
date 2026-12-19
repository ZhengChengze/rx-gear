import type { PGlite } from '@electric-sql/pglite';

const LOCAL_POSTGRES_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS profiles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    uid text NOT NULL UNIQUE,
    email text NOT NULL,
    full_name text NOT NULL,
    avatar_url text,
    phone text,
    password_hash text,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS profiles_email_idx ON profiles (email)`,
  `CREATE TABLE IF NOT EXISTS roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    description text,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS permissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key text NOT NULL UNIQUE,
    label text NOT NULL,
    description text
  )`,
  `CREATE TABLE IF NOT EXISTS role_permissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS role_permissions_unique_idx ON role_permissions (role_id, permission_id)`,
  `CREATE TABLE IF NOT EXISTS user_roles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    assigned_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS user_roles_unique_idx ON user_roles (profile_id, role_id)`,
  `CREATE TABLE IF NOT EXISTS categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    slug text NOT NULL UNIQUE,
    description text,
    sort_order integer NOT NULL DEFAULT 0,
    is_default boolean NOT NULL DEFAULT false,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS brands (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    slug text NOT NULL UNIQUE,
    website text,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    sku text NOT NULL UNIQUE,
    barcode text,
    model text NOT NULL,
    category_id uuid NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    brand_id uuid NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
    description text NOT NULL,
    purchase_price numeric(14,2) NOT NULL,
    selling_price numeric(14,2) NOT NULL,
    discount_price numeric(14,2),
    currency_code text NOT NULL DEFAULT 'USD',
    condition text NOT NULL DEFAULT 'Brand New',
    serial_tracked boolean NOT NULL DEFAULT false,
    warranty_months integer NOT NULL DEFAULT 12,
    warranty_terms text,
    min_stock_level integer NOT NULL DEFAULT 3,
    is_public boolean NOT NULL DEFAULT true,
    is_featured boolean NOT NULL DEFAULT false,
    sales_count integer NOT NULL DEFAULT 0,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS products_category_idx ON products (category_id)`,
  `CREATE INDEX IF NOT EXISTS products_brand_idx ON products (brand_id)`,
  `CREATE INDEX IF NOT EXISTS products_public_featured_idx ON products (is_public, is_featured)`,
  `CREATE TABLE IF NOT EXISTS product_images (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    url text NOT NULL,
    alt_text text,
    is_primary boolean NOT NULL DEFAULT false,
    sort_order integer NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS product_images_product_idx ON product_images (product_id)`,
  `CREATE TABLE IF NOT EXISTS product_variants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name text NOT NULL,
    sku_suffix text NOT NULL,
    price_delta numeric(14,2) NOT NULL DEFAULT '0.00',
    stock_qty integer NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS product_variants_product_idx ON product_variants (product_id)`,
  `CREATE TABLE IF NOT EXISTS product_specifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    spec_key text NOT NULL,
    spec_value text NOT NULL,
    sort_order integer NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS product_specs_product_idx ON product_specifications (product_id)`,
  `CREATE TABLE IF NOT EXISTS inventory_locations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    code text NOT NULL UNIQUE,
    address text,
    is_default boolean NOT NULL DEFAULT false
  )`,
  `CREATE TABLE IF NOT EXISTS inventory (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    location_id uuid NOT NULL REFERENCES inventory_locations(id) ON DELETE RESTRICT,
    quantity integer NOT NULL DEFAULT 0,
    reserved_qty integer NOT NULL DEFAULT 0,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS inventory_product_location_idx ON inventory (product_id, location_id)`,
  `CREATE TABLE IF NOT EXISTS stock_movements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    location_id uuid NOT NULL REFERENCES inventory_locations(id) ON DELETE RESTRICT,
    movement_type text NOT NULL,
    previous_qty integer NOT NULL,
    new_qty integer NOT NULL,
    movement_qty integer NOT NULL,
    unit_cost numeric(14,2),
    reference_type text,
    reference_id uuid,
    admin_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    admin_name text NOT NULL,
    notes text,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS stock_movements_product_idx ON stock_movements (product_id)`,
  `CREATE INDEX IF NOT EXISTS stock_movements_created_idx ON stock_movements (created_at)`,
  `CREATE TABLE IF NOT EXISTS inventory_adjustments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    location_id uuid NOT NULL REFERENCES inventory_locations(id) ON DELETE RESTRICT,
    previous_qty integer NOT NULL,
    new_qty integer NOT NULL,
    reason text NOT NULL,
    notes text,
    admin_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS inventory_adjustments_product_idx ON inventory_adjustments (product_id)`,
  `CREATE TABLE IF NOT EXISTS product_serial_numbers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    serial_number text NOT NULL UNIQUE,
    status text NOT NULL DEFAULT 'in_stock',
    location_id uuid REFERENCES inventory_locations(id) ON DELETE SET NULL,
    sale_id uuid,
    order_id uuid,
    notes text,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS serial_numbers_product_idx ON product_serial_numbers (product_id)`,
  `CREATE TABLE IF NOT EXISTS warranties (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    serial_number_id uuid REFERENCES product_serial_numbers(id) ON DELETE SET NULL,
    customer_id uuid,
    sale_id uuid,
    order_id uuid,
    duration_months integer NOT NULL,
    start_date timestamp NOT NULL DEFAULT now(),
    end_date timestamp NOT NULL,
    status text NOT NULL DEFAULT 'active',
    notes text,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS warranties_product_idx ON warranties (product_id)`,
  `CREATE TABLE IF NOT EXISTS currencies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE,
    symbol text NOT NULL,
    name text NOT NULL,
    decimal_places integer NOT NULL DEFAULT 2,
    rounding_increment integer NOT NULL DEFAULT 1,
    is_active boolean NOT NULL DEFAULT true
  )`,
  `CREATE TABLE IF NOT EXISTS exchange_rates (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    base_currency text NOT NULL DEFAULT 'USD',
    target_currency text NOT NULL DEFAULT 'KHR',
    rate numeric(14,4) NOT NULL,
    effective_from timestamp NOT NULL DEFAULT now(),
    updated_by_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    updated_by_name text NOT NULL,
    notes text
  )`,
  `CREATE INDEX IF NOT EXISTS exchange_rates_effective_idx ON exchange_rates (effective_from)`,
  `CREATE TABLE IF NOT EXISTS store_settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    store_name text NOT NULL DEFAULT 'RX Gear',
    tagline text,
    primary_currency text NOT NULL DEFAULT 'USD',
    storefront_currency text NOT NULL DEFAULT 'USD',
    khr_rounding integer NOT NULL DEFAULT 100,
    contact_phone text NOT NULL DEFAULT '+855 92 230 028',
    telegram_username text NOT NULL DEFAULT 'Rithysith_RXGear',
    store_address text,
    receipt_footer text,
    storefront_config jsonb,
    admin_panel_config jsonb,
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name text NOT NULL,
    phone text NOT NULL,
    telegram_username text,
    email text,
    address text,
    notes text,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS customers_phone_idx ON customers (phone)`,
  `CREATE TABLE IF NOT EXISTS sales (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    receipt_number text NOT NULL UNIQUE,
    customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
    customer_name text,
    currency_code text NOT NULL DEFAULT 'USD',
    exchange_rate numeric(14,4) NOT NULL DEFAULT '4100.0000',
    subtotal numeric(14,2) NOT NULL,
    discount_amount numeric(14,2) NOT NULL DEFAULT '0.00',
    total_amount numeric(14,2) NOT NULL,
    total_cost numeric(14,2) NOT NULL DEFAULT '0.00',
    payment_method text NOT NULL DEFAULT 'Cash',
    status text NOT NULL DEFAULT 'completed',
    cashier_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    cashier_name text NOT NULL,
    notes text,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS sales_created_idx ON sales (created_at)`,
  `CREATE TABLE IF NOT EXISTS sale_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    product_name text NOT NULL,
    sku text NOT NULL,
    quantity integer NOT NULL,
    unit_purchase_price numeric(14,2) NOT NULL,
    unit_selling_price numeric(14,2) NOT NULL,
    discount_amount numeric(14,2) NOT NULL DEFAULT '0.00',
    line_total numeric(14,2) NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sale_items_sale_idx ON sale_items (sale_id)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number text NOT NULL UNIQUE,
    customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
    customer_name text NOT NULL,
    customer_phone text NOT NULL,
    telegram_username text,
    delivery_address text,
    order_notes text,
    status text NOT NULL DEFAULT 'Pending',
    currency_code text NOT NULL DEFAULT 'USD',
    exchange_rate numeric(14,4) NOT NULL DEFAULT '4100.0000',
    subtotal numeric(14,2) NOT NULL,
    total_amount numeric(14,2) NOT NULL,
    stock_deducted boolean NOT NULL DEFAULT false,
    stock_restored boolean NOT NULL DEFAULT false,
    confirmed_by_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    confirmed_at timestamp,
    cancelled_at timestamp,
    completed_at timestamp,
    created_at timestamp NOT NULL DEFAULT now(),
    updated_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status)`,
  `CREATE INDEX IF NOT EXISTS orders_created_idx ON orders (created_at)`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    product_name text NOT NULL,
    sku text NOT NULL,
    quantity integer NOT NULL,
    unit_purchase_price numeric(14,2) NOT NULL,
    unit_selling_price numeric(14,2) NOT NULL,
    line_total numeric(14,2) NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items (order_id)`,
  `CREATE TABLE IF NOT EXISTS payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id uuid REFERENCES sales(id) ON DELETE SET NULL,
    order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
    amount numeric(14,2) NOT NULL,
    currency_code text NOT NULL DEFAULT 'USD',
    exchange_rate numeric(14,4) NOT NULL DEFAULT '4100.0000',
    payment_method text NOT NULL,
    status text NOT NULL DEFAULT 'paid',
    reference_code text,
    paid_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS refunds (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id uuid REFERENCES sales(id) ON DELETE SET NULL,
    order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    quantity integer NOT NULL,
    refund_amount numeric(14,2) NOT NULL,
    currency_code text NOT NULL DEFAULT 'USD',
    reason text NOT NULL,
    can_resell boolean NOT NULL DEFAULT true,
    processed_by_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    processed_by_name text NOT NULL,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS inventory_losses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    location_id uuid NOT NULL REFERENCES inventory_locations(id) ON DELETE RESTRICT,
    loss_type text NOT NULL,
    quantity integer NOT NULL,
    unit_purchase_cost numeric(14,2) NOT NULL,
    total_loss_value numeric(14,2) NOT NULL,
    reason text NOT NULL,
    staff_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    staff_name text NOT NULL,
    loss_date timestamp NOT NULL DEFAULT now(),
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS inventory_losses_product_idx ON inventory_losses (product_id)`,
  `CREATE TABLE IF NOT EXISTS expense_categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL UNIQUE,
    description text
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id uuid NOT NULL REFERENCES expense_categories(id) ON DELETE RESTRICT,
    title text NOT NULL,
    amount numeric(14,2) NOT NULL,
    currency_code text NOT NULL DEFAULT 'USD',
    exchange_rate numeric(14,4) NOT NULL DEFAULT '4100.0000',
    expense_date timestamp NOT NULL DEFAULT now(),
    notes text,
    recorded_by_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS expenses_date_idx ON expenses (expense_date)`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_profile_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
    actor_name text NOT NULL,
    action text NOT NULL,
    entity_type text NOT NULL,
    entity_id text,
    details jsonb,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON audit_logs (created_at)`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    message text NOT NULL,
    severity text NOT NULL DEFAULT 'info',
    is_read boolean NOT NULL DEFAULT false,
    link_section text,
    created_at timestamp NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS storefront_config jsonb`,
  `ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS admin_panel_config jsonb`,
];

let schemaBootstrapped = false;

export async function ensureLocalPgliteSchema(client: PGlite): Promise<void> {
  if (schemaBootstrapped) return;
  await client.waitReady;
  for (const stmt of LOCAL_POSTGRES_SCHEMA_STATEMENTS) {
    await client.exec(stmt);
  }
  schemaBootstrapped = true;
}
