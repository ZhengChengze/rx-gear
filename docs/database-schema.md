# PostgreSQL Database Schema Reference

All monetary columns use `NUMERIC(14, 2)` and exchange rates use `NUMERIC(14, 4)`. Floating-point column types are strictly prohibited. All primary keys are `UUID` (`gen_random_uuid()`).

## Domain Table Groups

1. **Authentication & RBAC**: `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles`
2. **Product Catalog**: `categories`, `brands`, `products`, `product_images`, `product_variants`, `product_specifications`
3. **Inventory & Immutable Ledger**: `inventory_locations`, `inventory`, `stock_movements`, `inventory_adjustments`
4. **Serials & Warranties**: `product_serial_numbers`, `warranties`
5. **Currency & Store Settings**: `currencies`, `exchange_rates`, `store_settings`
6. **Sales, Orders & Refunds**: `customers`, `sales`, `sale_items`, `orders`, `order_items`, `payments`, `refunds`
7. **Losses & Expenses**: `inventory_losses`, `expense_categories`, `expenses`
8. **System Telemetry**: `audit_logs`, `notifications`

The canonical Drizzle ORM schema lives in `src/db/schema.ts` and is pushed via `drizzle-kit` / Cloud SQL `UpdateSchema`.
