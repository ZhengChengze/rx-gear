import {
  calculateProductMargin,
  calculateSaleLineTotals,
  computeOrderStatusTransition,
  computeStockTransition,
  type MovementType,
  type OrderStatus,
} from '../src/shared/commerce';
import { mergeAdminPanelModules, mergeStorefrontConfig } from '../src/shared/storeConfig';
import {
  OWNER_SUPER_ADMIN_EMAIL,
  authenticateRequest,
  hasPermission,
  hydrateProfilePermissionsD1,
  isStaffProfile,
  isSuperAdmin,
} from './auth';
import { hashPassword, signSessionToken, verifyPassword } from './crypto';
import {
  createNotificationD1,
  ensureD1Seeded,
  genId,
  getAdminDashboardAnalyticsD1,
  getDefaultLocation,
  getLatestExchangeRate,
  getStoreConfigD1,
  listCatalogProductsD1,
  logAuditD1,
  mapAuditLog,
  mapBrand,
  mapCategory,
  mapCustomer,
  mapExchangeRate,
  mapExpense,
  mapLoss,
  mapOrder,
  mapOrderItem,
  mapProductBase,
  mapProfileSafe,
  mapRefund,
  mapSale,
  mapSaleItem,
  mapSerial,
  mapStockMovement,
  mapStoreSettings,
  mapWarranty,
  nowIso,
  safeJsonParse,
  slugify,
} from './db';
import type { AuthenticatedProfile, D1Database, WorkerEnv } from './types';

function json(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders,
    },
  });
}

