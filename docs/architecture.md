# System Architecture — Kestrel PC Hardware

## Overview

The system provides two independent web applications connected to a single shared PostgreSQL database (`Cloud SQL for PostgreSQL`) and a unified Express API / real-time event server:

- **Website A — Admin Dashboard** (`admin.example.com` or `/admin`): Protected by Firebase Authentication (Google Sign-In) and PostgreSQL RBAC (`Super Admin`, `Admin`, `Staff`). Manages products, categories, brands, atomic inventory movements, POS sales, storefront order confirmation/cancellation, lost/damaged inventory, serial numbers, warranties, USD/KHR exchange rates, operating expenses, financial reports, and staff permissions.
- **Website B — Public Storefront** (`example.com` or `/`): Public catalog with real-time stock visibility, USD/KHR currency conversion, specification sheets, shopping cart, customer order submission, order status lookup, and Telegram/phone contact actions.

## Real-Time Synchronization

Whenever an administrator updates product pricing, records a POS sale, confirms/cancels an order, logs lost/damaged stock, or updates the USD/KHR exchange rate, the server commits an atomic PostgreSQL transaction and emits an event over `/api/events/stream` (Server-Sent Events). Both websites subscribe to this stream and refresh live inventory and pricing automatically.

## Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    PROFILES ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned_to
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : included_in

    CATEGORIES ||--o{ PRODUCTS : categorizes
    BRANDS ||--o{ PRODUCTS : manufactures
    PRODUCTS ||--o{ PRODUCT_IMAGES : has
    PRODUCTS ||--o{ PRODUCT_SPECIFICATIONS : has
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has

    PRODUCTS ||--o{ INVENTORY : stocked_in
    INVENTORY_LOCATIONS ||--o{ INVENTORY : holds
    PRODUCTS ||--o{ STOCK_MOVEMENTS : tracks
    INVENTORY_LOCATIONS ||--o{ STOCK_MOVEMENTS : at_location
    PRODUCTS ||--o{ INVENTORY_ADJUSTMENTS : adjusted_by
    PRODUCTS ||--o{ INVENTORY_LOSSES : lost_in

    PRODUCTS ||--o{ PRODUCT_SERIAL_NUMBERS : serialized_as
    PRODUCT_SERIAL_NUMBERS ||--o{ WARRANTIES : covered_by

    CUSTOMERS ||--o{ ORDERS : places
    ORDERS ||--o{ ORDER_ITEMS : contains
    PRODUCTS ||--o{ ORDER_ITEMS : ordered_in

    CUSTOMERS ||--o{ SALES : buys
    SALES ||--o{ SALE_ITEMS : contains
    PRODUCTS ||--o{ SALE_ITEMS : sold_in
    SALES ||--o{ PAYMENTS : paid_via
    ORDERS ||--o{ PAYMENTS : paid_via
    SALES ||--o{ REFUNDS : refunded_on

    EXPENSE_CATEGORIES ||--o{ EXPENSES : classifies
    CURRENCIES ||--o{ EXCHANGE_RATES : converts
    PROFILES ||--o{ AUDIT_LOGS : performs
```
