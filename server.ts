import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { desc, eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import {
  auditLogs,
  brands,
  categories,
  customers,
  exchangeRates,
  expenseCategories,
  expenses,
  inventory,
  inventoryLocations,
  inventoryLosses,
  notifications,
  orderItems,
  orders,
  permissions,
  productImages,
  products,
  productSerialNumbers,
  productSpecifications,
  profiles,
  refunds,
  rolePermissions,
  roles,
  saleItems,
  sales,
  stockMovements,
  storeSettings,
  userRoles,
  warranties,
} from './src/db/schema.ts';
import { z } from 'zod';
import {
  AuthRequest,
  OWNER_SUPER_ADMIN_EMAIL,
  hydrateProfilePermissions,
  requireAuth,
  requirePermission,
  requireStaff,
  requireSuperAdmin,
} from './src/middleware/auth.ts';
import { hashPassword, signLocalSessionToken, verifyPassword } from './src/lib/local-auth.ts';
import { domainEvents, RealtimeDomainEvent } from './src/lib/events.ts';
import { emitDomainEvent } from './src/lib/events.ts';
import { mergeAdminPanelModules, mergeStorefrontConfig } from './src/shared/storeConfig.ts';
import {
  createOrderInputSchema,
  createSaleInputSchema,
  exchangeRateInputSchema,
  expenseInputSchema,
  productSchema,
  refundInputSchema,
  stockMovementInputSchema,
} from './src/shared/validation.ts';
import {
  clearAllOperationalData,
  createPosSale,
  createStorefrontOrder,
  executeStockMovement,
  getAdminDashboardAnalytics,
  getStoreConfig,
  listCatalogProducts,
  lookupOrderByNumber,
  processProductRefund,
  slugify,
  transitionOrderStatus,
} from './src/services/storeService.ts';
import {
  analyzeHardwareCompatibility,
  analyzeInventoryHealth,
} from './src/services/aiAdvisorService.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '8mb' }));

  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowedOrigins.length > 0) {
    app.use('/api', (req, res, next) => {
      const origin = req.headers.origin;
      if (origin && (allowedOrigins.includes('*') || allowedOrigins.includes(origin))) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      }
      if (req.method === 'OPTIONS') {
        return res.status(204).end();
      }
      next();
    });
  }

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'rx-gear' });
  });

  // ============================================================================
  // REAL-TIME SSE STREAM (SHARED STOREFRONT <-> ADMIN SYNC)
  // ============================================================================
  app.get('/api/events/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`);

    const onEvent = (evt: RealtimeDomainEvent) => {
      res.write(`data: ${JSON.stringify(evt)}\n\n`);
    };

    domainEvents.on('domain_event', onEvent);
    const keepAlive = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      domainEvents.off('domain_event', onEvent);
    });
  });

  // ============================================================================
  // PUBLIC STOREFRONT APIs (WEBSITE B)
  // ============================================================================
  app.get('/api/storefront/bootstrap', async (_req, res) => {
    try {
      const [config, catalog] = await Promise.all([
        getStoreConfig(),
        listCatalogProducts({ includeHidden: false }),
      ]);
      res.json({
        ...config,
        categories: catalog.categories,
        brands: catalog.brands,
        products: catalog.products,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load storefront data.' });
    }
  });

  app.get('/api/storefront/products/:id', async (req, res) => {
    try {
      const catalog = await listCatalogProducts({ includeHidden: false });
      const product = catalog.products.find((p) => p.id === req.params.id);
      if (!product) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      const config = await getStoreConfig();
      res.json({ product, ...config });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Failed to load product.' });
    }
  });

  app.post('/api/storefront/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createOrderInputSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid order details.',
          issues: parsed.error.issues,
        });
      }
      const order = await createStorefrontOrder(parsed.data);
      res.status(201).json({ order });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Could not submit order.' });
    }
  });

  app.get('/api/storefront/orders/:orderNumber', async (req, res) => {
    try {
      const order = await lookupOrderByNumber(req.params.orderNumber);
      if (!order) {
        return res.status(404).json({ error: 'Order number not found.' });
      }
      res.json({ order });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Order lookup failed.' });
    }
  });

  app.post('/api/storefront/ai-compatibility', async (req, res) => {
    try {
      const question = String(req.body?.question || '').trim();
      if (question.length < 4) {
        return res.status(400).json({ error: 'Please enter a build or compatibility question.' });
      }
      const catalog = await listCatalogProducts({ includeHidden: false });
      const result = await analyzeHardwareCompatibility({
        question,
        catalogSummary: catalog.products.map((p) => ({
          name: p.name,
          sku: p.sku,
          category: p.categoryName,
          priceUsd: p.effectiveSellingPrice,
          stock: p.stockQuantity,
          specs: p.specifications.map((s) => ({ key: s.specKey, value: s.specValue })),
        })),
      });
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Compatibility analysis failed.' });
    }
  });

  // ============================================================================
  // SIMPLE CREDENTIAL LOGIN & PROTECTED ADMIN DASHBOARD APIs (WEBSITE A)
  // ============================================================================
  const localLoginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });

  app.post('/api/auth/local-login', async (req, res) => {
    try {
      const parsed = localLoginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: 'Please enter a valid email and password.' });
      }
      await ensureDatabaseSeeded();

      const email = parsed.data.email.trim().toLowerCase();
      const matchingProfiles = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, email));

      const account = matchingProfiles.find((p) => Boolean(p.passwordHash));
      if (!account || !account.isActive || !verifyPassword(parsed.data.password, account.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const hydrated = await hydrateProfilePermissions(account);
      const token = signLocalSessionToken({ uid: account.uid, email: account.email });
      const config = await getStoreConfig();

      await db.insert(auditLogs).values({
        actorProfileId: hydrated.id,
        actorName: hydrated.fullName,
        action: 'LOCAL_LOGIN',
        entityType: 'profile',
        entityId: hydrated.id,
        details: { email: hydrated.email, roles: hydrated.roles },
      });

      res.json({ token, profile: hydrated, ...config });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Sign-in failed.' });
    }
  });

  const registerCustomerSchema = z.object({
    fullName: z.string().trim().min(2, 'Full name is required (at least 2 characters).'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
    phone: z.string().trim().optional(),
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const parsed = registerCustomerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid registration details.',
        });
      }
      await ensureDatabaseSeeded();

      const email = parsed.data.email.toLowerCase();
      if (email === OWNER_SUPER_ADMIN_EMAIL) {
        return res.status(400).json({
          error: 'This email is reserved for the Super Admin Google account.',
        });
      }

      const existing = await db.select().from(profiles).where(eq(profiles.email, email));
      if (existing.length > 0) {
        return res.status(400).json({
          error: 'An account with this email already exists. Please sign in instead.',
        });
      }

      const [customerRole] = await db
        .select()
        .from(roles)
        .where(eq(roles.name, 'Customer'));

      const uid = `cust-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const createdAccount = await db.transaction(async (tx) => {
        const [prof] = await tx
          .insert(profiles)
          .values({
            uid,
            email,
            fullName: parsed.data.fullName,
            passwordHash: hashPassword(parsed.data.password),
            isActive: true,
          })
          .returning();

        if (customerRole) {
          await tx
            .insert(userRoles)
            .values({ profileId: prof.id, roleId: customerRole.id })
            .onConflictDoNothing();
        }

        if (parsed.data.phone && parsed.data.phone.length >= 6) {
          const [existingCust] = await tx
            .select()
            .from(customers)
            .where(eq(customers.phone, parsed.data.phone))
            .limit(1);
          if (!existingCust) {
            await tx.insert(customers).values({
              fullName: parsed.data.fullName,
              phone: parsed.data.phone,
              email,
            });
          }
        }

        await tx.insert(auditLogs).values({
          actorProfileId: prof.id,
          actorName: prof.fullName,
          action: 'CUSTOMER_REGISTERED',
          entityType: 'profile',
          entityId: prof.id,
          details: { email },
        });

        return prof;
      });

      const hydrated = await hydrateProfilePermissions(createdAccount);
      const token = signLocalSessionToken({ uid: createdAccount.uid, email: createdAccount.email });
      const config = await getStoreConfig();

      res.status(201).json({ token, profile: hydrated, ...config });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Account registration failed.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      await ensureDatabaseSeeded();
      const config = await getStoreConfig();
      res.json({ profile: req.profile, ...config });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.use('/api/admin', requireAuth, requireStaff);

  app.get('/api/admin/me', requireAuth, requireStaff, async (req: AuthRequest, res) => {
    try {
      await ensureDatabaseSeeded();
      const config = await getStoreConfig();
      res.json({ profile: req.profile, ...config });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/admin/dashboard', requireAuth, async (req: AuthRequest, res) => {
    try {
      const data = await getAdminDashboardAnalytics({
        categoryId: req.query.categoryId ? String(req.query.categoryId) : undefined,
        startDate: req.query.startDate ? String(req.query.startDate) : undefined,
        endDate: req.query.endDate ? String(req.query.endDate) : undefined,
      });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Products CRUD
  app.get('/api/admin/products', requireAuth, async (_req, res) => {
    try {
      const catalog = await listCatalogProducts({ includeHidden: true });
      res.json(catalog);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    '/api/admin/products',
    requireAuth,
    requirePermission('manage_products'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = productSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data' });
        }
        const data = parsed.data;
        const created = await db.transaction(async (tx) => {
          const [prod] = await tx
            .insert(products)
            .values({
              name: data.name,
              sku: data.sku.toUpperCase(),
              barcode: data.barcode || null,
              model: data.model,
              categoryId: data.categoryId,
              brandId: data.brandId,
              description: data.description,
              purchasePrice: data.purchasePrice.toFixed(2),
              sellingPrice: data.sellingPrice.toFixed(2),
              discountPrice:
                data.discountPrice !== null && data.discountPrice !== undefined
                  ? data.discountPrice.toFixed(2)
                  : null,
              currencyCode: data.currencyCode,
              condition: data.condition,
              serialTracked: data.serialTracked,
              warrantyMonths: data.warrantyMonths,
              warrantyTerms: data.warrantyTerms || null,
              minStockLevel: data.minStockLevel,
              isPublic: data.isPublic,
              isFeatured: data.isFeatured,
            })
            .returning();

          if (data.images && data.images.length > 0) {
            await tx.insert(productImages).values(
              data.images.map((img, idx) => ({
                productId: prod.id,
                url: img.url,
                altText: img.altText || data.name,
                isPrimary: img.isPrimary ?? idx === 0,
                sortOrder: idx,
              }))
            );
          }

          if (data.specifications && data.specifications.length > 0) {
            await tx.insert(productSpecifications).values(
              data.specifications.map((sp, idx) => ({
                productId: prod.id,
                specKey: sp.specKey,
                specValue: sp.specValue,
                sortOrder: idx,
              }))
            );
          }

          const [defaultLoc] = await tx
            .select()
            .from(inventoryLocations)
            .where(eq(inventoryLocations.isDefault, true))
            .limit(1);

          if (defaultLoc) {
            const initQty = data.initialQuantity ?? 0;
            await tx.insert(inventory).values({
              productId: prod.id,
              locationId: defaultLoc.id,
              quantity: initQty,
              reservedQty: 0,
            });
            if (initQty > 0) {
              await tx.insert(stockMovements).values({
                productId: prod.id,
                locationId: defaultLoc.id,
                movementType: 'STOCK_IN',
                previousQty: 0,
                newQty: initQty,
                movementQty: initQty,
                unitCost: data.purchasePrice.toFixed(2),
                referenceType: 'product_creation',
                adminProfileId: req.profile!.id,
                adminName: req.profile!.fullName,
                notes: 'Initial stock on product creation',
              });
            }
          }

          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'PRODUCT_CREATED',
            entityType: 'product',
            entityId: prod.id,
            details: { sku: prod.sku, name: prod.name },
          });

          return prod;
        });

        emitDomainEvent('product_updated', { productId: created.id });
        res.status(201).json({ product: created });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to create product' });
      }
    }
  );

  app.put(
    '/api/admin/products/:id',
    requireAuth,
    requirePermission('manage_products'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = productSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data' });
        }
        const data = parsed.data;
        const updated = await db.transaction(async (tx) => {
          const [prod] = await tx
            .update(products)
            .set({
              name: data.name,
              sku: data.sku.toUpperCase(),
              barcode: data.barcode || null,
              model: data.model,
              categoryId: data.categoryId,
              brandId: data.brandId,
              description: data.description,
              purchasePrice: data.purchasePrice.toFixed(2),
              sellingPrice: data.sellingPrice.toFixed(2),
              discountPrice:
                data.discountPrice !== null && data.discountPrice !== undefined
                  ? data.discountPrice.toFixed(2)
                  : null,
              currencyCode: data.currencyCode,
              condition: data.condition,
              serialTracked: data.serialTracked,
              warrantyMonths: data.warrantyMonths,
              warrantyTerms: data.warrantyTerms || null,
              minStockLevel: data.minStockLevel,
              isPublic: data.isPublic,
              isFeatured: data.isFeatured,
              updatedAt: new Date(),
            })
            .where(eq(products.id, req.params.id))
            .returning();

          if (!prod) throw new Error('Product not found');

          if (data.images) {
            await tx.delete(productImages).where(eq(productImages.productId, prod.id));
            if (data.images.length > 0) {
              await tx.insert(productImages).values(
                data.images.map((img, idx) => ({
                  productId: prod.id,
                  url: img.url,
                  altText: img.altText || data.name,
                  isPrimary: img.isPrimary ?? idx === 0,
                  sortOrder: idx,
                }))
              );
            }
          }

          if (data.specifications) {
            await tx
              .delete(productSpecifications)
              .where(eq(productSpecifications.productId, prod.id));
            if (data.specifications.length > 0) {
              await tx.insert(productSpecifications).values(
                data.specifications.map((sp, idx) => ({
                  productId: prod.id,
                  specKey: sp.specKey,
                  specValue: sp.specValue,
                  sortOrder: idx,
                }))
              );
            }
          }

          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'PRODUCT_UPDATED',
            entityType: 'product',
            entityId: prod.id,
            details: { sku: prod.sku, sellingPrice: data.sellingPrice },
          });

          return prod;
        });

        emitDomainEvent('product_updated', { productId: updated.id });
        res.json({ product: updated });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to update product' });
      }
    }
  );

  app.delete(
    '/api/admin/products/:id',
    requireAuth,
    requirePermission('manage_products'),
    async (req: AuthRequest, res) => {
      try {
        await db.delete(products).where(eq(products.id, req.params.id));
        await db.insert(auditLogs).values({
          actorProfileId: req.profile!.id,
          actorName: req.profile!.fullName,
          action: 'PRODUCT_DELETED',
          entityType: 'product',
          entityId: req.params.id,
        });
        emitDomainEvent('product_updated', { productId: req.params.id });
        res.json({ deleted: true });
      } catch (error: any) {
        res.status(400).json({
          error:
            'Cannot delete product with historical sales, orders, or stock movements. Hide it from the storefront instead.',
        });
      }
    }
  );

  // Categories & Brands
  app.post(
    '/api/admin/categories',
    requireAuth,
    requirePermission('manage_products'),
    async (req: AuthRequest, res) => {
      try {
        const name = String(req.body?.name || '').trim();
        const description = String(req.body?.description || '').trim();
        if (name.length < 2) return res.status(400).json({ error: 'Category name is required.' });
        const [created] = await db
          .insert(categories)
          .values({
            name,
            slug: slugify(name),
            description: description || null,
            sortOrder: 50,
            isDefault: false,
          })
          .returning();
        emitDomainEvent('product_updated', { categoryId: created.id });
        res.status(201).json({ category: created });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to create category.' });
      }
    }
  );

  app.delete(
    '/api/admin/categories/:id',
    requireAuth,
    requirePermission('manage_products'),
    async (req, res) => {
      try {
        await db.delete(categories).where(eq(categories.id, req.params.id));
        emitDomainEvent('product_updated', {});
        res.json({ deleted: true });
      } catch {
        res.status(400).json({ error: 'Category is referenced by existing products.' });
      }
    }
  );

  app.post(
    '/api/admin/brands',
    requireAuth,
    requirePermission('manage_products'),
    async (req, res) => {
      try {
        const name = String(req.body?.name || '').trim();
        const website = String(req.body?.website || '').trim();
        if (name.length < 2) return res.status(400).json({ error: 'Brand name is required.' });
        const [created] = await db
          .insert(brands)
          .values({ name, slug: slugify(name), website: website || null })
          .returning();
        emitDomainEvent('product_updated', { brandId: created.id });
        res.status(201).json({ brand: created });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to create brand.' });
      }
    }
  );

  app.delete(
    '/api/admin/brands/:id',
    requireAuth,
    requirePermission('manage_products'),
    async (req, res) => {
      try {
        await db.delete(brands).where(eq(brands.id, req.params.id));
        emitDomainEvent('product_updated', {});
        res.json({ deleted: true });
      } catch {
        res.status(400).json({ error: 'Brand is referenced by existing products.' });
      }
    }
  );

  // Inventory & Stock Movements
  app.post(
    '/api/admin/inventory/move',
    requireAuth,
    requirePermission('manage_inventory'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = stockMovementInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock movement' });
        }
        const movement = await executeStockMovement({
          ...parsed.data,
          adminProfileId: req.profile!.id,
          adminName: req.profile!.fullName,
        });
        res.status(201).json({ movement });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  app.get('/api/admin/stock-movements', requireAuth, async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [rows, allProds, allLocs] = await Promise.all([
        db.select().from(stockMovements).orderBy(desc(stockMovements.createdAt)).limit(200),
        db.select({ id: products.id, name: products.name, sku: products.sku }).from(products),
        db.select().from(inventoryLocations),
      ]);
      const pMap = new Map(allProds.map((p) => [p.id, p]));
      const lMap = new Map(allLocs.map((l) => [l.id, l]));
      res.json({
        movements: rows.map((m) => ({
          ...m,
          productName: pMap.get(m.productId)?.name ?? 'Unknown',
          sku: pMap.get(m.productId)?.sku ?? '',
          locationName: lMap.get(m.locationId)?.name ?? 'Main Warehouse',
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Sales & Refunds
  app.get('/api/admin/sales', requireAuth, async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [allSales, allItems, allRefunds] = await Promise.all([
        db.select().from(sales).orderBy(desc(sales.createdAt)).limit(150),
        db.select().from(saleItems),
        db.select().from(refunds).orderBy(desc(refunds.createdAt)).limit(100),
      ]);
      const itemsBySale = new Map<string, typeof allItems>();
      for (const it of allItems) {
        const list = itemsBySale.get(it.saleId) ?? [];
        list.push(it);
        itemsBySale.set(it.saleId, list);
      }
      res.json({
        sales: allSales.map((s) => ({ ...s, items: itemsBySale.get(s.id) ?? [] })),
        refunds: allRefunds,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    '/api/admin/sales',
    requireAuth,
    requirePermission('record_sales'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = createSaleInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid sale data' });
        }
        const sale = await createPosSale({
          ...parsed.data,
          cashierProfileId: req.profile!.id,
          cashierName: req.profile!.fullName,
        });
        res.status(201).json({ sale });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  app.post(
    '/api/admin/refunds',
    requireAuth,
    requirePermission('record_sales'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = refundInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid refund data' });
        }
        const refund = await processProductRefund({
          ...parsed.data,
          adminProfileId: req.profile!.id,
          adminName: req.profile!.fullName,
        });
        res.status(201).json({ refund });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // Orders Management
  app.get('/api/admin/orders', requireAuth, async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [allOrders, allItems] = await Promise.all([
        db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(orderItems),
      ]);
      const itemsByOrder = new Map<string, typeof allItems>();
      for (const it of allItems) {
        const list = itemsByOrder.get(it.orderId) ?? [];
        list.push(it);
        itemsByOrder.set(it.orderId, list);
      }
      res.json({
        orders: allOrders.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    '/api/admin/orders/:id/status',
    requireAuth,
    requirePermission('manage_orders'),
    async (req: AuthRequest, res) => {
      try {
        const status = String(req.body?.status || '') as
          | 'Confirmed'
          | 'Processing'
          | 'Completed'
          | 'Cancelled';
        if (!['Confirmed', 'Processing', 'Completed', 'Cancelled'].includes(status)) {
          return res.status(400).json({ error: 'Invalid target order status' });
        }
        const updated = await transitionOrderStatus({
          orderId: req.params.id,
          targetStatus: status,
          adminProfileId: req.profile!.id,
          adminName: req.profile!.fullName,
        });
        res.json({ order: updated });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // Losses
  app.get('/api/admin/losses', requireAuth, async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [rows, allProds] = await Promise.all([
        db.select().from(inventoryLosses).orderBy(desc(inventoryLosses.lossDate)),
        db.select({ id: products.id, name: products.name, sku: products.sku }).from(products),
      ]);
      const pMap = new Map(allProds.map((p) => [p.id, p]));
      res.json({
        losses: rows.map((l) => ({
          ...l,
          productName: pMap.get(l.productId)?.name ?? 'Unknown',
          sku: pMap.get(l.productId)?.sku ?? '',
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Customers
  app.get('/api/admin/customers', requireAuth, async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [custs, allOrders, allSales] = await Promise.all([
        db.select().from(customers).orderBy(desc(customers.createdAt)),
        db.select().from(orders),
        db.select().from(sales),
      ]);
      res.json({
        customers: custs.map((c) => {
          const custOrders = allOrders.filter((o) => o.customerId === c.id);
          const custSales = allSales.filter((s) => s.customerId === c.id);
          const totalSpent =
            custOrders
              .filter((o) => o.status !== 'Cancelled')
              .reduce((a, b) => a + Number(b.totalAmount), 0) +
            custSales.reduce((a, b) => a + Number(b.totalAmount), 0);
          return {
            ...c,
            orderCount: custOrders.length,
            saleCount: custSales.length,
            totalSpent: Number(totalSpent.toFixed(2)),
          };
        }),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Serial Numbers & Warranties
  app.get('/api/admin/serials', requireAuth, async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [serials, allProds, allWarranties] = await Promise.all([
        db.select().from(productSerialNumbers).orderBy(desc(productSerialNumbers.createdAt)),
        db.select({ id: products.id, name: products.name, sku: products.sku }).from(products),
        db.select().from(warranties).orderBy(desc(warranties.createdAt)),
      ]);
      const pMap = new Map(allProds.map((p) => [p.id, p]));
      const sMap = new Map(serials.map((s) => [s.id, s]));
      res.json({
        serials: serials.map((s) => ({
          ...s,
          productName: pMap.get(s.productId)?.name ?? 'Unknown',
          sku: pMap.get(s.productId)?.sku ?? '',
        })),
        warranties: allWarranties.map((w) => ({
          ...w,
          productName: pMap.get(w.productId)?.name ?? 'Unknown',
          serialNumber: w.serialNumberId ? sMap.get(w.serialNumberId)?.serialNumber ?? null : null,
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    '/api/admin/serials',
    requireAuth,
    requirePermission('manage_inventory'),
    async (req: AuthRequest, res) => {
      try {
        const productId = String(req.body?.productId || '');
        const serialNumber = String(req.body?.serialNumber || '').trim();
        const notes = String(req.body?.notes || '').trim();
        if (!productId || !serialNumber) {
          return res.status(400).json({ error: 'Product and Serial Number are required.' });
        }
        const [defaultLoc] = await db
          .select()
          .from(inventoryLocations)
          .where(eq(inventoryLocations.isDefault, true))
          .limit(1);
        const [created] = await db
          .insert(productSerialNumbers)
          .values({
            productId,
            serialNumber,
            status: 'in_stock',
            locationId: defaultLoc?.id || null,
            notes: notes || null,
          })
          .returning();
        res.status(201).json({ serial: created });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Duplicate or invalid serial number.' });
      }
    }
  );

  app.patch(
    '/api/admin/warranties/:id',
    requireAuth,
    requirePermission('manage_orders'),
    async (req, res) => {
      try {
        const status = String(req.body?.status || 'active');
        const notes = req.body?.notes ? String(req.body.notes) : undefined;
        const [updated] = await db
          .update(warranties)
          .set({ status, ...(notes !== undefined ? { notes } : {}) })
          .where(eq(warranties.id, req.params.id))
          .returning();
        res.json({ warranty: updated });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // Expenses
  app.get('/api/admin/expenses', requireAuth, async (_req, res) => {
    try {
      await ensureDatabaseSeeded();
      const [cats, rows] = await Promise.all([
        db.select().from(expenseCategories).orderBy(expenseCategories.name),
        db.select().from(expenses).orderBy(desc(expenses.expenseDate)),
      ]);
      const catMap = new Map(cats.map((c) => [c.id, c.name]));
      res.json({
        categories: cats,
        expenses: rows.map((e) => ({
          ...e,
          categoryName: catMap.get(e.categoryId) ?? 'General',
        })),
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    '/api/admin/expenses',
    requireAuth,
    requirePermission('view_reports'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = expenseInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid expense' });
        }
        const [latestRateRow] = await db
          .select()
          .from(exchangeRates)
          .orderBy(desc(exchangeRates.effectiveFrom))
          .limit(1);
        const rate = latestRateRow ? latestRateRow.rate : '4100.0000';
        const [created] = await db
          .insert(expenses)
          .values({
            categoryId: parsed.data.categoryId,
            title: parsed.data.title,
            amount: parsed.data.amount.toFixed(2),
            currencyCode: parsed.data.currencyCode,
            exchangeRate: rate,
            notes: parsed.data.notes || null,
            recordedByProfileId: req.profile!.id,
          })
          .returning();
        res.status(201).json({ expense: created });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // Currency & Exchange Rate Management
  app.get('/api/admin/currency', requireAuth, async (_req, res) => {
    try {
      const [config, history] = await Promise.all([
        getStoreConfig(),
        db.select().from(exchangeRates).orderBy(desc(exchangeRates.effectiveFrom)).limit(50),
      ]);
      res.json({ ...config, history });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    '/api/admin/currency/rate',
    requireAuth,
    requirePermission('manage_currency'),
    async (req: AuthRequest, res) => {
      try {
        const parsed = exchangeRateInputSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid exchange rate' });
        }
        const data = parsed.data;
        const result = await db.transaction(async (tx) => {
          const [rateRow] = await tx
            .insert(exchangeRates)
            .values({
              baseCurrency: 'USD',
              targetCurrency: 'KHR',
              rate: data.rate.toFixed(4),
              updatedByProfileId: req.profile!.id,
              updatedByName: req.profile!.fullName,
              notes: data.notes || 'Manual exchange rate update',
            })
            .returning();

          const [currentSettings] = await tx.select().from(storeSettings).limit(1);
          if (currentSettings) {
            await tx
              .update(storeSettings)
              .set({
                ...(data.khrRounding ? { khrRounding: data.khrRounding } : {}),
                ...(data.primaryCurrency ? { primaryCurrency: data.primaryCurrency } : {}),
                ...(data.storefrontCurrency
                  ? { storefrontCurrency: data.storefrontCurrency }
                  : {}),
                updatedAt: new Date(),
              })
              .where(eq(storeSettings.id, currentSettings.id));
          }

          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'EXCHANGE_RATE_UPDATED',
            entityType: 'exchange_rate',
            entityId: rateRow.id,
            details: { newRate: data.rate, storefrontCurrency: data.storefrontCurrency },
          });

          return rateRow;
        });

        emitDomainEvent('currency_updated', { rate: Number(result.rate) });
        res.status(201).json({ exchangeRate: result });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // Staff & RBAC Permissions
  app.get(
    '/api/admin/staff',
    requireAuth,
    requirePermission('manage_users'),
    async (_req, res) => {
      try {
        await ensureDatabaseSeeded();
        const [allProfiles, allRoles, allPerms, allRolePerms, allUserRoles] =
          await Promise.all([
            db.select().from(profiles).orderBy(desc(profiles.createdAt)),
            db.select().from(roles),
            db.select().from(permissions),
            db.select().from(rolePermissions),
            db.select().from(userRoles),
          ]);
        res.json({
          profiles: allProfiles.map((p) => ({
            ...p,
            roleIds: allUserRoles
              .filter((ur) => ur.profileId === p.id)
              .map((ur) => ur.roleId),
          })),
          roles: allRoles.map((r) => ({
            ...r,
            permissionIds: allRolePerms
              .filter((rp) => rp.roleId === r.id)
              .map((rp) => rp.permissionId),
          })),
          permissions: allPerms,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    }
  );

  app.post(
    '/api/admin/staff/role',
    requireAuth,
    requirePermission('manage_users'),
    async (req: AuthRequest, res) => {
      try {
        const profileId = String(req.body?.profileId || '');
        const roleId = String(req.body?.roleId || '');
        if (!profileId || !roleId) {
          return res.status(400).json({ error: 'profileId and roleId are required' });
        }
        await db.transaction(async (tx) => {
          await tx.delete(userRoles).where(eq(userRoles.profileId, profileId));
          await tx.insert(userRoles).values({ profileId, roleId });
          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'STAFF_ROLE_UPDATED',
            entityType: 'profile',
            entityId: profileId,
            details: { roleId },
          });
        });
        res.json({ updated: true });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  app.post(
    '/api/admin/staff/permissions',
    requireAuth,
    requirePermission('manage_users'),
    async (req: AuthRequest, res) => {
      try {
        const roleId = String(req.body?.roleId || '');
        const permissionIds: string[] = Array.isArray(req.body?.permissionIds)
          ? req.body.permissionIds
          : [];
        if (!roleId) return res.status(400).json({ error: 'roleId is required' });

        await db.transaction(async (tx) => {
          await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
          if (permissionIds.length > 0) {
            await tx.insert(rolePermissions).values(
              permissionIds.map((permissionId) => ({ roleId, permissionId }))
            );
          }
          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'ROLE_PERMISSIONS_UPDATED',
            entityType: 'role',
            entityId: roleId,
            details: { permissionCount: permissionIds.length },
          });
        });
        res.json({ updated: true });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // Store Settings & Notifications
  app.get('/api/admin/settings', requireAuth, async (_req, res) => {
    try {
      const [config, logs] = await Promise.all([
        getStoreConfig(),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
      ]);
      res.json({ ...config, auditLogs: logs });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put(
    '/api/admin/settings',
    requireAuth,
    requirePermission('manage_settings'),
    async (req: AuthRequest, res) => {
      try {
        const [current] = await db.select().from(storeSettings).limit(1);
        if (!current) return res.status(404).json({ error: 'Settings row missing' });

        const nextStorefrontConfig =
          req.body?.storefrontConfig !== undefined
            ? mergeStorefrontConfig(req.body.storefrontConfig)
            : (current as any).storefrontConfig ?? null;

        const [updated] = await db
          .update(storeSettings)
          .set({
            storeName: String(req.body?.storeName || current.storeName),
            tagline: req.body?.tagline !== undefined ? String(req.body.tagline) : current.tagline,
            contactPhone: String(req.body?.contactPhone || current.contactPhone),
            telegramUsername: String(req.body?.telegramUsername || current.telegramUsername),
            storeAddress:
              req.body?.storeAddress !== undefined
                ? String(req.body.storeAddress)
                : current.storeAddress,
            receiptFooter:
              req.body?.receiptFooter !== undefined
                ? String(req.body.receiptFooter)
                : current.receiptFooter,
            storefrontConfig: nextStorefrontConfig,
            updatedAt: new Date(),
          })
          .where(eq(storeSettings.id, current.id))
          .returning();

        await db.insert(auditLogs).values({
          actorProfileId: req.profile!.id,
          actorName: req.profile!.fullName,
          action: req.body?.storefrontConfig ? 'STOREFRONT_UPDATED' : 'STORE_SETTINGS_UPDATED',
          entityType: 'store_settings',
          entityId: updated.id,
        });

        emitDomainEvent('settings_updated', {});
        res.json({
          settings: {
            ...updated,
            storefrontConfig: mergeStorefrontConfig((updated as any).storefrontConfig),
            adminPanelConfig: mergeAdminPanelModules((updated as any).adminPanelConfig),
          },
        });
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // ============================================================================
  // SUPER ADMIN ONLY: PANEL CONTROL (Create / Change / Remove / Modify)
  // ============================================================================
  app.put(
    '/api/admin/super/panel-config',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthRequest, res) => {
      try {
        const [current] = await db.select().from(storeSettings).limit(1);
        if (!current) return res.status(404).json({ error: 'Settings row missing' });
        const normalizedModules = mergeAdminPanelModules(req.body?.modules);
        const [updated] = await db
          .update(storeSettings)
          .set({
            adminPanelConfig: normalizedModules,
            updatedAt: new Date(),
          })
          .where(eq(storeSettings.id, current.id))
          .returning();

        await db.insert(auditLogs).values({
          actorProfileId: req.profile!.id,
          actorName: req.profile!.fullName,
          action: 'SUPER_ADMIN_PANEL_UPDATED',
          entityType: 'store_settings',
          entityId: updated.id,
          details: { moduleCount: normalizedModules.length },
        });

        emitDomainEvent('settings_updated', { adminPanelUpdated: true });
        res.json({ modules: normalizedModules });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to save panel control config.' });
      }
    }
  );

  app.post(
    '/api/admin/super/users',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthRequest, res) => {
      try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const fullName = String(req.body?.fullName || '').trim();
        const password = req.body?.password ? String(req.body.password) : '';
        const roleId = String(req.body?.roleId || '').trim();
        const isActive = req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true;

        if (!email || !email.includes('@')) {
          return res.status(400).json({ error: 'A valid email address is required.' });
        }
        if (fullName.length < 2) {
          return res.status(400).json({ error: 'Full name is required.' });
        }
        if (!roleId) {
          return res.status(400).json({ error: 'Assigned role is required.' });
        }

        const existing = await db.select().from(profiles).where(eq(profiles.email, email));
        if (existing.length > 0) {
          return res.status(400).json({ error: 'An account with this email already exists.' });
        }

        const uid = `provisioned-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const created = await db.transaction(async (tx) => {
          const [prof] = await tx
            .insert(profiles)
            .values({
              uid,
              email,
              fullName,
              passwordHash: password.length >= 4 ? hashPassword(password) : null,
              isActive,
            })
            .returning();

          await tx.insert(userRoles).values({ profileId: prof.id, roleId });
          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'SUPER_ADMIN_USER_CREATED',
            entityType: 'profile',
            entityId: prof.id,
            details: { email, roleId, hasPassword: Boolean(password) },
          });
          return prof;
        });

        emitDomainEvent('settings_updated', { userCreated: created.id });
        res.status(201).json({ profile: created });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to create user.' });
      }
    }
  );

  app.put(
    '/api/admin/super/users/:id',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthRequest, res) => {
      try {
        const targetId = req.params.id;
        const [existing] = await db.select().from(profiles).where(eq(profiles.id, targetId));
        if (!existing) return res.status(404).json({ error: 'Account not found.' });

        const nextEmail = req.body?.email
          ? String(req.body.email).trim().toLowerCase()
          : existing.email;
        const nextName = req.body?.fullName
          ? String(req.body.fullName).trim()
          : existing.fullName;
        const nextActive =
          req.body?.isActive !== undefined ? Boolean(req.body.isActive) : existing.isActive;
        const newPassword = req.body?.password ? String(req.body.password) : '';
        const roleId = req.body?.roleId ? String(req.body.roleId) : '';

        if (existing.email.toLowerCase() === OWNER_SUPER_ADMIN_EMAIL && !nextActive) {
          return res.status(400).json({ error: 'Cannot disable the owner Super Admin account.' });
        }

        const updated = await db.transaction(async (tx) => {
          const [prof] = await tx
            .update(profiles)
            .set({
              email: nextEmail,
              fullName: nextName,
              isActive: nextActive,
              ...(newPassword.length >= 4 ? { passwordHash: hashPassword(newPassword) } : {}),
              updatedAt: new Date(),
            })
            .where(eq(profiles.id, targetId))
            .returning();

          if (roleId) {
            if (existing.email.toLowerCase() === OWNER_SUPER_ADMIN_EMAIL) {
              const [superRole] = await tx
                .select()
                .from(roles)
                .where(eq(roles.name, 'Super Admin'));
              if (superRole && roleId !== superRole.id) {
                throw new Error('Owner Super Admin role cannot be downgraded.');
              }
            }
            await tx.delete(userRoles).where(eq(userRoles.profileId, targetId));
            await tx.insert(userRoles).values({ profileId: targetId, roleId });
          }

          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'SUPER_ADMIN_USER_MODIFIED',
            entityType: 'profile',
            entityId: targetId,
            details: { email: nextEmail, isActive: nextActive },
          });

          return prof;
        });

        emitDomainEvent('settings_updated', { userUpdated: targetId });
        res.json({ profile: updated });
      } catch (error: any) {
        res.status(400).json({ error: error.message || 'Failed to update user.' });
      }
    }
  );

  app.delete(
    '/api/admin/super/users/:id',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthRequest, res) => {
      try {
        const targetId = req.params.id;
        if (targetId === req.profile!.id) {
          return res.status(400).json({ error: 'Cannot delete your own active account.' });
        }
        const [existing] = await db.select().from(profiles).where(eq(profiles.id, targetId));
        if (!existing) return res.status(404).json({ error: 'Account not found.' });
        if (existing.email.toLowerCase() === OWNER_SUPER_ADMIN_EMAIL) {
          return res.status(400).json({ error: 'Cannot remove the owner Super Admin account.' });
        }

        await db.transaction(async (tx) => {
          await tx.delete(userRoles).where(eq(userRoles.profileId, targetId));
          await tx.delete(profiles).where(eq(profiles.id, targetId));
          await tx.insert(auditLogs).values({
            actorProfileId: req.profile!.id,
            actorName: req.profile!.fullName,
            action: 'SUPER_ADMIN_USER_REMOVED',
            entityType: 'profile',
            entityId: targetId,
            details: { email: existing.email },
          });
        });

        emitDomainEvent('settings_updated', { userRemoved: targetId });
        res.json({ deleted: true });
      } catch (error: any) {
        res.status(400).json({
          error:
            error.message ||
            'Account may be referenced by audit logs or sales. Disable it instead of deleting.',
        });
      }
    }
  );

  app.post(
    '/api/admin/super/reset-data',
    requireAuth,
    requireSuperAdmin,
    async (req: AuthRequest, res) => {
      try {
        const result = await clearAllOperationalData({
          id: req.profile!.id,
          fullName: req.profile!.fullName,
        });
        res.json(result);
      } catch (error: any) {
        res.status(500).json({ error: error.message || 'Failed to reset system data.' });
      }
    }
  );

  app.post('/api/admin/notifications/read', requireAuth, async (_req, res) => {
    try {
      await db.update(notifications).set({ isRead: true });
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post(
    '/api/admin/ai-insights',
    requireAuth,
    requirePermission('view_reports'),
    async (_req, res) => {
      try {
        const dashboard = await getAdminDashboardAnalytics();
        const result = await analyzeInventoryHealth({
          kpis: dashboard.kpis,
          lowStock: dashboard.lowStockProducts.map((p) => ({
            name: p.name,
            sku: p.sku,
            stockQuantity: p.stockQuantity,
            minStockLevel: p.minStockLevel,
          })),
          outOfStock: dashboard.outOfStockProducts.map((p) => ({
            name: p.name,
            sku: p.sku,
          })),
        });
        res.json(result);
      } catch (error: any) {
        res.status(400).json({ error: error.message });
      }
    }
  );

  // Return JSON 404 for any unmatched /api/* route instead of falling through to HTML
  app.use('/api', (req, res) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
  });

  // ============================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC DIST SERVING (PROD)
  // ============================================================================
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RX Gear server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
