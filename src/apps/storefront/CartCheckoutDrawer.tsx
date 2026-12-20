import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { HardwareImage } from '../../components/HardwareImage';
import { useAdminAuth } from '../../contexts/AuthContext';
import { usePreferences } from '../../contexts/PreferencesContext';
import { translateOrderStatus } from '../../i18n/translations';
import { apiUrl, nonJsonApiError, readJsonSafe } from '../../lib/api';
import { CurrencyCode, formatCurrencyValue } from '../../shared/commerce';
import { OrderRecord, ProductItem } from '../../types/catalog';

export interface CartLine {
  product: ProductItem;
  quantity: number;
}

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartLine[];
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  onClose: () => void;
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onRequireLogin: (reason?: string) => void;
}

export function CartCheckoutDrawer({
  open,
  items,
  currency,
  exchangeRate,
  khrRounding,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onRequireLogin,
}: CartCheckoutDrawerProps) {
  const { profile, getToken } = useAdminAuth();
  const { language, t } = usePreferences();
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (profile?.fullName && !customerName) {
      setCustomerName(profile.fullName);
    }
  }, [profile, customerName]);

  if (!open) return null;

  const subtotalUsd = items.reduce(
    (sum, item) => sum + item.product.effectiveSellingPrice * item.quantity,
    0
  );
  const totalCount = items.reduce((a, b) => a + b.quantity, 0);

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const token = await getToken();
    if (!token || !profile) {
      onRequireLogin(t('cart.loginPromptAdd'));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(apiUrl('/api/storefront/orders'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          customerName,
          customerPhone,
          telegramUsername: telegramUsername || null,
          deliveryAddress: deliveryAddress || null,
          orderNotes: orderNotes || null,
          currencyCode: currency,
          items: items.map((i) => ({
            productId: i.product.id,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await readJsonSafe<any>(res);
      if (res.status === 401) {
        onRequireLogin(t('cart.loginPromptAdd'));
        return;
      }
      if (!data) {
        throw new Error(nonJsonApiError('/api/storefront/orders', res.status));
      }
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit order.');
      }
      setConfirmedOrder(data.order);
      onClearCart();
      setCustomerPhone('');
      setTelegramUsername('');
      setDeliveryAddress('');
      setOrderNotes('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Order submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm bg-white dark:bg-[#0B101B] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 dark:bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t('cart.title', { count: totalCount })}
    >
      <div className="bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 w-full max-w-lg h-full flex flex-col border-l border-slate-200 dark:border-slate-800 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-slate-900 dark:text-slate-100" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
              {confirmedOrder ? t('cart.orderSubmitted') : t('cart.title', { count: totalCount })}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label={t('common.close')}
            className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {confirmedOrder ? (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200">
                    {t('cart.received', { orderNumber: confirmedOrder.orderNumber })}
                  </h3>
                  <p className="text-sm text-emerald-800 dark:text-emerald-300 mt-1">
                    {t('track.status', { status: translateOrderStatus(language, confirmedOrder.status) })}.{' '}
                    {t('cart.receivedDesc')}
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
                <div className="px-4 py-3 flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{t('cart.orderRef')}</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {confirmedOrder.orderNumber}
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{t('cart.customer')}</span>
                  <span className="font-medium text-slate-900 dark:text-slate-100">{confirmedOrder.customerName}</span>
                </div>
                <div className="px-4 py-3 flex justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">{t('cart.phone')}</span>
                  <span className="font-mono text-slate-900 dark:text-slate-100">{confirmedOrder.customerPhone}</span>
                </div>
                <div className="px-4 py-3 flex justify-between text-sm font-bold">
                  <span className="text-slate-900 dark:text-slate-100">{t('cart.total')}</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-50">
                    {formatCurrencyValue(
                      confirmedOrder.totalAmount,
                      currency,
                      exchangeRate,
                      khrRounding
                    )}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-sm font-medium rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200"
              >
                {t('cart.continueBrowsing')}
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" strokeWidth={1.5} />
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t('cart.emptyTitle')}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                {t('cart.emptyDesc')}
              </p>
            </div>
          ) : !profile ? (
            <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#182132] space-y-4 text-center">
              <div className="w-10 h-10 mx-auto rounded-lg bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  {t('cart.signInTitle')}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t('cart.signInDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onRequireLogin(t('cart.signInDesc'))}
                className="w-full py-2.5 px-4 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200"
              >
                {t('nav.loginOrCreate')}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                {items.map(({ product, quantity }) => (
                  <div key={product.id} className="p-4 flex gap-3.5">
                    <div className="w-20 aspect-[4/3] rounded-md overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-[#182132]">
                      <HardwareImage
                        src={product.primaryImage}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-slate-500 dark:text-slate-400">{product.brandName}</div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {product.name}
                      </h3>
                      <div className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 mt-1">
                        {formatCurrencyValue(
                          product.effectiveSellingPrice,
                          currency,
                          exchangeRate,
                          khrRounding
                        )}{' '}
                        {t('cart.each')}
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, quantity - 1)}
                            aria-label={`Decrease ${product.name} quantity`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-mono tabular-nums">{quantity}</span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQty(
                                product.id,
                                Math.min(product.stockQuantity, quantity + 1)
                              )
                            }
                            aria-label={`Increase ${product.name} quantity`}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSubmitOrder} className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-200 dark:border-slate-800 pb-2">
                  {t('cart.deliveryHeading')}
                </h3>

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t('cart.fullName')}
                  </label>
                  <input
                    id="checkout-name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Dara Sokha"
                    className={inputCls}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t('cart.phoneLabel')}
                    </label>
                    <input
                      id="checkout-phone"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+855 12 345 678"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-telegram" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t('cart.telegramLabel')}
                    </label>
                    <input
                      id="checkout-telegram"
                      value={telegramUsername}
                      onChange={(e) => setTelegramUsername(e.target.value)}
                      placeholder="@username"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-address" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t('cart.addressLabel')}
                  </label>
                  <input
                    id="checkout-address"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder={t('cart.addressPlaceholder')}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label htmlFor="checkout-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t('cart.notesLabel')}
                  </label>
                  <textarea
                    id="checkout-notes"
                    rows={2}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder={t('cart.notesPlaceholder')}
                    className={inputCls}
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">{t('cart.totalPayable')}</span>
                    <span className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                      {formatCurrencyValue(subtotalUsd, currency, exchangeRate, khrRounding)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t('cart.signedInHint', { email: profile.email })}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-4 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-sm font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 transition-colors"
                  >
                    {submitting ? t('cart.submitting') : t('cart.submit')}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
