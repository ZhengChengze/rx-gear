import { CurrencyCode, MovementType, OrderStatus } from '../shared/commerce';
import { AdminPanelModuleItem, StorefrontConfigData } from '../shared/storeConfig';

export interface StoreSettingsData {
  id?: string;
  storeName: string;
  tagline?: string | null;
  primaryCurrency: CurrencyCode;
  storefrontCurrency: CurrencyCode;
  khrRounding: number;
  contactPhone: string;
  telegramUsername: string;
  storeAddress?: string | null;
  receiptFooter?: string | null;
  storefrontConfig?: StorefrontConfigData | null;
  adminPanelConfig?: AdminPanelModuleItem[] | null;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  isDefault: boolean;
}

export interface BrandItem {
  id: string;
  name: string;
  slug: string;
  website: string | null;
}

export interface ProductImageItem {
  id: string;
  productId: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductSpecItem {
  id: string;
  productId: string;
  specKey: string;
  specValue: string;
  sortOrder: number;
}

export interface ProductItem {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  model: string;
  categoryId: string;
  brandId: string;
  categoryName: string;
  categorySlug: string;
  brandName: string;
  brandSlug: string;
  description: string;
  purchasePrice: number;
  sellingPrice: number;
  discountPrice: number | null;
  effectiveSellingPrice: number;
  grossProfit: number;
  marginPercent: number;
  currencyCode: CurrencyCode;
  condition: 'Brand New' | 'Used' | 'Refurbished' | 'Open Box';
  serialTracked: boolean;
  warrantyMonths: number;
  warrantyTerms: string | null;
  minStockLevel: number;
  isPublic: boolean;
  isFeatured: boolean;
  salesCount: number;
  stockQuantity: number;
  inventoryByLocation: Array<{
    locationId: string;
    locationName: string;
    quantity: number;
    reservedQty: number;
  }>;
  images: ProductImageItem[];
  primaryImage: string | null;
  specifications: ProductSpecItem[];
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  telegramUsername: string | null;
  deliveryAddress: string | null;
  orderNotes: string | null;
  status: OrderStatus;
  currencyCode: CurrencyCode;
  exchangeRate: string;
  subtotal: string;
  totalAmount: string;
  stockDeducted: boolean;
  stockRestored: boolean;
  createdAt: string;
  items: Array<{
    id: string;
    productId: string;
    productName: string;
    sku: string;
    quantity: number;
    unitPurchasePrice: string;
    unitSellingPrice: string;
    lineTotal: string;
  }>;
}

export interface StockMovementRecord {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  locationName: string;
  movementType: MovementType;
  previousQty: number;
  newQty: number;
  movementQty: number;
  unitCost: string | null;
  adminName: string;
  notes: string | null;
  createdAt: string;
}

export interface AdminProfile {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
}
