import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Phone,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { HardwareImage } from '../../components/HardwareImage';
import { usePreferences } from '../../contexts/PreferencesContext';
import { translateCategory, translateCondition } from '../../i18n/translations';
import { CurrencyCode, formatCurrencyValue } from '../../shared/commerce';
import { ProductItem, StoreSettingsData } from '../../types/catalog';

interface ProductDetailModalProps {
  product: ProductItem | null;
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  settings: StoreSettingsData;
  showAddToCartButton?: boolean;
  onClose: () => void;
  onAddToCart: (product: ProductItem, qty: number) => void;
}

export function ProductDetailModal({
  product,
  currency,
  exchangeRate,
  khrRounding,
  settings,
  showAddToCartButton = true,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const { language, t } = usePreferences();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product) {
      setSelectedImage(product.primaryImage || product.images[0]?.url || null);
      setQty(1);
    }
  }, [product]);

  if (!product) return null;

  const inStock = product.stockQuantity > 0;
  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice > 0 &&
    product.discountPrice < product.sellingPrice;

  const telegramMessage = encodeURIComponent(
    `Hello ${settings.storeName}, I would like to inquire about ${product.name} (SKU: ${product.sku}).`
  );
  const telegramUrl = `https://t.me/${settings.telegramUsername.replace(/^@/, '')}?text=${telegramMessage}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-5xl overflow-hidden shadow-xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {product.brandName} / {translateCategory(language, product.categorySlug, product.categoryName)} / SKU {product.sku}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-0">
          {/* Gallery Left */}
          <div className="lg:col-span-6 bg-slate-50 dark:bg-[#0F1522] p-6 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col gap-4">
            <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-white dark:bg-[#182132] border border-slate-200 dark:border-slate-700">
              <HardwareImage
                src={selectedImage}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            {product.images.length > 1 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-1">
                {product.images.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImage(img.url)}
                    className={`w-20 aspect-[4/3] rounded-md overflow-hidden border transition-colors shrink-0 ${
                      selectedImage === img.url
                        ? 'border-slate-900 dark:border-slate-100 ring-1 ring-slate-900 dark:ring-slate-100'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500'
                    }`}
                  >
                    <HardwareImage
                      src={img.url}
                      alt={img.altText || product.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Specifications Table */}
            <div className="mt-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                {t('product.techSpecs')}
              </h3>
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800">
                <div className="grid grid-cols-2 px-3.5 py-2.5 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{t('product.modelNumber')}</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100 text-right">{product.model}</span>
                </div>
                <div className="grid grid-cols-2 px-3.5 py-2.5 text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{t('product.condition')}</span>
                  <span className="text-slate-900 dark:text-slate-100 text-right">{translateCondition(language, product.condition)}</span>
                </div>
                {product.specifications.map((spec) => (
                  <div key={spec.id} className="grid grid-cols-2 px-3.5 py-2.5 text-xs gap-3">
                    <span className="text-slate-500 dark:text-slate-400">{spec.specKey}</span>
                    <span className="text-slate-900 dark:text-slate-100 text-right font-medium">{spec.specValue}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Contiguous Purchase Module Right */}
          <div className="lg:col-span-6 p-6 lg:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                  <span>{product.brandName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{translateCondition(language, product.condition)}</span>
                  {product.serialTracked && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{t('product.serialVerified')}</span>
                    </>
                  )}
                </div>
                <h2 id="pdp-title" className="text-2xl font-bold text-slate-900 dark:text-slate-50 leading-tight">
                  {product.name}
                </h2>
              </div>

              <div className="flex items-baseline gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                  {formatCurrencyValue(
                    product.effectiveSellingPrice,
                    currency,
                    exchangeRate,
                    khrRounding
                  )}
                </span>
                {hasDiscount && (
                  <span className="text-sm font-mono tabular-nums text-slate-400 dark:text-slate-500 line-through">
                    {formatCurrencyValue(
                      product.sellingPrice,
                      currency,
                      exchangeRate,
                      khrRounding
                    )}
                  </span>
                )}
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400 ml-auto">
                  {currency === 'USD'
                    ? formatCurrencyValue(
                        product.effectiveSellingPrice,
                        'KHR',
                        exchangeRate,
                        khrRounding
                      )
                    : formatCurrencyValue(
                        product.effectiveSellingPrice,
                        'USD',
                        exchangeRate,
                        khrRounding
                      )}
                </span>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    inStock ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-rose-400'
                  }`}
                />
                <span className={inStock ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-red-700 dark:text-rose-400 font-medium'}>
                  {inStock
                    ? t('product.inStockReady', { count: product.stockQuantity })
                    : t('product.currentlyOut')}
                </span>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{product.description}</p>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-700 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5" />
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {product.warrantyMonths > 0
                      ? t('product.warrantyMonths', { months: product.warrantyMonths })
                      : t('product.warrantyInspection')}
                  </div>
                  <div>{product.warrantyTerms || t('product.warrantyDefault')}</div>
                </div>
              </div>

              <div className="text-xs text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-lg px-4 py-3 bg-white dark:bg-[#0B101B]">
                {t('product.pickupNote', { address: settings.storeAddress ?? '' })}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
              {inStock && showAddToCartButton && (
                <div className="flex items-center gap-3">
                  <label htmlFor="pdp-qty" className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {t('product.quantity')}
                  </label>
                  <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-[#0B101B]">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Decrease quantity"
                    >
                      -
                    </button>
                    <input
                      id="pdp-qty"
                      type="number"
                      min={1}
                      max={product.stockQuantity}
                      value={qty}
                      onChange={(e) =>
                        setQty(
                          Math.min(
                            product.stockQuantity,
                            Math.max(1, Number(e.target.value) || 1)
                          )
                        )
                      }
                      className="w-12 text-center text-sm font-mono tabular-nums py-2 bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setQty((q) => Math.min(product.stockQuantity, q + 1))
                      }
                      className="px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(product, qty);
                      onClose();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors whitespace-nowrap"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {t('product.addToCart')}
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  {t('product.orderTelegram')}
                </a>
                <a
                  href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4 text-slate-700 dark:text-slate-300" />
                  {t('product.callPhone', { phone: settings.contactPhone })}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
