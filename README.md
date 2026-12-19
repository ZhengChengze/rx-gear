# RX Gear — PC Hardware Inventory & E-Commerce Management System

Full-stack PC Hardware Inventory, Point-of-Sale, Dual-Currency (USD / KHR), Order Management, and Public E-Commerce Storefront backed by Cloud SQL (PostgreSQL), Drizzle ORM, Firebase Authentication, and Express + React + Vite.

## Project Architecture

- **Website A (Admin Dashboard)**: Accessible at `/admin` or any `admin.*` subdomain (e.g. `admin.example.com`). Protected by Firebase Google Sign-In (`rithysith.ream@gmail.com` synced as Super Admin) + PostgreSQL RBAC (`Super Admin`, `Admin`, `Staff`).
- **Website B (Public Storefront)**: Accessible at `/` or `example.com`. Shares the exact same PostgreSQL database and receives real-time stock, price, and exchange rate updates over Server-Sent Events (`/api/events/stream`).

## Local Development Setup (Zero-Domain Testing)

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Database connection (automatic fallback)**:
   - When `SQL_HOST`, `SQL_DB_NAME`, and `SQL_USER` are set (e.g. Cloud SQL or your own PostgreSQL in `.env`), the server connects directly via `pg`.
   - When unset, the server automatically starts an embedded local PostgreSQL database stored in `.data/rxgear-local-pg`, creates all 32 tables, and initializes RX Gear with 0 operational products/orders/sales so you can add live data from scratch.
3. **Run unit tests**:
   ```bash
   npx --yes tsx --test src/shared/commerce.test.ts src/lib/local-auth.test.ts src/shared/storeConfig.test.ts
   ```
4. **Start the full-stack server (port 3000)**:
   ```bash
   npm run dev
   ```
5. **Open both apps on `http://localhost:3000` (no domain needed)**:
   - Public Storefront: `http://localhost:3000/`
   - Admin Dashboard: `http://localhost:3000/admin`
   - Super Admin Google Sign-In sync: `rithysith.ream@gmail.com`
   - Test Super Admin login: `admin@rxgear.local` / `admin1234`
   - Test Staff login: `staff@rxgear.local` / `staff1234`
6. **Production build & start**:
   ```bash
   npm run build
   npm start
   ```

## Independent Domain Deployment (`example.com` & `admin.example.com`)

Both domains can point to the same Node/Cloud Run service (or separate frontend deployments pointing to the shared backend API):
- Requests on `admin.example.com` automatically load Website A (`AdminDashboardApp`).
- Requests on `example.com` automatically load Website B (`StorefrontApp`).
- Database backups should use automated daily Cloud SQL point-in-time recovery (PITR) snapshots.

## Windows & Local Troubleshooting

If you see `'vite' is not recognized` or `'tsx' is not recognized`:
1. Make sure you ran `npm install` inside the project folder (`node_modules` is not included in exported archives).
2. If the folder is inside **OneDrive** (e.g. `OneDrive\Documents\...`), OneDrive file-sync locks can interrupt `npm install` or hide `.bin` executables. Move the folder to a non-OneDrive path such as `C:\dev\computer-store`, delete `node_modules` if partially created, and run:
   ```cmd
   npm install --include=dev
   npm run build
   npm start
   ```
3. Copy `.env.example` to `.env` and fill in your PostgreSQL / Cloud SQL credentials before starting the server.
