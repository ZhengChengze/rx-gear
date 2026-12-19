# Security Architecture

- **Server-Side Token Verification**: Every `/api/admin/*` endpoint verifies the Firebase ID Token via `firebase-admin/auth` (`requireAuth`) and binds it to a PostgreSQL `profiles` record and RBAC permission set (`requirePermission`).
- **Atomic Row-Level Inventory Locking**: Stock deductions (`STOCK_OUT`, `LOST`, `DAMAGED`, POS sales, and Order Confirmations) execute inside PostgreSQL transactions using `SELECT ... FOR UPDATE` to eliminate concurrent overselling and guarantee non-negative stock.
- **Immutable Financial & Stock History**: Every inventory change creates a permanent `stock_movements` record (`previous_qty`, `new_qty`, `movement_qty`, `admin_name`, `notes`). Exchange rate changes append to `exchange_rates` without modifying historical sales or orders.
- **No Exposed Credentials**: `GEMINI_API_KEY`, database credentials (`SQL_*`), and Firebase Admin SDK verification run strictly server-side.