async function readBody(request: Request): Promise<Record<string, any>> {
  try {
    const text = await request.text();
    if (!text.trim()) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function asNumber(val: unknown, fallback = 0): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function asOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

function asCurrency(val: unknown): 'USD' | 'KHR' {
  return val === 'KHR' ? 'KHR' : 'USD';
}

function asBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (val === 1 || val === '1' || val === 'true') return true;
  if (val === 0 || val === '0' || val === 'false') return false;
  return fallback;
}

function getParam(pathname: string, regex: RegExp): string[] | null {
  const m = pathname.match(regex);
  if (!m) return null;
  return m.slice(1).map((v) => decodeURIComponent(v));
}

async function callGeminiRest(
  env: WorkerEnv,
  systemInstruction: string,
  userPrompt: string
): Promise<{ analysis: string; model: string; thinkingLevel: string }> {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('AI advisor requires a GEMINI_API_KEY secret configured in Cloudflare Worker settings.');
  }
  const model = 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    }),
  });
  const data = (await res.json()) as any;
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API request failed (${res.status}).`);
  }
  const text =
    data?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text || '').join('') ||
    'No analysis generated.';
  return { analysis: text, model, thinkingLevel: 'STANDARD' };
}

async function requireAuth(
  request: Request,
  env: WorkerEnv,
  db: D1Database
): Promise<{ profile: AuthenticatedProfile } | { response: Response }> {
  try {
    const profile = await authenticateRequest(request, env, db);
    if (!profile) {
      return { response: json({ error: 'Authentication required. Please sign in.' }, 401) };
    }
    return { profile };
  } catch (err: any) {
    return { response: json({ error: err?.message || 'Invalid or expired auth token.' }, 401) };
  }
}

async function requireStaff(
  request: Request,
  env: WorkerEnv,
  db: D1Database
): Promise<{ profile: AuthenticatedProfile } | { response: Response }> {
  const res = await requireAuth(request, env, db);
  if ('response' in res) return res;
  if (!isStaffProfile(res.profile)) {
    return {
      response: json({ error: 'Forbidden: Staff or Admin account required.' }, 403),
    };
  }
  return res;
}

async function requirePerm(
  request: Request,
  env: WorkerEnv,
  db: D1Database,
  permissionKey: string
): Promise<{ profile: AuthenticatedProfile } | { response: Response }> {
  const res = await requireStaff(request, env, db);
  if ('response' in res) return res;
  if (!hasPermission(res.profile, permissionKey)) {
    return {
      response: json({ error: `Forbidden: missing permission '${permissionKey}'.` }, 403),
    };
  }
  return res;
}

async function requireSuper(
  request: Request,
  env: WorkerEnv,
  db: D1Database
): Promise<{ profile: AuthenticatedProfile } | { response: Response }> {
  const res = await requireStaff(request, env, db);
  if ('response' in res) return res;
  if (!isSuperAdmin(res.profile)) {
    return { response: json({ error: 'Forbidden: Super Admin access required.' }, 403) };
  }
  return res;
}

async function proxyFallbackIfConfigured(request: Request, env: WorkerEnv): Promise<Response | null> {
  const raw = (env.BACKEND_URL || '').trim();
  if (!raw) return null;
  const incomingUrl = new URL(request.url);
  const targetBase = raw.replace(/\/+$/, '');
  const targetUrl = `${targetBase}${incomingUrl.pathname}${incomingUrl.search}`;
  const headers = new Headers(request.headers);
  headers.delete('host');
  const upstream = await fetch(targetUrl, {
    method: request.method,
    headers,
    body: request.method === 'GET' || request.method === 'HEAD' ? undefined : request.body,
    redirect: 'manual',
  });
  return new Response(upstream.body, { status: upstream.status, headers: upstream.headers });
}

async function handleApi(request: Request, env: WorkerEnv): Promise<Response> {
  const url = new URL(request.url);
  const { pathname, searchParams } = url;
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'access-control-allow-headers': 'content-type, authorization',
      },
    });
  }

  if (pathname === '/api/health' && method === 'GET') {
    return json({
      status: 'ok',
      service: 'rx-gear',
      runtime: env.DB ? 'cloudflare-d1' : env.BACKEND_URL ? 'proxy' : 'unconfigured',
    });
  }

  if (pathname === '/api/events/stream' && method === 'GET') {
    const body = `retry: 30000\ndata: ${JSON.stringify({
      type: 'connected',
      timestamp: nowIso(),
    })}\n\n`;
    return new Response(body, {
      status: 200,
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache',
      },
    });
  }

  if (!env.DB) {
    const proxied = await proxyFallbackIfConfigured(request, env);
    if (proxied) return proxied;
    return json(
      {
        error:
          'Cloudflare D1 database binding "DB" is not configured yet. Create a D1 database, add its database_id to wrangler.jsonc, and redeploy.',
      },
      503
    );
  }

  const db = env.DB;

  try {
    await ensureD1Seeded(db);

    // ------------------------------------------------------------------------
    // PUBLIC STOREFRONT
    // ------------------------------------------------------------------------
    if (pathname === '/api/storefront/bootstrap' && method === 'GET') {
      const [config, catalog] = await Promise.all([
        getStoreConfigD1(db),
        listCatalogProductsD1(db, { includeHidden: false }),
      ]);
      return json({
        ...config,
        categories: catalog.categories,
        brands: catalog.brands,
        products: catalog.products,
      });
    }

    const sfProdMatch = getParam(pathname, /^\/api\/storefront\/products\/([^/]+)$/);
    if (sfProdMatch && method === 'GET') {
      const [productId] = sfProdMatch;
      const catalog = await listCatalogProductsD1(db, { includeHidden: false });
      const product = catalog.products.find((p) => p.id === productId);
      if (!product) return json({ error: 'Product not found.' }, 404);
      const config = await getStoreConfigD1(db);
      return json({ product, ...config });
    }

    if (pathname === '/api/storefront/orders' && method === 'POST') {
      const auth = await requireAuth(request, env, db);
      if ('response' in auth) return auth.response;

      const body = await readBody(request);
      const customerName = String(body.customerName || '').trim();
      const customerPhone = String(body.customerPhone || '').trim();
      const telegramUsername = body.telegramUsername ? String(body.telegramUsername).trim() : null;
      const deliveryAddress = body.deliveryAddress ? String(body.deliveryAddress).trim() : null;
      const orderNotes = body.orderNotes ? String(body.orderNotes).trim() : null;
      const currencyCode = asCurrency(body.currencyCode);
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (customerName.length < 2) return json({ error: 'Full name is required.' }, 400);
      if (customerPhone.length < 6) return json({ error: 'Phone number is required.' }, 400);
      if (rawItems.length === 0) return json({ error: 'Cart cannot be empty.' }, 400);

      const items = rawItems.map((it: any) => ({
        productId: String(it?.productId || ''),
        quantity: Math.floor(asNumber(it?.quantity, 0)),
      }));
      if (items.some((i) => !i.productId || i.quantity < 1 || i.quantity > 99)) {
        return json({ error: 'Invalid cart item quantity.' }, 400);
      }

      const rateRow = await getLatestExchangeRate(db);
      const rate = rateRow ? rateRow.rate : 4100;
      const uniqueIds = Array.from(new Set(items.map((i) => i.productId)));
      const placeholders = uniqueIds.map(() => '?').join(', ');

      const prodRes = await db
        .prepare(`SELECT * FROM products WHERE is_public = 1 AND id IN (${placeholders})`)
        .bind(...uniqueIds)
        .all<Record<string, unknown>>();
      const invRes = await db
        .prepare(`SELECT product_id, quantity FROM inventory WHERE product_id IN (${placeholders})`)
        .bind(...uniqueIds)
        .all<{ product_id: string; quantity: number }>();

      const prodMap = new Map(prodRes.results.map((r) => [String(r.id), mapProductBase(r)]));
      const qtyByProduct = new Map<string, number>();
      for (const r of invRes.results) {
        qtyByProduct.set(r.product_id, (qtyByProduct.get(r.product_id) ?? 0) + Number(r.quantity ?? 0));
      }

      let subtotal = 0;
      const lineItems: Array<{
        id: string;
        productId: string;
        productName: string;
        sku: string;
        quantity: number;
        unitPurchasePrice: number;
        unitSellingPrice: number;
        lineTotal: number;
      }> = [];

      for (const reqItem of items) {
        const prod = prodMap.get(reqItem.productId);
        if (!prod) {
          return json({ error: 'One or more products are unavailable or no longer active.' }, 400);
        }
        const available = qtyByProduct.get(prod.id) ?? 0;
        if (available < reqItem.quantity) {
          return json(
            {
              error: `Insufficient stock for ${prod.name} (${available} available, requested ${reqItem.quantity}).`,
            },
            400
          );
        }
        const unitSell =
          prod.discountPrice && prod.discountPrice > 0 && prod.discountPrice < prod.sellingPrice
            ? prod.discountPrice
            : prod.sellingPrice;
        const lineTotal = Number((unitSell * reqItem.quantity).toFixed(2));
        subtotal += lineTotal;
        lineItems.push({
          id: genId(),
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          quantity: reqItem.quantity,
          unitPurchasePrice: Number(prod.purchasePrice.toFixed(2)),
          unitSellingPrice: Number(unitSell.toFixed(2)),
          lineTotal,
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      const now = nowIso();

      const existingCust = await db
        .prepare('SELECT id, telegram_username, address FROM customers WHERE phone = ? LIMIT 1')
        .bind(customerPhone)
        .first<{ id: string; telegram_username: string | null; address: string | null }>();

      const customerId = existingCust?.id || genId();
      const orderId = genId();
      const suffix = Math.floor(1000 + Math.random() * 9000);
      const orderNumber = `ORD-${new Date().getFullYear()}-${suffix}`;

      const stmts = [];
      if (!existingCust) {
        stmts.push(
          db
            .prepare(
              `INSERT INTO customers (id, full_name, phone, telegram_username, address, created_at)
               VALUES (?, ?, ?, ?, ?, ?)`
            )
            .bind(customerId, customerName, customerPhone, telegramUsername, deliveryAddress, now)
        );
      } else {
        stmts.push(
          db
            .prepare(
              'UPDATE customers SET full_name = ?, telegram_username = ?, address = ? WHERE id = ?'
            )
            .bind(
              customerName,
              telegramUsername || existingCust.telegram_username,
              deliveryAddress || existingCust.address,
              customerId
            )
        );
      }

      stmts.push(
        db
          .prepare(
            `INSERT INTO orders (
              id, order_number, customer_id, customer_name, customer_phone,
              telegram_username, delivery_address, order_notes, currency_code,
              exchange_rate, subtotal, discount_amount, total_amount, status,
              stock_deducted, stock_restored, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'Pending', 0, 0, ?, ?)`
          )
          .bind(
            orderId,
            orderNumber,
            customerId,
            customerName,
            customerPhone,
            telegramUsername,
            deliveryAddress,
            orderNotes,
            currencyCode,
            rate,
            subtotal,
            subtotal,
            now,
            now
          )
      );

      for (const li of lineItems) {
        stmts.push(
          db
            .prepare(
              `INSERT INTO order_items (
                id, order_id, product_id, product_name, sku, quantity,
                unit_purchase_price, unit_selling_price, line_total
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              li.id,
              orderId,
              li.productId,
              li.productName,
              li.sku,
              li.quantity,
              li.unitPurchasePrice,
              li.unitSellingPrice,
              li.lineTotal
            )
        );
      }

      await db.batch(stmts);
      await createNotificationD1(db, {
        title: `New Storefront Order ${orderNumber}`,
        message: `${customerName} submitted an order totaling $${subtotal.toFixed(2)}.`,
        type: 'info',
      });
      await logAuditD1(db, {
        actorProfileId: auth.profile.id,
        actorName: auth.profile.fullName,
        action: 'ORDER_CREATED',
        entityType: 'order',
        entityId: orderId,
        details: { orderNumber, totalAmount: subtotal },
      });

      const orderRow = await db
        .prepare('SELECT * FROM orders WHERE id = ? LIMIT 1')
        .bind(orderId)
        .first<Record<string, unknown>>();
      return json(
        {
          order: {
            ...(orderRow ? mapOrder(orderRow) : { id: orderId, orderNumber, status: 'Pending' }),
            items: lineItems.map((li) => ({ ...li, orderId })),
          },
        },
        201
      );
    }

    const orderLookupMatch = getParam(pathname, /^\/api\/storefront\/orders\/([^/]+)$/);
    if (orderLookupMatch && method === 'GET') {
      const normalized = orderLookupMatch[0].trim().toUpperCase();
      const orderRow = await db
        .prepare('SELECT * FROM orders WHERE upper(order_number) = ? LIMIT 1')
        .bind(normalized)
        .first<Record<string, unknown>>();
      if (!orderRow) return json({ error: 'Order number not found.' }, 404);
      const itemRes = await db
        .prepare('SELECT * FROM order_items WHERE order_id = ?')
        .bind(String(orderRow.id))
        .all<Record<string, unknown>>();
      return json({
        order: { ...mapOrder(orderRow), items: itemRes.results.map(mapOrderItem) },
      });
    }

    if (pathname === '/api/storefront/ai-compatibility' && method === 'POST') {
      const body = await readBody(request);
      const question = String(body.question || '').trim();
      if (question.length < 4) {
        return json({ error: 'Please enter a build or compatibility question.' }, 400);
      }
      const catalog = await listCatalogProductsD1(db, { includeHidden: false });
      const summary = catalog.products.slice(0, 25).map((p) => ({
        name: p.name,
        sku: p.sku,
        category: p.categoryName,
        priceUsd: p.effectiveSellingPrice,
        stock: p.stockQuantity,
        specs: p.specifications.map((s) => ({ key: s.specKey, value: s.specValue })),
      }));
      try {
        const result = await callGeminiRest(
          env,
          'You are a senior PC workstation systems engineer for RX Gear. Analyze socket compatibility (AM5 vs LGA1700), DDR5/DDR4 memory compatibility, ATX 3.0 PSU wattage headroom, GPU length/clearance, and thermal requirements strictly referencing the live in-stock catalog items provided. Be concise, technical, and structured in plain bullet points.',
          `Customer Build / Compatibility Question:\n${question}\n\nCurrent In-Stock Catalog (JSON):\n${JSON.stringify(
            summary,
            null,
            2
          )}`
        );
        return json(result);
      } catch (err: any) {
        return json({ error: err?.message || 'Compatibility analysis failed.' }, 400);
      }
    }

    // ------------------------------------------------------------------------
    // AUTH ROUTES
    // ------------------------------------------------------------------------
    if (pathname === '/api/auth/local-login' && method === 'POST') {
      const body = await readBody(request);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!email || !email.includes('@') || !password) {
        return json({ error: 'Please enter a valid email and password.' }, 400);
      }

      const profRes = await db
        .prepare('SELECT * FROM profiles WHERE lower(email) = ?')
        .bind(email)
        .all<Record<string, unknown>>();
      const account = profRes.results.find((p) => Boolean(p.password_hash));
      if (!account || !account.is_active) {
        return json({ error: 'Invalid email or password.' }, 401);
      }
      const ok = await verifyPassword(password, String(account.password_hash));
      if (!ok) {
        return json({ error: 'Invalid email or password.' }, 401);
      }

      const hydrated = await hydrateProfilePermissionsD1(db, account);
      const token = await signSessionToken(env, {
        uid: String(account.uid),
        email: String(account.email),
      });
      const config = await getStoreConfigD1(db);
      await logAuditD1(db, {
        actorProfileId: hydrated.id,
        actorName: hydrated.fullName,
        action: 'LOCAL_LOGIN',
        entityType: 'profile',
        entityId: hydrated.id,
        details: { email: hydrated.email, roles: hydrated.roles },
      });
      return json({ token, profile: hydrated, ...config });
    }

    if (pathname === '/api/auth/register' && method === 'POST') {
      const body = await readBody(request);
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const phone = body.phone ? String(body.phone).trim() : '';

      if (fullName.length < 2) {
        return json({ error: 'Full name is required (at least 2 characters).' }, 400);
      }
      if (!email || !email.includes('@')) {
        return json({ error: 'Please enter a valid email address.' }, 400);
      }
      if (password.length < 6) {
        return json({ error: 'Password must be at least 6 characters.' }, 400);
      }
      if (email === OWNER_SUPER_ADMIN_EMAIL) {
        return json({ error: 'This email is reserved for the Super Admin Google account.' }, 400);
      }

      const existing = await db
        .prepare('SELECT id FROM profiles WHERE lower(email) = ? LIMIT 1')
        .bind(email)
        .first<{ id: string }>();
      if (existing) {
        return json({ error: 'An account with this email already exists. Please sign in instead.' }, 400);
      }

      const custRole = await db
        .prepare('SELECT id FROM roles WHERE name = ? LIMIT 1')
        .bind('Customer')
        .first<{ id: string }>();

      const id = genId();
      const uid = `cust-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const pwHash = await hashPassword(password);
      const now = nowIso();

      const stmts = [
        db
          .prepare(
            `INSERT INTO profiles (id, uid, email, full_name, password_hash, is_active, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
          )
          .bind(id, uid, email, fullName, pwHash, now, now),
      ];
      if (custRole) {
        stmts.push(
          db
            .prepare('INSERT OR IGNORE INTO user_roles (profile_id, role_id) VALUES (?, ?)')
            .bind(id, custRole.id)
        );
      }
      if (phone.length >= 6) {
        const existingCust = await db
          .prepare('SELECT id FROM customers WHERE phone = ? LIMIT 1')
          .bind(phone)
          .first<{ id: string }>();
        if (!existingCust) {
          stmts.push(
            db
              .prepare(
                'INSERT INTO customers (id, full_name, phone, email, created_at) VALUES (?, ?, ?, ?, ?)'
              )
              .bind(genId(), fullName, phone, email, now)
          );
        }
      }
      await db.batch(stmts);

      await logAuditD1(db, {
        actorProfileId: id,
        actorName: fullName,
        action: 'CUSTOMER_REGISTERED',
        entityType: 'profile',
        entityId: id,
        details: { email },
      });

      const profRow = await db
        .prepare('SELECT * FROM profiles WHERE id = ? LIMIT 1')
        .bind(id)
        .first<Record<string, unknown>>();
      const hydrated = await hydrateProfilePermissionsD1(db, profRow!);
      const token = await signSessionToken(env, { uid, email });
      const config = await getStoreConfigD1(db);
      return json({ token, profile: hydrated, ...config }, 201);
    }

    if (pathname === '/api/auth/me' && method === 'GET') {
      const auth = await requireAuth(request, env, db);
      if ('response' in auth) return auth.response;
      const config = await getStoreConfigD1(db);
      return json({ profile: auth.profile, ...config });
    }

    // ------------------------------------------------------------------------
    // ADMIN ROUTES (ALL REQUIRE AUTH + STAFF/ADMIN)
    // ------------------------------------------------------------------------
    if (pathname.startsWith('/api/admin/')) {
      if (pathname === '/api/admin/me' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const config = await getStoreConfigD1(db);
        return json({ profile: auth.profile, ...config });
      }

      if (pathname === '/api/admin/dashboard' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const data = await getAdminDashboardAnalyticsD1(db, {
          categoryId: searchParams.get('categoryId') || undefined,
          startDate: searchParams.get('startDate') || undefined,
          endDate: searchParams.get('endDate') || undefined,
        });
        return json(data);
      }

      // Products CRUD
      if (pathname === '/api/admin/products' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        return json(await listCatalogProductsD1(db, { includeHidden: true }));
      }

      if (pathname === '/api/admin/products' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_products');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const name = String(body.name || '').trim();
        const sku = String(body.sku || '').trim().toUpperCase();
        const model = String(body.model || '').trim();
        const categoryId = String(body.categoryId || '').trim();
        const brandId = String(body.brandId || '').trim();
        const description = String(body.description || '').trim();
        const purchasePrice = asNumber(body.purchasePrice, 0);
        const sellingPrice = asNumber(body.sellingPrice, 0);
        const discountPrice = asOptionalNumber(body.discountPrice);

        if (name.length < 2 || sku.length < 2 || !model || !categoryId || !brandId || description.length < 4) {
          return json({ error: 'Please fill in all required product fields.' }, 400);
        }
        if (sellingPrice <= 0) {
          return json({ error: 'Selling price must be greater than 0.' }, 400);
        }

        const id = genId();
        const now = nowIso();
        const initQty = Math.max(0, Math.floor(asNumber(body.initialQuantity, 0)));
        const defaultLoc = await getDefaultLocation(db);

        const stmts = [
          db
            .prepare(
              `INSERT INTO products (
                id, name, sku, barcode, model, category_id, brand_id, description,
                purchase_price, selling_price, discount_price, currency_code, condition,
                serial_tracked, warranty_months, warranty_terms, min_stock_level,
                is_public, is_featured, sales_count, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
            )
            .bind(
              id,
              name,
              sku,
              body.barcode ? String(body.barcode).trim() : null,
              model,
              categoryId,
              brandId,
              description,
              Number(purchasePrice.toFixed(2)),
              Number(sellingPrice.toFixed(2)),
              discountPrice !== null ? Number(discountPrice.toFixed(2)) : null,
              asCurrency(body.currencyCode),
              ['Brand New', 'Used', 'Refurbished', 'Open Box'].includes(String(body.condition))
                ? String(body.condition)
                : 'Brand New',
              asBool(body.serialTracked) ? 1 : 0,
              Math.max(0, Math.floor(asNumber(body.warrantyMonths, 12))),
              body.warrantyTerms ? String(body.warrantyTerms).trim() : null,
              Math.max(0, Math.floor(asNumber(body.minStockLevel, 3))),
              asBool(body.isPublic, true) ? 1 : 0,
              asBool(body.isFeatured, false) ? 1 : 0,
              now,
              now
            ),
        ];

        const imgs = Array.isArray(body.images) ? body.images : [];
        imgs.forEach((img: any, idx: number) => {
          const imgUrl = String(img?.url || '').trim();
          if (!imgUrl) return;
          stmts.push(
            db
              .prepare(
                'INSERT INTO product_images (id, product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
              )
              .bind(genId(), id, imgUrl, img?.altText ? String(img.altText) : name, (img?.isPrimary ?? idx === 0) ? 1 : 0, idx)
          );
        });

        const specs = Array.isArray(body.specifications) ? body.specifications : [];
        specs.forEach((sp: any, idx: number) => {
          const specKey = String(sp?.specKey || '').trim();
          const specValue = String(sp?.specValue || '').trim();
          if (!specKey || !specValue) return;
          stmts.push(
            db
              .prepare(
                'INSERT INTO product_specifications (id, product_id, spec_key, spec_value, sort_order) VALUES (?, ?, ?, ?, ?)'
              )
              .bind(genId(), id, specKey, specValue, idx)
          );
        });

        if (defaultLoc) {
          stmts.push(
            db
              .prepare(
                'INSERT INTO inventory (id, product_id, location_id, quantity, reserved_qty, updated_at) VALUES (?, ?, ?, ?, 0, ?)'
              )
              .bind(genId(), id, defaultLoc.id, initQty, now)
          );
          if (initQty > 0) {
            stmts.push(
              db
                .prepare(
                  `INSERT INTO stock_movements (
                    id, product_id, location_id, movement_type, previous_qty, new_qty, movement_qty,
                    unit_cost, reference_type, admin_profile_id, admin_name, notes, created_at
                  ) VALUES (?, ?, ?, 'STOCK_IN', 0, ?, ?, ?, 'product_creation', ?, ?, 'Initial stock on product creation', ?)`
                )
                .bind(
                  genId(),
                  id,
                  defaultLoc.id,
                  initQty,
                  initQty,
                  Number(purchasePrice.toFixed(2)),
                  auth.profile.id,
                  auth.profile.fullName,
                  now
                )
            );
          }
        }

        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'PRODUCT_CREATED',
          entityType: 'product',
          entityId: id,
          details: { sku, name },
        });
        const createdRow = await db
          .prepare('SELECT * FROM products WHERE id = ? LIMIT 1')
          .bind(id)
          .first<Record<string, unknown>>();
        return json({ product: createdRow ? mapProductBase(createdRow) : { id, name, sku } }, 201);
      }

      const prodIdMatch = getParam(pathname, /^\/api\/admin\/products\/([^/]+)$/);
      if (prodIdMatch && method === 'PUT') {
        const auth = await requirePerm(request, env, db, 'manage_products');
        if ('response' in auth) return auth.response;
        const [productId] = prodIdMatch;
        const existing = await db
          .prepare('SELECT id FROM products WHERE id = ? LIMIT 1')
          .bind(productId)
          .first<{ id: string }>();
        if (!existing) return json({ error: 'Product not found.' }, 404);

        const body = await readBody(request);
        const name = String(body.name || '').trim();
        const sku = String(body.sku || '').trim().toUpperCase();
        const model = String(body.model || '').trim();
        const categoryId = String(body.categoryId || '').trim();
        const brandId = String(body.brandId || '').trim();
        const description = String(body.description || '').trim();
        const purchasePrice = asNumber(body.purchasePrice, 0);
        const sellingPrice = asNumber(body.sellingPrice, 0);
        const discountPrice = asOptionalNumber(body.discountPrice);

        if (name.length < 2 || sku.length < 2 || !model || !categoryId || !brandId || description.length < 4) {
          return json({ error: 'Invalid product data.' }, 400);
        }
        if (sellingPrice <= 0) return json({ error: 'Selling price must be greater than 0.' }, 400);

        const now = nowIso();
        const stmts = [
          db
            .prepare(
              `UPDATE products SET
                name = ?, sku = ?, barcode = ?, model = ?, category_id = ?, brand_id = ?,
                description = ?, purchase_price = ?, selling_price = ?, discount_price = ?,
                currency_code = ?, condition = ?, serial_tracked = ?, warranty_months = ?,
                warranty_terms = ?, min_stock_level = ?, is_public = ?, is_featured = ?,
                updated_at = ?
               WHERE id = ?`
            )
            .bind(
              name,
              sku,
              body.barcode ? String(body.barcode).trim() : null,
              model,
              categoryId,
              brandId,
              description,
              Number(purchasePrice.toFixed(2)),
              Number(sellingPrice.toFixed(2)),
              discountPrice !== null ? Number(discountPrice.toFixed(2)) : null,
              asCurrency(body.currencyCode),
              ['Brand New', 'Used', 'Refurbished', 'Open Box'].includes(String(body.condition))
                ? String(body.condition)
                : 'Brand New',
              asBool(body.serialTracked) ? 1 : 0,
              Math.max(0, Math.floor(asNumber(body.warrantyMonths, 12))),
              body.warrantyTerms ? String(body.warrantyTerms).trim() : null,
              Math.max(0, Math.floor(asNumber(body.minStockLevel, 3))),
              asBool(body.isPublic, true) ? 1 : 0,
              asBool(body.isFeatured, false) ? 1 : 0,
              now,
              productId
            ),
        ];

        if (Array.isArray(body.images)) {
          stmts.push(db.prepare('DELETE FROM product_images WHERE product_id = ?').bind(productId));
          body.images.forEach((img: any, idx: number) => {
            const imgUrl = String(img?.url || '').trim();
            if (!imgUrl) return;
            stmts.push(
              db
                .prepare(
                  'INSERT INTO product_images (id, product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
                )
                .bind(
                  genId(),
                  productId,
                  imgUrl,
                  img?.altText ? String(img.altText) : name,
                  (img?.isPrimary ?? idx === 0) ? 1 : 0,
                  idx
                )
            );
          });
        }

        if (Array.isArray(body.specifications)) {
          stmts.push(
            db.prepare('DELETE FROM product_specifications WHERE product_id = ?').bind(productId)
          );
          body.specifications.forEach((sp: any, idx: number) => {
            const specKey = String(sp?.specKey || '').trim();
            const specValue = String(sp?.specValue || '').trim();
            if (!specKey || !specValue) return;
            stmts.push(
              db
                .prepare(
                  'INSERT INTO product_specifications (id, product_id, spec_key, spec_value, sort_order) VALUES (?, ?, ?, ?, ?)'
                )
                .bind(genId(), productId, specKey, specValue, idx)
            );
          });
        }

        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'PRODUCT_UPDATED',
          entityType: 'product',
          entityId: productId,
          details: { sku, sellingPrice },
        });
        const updatedRow = await db
          .prepare('SELECT * FROM products WHERE id = ? LIMIT 1')
          .bind(productId)
          .first<Record<string, unknown>>();
        return json({ product: updatedRow ? mapProductBase(updatedRow) : { id: productId } });
      }

      if (prodIdMatch && method === 'DELETE') {
        const auth = await requirePerm(request, env, db, 'manage_products');
        if ('response' in auth) return auth.response;
        const [productId] = prodIdMatch;
        try {
          await db.prepare('DELETE FROM products WHERE id = ?').bind(productId).run();
          await logAuditD1(db, {
            actorProfileId: auth.profile.id,
            actorName: auth.profile.fullName,
            action: 'PRODUCT_DELETED',
            entityType: 'product',
            entityId: productId,
          });
          return json({ deleted: true });
        } catch {
          return json(
            {
              error:
                'Cannot delete product with historical sales, orders, or stock movements. Hide it from the storefront instead.',
            },
            400
          );
        }
      }

      // Categories & Brands
      if (pathname === '/api/admin/categories' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_products');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const name = String(body.name || '').trim();
        const description = String(body.description || '').trim();
        if (name.length < 2) return json({ error: 'Category name is required.' }, 400);
        const id = genId();
        const slug = slugify(name);
        await db
          .prepare(
            'INSERT INTO categories (id, name, slug, description, sort_order, is_default, created_at) VALUES (?, ?, ?, ?, 50, 0, ?)'
          )
          .bind(id, name, slug, description || null, nowIso())
          .run();
        const created = await db
          .prepare('SELECT * FROM categories WHERE id = ? LIMIT 1')
          .bind(id)
          .first<Record<string, unknown>>();
        return json({ category: mapCategory(created!) }, 201);
      }

      const catIdMatch = getParam(pathname, /^\/api\/admin\/categories\/([^/]+)$/);
      if (catIdMatch && method === 'DELETE') {
        const auth = await requirePerm(request, env, db, 'manage_products');
        if ('response' in auth) return auth.response;
        try {
          await db.prepare('DELETE FROM categories WHERE id = ?').bind(catIdMatch[0]).run();
          return json({ deleted: true });
        } catch {
          return json({ error: 'Category is referenced by existing products.' }, 400);
        }
      }

      if (pathname === '/api/admin/brands' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_products');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const name = String(body.name || '').trim();
        const website = String(body.website || '').trim();
        if (name.length < 2) return json({ error: 'Brand name is required.' }, 400);
        const id = genId();
        const slug = slugify(name);
        await db
          .prepare('INSERT INTO brands (id, name, slug, website, created_at) VALUES (?, ?, ?, ?, ?)')
          .bind(id, name, slug, website || null, nowIso())
          .run();
        const created = await db
          .prepare('SELECT * FROM brands WHERE id = ? LIMIT 1')
          .bind(id)
          .first<Record<string, unknown>>();
        return json({ brand: mapBrand(created!) }, 201);
      }

      const brandIdMatch = getParam(pathname, /^\/api\/admin\/brands\/([^/]+)$/);
      if (brandIdMatch && method === 'DELETE') {
        const auth = await requirePerm(request, env, db, 'manage_products');
        if ('response' in auth) return auth.response;
        try {
          await db.prepare('DELETE FROM brands WHERE id = ?').bind(brandIdMatch[0]).run();
          return json({ deleted: true });
        } catch {
          return json({ error: 'Brand is referenced by existing products.' }, 400);
        }
      }

      // Inventory Move & Stock Movements
      if (pathname === '/api/admin/inventory/move' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_inventory');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const productId = String(body.productId || '').trim();
        const movementType = String(body.movementType || '').trim() as MovementType;
        const quantity = Math.floor(asNumber(body.quantity, 0));
        const reason = body.reason ? String(body.reason).trim() : '';
        const notes = body.notes ? String(body.notes).trim() : '';
        const unitCostOpt = asOptionalNumber(body.unitCost);

        if (!productId || !quantity) return json({ error: 'Product and non-zero quantity are required.' }, 400);
        if (!['STOCK_IN', 'STOCK_OUT', 'LOST', 'DAMAGED', 'RETURN', 'ADJUSTMENT'].includes(movementType)) {
          return json({ error: 'Invalid movement type.' }, 400);
        }

        const prodRow = await db
          .prepare('SELECT * FROM products WHERE id = ? LIMIT 1')
          .bind(productId)
          .first<Record<string, unknown>>();
        if (!prodRow) return json({ error: 'Product not found.' }, 404);
        const prod = mapProductBase(prodRow);

        const defaultLoc = await getDefaultLocation(db);
        const locationId = String(body.locationId || defaultLoc?.id || '');
        if (!locationId) return json({ error: 'No default inventory location configured.' }, 400);

        const invRow = await db
          .prepare('SELECT id, quantity FROM inventory WHERE product_id = ? AND location_id = ? LIMIT 1')
          .bind(productId, locationId)
          .first<{ id: string; quantity: number }>();

        const currentQty = invRow ? Number(invRow.quantity ?? 0) : 0;
        const transition = computeStockTransition(currentQty, movementType, quantity);
        const cost = unitCostOpt !== null ? unitCostOpt : prod.purchasePrice;
        const now = nowIso();
        const movementId = genId();

        const stmts = [];
        if (invRow) {
          stmts.push(
            db
              .prepare('UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?')
              .bind(transition.newQty, now, invRow.id)
          );
        } else {
          stmts.push(
            db
              .prepare(
                'INSERT INTO inventory (id, product_id, location_id, quantity, reserved_qty, updated_at) VALUES (?, ?, ?, ?, 0, ?)'
              )
              .bind(genId(), productId, locationId, transition.newQty, now)
          );
        }

        stmts.push(
          db
            .prepare(
              `INSERT INTO stock_movements (
                id, product_id, location_id, movement_type, previous_qty, new_qty, movement_qty,
                unit_cost, reference_type, admin_profile_id, admin_name, notes, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'manual_operation', ?, ?, ?, ?)`
            )
            .bind(
              movementId,
              productId,
              locationId,
              movementType,
              transition.previousQty,
              transition.newQty,
              transition.movementQty,
              Number(cost.toFixed(2)),
              auth.profile.id,
              auth.profile.fullName,
              notes || reason || null,
              now
            )
        );

        if (movementType === 'LOST' || movementType === 'DAMAGED') {
          const lostQty = Math.abs(transition.movementQty);
          const totalLoss = Number((lostQty * cost).toFixed(2));
          stmts.push(
            db
              .prepare(
                `INSERT INTO inventory_losses (
                  id, product_id, location_id, loss_type, quantity, unit_purchase_cost,
                  total_loss_value, reason, staff_profile_id, staff_name, loss_date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              )
              .bind(
                genId(),
                productId,
                locationId,
                movementType,
                lostQty,
                Number(cost.toFixed(2)),
                totalLoss,
                reason || notes || 'Recorded by administrator',
                auth.profile.id,
                auth.profile.fullName,
                now
              )
          );
        }

        await db.batch(stmts);

        if (transition.newQty <= prod.minStockLevel) {
          await createNotificationD1(db, {
            title:
              transition.newQty === 0
                ? `Out of Stock: ${prod.name}`
                : `Low Stock Alert: ${prod.name}`,
            message: `Stock is now ${transition.newQty} (min threshold ${prod.minStockLevel}).`,
            type: transition.newQty === 0 ? 'critical' : 'warning',
          });
        }

        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: `INVENTORY_${movementType}`,
          entityType: 'product',
          entityId: productId,
          details: {
            sku: prod.sku,
            previousQty: transition.previousQty,
            newQty: transition.newQty,
            delta: transition.movementQty,
            reason,
          },
        });

        const moveRow = await db
          .prepare('SELECT * FROM stock_movements WHERE id = ? LIMIT 1')
          .bind(movementId)
          .first<Record<string, unknown>>();
        return json({ movement: moveRow ? mapStockMovement(moveRow) : { id: movementId } }, 201);
      }

      if (pathname === '/api/admin/stock-movements' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [moveRes, prodRes, locRes] = await Promise.all([
          db
            .prepare('SELECT * FROM stock_movements ORDER BY created_at DESC LIMIT 200')
            .all<Record<string, unknown>>(),
          db.prepare('SELECT id, name, sku FROM products').all<{ id: string; name: string; sku: string }>(),
          db.prepare('SELECT id, name FROM inventory_locations').all<{ id: string; name: string }>(),
        ]);
        const pMap = new Map(prodRes.results.map((p) => [p.id, p]));
        const lMap = new Map(locRes.results.map((l) => [l.id, l]));
        return json({
          movements: moveRes.results.map((raw) => {
            const m = mapStockMovement(raw);
            return {
              ...m,
              productName: pMap.get(m.productId)?.name ?? 'Unknown',
              sku: pMap.get(m.productId)?.sku ?? '',
              locationName: lMap.get(m.locationId)?.name ?? 'Main Warehouse',
            };
          }),
        });
      }

      // Sales & Refunds
      if (pathname === '/api/admin/sales' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [salesRes, itemsRes, refundsRes] = await Promise.all([
          db.prepare('SELECT * FROM sales ORDER BY created_at DESC LIMIT 150').all<Record<string, unknown>>(),
          db.prepare('SELECT * FROM sale_items').all<Record<string, unknown>>(),
          db.prepare('SELECT * FROM refunds ORDER BY created_at DESC LIMIT 100').all<Record<string, unknown>>(),
        ]);
        const itemsBySale = new Map<string, ReturnType<typeof mapSaleItem>[]>();
        for (const raw of itemsRes.results) {
          const it = mapSaleItem(raw);
          const list = itemsBySale.get(it.saleId) ?? [];
          list.push(it);
          itemsBySale.set(it.saleId, list);
        }
        return json({
          sales: salesRes.results.map((raw) => {
            const s = mapSale(raw);
            return { ...s, items: itemsBySale.get(s.id) ?? [] };
          }),
          refunds: refundsRes.results.map(mapRefund),
        });
      }

      if (pathname === '/api/admin/sales' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'record_sales');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const rawItems = Array.isArray(body.items) ? body.items : [];
        if (rawItems.length === 0) return json({ error: 'Select at least one product.' }, 400);

        const defaultLoc = await getDefaultLocation(db);
        if (!defaultLoc) return json({ error: 'Default inventory location missing.' }, 400);

        const rateRow = await getLatestExchangeRate(db);
        const rate = rateRow ? rateRow.rate : 4100;
        const now = nowIso();
        const customerName = body.customerName ? String(body.customerName).trim() : null;
        const customerPhone = body.customerPhone ? String(body.customerPhone).trim() : null;
        const paymentMethod = String(body.paymentMethod || 'Cash');
        const currencyCode = asCurrency(body.currencyCode);
        const orderDiscount = Math.max(0, asNumber(body.discountAmount, 0));
        const notes = body.notes ? String(body.notes).trim() : null;

        let customerId: string | null = null;
        const stmts = [];
        if (customerName && customerPhone) {
          const existingCust = await db
            .prepare('SELECT id FROM customers WHERE phone = ? LIMIT 1')
            .bind(customerPhone)
            .first<{ id: string }>();
          if (existingCust) {
            customerId = existingCust.id;
          } else {
            customerId = genId();
            stmts.push(
              db
                .prepare(
                  'INSERT INTO customers (id, full_name, phone, created_at) VALUES (?, ?, ?, ?)'
                )
                .bind(customerId, customerName, customerPhone, now)
            );
          }
        }

        const saleId = genId();
        const receiptNumber = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const lineCalcs: Array<{
          product: ReturnType<typeof mapProductBase>;
          quantity: number;
          unitPurchasePrice: number;
          unitSellingPrice: number;
          discountAmount: number;
          lineTotal: number;
          serialNumberIds: string[];
        }> = [];

        for (const reqItem of rawItems) {
          const productId = String(reqItem?.productId || '');
          const quantity = Math.floor(asNumber(reqItem?.quantity, 0));
          if (!productId || quantity < 1) return json({ error: 'Invalid sale line item.' }, 400);

          const prodRow = await db
            .prepare('SELECT * FROM products WHERE id = ? LIMIT 1')
            .bind(productId)
            .first<Record<string, unknown>>();
          if (!prodRow) return json({ error: 'Selected product not found.' }, 404);
          const prod = mapProductBase(prodRow);

          const invRow = await db
            .prepare('SELECT id, quantity FROM inventory WHERE product_id = ? AND location_id = ? LIMIT 1')
            .bind(prod.id, defaultLoc.id)
            .first<{ id: string; quantity: number }>();
          const currentQty = invRow ? Number(invRow.quantity ?? 0) : 0;
          const transition = computeStockTransition(currentQty, 'STOCK_OUT', quantity);

          if (invRow) {
            stmts.push(
              db
                .prepare('UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?')
                .bind(transition.newQty, now, invRow.id)
            );
          }

          const margin = calculateProductMargin(prod.purchasePrice, prod.sellingPrice, prod.discountPrice);
          const itemDisc = Math.max(0, asNumber(reqItem?.discountAmount, 0));
          const lineTotal = Math.max(0, Number((margin.effectiveSelling * quantity - itemDisc).toFixed(2)));
          const serialIds = Array.isArray(reqItem?.serialNumberIds)
            ? reqItem.serialNumberIds.map((s: any) => String(s))
            : [];

          lineCalcs.push({
            product: prod,
            quantity,
            unitPurchasePrice: margin.purchasePrice,
            unitSellingPrice: margin.effectiveSelling,
            discountAmount: itemDisc,
            lineTotal,
            serialNumberIds: serialIds,
          });

          stmts.push(
            db
              .prepare('UPDATE products SET sales_count = sales_count + ?, updated_at = ? WHERE id = ?')
              .bind(quantity, now, prod.id),
            db
              .prepare(
                `INSERT INTO stock_movements (
                  id, product_id, location_id, movement_type, previous_qty, new_qty, movement_qty,
                  unit_cost, reference_type, reference_id, admin_profile_id, admin_name, notes, created_at
                ) VALUES (?, ?, ?, 'STOCK_OUT', ?, ?, ?, ?, 'pos_sale', ?, ?, ?, 'POS sale deduction', ?)`
              )
              .bind(
                genId(),
                prod.id,
                defaultLoc.id,
                transition.previousQty,
                transition.newQty,
                transition.movementQty,
                margin.purchasePrice,
                saleId,
                auth.profile.id,
                auth.profile.fullName,
                now
              )
          );
        }

        const totals = calculateSaleLineTotals(
          lineCalcs.map((l) => ({
            quantity: l.quantity,
            unitPurchasePrice: l.unitPurchasePrice,
            unitSellingPrice: l.unitSellingPrice,
            discountAmount: l.discountAmount,
          })),
          orderDiscount
        );

        stmts.unshift(
          db
            .prepare(
              `INSERT INTO sales (
                id, invoice_number, customer_id, customer_name, customer_phone, payment_method,
                currency_code, exchange_rate, subtotal, discount_amount, total_amount, total_cost,
                gross_profit, cashier_profile_id, cashier_name, notes, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              saleId,
              receiptNumber,
              customerId,
              customerName || 'Walk-in Customer',
              customerPhone,
              paymentMethod,
              currencyCode,
              rate,
              totals.subtotal,
              totals.discountAmount,
              totals.totalAmount,
              totals.totalCost,
              totals.grossProfit,
              auth.profile.id,
              auth.profile.fullName,
              notes,
              now
            )
        );

        for (const l of lineCalcs) {
          stmts.push(
            db
              .prepare(
                `INSERT INTO sale_items (
                  id, sale_id, product_id, product_name, sku, quantity,
                  unit_purchase_price, unit_selling_price, discount_amount, line_total
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              )
              .bind(
                genId(),
                saleId,
                l.product.id,
                l.product.name,
                l.product.sku,
                l.quantity,
                l.unitPurchasePrice,
                l.unitSellingPrice,
                l.discountAmount,
                l.lineTotal
              )
          );

          if (l.serialNumberIds.length > 0) {
            for (const snId of l.serialNumberIds) {
              stmts.push(
                db
                  .prepare('UPDATE product_serial_numbers SET status = ? WHERE id = ?')
                  .bind('sold', snId)
              );
              if (l.product.warrantyMonths > 0) {
                const exp = new Date();
                exp.setMonth(exp.getMonth() + l.product.warrantyMonths);
                stmts.push(
                  db
                    .prepare(
                      `INSERT INTO warranties (
                        id, product_id, serial_number_id, customer_name, order_number, status,
                        starts_at, expires_at, notes, created_at
                      ) VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`
                    )
                    .bind(
                      genId(),
                      l.product.id,
                      snId,
                      customerName || 'Walk-in Customer',
                      receiptNumber,
                      now,
                      exp.toISOString(),
                      `POS Receipt ${receiptNumber}`,
                      now
                    )
                );
              }
            }
          } else if (l.product.warrantyMonths > 0) {
            const exp = new Date();
            exp.setMonth(exp.getMonth() + l.product.warrantyMonths);
            stmts.push(
              db
                .prepare(
                  `INSERT INTO warranties (
                    id, product_id, customer_name, order_number, status,
                    starts_at, expires_at, notes, created_at
                  ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, ?)`
                )
                .bind(
                  genId(),
                  l.product.id,
                  customerName || 'Walk-in Customer',
                  receiptNumber,
                  now,
                  exp.toISOString(),
                  `POS Receipt ${receiptNumber}`,
                  now
                )
            );
          }
        }

        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'POS_SALE_CREATED',
          entityType: 'sale',
          entityId: saleId,
          details: {
            receiptNumber,
            totalAmount: totals.totalAmount,
            grossProfit: totals.grossProfit,
            itemCount: lineCalcs.length,
          },
        });

        const saleRow = await db
          .prepare('SELECT * FROM sales WHERE id = ? LIMIT 1')
          .bind(saleId)
          .first<Record<string, unknown>>();
        return json(
          {
            sale: {
              ...mapSale(saleRow!),
              items: lineCalcs.map((l) => ({
                productId: l.product.id,
                productName: l.product.name,
                sku: l.product.sku,
                quantity: l.quantity,
                unitPurchasePrice: l.unitPurchasePrice,
                unitSellingPrice: l.unitSellingPrice,
                discountAmount: l.discountAmount,
                lineTotal: l.lineTotal,
              })),
            },
          },
          201
        );
      }

      if (pathname === '/api/admin/refunds' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'record_sales');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const productId = String(body.productId || '').trim();
        const quantity = Math.floor(asNumber(body.quantity, 0));
        const refundAmount = Math.max(0, asNumber(body.refundAmount, 0));
        const reason = String(body.reason || '').trim();
        const canResell = asBool(body.canResell, true);
        if (!productId || quantity < 1 || reason.length < 3) {
          return json({ error: 'Product, positive quantity, and reason are required.' }, 400);
        }

        const prodRow = await db
          .prepare('SELECT * FROM products WHERE id = ? LIMIT 1')
          .bind(productId)
          .first<Record<string, unknown>>();
        if (!prodRow) return json({ error: 'Product not found.' }, 404);
        const prod = mapProductBase(prodRow);

        const defaultLoc = await getDefaultLocation(db);
        if (!defaultLoc) return json({ error: 'Default inventory location missing.' }, 400);

        const invRow = await db
          .prepare('SELECT id, quantity FROM inventory WHERE product_id = ? AND location_id = ? LIMIT 1')
          .bind(productId, defaultLoc.id)
          .first<{ id: string; quantity: number }>();
        const currentQty = invRow ? Number(invRow.quantity ?? 0) : 0;
        const refundId = genId();
        const now = nowIso();

        const stmts = [
          db
            .prepare(
              `INSERT INTO refunds (
                id, sale_id, order_id, product_id, quantity, refund_amount,
                reason, can_resell, admin_profile_id, admin_name, created_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(
              refundId,
              body.saleId ? String(body.saleId) : null,
              body.orderId ? String(body.orderId) : null,
              productId,
              quantity,
              Number(refundAmount.toFixed(2)),
              reason,
              canResell ? 1 : 0,
              auth.profile.id,
              auth.profile.fullName,
              now
            ),
        ];

        if (canResell) {
          const transition = computeStockTransition(currentQty, 'RETURN', quantity);
          if (invRow) {
            stmts.push(
              db
                .prepare('UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?')
                .bind(transition.newQty, now, invRow.id)
            );
          } else {
            stmts.push(
              db
                .prepare(
                  'INSERT INTO inventory (id, product_id, location_id, quantity, reserved_qty, updated_at) VALUES (?, ?, ?, ?, 0, ?)'
                )
                .bind(genId(), productId, defaultLoc.id, transition.newQty, now)
            );
          }
          stmts.push(
            db
              .prepare(
                `INSERT INTO stock_movements (
                  id, product_id, location_id, movement_type, previous_qty, new_qty, movement_qty,
                  unit_cost, reference_type, reference_id, admin_profile_id, admin_name, notes, created_at
                ) VALUES (?, ?, ?, 'RETURN', ?, ?, ?, ?, 'refund', ?, ?, ?, ?, ?)`
              )
              .bind(
                genId(),
                productId,
                defaultLoc.id,
                transition.previousQty,
                transition.newQty,
                transition.movementQty,
                prod.purchasePrice,
                refundId,
                auth.profile.id,
                auth.profile.fullName,
                `Resellable return: ${reason}`,
                now
              )
          );
        } else {
          stmts.push(
            db
              .prepare(
                `INSERT INTO inventory_losses (
                  id, product_id, location_id, loss_type, quantity, unit_purchase_cost,
                  total_loss_value, reason, staff_profile_id, staff_name, loss_date
                ) VALUES (?, ?, ?, 'DAMAGED', ?, ?, ?, ?, ?, ?, ?)`
              )
              .bind(
                genId(),
                productId,
                defaultLoc.id,
                quantity,
                prod.purchasePrice,
                Number((prod.purchasePrice * quantity).toFixed(2)),
                `Non-resellable return: ${reason}`,
                auth.profile.id,
                auth.profile.fullName,
                now
              ),
            db
              .prepare(
                `INSERT INTO stock_movements (
                  id, product_id, location_id, movement_type, previous_qty, new_qty, movement_qty,
                  unit_cost, reference_type, reference_id, admin_profile_id, admin_name, notes, created_at
                ) VALUES (?, ?, ?, 'RETURN', ?, ?, 0, ?, 'refund_defective', ?, ?, ?, ?, ?)`
              )
              .bind(
                genId(),
                productId,
                defaultLoc.id,
                currentQty,
                currentQty,
                prod.purchasePrice,
                refundId,
                auth.profile.id,
                auth.profile.fullName,
                `Defective return (not restocked): ${reason}`,
                now
              )
          );
        }

        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'REFUND_PROCESSED',
          entityType: 'refund',
          entityId: refundId,
          details: { productId, quantity, refundAmount, canResell },
        });
        const row = await db
          .prepare('SELECT * FROM refunds WHERE id = ? LIMIT 1')
          .bind(refundId)
          .first<Record<string, unknown>>();
        return json({ refund: mapRefund(row!) }, 201);
      }

      // Orders Management
      if (pathname === '/api/admin/orders' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [ordersRes, itemsRes] = await Promise.all([
          db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all<Record<string, unknown>>(),
          db.prepare('SELECT * FROM order_items').all<Record<string, unknown>>(),
        ]);
        const itemsByOrder = new Map<string, ReturnType<typeof mapOrderItem>[]>();
        for (const raw of itemsRes.results) {
          const it = mapOrderItem(raw);
          const list = itemsByOrder.get(it.orderId) ?? [];
          list.push(it);
          itemsByOrder.set(it.orderId, list);
        }
        return json({
          orders: ordersRes.results.map((raw) => {
            const o = mapOrder(raw);
            return { ...o, items: itemsByOrder.get(o.id) ?? [] };
          }),
        });
      }

      const orderStatusMatch = getParam(pathname, /^\/api\/admin\/orders\/([^/]+)\/status$/);
      if (orderStatusMatch && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_orders');
        if ('response' in auth) return auth.response;
        const [orderId] = orderStatusMatch;
        const body = await readBody(request);
        const targetStatus = String(body.status || '') as OrderStatus;
        if (!['Confirmed', 'Processing', 'Completed', 'Cancelled'].includes(targetStatus)) {
          return json({ error: 'Invalid target order status.' }, 400);
        }

        const orderRow = await db
          .prepare('SELECT * FROM orders WHERE id = ? LIMIT 1')
          .bind(orderId)
          .first<Record<string, unknown>>();
        if (!orderRow) return json({ error: 'Order not found.' }, 404);
        const order = mapOrder(orderRow);

        const transition = computeOrderStatusTransition(
          {
            status: order.status as OrderStatus,
            stockDeducted: order.stockDeducted,
            stockRestored: order.stockRestored,
          },
          targetStatus
        );
        if (!transition.allowed) {
          return json({ error: transition.reason || 'Invalid order transition.' }, 400);
        }

        const defaultLoc = await getDefaultLocation(db);
        if (!defaultLoc) return json({ error: 'No default inventory location found.' }, 400);

        const itemRes = await db
          .prepare('SELECT * FROM order_items WHERE order_id = ?')
          .bind(order.id)
          .all<Record<string, unknown>>();
        const items = itemRes.results.map(mapOrderItem);
        const now = nowIso();
        let nextDeducted = order.stockDeducted;
        let nextRestored = order.stockRestored;
        const stmts = [];

        if (transition.shouldDeductStock) {
          for (const item of items) {
            const invRow = await db
              .prepare('SELECT id, quantity FROM inventory WHERE product_id = ? AND location_id = ? LIMIT 1')
              .bind(item.productId, defaultLoc.id)
              .first<{ id: string; quantity: number }>();
            if (!invRow) {
              return json({ error: `No inventory record for ${item.productName}.` }, 400);
            }
            const step = computeStockTransition(Number(invRow.quantity ?? 0), 'STOCK_OUT', item.quantity);
            stmts.push(
              db
                .prepare('UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?')
                .bind(step.newQty, now, invRow.id),
              db
                .prepare('UPDATE products SET sales_count = sales_count + ?, updated_at = ? WHERE id = ?')
                .bind(item.quantity, now, item.productId),
              db
                .prepare(
                  `INSERT INTO stock_movements (
                    id, product_id, location_id, movement_type, previous_qty, new_qty, movement_qty,
                    unit_cost, reference_type, reference_id, admin_profile_id, admin_name, notes, created_at
                  ) VALUES (?, ?, ?, 'STOCK_OUT', ?, ?, ?, ?, 'order_confirm', ?, ?, ?, ?, ?)`
                )
                .bind(
                  genId(),
                  item.productId,
                  defaultLoc.id,
                  step.previousQty,
                  step.newQty,
                  step.movementQty,
                  item.unitPurchasePrice,
                  order.id,
                  auth.profile.id,
                  auth.profile.fullName,
                  `Order ${order.orderNumber} confirmed`,
                  now
                )
            );
          }
          nextDeducted = true;
        }

        if (transition.shouldRestoreStock) {
          for (const item of items) {
            const invRow = await db
              .prepare('SELECT id, quantity FROM inventory WHERE product_id = ? AND location_id = ? LIMIT 1')
              .bind(item.productId, defaultLoc.id)
              .first<{ id: string; quantity: number }>();
            const currentQty = invRow ? Number(invRow.quantity ?? 0) : 0;
            const step = computeStockTransition(currentQty, 'RETURN', item.quantity);
            if (invRow) {
              stmts.push(
                db
                  .prepare('UPDATE inventory SET quantity = ?, updated_at = ? WHERE id = ?')
                  .bind(step.newQty, now, invRow.id)
              );
            }
            stmts.push(
              db
                .prepare(
                  `INSERT INTO stock_movements (
                    id, product_id, location_id, movement_type, previous_qty, new_qty, movement_qty,
                    unit_cost, reference_type, reference_id, admin_profile_id, admin_name, notes, created_at
                  ) VALUES (?, ?, ?, 'RETURN', ?, ?, ?, ?, 'order_cancel_restore', ?, ?, ?, ?, ?)`
                )
                .bind(
                  genId(),
                  item.productId,
                  defaultLoc.id,
                  step.previousQty,
                  step.newQty,
                  step.movementQty,
                  item.unitPurchasePrice,
                  order.id,
                  auth.profile.id,
                  auth.profile.fullName,
                  `Stock restored on cancellation of ${order.orderNumber}`,
                  now
                )
            );
          }
          nextRestored = true;
        }

        stmts.push(
          db
            .prepare(
              'UPDATE orders SET status = ?, stock_deducted = ?, stock_restored = ?, updated_at = ? WHERE id = ?'
            )
            .bind(targetStatus, nextDeducted ? 1 : 0, nextRestored ? 1 : 0, now, order.id)
        );

        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: `ORDER_${targetStatus.toUpperCase()}`,
          entityType: 'order',
          entityId: order.id,
          details: {
            orderNumber: order.orderNumber,
            fromStatus: order.status,
            toStatus: targetStatus,
            stockDeducted: nextDeducted,
            stockRestored: nextRestored,
          },
        });
        const updatedRow = await db
          .prepare('SELECT * FROM orders WHERE id = ? LIMIT 1')
          .bind(order.id)
          .first<Record<string, unknown>>();
        return json({ order: mapOrder(updatedRow!) });
      }

      // Losses
      if (pathname === '/api/admin/losses' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [lossRes, prodRes] = await Promise.all([
          db.prepare('SELECT * FROM inventory_losses ORDER BY loss_date DESC').all<Record<string, unknown>>(),
          db.prepare('SELECT id, name, sku FROM products').all<{ id: string; name: string; sku: string }>(),
        ]);
        const pMap = new Map(prodRes.results.map((p) => [p.id, p]));
        return json({
          losses: lossRes.results.map((raw) => {
            const l = mapLoss(raw);
            return {
              ...l,
              productName: pMap.get(l.productId)?.name ?? 'Unknown',
              sku: pMap.get(l.productId)?.sku ?? '',
            };
          }),
        });
      }

      // Customers
      if (pathname === '/api/admin/customers' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [custRes, ordersRes, salesRes] = await Promise.all([
          db.prepare('SELECT * FROM customers ORDER BY created_at DESC').all<Record<string, unknown>>(),
          db.prepare('SELECT customer_id, status, total_amount FROM orders').all<{
            customer_id: string | null;
            status: string;
            total_amount: number;
          }>(),
          db.prepare('SELECT customer_id, total_amount FROM sales').all<{
            customer_id: string | null;
            total_amount: number;
          }>(),
        ]);
        return json({
          customers: custRes.results.map((raw) => {
            const c = mapCustomer(raw);
            const cOrders = ordersRes.results.filter((o) => o.customer_id === c.id);
            const cSales = salesRes.results.filter((s) => s.customer_id === c.id);
            const totalSpent =
              cOrders
                .filter((o) => o.status !== 'Cancelled')
                .reduce((a, b) => a + Number(b.total_amount ?? 0), 0) +
              cSales.reduce((a, b) => a + Number(b.total_amount ?? 0), 0);
            return {
              ...c,
              orderCount: cOrders.length,
              saleCount: cSales.length,
              totalSpent: Number(totalSpent.toFixed(2)),
            };
          }),
        });
      }

      // Serials & Warranties
      if (pathname === '/api/admin/serials' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [serialRes, prodRes, warrantyRes] = await Promise.all([
          db
            .prepare('SELECT * FROM product_serial_numbers ORDER BY created_at DESC')
            .all<Record<string, unknown>>(),
          db.prepare('SELECT id, name, sku FROM products').all<{ id: string; name: string; sku: string }>(),
          db.prepare('SELECT * FROM warranties ORDER BY created_at DESC').all<Record<string, unknown>>(),
        ]);
        const pMap = new Map(prodRes.results.map((p) => [p.id, p]));
        const serials = serialRes.results.map(mapSerial);
        const sMap = new Map(serials.map((s) => [s.id, s]));
        return json({
          serials: serials.map((s) => ({
            ...s,
            productName: pMap.get(s.productId)?.name ?? 'Unknown',
            sku: pMap.get(s.productId)?.sku ?? '',
          })),
          warranties: warrantyRes.results.map((raw) => {
            const w = mapWarranty(raw);
            return {
              ...w,
              productName: pMap.get(w.productId)?.name ?? 'Unknown',
              serialNumber: w.serialNumberId ? sMap.get(w.serialNumberId)?.serialNumber ?? null : null,
            };
          }),
        });
      }

      if (pathname === '/api/admin/serials' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_inventory');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const productId = String(body.productId || '').trim();
        const serialNumber = String(body.serialNumber || '').trim();
        const notes = String(body.notes || '').trim();
        if (!productId || !serialNumber) {
          return json({ error: 'Product and Serial Number are required.' }, 400);
        }
        const defaultLoc = await getDefaultLocation(db);
        const id = genId();
        await db
          .prepare(
            `INSERT INTO product_serial_numbers (id, product_id, serial_number, status, location_id, notes, created_at)
             VALUES (?, ?, ?, 'in_stock', ?, ?, ?)`
          )
          .bind(id, productId, serialNumber, defaultLoc?.id || null, notes || null, nowIso())
          .run();
        const row = await db
          .prepare('SELECT * FROM product_serial_numbers WHERE id = ? LIMIT 1')
          .bind(id)
          .first<Record<string, unknown>>();
        return json({ serial: mapSerial(row!) }, 201);
      }

      const warrantyMatch = getParam(pathname, /^\/api\/admin\/warranties\/([^/]+)$/);
      if (warrantyMatch && method === 'PATCH') {
        const auth = await requirePerm(request, env, db, 'manage_orders');
        if ('response' in auth) return auth.response;
        const [warrantyId] = warrantyMatch;
        const body = await readBody(request);
        const status = String(body.status || 'active');
        if (body.notes !== undefined) {
          await db
            .prepare('UPDATE warranties SET status = ?, notes = ? WHERE id = ?')
            .bind(status, String(body.notes), warrantyId)
            .run();
        } else {
          await db
            .prepare('UPDATE warranties SET status = ? WHERE id = ?')
            .bind(status, warrantyId)
            .run();
        }
        const row = await db
          .prepare('SELECT * FROM warranties WHERE id = ? LIMIT 1')
          .bind(warrantyId)
          .first<Record<string, unknown>>();
        if (!row) return json({ error: 'Warranty not found.' }, 404);
        return json({ warranty: mapWarranty(row) });
      }

      // Expenses
      if (pathname === '/api/admin/expenses' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [catRes, expRes] = await Promise.all([
          db
            .prepare('SELECT * FROM expense_categories ORDER BY name ASC')
            .all<{ id: string; name: string; description: string | null }>(),
          db.prepare('SELECT * FROM expenses ORDER BY expense_date DESC').all<Record<string, unknown>>(),
        ]);
        const catMap = new Map(catRes.results.map((c) => [c.id, c.name]));
        return json({
          categories: catRes.results,
          expenses: expRes.results.map((raw) => {
            const e = mapExpense(raw);
            return { ...e, categoryName: catMap.get(e.categoryId) ?? 'General' };
          }),
        });
      }

      if (pathname === '/api/admin/expenses' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'view_reports');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const categoryId = String(body.categoryId || '').trim();
        const title = String(body.title || '').trim();
        const amount = asNumber(body.amount, 0);
        if (!categoryId || title.length < 2 || amount <= 0) {
          return json({ error: 'Category, title, and positive amount are required.' }, 400);
        }
        const rateRow = await getLatestExchangeRate(db);
        const id = genId();
        await db
          .prepare(
            `INSERT INTO expenses (
              id, category_id, title, amount, currency_code, exchange_rate, notes,
              recorded_by_profile_id, expense_date
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            id,
            categoryId,
            title,
            Number(amount.toFixed(2)),
            asCurrency(body.currencyCode),
            rateRow ? rateRow.rate : 4100,
            body.notes ? String(body.notes).trim() : null,
            auth.profile.id,
            nowIso()
          )
          .run();
        const row = await db
          .prepare('SELECT * FROM expenses WHERE id = ? LIMIT 1')
          .bind(id)
          .first<Record<string, unknown>>();
        return json({ expense: mapExpense(row!) }, 201);
      }

      // Currency & Exchange Rate
      if (pathname === '/api/admin/currency' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [config, histRes] = await Promise.all([
          getStoreConfigD1(db),
          db
            .prepare('SELECT * FROM exchange_rates ORDER BY effective_from DESC LIMIT 50')
            .all<Record<string, unknown>>(),
        ]);
        return json({ ...config, history: histRes.results.map(mapExchangeRate) });
      }

      if (pathname === '/api/admin/currency/rate' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_currency');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const rate = asNumber(body.rate, 0);
        if (rate <= 0 || rate > 100000) {
          return json({ error: 'Exchange rate must be between 1 and 100,000.' }, 400);
        }
        const now = nowIso();
        const rateId = genId();
        const stmts = [
          db
            .prepare(
              `INSERT INTO exchange_rates (
                id, base_currency, target_currency, rate, updated_by_profile_id,
                updated_by_name, notes, effective_from
              ) VALUES (?, 'USD', 'KHR', ?, ?, ?, ?, ?)`
            )
            .bind(
              rateId,
              Number(rate.toFixed(4)),
              auth.profile.id,
              auth.profile.fullName,
              body.notes ? String(body.notes).trim() : 'Manual exchange rate update',
              now
            ),
        ];

        const settingsRow = await db
          .prepare('SELECT * FROM store_settings LIMIT 1')
          .first<Record<string, unknown>>();
        if (settingsRow) {
          stmts.push(
            db
              .prepare(
                `UPDATE store_settings
                 SET khr_rounding = ?, primary_currency = ?, storefront_currency = ?, updated_at = ?
                 WHERE id = ?`
              )
              .bind(
                body.khrRounding ? Math.max(1, Math.floor(asNumber(body.khrRounding, 100))) : Number(settingsRow.khr_rounding ?? 100),
                body.primaryCurrency ? asCurrency(body.primaryCurrency) : String(settingsRow.primary_currency || 'USD'),
                body.storefrontCurrency ? asCurrency(body.storefrontCurrency) : String(settingsRow.storefront_currency || 'USD'),
                now,
                String(settingsRow.id)
              )
          );
        }

        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'EXCHANGE_RATE_UPDATED',
          entityType: 'exchange_rate',
          entityId: rateId,
          details: { newRate: rate, storefrontCurrency: body.storefrontCurrency },
        });
        const row = await db
          .prepare('SELECT * FROM exchange_rates WHERE id = ? LIMIT 1')
          .bind(rateId)
          .first<Record<string, unknown>>();
        return json({ exchangeRate: mapExchangeRate(row!) }, 201);
      }

      // Staff & RBAC
      if (pathname === '/api/admin/staff' && method === 'GET') {
        const auth = await requirePerm(request, env, db, 'manage_users');
        if ('response' in auth) return auth.response;
        const [profRes, roleRes, permRes, rpRes, urRes] = await Promise.all([
          db.prepare('SELECT * FROM profiles ORDER BY created_at DESC').all<Record<string, unknown>>(),
          db.prepare('SELECT * FROM roles').all<{ id: string; name: string; description: string | null }>(),
          db
            .prepare('SELECT * FROM permissions')
            .all<{ id: string; key: string; label: string; description: string | null }>(),
          db
            .prepare('SELECT role_id, permission_id FROM role_permissions')
            .all<{ role_id: string; permission_id: string }>(),
          db
            .prepare('SELECT profile_id, role_id FROM user_roles')
            .all<{ profile_id: string; role_id: string }>(),
        ]);

        return json({
          profiles: profRes.results.map((raw) => {
            const p = mapProfileSafe(raw);
            return {
              ...p,
              roleIds: urRes.results.filter((ur) => ur.profile_id === p.id).map((ur) => ur.role_id),
            };
          }),
          roles: roleRes.results.map((r) => ({
            id: r.id,
            name: r.name,
            description: r.description,
            permissionIds: rpRes.results
              .filter((rp) => rp.role_id === r.id)
              .map((rp) => rp.permission_id),
          })),
          permissions: permRes.results,
        });
      }

      if (pathname === '/api/admin/staff/role' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_users');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const profileId = String(body.profileId || '').trim();
        const roleId = String(body.roleId || '').trim();
        if (!profileId || !roleId) {
          return json({ error: 'profileId and roleId are required.' }, 400);
        }
        await db.batch([
          db.prepare('DELETE FROM user_roles WHERE profile_id = ?').bind(profileId),
          db.prepare('INSERT INTO user_roles (profile_id, role_id) VALUES (?, ?)').bind(profileId, roleId),
        ]);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'STAFF_ROLE_UPDATED',
          entityType: 'profile',
          entityId: profileId,
          details: { roleId },
        });
        return json({ updated: true });
      }

      if (pathname === '/api/admin/staff/permissions' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'manage_users');
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const roleId = String(body.roleId || '').trim();
        const permissionIds: string[] = Array.isArray(body.permissionIds)
          ? body.permissionIds.map((p: any) => String(p))
          : [];
        if (!roleId) return json({ error: 'roleId is required.' }, 400);

        const stmts = [db.prepare('DELETE FROM role_permissions WHERE role_id = ?').bind(roleId)];
        for (const pid of permissionIds) {
          stmts.push(
            db
              .prepare('INSERT OR IGNORE INTO role_permissions (role_id, permission_id) VALUES (?, ?)')
              .bind(roleId, pid)
          );
        }
        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'ROLE_PERMISSIONS_UPDATED',
          entityType: 'role',
          entityId: roleId,
          details: { permissionCount: permissionIds.length },
        });
        return json({ updated: true });
      }

      // Settings & Notifications
      if (pathname === '/api/admin/settings' && method === 'GET') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        const [config, logsRes] = await Promise.all([
          getStoreConfigD1(db),
          db
            .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 50')
            .all<Record<string, unknown>>(),
        ]);
        return json({ ...config, auditLogs: logsRes.results.map(mapAuditLog) });
      }

      if (pathname === '/api/admin/settings' && method === 'PUT') {
        const auth = await requirePerm(request, env, db, 'manage_settings');
        if ('response' in auth) return auth.response;
        const current = await db
          .prepare('SELECT * FROM store_settings LIMIT 1')
          .first<Record<string, unknown>>();
        if (!current) return json({ error: 'Settings row missing.' }, 404);
        const body = await readBody(request);
        const nextStorefrontConfig =
          body.storefrontConfig !== undefined
            ? mergeStorefrontConfig(body.storefrontConfig)
            : mergeStorefrontConfig(safeJsonParse(current.storefront_config, undefined));
        const now = nowIso();
        await db
          .prepare(
            `UPDATE store_settings SET
              store_name = ?, tagline = ?, contact_phone = ?, telegram_username = ?,
              store_address = ?, receipt_footer = ?, storefront_config = ?, updated_at = ?
             WHERE id = ?`
          )
          .bind(
            String(body.storeName || current.store_name),
            body.tagline !== undefined ? String(body.tagline) : current.tagline,
            String(body.contactPhone || current.contact_phone),
            String(body.telegramUsername || current.telegram_username),
            body.storeAddress !== undefined ? String(body.storeAddress) : current.store_address,
            body.receiptFooter !== undefined ? String(body.receiptFooter) : current.receipt_footer,
            JSON.stringify(nextStorefrontConfig),
            now,
            String(current.id)
          )
          .run();

        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: body.storefrontConfig ? 'STOREFRONT_UPDATED' : 'STORE_SETTINGS_UPDATED',
          entityType: 'store_settings',
          entityId: String(current.id),
        });
        const updated = await db
          .prepare('SELECT * FROM store_settings WHERE id = ? LIMIT 1')
          .bind(String(current.id))
          .first<Record<string, unknown>>();
        return json({ settings: mapStoreSettings(updated) });
      }

      // Super Admin Panel Control
      if (pathname === '/api/admin/super/panel-config' && method === 'PUT') {
        const auth = await requireSuper(request, env, db);
        if ('response' in auth) return auth.response;
        const current = await db
          .prepare('SELECT id FROM store_settings LIMIT 1')
          .first<{ id: string }>();
        if (!current) return json({ error: 'Settings row missing.' }, 404);
        const body = await readBody(request);
        const normalizedModules = mergeAdminPanelModules(body.modules);
        await db
          .prepare('UPDATE store_settings SET admin_panel_config = ?, updated_at = ? WHERE id = ?')
          .bind(JSON.stringify(normalizedModules), nowIso(), current.id)
          .run();
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'SUPER_ADMIN_PANEL_UPDATED',
          entityType: 'store_settings',
          entityId: current.id,
          details: { moduleCount: normalizedModules.length },
        });
        return json({ modules: normalizedModules });
      }

      if (pathname === '/api/admin/super/users' && method === 'POST') {
        const auth = await requireSuper(request, env, db);
        if ('response' in auth) return auth.response;
        const body = await readBody(request);
        const email = String(body.email || '').trim().toLowerCase();
        const fullName = String(body.fullName || '').trim();
        const password = body.password ? String(body.password) : '';
        const roleId = String(body.roleId || '').trim();
        const isActive = body.isActive !== undefined ? asBool(body.isActive, true) : true;

        if (!email || !email.includes('@')) return json({ error: 'A valid email address is required.' }, 400);
        if (fullName.length < 2) return json({ error: 'Full name is required.' }, 400);
        if (!roleId) return json({ error: 'Assigned role is required.' }, 400);

        const existing = await db
          .prepare('SELECT id FROM profiles WHERE lower(email) = ? LIMIT 1')
          .bind(email)
          .first<{ id: string }>();
        if (existing) return json({ error: 'An account with this email already exists.' }, 400);

        const id = genId();
        const uid = `provisioned-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const pwHash = password.length >= 4 ? await hashPassword(password) : null;
        const now = nowIso();
        await db.batch([
          db
            .prepare(
              `INSERT INTO profiles (id, uid, email, full_name, password_hash, is_active, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .bind(id, uid, email, fullName, pwHash, isActive ? 1 : 0, now, now),
          db.prepare('INSERT INTO user_roles (profile_id, role_id) VALUES (?, ?)').bind(id, roleId),
        ]);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'SUPER_ADMIN_USER_CREATED',
          entityType: 'profile',
          entityId: id,
          details: { email, roleId, hasPassword: Boolean(pwHash) },
        });
        const created = await db
          .prepare('SELECT * FROM profiles WHERE id = ? LIMIT 1')
          .bind(id)
          .first<Record<string, unknown>>();
        return json({ profile: mapProfileSafe(created!) }, 201);
      }

      const superUserMatch = getParam(pathname, /^\/api\/admin\/super\/users\/([^/]+)$/);
      if (superUserMatch && method === 'PUT') {
        const auth = await requireSuper(request, env, db);
        if ('response' in auth) return auth.response;
        const [targetId] = superUserMatch;
        const existing = await db
          .prepare('SELECT * FROM profiles WHERE id = ? LIMIT 1')
          .bind(targetId)
          .first<Record<string, unknown>>();
        if (!existing) return json({ error: 'Account not found.' }, 404);

        const body = await readBody(request);
        const existingEmail = String(existing.email || '').toLowerCase();
        const nextEmail = body.email ? String(body.email).trim().toLowerCase() : existingEmail;
        const nextName = body.fullName ? String(body.fullName).trim() : String(existing.full_name);
        const nextActive =
          body.isActive !== undefined ? asBool(body.isActive, true) : Boolean(existing.is_active);
        const newPassword = body.password ? String(body.password) : '';
        const roleId = body.roleId ? String(body.roleId).trim() : '';

        if (existingEmail === OWNER_SUPER_ADMIN_EMAIL && !nextActive) {
          return json({ error: 'Cannot disable the owner Super Admin account.' }, 400);
        }

        const stmts = [];
        if (newPassword.length >= 4) {
          const pwHash = await hashPassword(newPassword);
          stmts.push(
            db
              .prepare(
                'UPDATE profiles SET email = ?, full_name = ?, is_active = ?, password_hash = ?, updated_at = ? WHERE id = ?'
              )
              .bind(nextEmail, nextName, nextActive ? 1 : 0, pwHash, nowIso(), targetId)
          );
        } else {
          stmts.push(
            db
              .prepare(
                'UPDATE profiles SET email = ?, full_name = ?, is_active = ?, updated_at = ? WHERE id = ?'
              )
              .bind(nextEmail, nextName, nextActive ? 1 : 0, nowIso(), targetId)
          );
        }

        if (roleId) {
          if (existingEmail === OWNER_SUPER_ADMIN_EMAIL) {
            const superRole = await db
              .prepare('SELECT id FROM roles WHERE name = ? LIMIT 1')
              .bind('Super Admin')
              .first<{ id: string }>();
            if (superRole && roleId !== superRole.id) {
              return json({ error: 'Owner Super Admin role cannot be downgraded.' }, 400);
            }
          }
          stmts.push(
            db.prepare('DELETE FROM user_roles WHERE profile_id = ?').bind(targetId),
            db.prepare('INSERT INTO user_roles (profile_id, role_id) VALUES (?, ?)').bind(targetId, roleId)
          );
        }

        await db.batch(stmts);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'SUPER_ADMIN_USER_MODIFIED',
          entityType: 'profile',
          entityId: targetId,
          details: { email: nextEmail, isActive: nextActive },
        });
        const updated = await db
          .prepare('SELECT * FROM profiles WHERE id = ? LIMIT 1')
          .bind(targetId)
          .first<Record<string, unknown>>();
        return json({ profile: mapProfileSafe(updated!) });
      }

      if (superUserMatch && method === 'DELETE') {
        const auth = await requireSuper(request, env, db);
        if ('response' in auth) return auth.response;
        const [targetId] = superUserMatch;
        if (targetId === auth.profile.id) {
          return json({ error: 'Cannot delete your own active account.' }, 400);
        }
        const existing = await db
          .prepare('SELECT email FROM profiles WHERE id = ? LIMIT 1')
          .bind(targetId)
          .first<{ email: string }>();
        if (!existing) return json({ error: 'Account not found.' }, 404);
        if (String(existing.email).toLowerCase() === OWNER_SUPER_ADMIN_EMAIL) {
          return json({ error: 'Cannot remove the owner Super Admin account.' }, 400);
        }
        await db.batch([
          db.prepare('DELETE FROM user_roles WHERE profile_id = ?').bind(targetId),
          db.prepare('DELETE FROM profiles WHERE id = ?').bind(targetId),
        ]);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'SUPER_ADMIN_USER_REMOVED',
          entityType: 'profile',
          entityId: targetId,
          details: { email: existing.email },
        });
        return json({ deleted: true });
      }

      if (pathname === '/api/admin/super/reset-data' && method === 'POST') {
        const auth = await requireSuper(request, env, db);
        if ('response' in auth) return auth.response;
        await db.batch([
          db.prepare('DELETE FROM refunds'),
          db.prepare('DELETE FROM order_items'),
          db.prepare('DELETE FROM orders'),
          db.prepare('DELETE FROM sale_items'),
          db.prepare('DELETE FROM sales'),
          db.prepare('DELETE FROM warranties'),
          db.prepare('DELETE FROM product_serial_numbers'),
          db.prepare('DELETE FROM inventory_losses'),
          db.prepare('DELETE FROM stock_movements'),
          db.prepare('DELETE FROM inventory'),
          db.prepare('DELETE FROM product_specifications'),
          db.prepare('DELETE FROM product_images'),
          db.prepare('DELETE FROM products'),
          db.prepare('DELETE FROM customers'),
          db.prepare('DELETE FROM expenses'),
          db.prepare('DELETE FROM notifications'),
          db.prepare('DELETE FROM audit_logs'),
        ]);
        await logAuditD1(db, {
          actorProfileId: auth.profile.id,
          actorName: auth.profile.fullName,
          action: 'SYSTEM_DATA_RESET_TO_ZERO',
          entityType: 'system',
          details: { clearedAt: nowIso() },
        });
        return json({ reset: true });
      }

      if (pathname === '/api/admin/notifications/read' && method === 'POST') {
        const auth = await requireStaff(request, env, db);
        if ('response' in auth) return auth.response;
        await db.prepare('UPDATE notifications SET is_read = 1').run();
        return json({ ok: true });
      }

      if (pathname === '/api/admin/ai-insights' && method === 'POST') {
        const auth = await requirePerm(request, env, db, 'view_reports');
        if ('response' in auth) return auth.response;
        const dashboard = await getAdminDashboardAnalyticsD1(db);
        try {
          const result = await callGeminiRest(
            env,
            'You are a retail PC hardware operations & finance analyst. Give direct, quantitative recommendations grounded strictly in the provided figures. Keep the response concise and actionable.',
            `Analyze this live PC hardware store financial & stock snapshot and provide 4 concrete, prioritized operational recommendations covering restock urgency, gross margin optimization, and shrinkage/loss mitigation:\n\nKPIs: ${JSON.stringify(
              dashboard.kpis
            )}\nLow Stock: ${JSON.stringify(
              dashboard.lowStockProducts.map((p) => ({
                name: p.name,
                sku: p.sku,
                stockQuantity: p.stockQuantity,
                minStockLevel: p.minStockLevel,
              }))
            )}\nOut of Stock: ${JSON.stringify(
              dashboard.outOfStockProducts.map((p) => ({ name: p.name, sku: p.sku }))
            )}`
          );
          return json(result);
        } catch (err: any) {
          return json({ error: err?.message || 'AI insights failed.' }, 400);
        }
      }
    }

    return json({ error: `API route not found: ${method} ${pathname}` }, 404);
  } catch (err: any) {
    console.error('Worker API error:', err);
    return json({ error: err?.message || 'Internal server error.' }, 500);
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApi(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
