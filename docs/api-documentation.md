# API & Security Documentation

## Public Storefront Endpoints

- `GET /api/events/stream` — Server-Sent Events stream for real-time inventory, price, currency, and order updates.
- `GET /api/storefront/bootstrap` — Returns store settings, active USD/KHR exchange rate, categories, brands, and public products.
- `GET /api/storefront/products/:id` — Detailed public product specification view.
- `POST /api/storefront/orders` — Validates cart items with Zod, verifies stock availability without deducting stock, creates customer + order + order_items in a PostgreSQL transaction.
- `GET /api/storefront/orders/:orderNumber` — Order status lookup.
- `POST /api/storefront/ai-compatibility` — Server-side hardware compatibility analysis using `@google/genai` (`gemini-4-hydrogen` with `ThinkingLevel.HIGH`).

## Protected Admin Endpoints (`/api/admin/*`)

All `/api/admin/*` routes require a valid Firebase ID token in `Authorization: Bearer <token>`, verified server-side by `firebase-admin`, and enforce granular PostgreSQL RBAC permissions:

- `GET /api/admin/me`
- `GET /api/admin/dashboard`
- `GET/POST/PUT/DELETE /api/admin/products` (`manage_products`)
- `POST/DELETE /api/admin/categories`, `/api/admin/brands` (`manage_products`)
- `POST /api/admin/inventory/move`, `GET /api/admin/stock-movements` (`manage_inventory`)
- `GET/POST /api/admin/sales`, `POST /api/admin/refunds` (`record_sales`)
- `GET /api/admin/orders`, `POST /api/admin/orders/:id/status` (`manage_orders`)
- `GET /api/admin/losses`, `GET /api/admin/customers`
- `GET/POST /api/admin/serials`, `PATCH /api/admin/warranties/:id`
- `GET/POST /api/admin/expenses`, `POST /api/admin/ai-insights` (`view_reports`)
- `GET /api/admin/currency`, `POST /api/admin/currency/rate` (`manage_currency`)
- `GET /api/admin/staff`, `POST /api/admin/staff/role`, `POST /api/admin/staff/permissions` (`manage_users`)
- `GET/PUT /api/admin/settings` (`manage_settings`)
