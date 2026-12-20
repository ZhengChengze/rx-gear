import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { HardwareImage } from '../../components/HardwareImage';
import { useAdminAuth } from '../../contexts/AuthContext';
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

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const token = await getToken();
    if (!token || !profile) {
      onRequireLogin('Please sign in or create a customer account before submitting an order.');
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
        onRequireLogin('Your session expired. Please sign in to place your order.');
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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart and Checkout"
    >
      <div className="bg-white text-slate-900 w-full max-w-lg h-full flex flex-col border-l border-slate-200 shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-slate-900" />
            <h2 className="text-lg font-bold text-slate-900">
              {confirmedOrder ? 'Order Submitted' : `Your Cart (${items.reduce((a, b) => a + b.quantity, 0)})`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close cart drawer"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {confirmedOrder ? (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-emerald-950">
                    Order {confirmedOrder.orderNumber} Received
                  </h3>
                  <p className="text-sm text-emerald-800 mt-1">
                    Status: <span className="font-semibold">{confirmedOrder.status}</span>. Our
                    staff will confirm availability and contact you shortly via phone or Telegram.
                  </p>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                <div className="px-4 py-3 flex justify-between text-xs">
                  <span className="text-slate-500">Order Reference</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {confirmedOrder.orderNumber}
                  </span>
                </div>
                <div className="px-4 py-3 flex justify-between text-xs">
                  <span className="text-slate-500">Customer</span>
                  <span className="font-medium text-slate-900">{confirmedOrder.customerName}</span>
                </div>
                <div className="px-4 py-3 flex justify-between text-xs">
                  <span className="text-slate-500">Phone</span>
                  <span className="font-mono text-slate-900">{confirmedOrder.customerPhone}</span>
                </div>
                <div className="px-4 py-3 flex justify-between text-sm font-bold">
                  <span className="text-slate-900">Order Total</span>
                  <span className="font-mono tabular-nums text-slate-900">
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
                className="w-full py-2.5 px-4 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800"
              >
                Continue Browsing Hardware
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-slate-300 mb-3" strokeWidth={1.5} />
              <p className="text-base font-semibold text-slate-900">Your cart is empty</p>
              <p className="text-sm text-slate-500 mt-1 max-w-xs">
                Browse GPUs, CPUs, mechanical keyboards, and storage drives to start your build.
              </p>
            </div>
          ) : !profile ? (
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50 space-y-4 text-center">
              <div className="w-10 h-10 mx-auto rounded-lg bg-slate-900 text-white flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Sign In to Complete Checkout</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Please sign in or create a customer account to purchase hardware from RX Gear.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onRequireLogin('Sign in or register as a customer to place your order.')
                }
                className="w-full py-2.5 px-4 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-slate-800"
              >
                Login / Create Account
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {items.map(({ product, quantity }) => (
                  <div key={product.id} className="p-4 flex gap-3.5">
                    <div className="w-20 aspect-[4/3] rounded-md overflow-hidden border border-slate-200 shrink-0 bg-slate-50">
                      <HardwareImage
                        src={product.primaryImage}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-slate-500">{product.brandName}</div>
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {product.name}
                      </h3>
                      <div className="text-xs font-mono tabular-nums text-slate-700 mt-1">
                        {formatCurrencyValue(
                          product.effectiveSellingPrice,
                          currency,
                          exchangeRate,
                          khrRounding
                        )}{' '}
                        each
                      </div>
                      <div className="flex items-center justify-between mt-3">
                        <div className="inline-flex items-center border border-slate-200 rounded-md">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(product.id, quantity - 1)}
                            aria-label={`Decrease ${product.name} quantity`}
                            className="p-1.5 text-slate-600 hover:bg-slate-100"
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
                            className="p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleSubmitOrder} className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-200 pb-2">
                  Customer & Delivery Information
                </h3>

                {errorMsg && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label htmlFor="checkout-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    id="checkout-name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Dara Sokha"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-medium text-slate-700 mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="checkout-phone"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+855 12 345 678"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-telegram" className="block text-xs font-medium text-slate-700 mb-1">
                      Telegram Username
                    </label>
                    <input
                      id="checkout-telegram"
                      value={telegramUsername}
                      onChange={(e) => setTelegramUsername(e.target.value)}
                      placeholder="@username"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-address" className="block text-xs font-medium text-slate-700 mb-1">
                    Delivery Address (Optional for Store Pickup)
                  </label>
                  <input
                    id="checkout-address"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Street, Sangkat, Khan, City"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div>
                  <label htmlFor="checkout-notes" className="block text-xs font-medium text-slate-700 mb-1">
                    Order Notes
                  </label>
                  <textarea
                    id="checkout-notes"
                    rows={2}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Assembly requests, preferred delivery window..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Total Payable</span>
                    <span className="text-lg font-bold font-mono tabular-nums text-slate-900">
                      {formatCurrencyValue(subtotalUsd, currency, exchangeRate, khrRounding)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Signed in as {profile.email}. Inventory is reserved upon administrator
                    confirmation.
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 px-4 bg-slate-900 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
                  >
                    {submitting ? 'Submitting Order...' : 'Submit Order'}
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
