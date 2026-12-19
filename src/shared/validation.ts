import { z } from 'zod';

export const productSchema = z.object({
  name: z.string().trim().min(2).max(180),
  sku: z.string().trim().min(2).max(64),
  barcode: z.string().trim().max(64).optional().nullable(),
  model: z.string().trim().min(1).max(120),
  categoryId: z.string().uuid(),
  brandId: z.string().uuid(),
  description: z.string().trim().min(4).max(4000),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().positive(),
  discountPrice: z.coerce.number().min(0).optional().nullable(),
  currencyCode: z.enum(['USD', 'KHR']).default('USD'),
  condition: z.enum(['Brand New', 'Used', 'Refurbished', 'Open Box']).default('Brand New'),
  serialTracked: z.boolean().default(false),
  warrantyMonths: z.coerce.number().int().min(0).max(120).default(12),
  warrantyTerms: z.string().trim().max(500).optional().nullable(),
  minStockLevel: z.coerce.number().int().min(0).default(3),
  isPublic: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  initialQuantity: z.coerce.number().int().min(0).optional(),
  images: z
    .array(
      z.object({
        url: z.string().trim().min(1),
        altText: z.string().trim().optional().nullable(),
        isPrimary: z.boolean().optional(),
      })
    )
    .optional(),
  specifications: z
    .array(
      z.object({
        specKey: z.string().trim().min(1),
        specValue: z.string().trim().min(1),
      })
    )
    .optional(),
});

export const stockMovementInputSchema = z.object({
  productId: z.string().uuid(),
  locationId: z.string().uuid().optional(),
  movementType: z.enum([
    'STOCK_IN',
    'STOCK_OUT',
    'LOST',
    'DAMAGED',
    'RETURN',
    'ADJUSTMENT',
  ]),
  quantity: z.coerce.number().int().refine((n) => n !== 0, 'Quantity cannot be zero'),
  reason: z.string().trim().min(2).max(200).optional(),
  notes: z.string().trim().max(1000).optional(),
  unitCost: z.coerce.number().min(0).optional(),
});

export const createOrderInputSchema = z.object({
  customerName: z.string().trim().min(2, 'Full name is required').max(120),
  customerPhone: z.string().trim().min(6, 'Phone number is required').max(40),
  telegramUsername: z.string().trim().max(64).optional().nullable(),
  deliveryAddress: z.string().trim().max(500).optional().nullable(),
  orderNotes: z.string().trim().max(1000).optional().nullable(),
  currencyCode: z.enum(['USD', 'KHR']).default('USD'),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .min(1, 'Cart cannot be empty'),
});

export const createSaleInputSchema = z.object({
  customerName: z.string().trim().max(120).optional().nullable(),
  customerPhone: z.string().trim().max(40).optional().nullable(),
  paymentMethod: z.enum(['Cash', 'ABA / KHQR', 'Card', 'Bank Transfer']).default('Cash'),
  discountAmount: z.coerce.number().min(0).default(0),
  currencyCode: z.enum(['USD', 'KHR']).default('USD'),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(999),
        discountAmount: z.coerce.number().min(0).default(0),
        serialNumberIds: z.array(z.string().uuid()).optional(),
      })
    )
    .min(1, 'Select at least one product'),
});

export const exchangeRateInputSchema = z.object({
  rate: z.coerce.number().positive().max(100000),
  khrRounding: z.coerce.number().int().min(1).max(10000).optional(),
  primaryCurrency: z.enum(['USD', 'KHR']).optional(),
  storefrontCurrency: z.enum(['USD', 'KHR']).optional(),
  notes: z.string().trim().max(300).optional(),
});

export const refundInputSchema = z.object({
  saleId: z.string().uuid().optional().nullable(),
  orderId: z.string().uuid().optional().nullable(),
  productId: z.string().uuid(),
  quantity: z.coerce.number().int().min(1),
  refundAmount: z.coerce.number().min(0),
  reason: z.string().trim().min(3).max(500),
  canResell: z.boolean().default(true),
});

export const expenseInputSchema = z.object({
  categoryId: z.string().uuid(),
  title: z.string().trim().min(2).max(200),
  amount: z.coerce.number().positive(),
  currencyCode: z.enum(['USD', 'KHR']).default('USD'),
  notes: z.string().trim().max(500).optional().nullable(),
});
