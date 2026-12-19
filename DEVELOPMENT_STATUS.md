# DEVELOPMENT_STATUS.md

## Completed Features
- **Stage 1 — Database & Architecture**: 32 PostgreSQL tables created in Cloud SQL (`src/db/schema.ts`), pushed via Drizzle Kit (`UpdateSchema`), verified against `information_schema.columns`, and seeded idempotently (`src/db/seed.ts`). Mermaid ER diagram and docs created in `docs/`.
- **Stage 2 — Authentication & RBAC**: Firebase Google Sign-In (`src/lib/firebase.ts`), server-side ID token verification (`src/lib/firebase-admin.ts`, `src/middleware/auth.ts`), PostgreSQL `profiles`, `roles`, `permissions`, `role_permissions`, `user_roles` with Super Admin / Admin / Staff permission enforcement.
- **Stage 3 — Admin Dashboard**: All 17 sidebar navigation views implemented with real PostgreSQL data, search, filters, sorting, pagination, notifications, and responsive sidebar.
- **Stage 4 — Product & Inventory Management**: Full CRUD for products, 18 default categories + custom categories, brands, specs editor, studio images, and atomic Stock In / Stock Out / Lost / Damaged / Return / Adjustment operations with `SELECT ... FOR UPDATE` row locking and immutable `stock_movements` ledger.
- **Stage 5 — Currency & Pricing**: USD ($) & KHR (៛) dual-currency support, manual exchange rate updates (`exchange_rates` history), configurable KHR rounding (1 / 100 / 500 / 1,000), storefront currency preference, and historical transaction rate preservation.
- **Stage 6 — Sales, Orders & Losses**: Manual POS sales with receipt printing, customer returns/refunds (resellable vs defective), storefront order workflow (`Pending` -> `Confirmed` deducts stock -> `Processing` -> `Completed`; `Cancelled` restores stock only if deducted), and Lost & Damaged valuation ledger.
- **Stage 7 & 8 — Public Storefront & Real-Time Sync**: Storefront catalog with hero, category strip, search/brand/condition/price filters, sort, PDP modal with specs & Telegram/Phone contact, cart drawer, checkout order submission (no premature stock deduction), order tracker, and SSE real-time synchronization (`/api/events/stream`).
- **Stage 9 — Reports & Analytics**: Financial P&L, Inventory valuation, category & date filters, real CSV / Excel (.xlsx) / PDF exports, and server-side Gemini `ThinkingLevel.HIGH` compatibility & margin analysis.

## Verification Summary
- **Unit Tests**: `src/shared/commerce.test.ts` (5/5 passing via `npx --yes tsx --test src/shared/commerce.test.ts`).
- **Database Schema & Persistence**: 32 tables verified in Cloud SQL PostgreSQL; storefront order submission confirmed persisted in `orders` with `stock_deducted = false` until admin confirmation.
- **Browser & API Verification**: Verified desktop (`1440x900`) and mobile (`390x844`) Storefront rendering, USD/KHR switching, PDP specs modal, Cart & Checkout flow, Order Tracking (`ORD-2026-4081`), Admin login gate (`/admin`), and HTTP `401` guard on unauthenticated `/api/admin/dashboard`.

## Known Constraints
- Admin Console requires Google Sign-In via Firebase Auth (`signInWithPopup`); the owner email (`gamingsamser@gmail.com`) and the first signed-in user are automatically assigned `Super Admin`. Interactive Google OAuth popup sign-in was not automated in headless Chromium; authenticated admin CRUD routes are enforced by `requireAuth` + `requirePermission` middleware.
- AI Build Compatibility Check and AI Margin Analysis require a valid `GEMINI_API_KEY` environment variable on the server.
