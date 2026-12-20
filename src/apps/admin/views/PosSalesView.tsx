import React, { useState } from 'react';
import { Plus, Receipt, RotateCcw, Trash2, X } from 'lucide-react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import {
  calculateSaleLineTotals,
  CurrencyCode,
  formatCurrencyValue,
} from '../../../shared/commerce';
import { ProductItem } from '../../../types/catalog';

interface PosSalesViewProps {
  products: ProductItem[];
  sales: any[];
  refunds: any[];
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  canRecordSales: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

export function PosSalesView({
  products,
  sales,
  refunds,
  currency,
  exchangeRate,
  khrRounding,
  canRecordSales,
  getToken,
  onRefresh,
}: PosSalesViewProps) {
  const [selectedProductId, setSelectedProductId] = useState(
    products.find((p) => p.stockQuantity > 0)?.id || ''
  );
  const [saleLines, setSaleLines] = useState<
    Array<{ product: ProductItem; quantity: number; discountAmount: number }>
  >([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'Cash' | 'ABA / KHQR' | 'Card' | 'Bank Transfer'
  >('Cash');
  const [orderDiscount, setOrderDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [receiptModal, setReceiptModal] = useState<any | null>(null);

  // Refund modal
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundProductId, setRefundProductId] = useState(products[0]?.id || '');
  const [refundQty, setRefundQty] = useState('1');
  const [refundAmount, setRefundAmount] = useState('0');
  const [refundReason, setRefundReason] = useState('');
  const [canResell, setCanResell] = useState(true);

  const addLine = () => {
    const prod = products.find((p) => p.id === selectedProductId);
    if (!prod || prod.stockQuantity <= 0) return;
    setSaleLines((prev) => {
      const existing = prev.find((l) => l.product.id === prod.id);
      if (existing) {
        return prev.map((l) =>
          l.product.id === prod.id
            ? { ...l, quantity: Math.min(prod.stockQuantity, l.quantity + 1) }
            : l
        );
      }
      return [...prev, { product: prod, quantity: 1, discountAmount: 0 }];
    });
  };

  const totals = calculateSaleLineTotals(
    saleLines.map((l) => ({
      quantity: l.quantity,
      unitPurchasePrice: l.product.purchasePrice,
      unitSellingPrice: l.product.effectiveSellingPrice,
      discountAmount: l.discountAmount,
    })),
    Number(orderDiscount) || 0
  );

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saleLines.length === 0) return;
    setSubmitting(true);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/sales'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          customerName: customerName || null,
          customerPhone: customerPhone || null,
          paymentMethod,
          discountAmount: Number(orderDiscount) || 0,
          currencyCode: currency,
          notes: notes || null,
          items: saleLines.map((l) => ({
            productId: l.product.id,
            quantity: l.quantity,
            discountAmount: l.discountAmount,
          })),
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/sales');
      if (!res.ok) throw new Error(data.error || 'Failed to record sale.');
      setReceiptModal(data.sale);
      setSaleLines([]);
      setCustomerName('');
      setCustomerPhone('');
      setOrderDiscount('0');
      setNotes('');
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/refunds'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: refundProductId,
          quantity: Number(refundQty),
          refundAmount: Number(refundAmount),
          reason: refundReason,
          canResell,
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/refunds');
      if (!res.ok) throw new Error(data.error);
      setRefundOpen(false);
      setRefundReason('');
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fmt = (val: number | string) =>
    formatCurrencyValue(val, currency, exchangeRate, khrRounding);

  return (
    <div className="space-y-6">
      {err && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {err}
        </div>
      )}

      {/* POS Sale Creator */}
      {canRecordSales && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                Record Point-of-Sale Transaction
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Stock is atomically deducted and receipt is generated immediately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRefundOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Process Return / Refund
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="flex-1 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            >
              {products
                .filter((p) => p.stockQuantity > 0)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} (${p.effectiveSellingPrice.toFixed(2)} | {p.stockQuantity}{' '}
                    avail)
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>

          {saleLines.length > 0 && (
            <form onSubmit={handleCompleteSale} className="space-y-4">
              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 px-3 font-medium">Product</th>
                      <th className="py-2.5 px-3 font-medium text-right">Unit Price</th>
                      <th className="py-2.5 px-3 font-medium text-center">Qty</th>
                      <th className="py-2.5 px-3 font-medium text-right">Line Total</th>
                      <th className="py-2.5 px-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {saleLines.map((line) => (
                      <tr key={line.product.id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-50">
                          {line.product.name}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                          {fmt(line.product.effectiveSellingPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="number"
                            min={1}
                            max={line.product.stockQuantity}
                            value={line.quantity}
                            onChange={(e) => {
                              const q = Math.min(
                                line.product.stockQuantity,
                                Math.max(1, Number(e.target.value) || 1)
                              );
                              setSaleLines((prev) =>
                                prev.map((l) =>
                                  l.product.id === line.product.id ? { ...l, quantity: q } : l
                                )
                              );
                            }}
                            className="w-14 text-center py-1 border border-slate-300 dark:border-slate-700 rounded font-mono"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                          {fmt(line.product.effectiveSellingPrice * line.quantity)}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setSaleLines((prev) =>
                                prev.filter((l) => l.product.id !== line.product.id)
                              )
                            }
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name (optional)"
                  className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                />
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
                >
                  <option value="Cash">Cash</option>
                  <option value="ABA / KHQR">ABA / KHQR</option>
                  <option value="Card">Card</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={orderDiscount}
                  onChange={(e) => setOrderDiscount(e.target.value)}
                  placeholder="Discount (USD)"
                  className="px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <div>
                    Subtotal: <span className="font-mono">{fmt(totals.subtotal)}</span> · Discount:{' '}
                    <span className="font-mono">{fmt(totals.discountAmount)}</span> · Est. Profit:{' '}
                    <span className="font-mono text-emerald-700 font-semibold">
                      {fmt(totals.grossProfit)}
                    </span>
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-slate-50">
                    Total Due: <span className="font-mono">{fmt(totals.totalAmount)}</span>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50"
                >
                  {submitting ? 'Completing Sale...' : 'Complete Sale & Print Receipt'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Sales History */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Sales Ledger</h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{sales.length} receipts</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Receipt #</th>
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Payment</th>
                <th className="py-3 px-4 font-medium text-right">Total</th>
                <th className="py-3 px-4 font-medium text-right">Profit</th>
                <th className="py-3 px-4 font-medium text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {sales.map((s) => {
                const profit = Number(s.totalAmount) - Number(s.totalCost);
                return (
                  <tr key={s.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="py-2 px-4 font-mono font-semibold text-slate-900 dark:text-slate-50">
                      {s.receiptNumber}
                    </td>
                    <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">
                      {new Date(s.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 px-4 text-slate-800 dark:text-slate-100">
                      {s.customerName || 'Walk-in Customer'}
                    </td>
                    <td className="py-2 px-4 text-slate-600 dark:text-slate-300">{s.paymentMethod}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-50">
                      {fmt(s.totalAmount)}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {fmt(profit)}
                    </td>
                    <td className="py-2 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setReceiptModal(s)}
                        className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white font-medium"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Refunds History */}
      {refunds.length > 0 && (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Returns & Refunds Log</h2>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium">Qty</th>
                <th className="py-2.5 px-4 font-medium">Refund</th>
                <th className="py-2.5 px-4 font-medium">Restocked</th>
                <th className="py-2.5 px-4 font-medium">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {refunds.map((r) => (
                <tr key={r.id} className="h-10">
                  <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {new Date(r.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2 px-4 font-mono">{r.quantity}</td>
                  <td className="py-2 px-4 font-mono">{fmt(r.refundAmount)}</td>
                  <td className="py-2 px-4">{r.canResell ? 'Yes (RETURN)' : 'No (Defective)'}</td>
                  <td className="py-2 px-4 text-slate-600 dark:text-slate-300">{r.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Receipt Modal */}
      {receiptModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-50">RX Gear</div>
                <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Receipt {receiptModal.receiptNumber}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptModal(null)}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
              <div>Customer: {receiptModal.customerName || 'Walk-in'}</div>
              <div>Payment: {receiptModal.paymentMethod}</div>
              <div>Date: {new Date(receiptModal.createdAt).toLocaleString()}</div>
            </div>
            <div className="border-t border-b border-slate-200 dark:border-slate-800 py-3 space-y-2 text-xs">
              {(receiptModal.items || []).map((it: any, idx: number) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {it.quantity}x {it.productName || it.product?.name}
                  </span>
                  <span className="font-mono tabular-nums">
                    ${Number(it.lineTotal).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-slate-50">
              <span>Total Paid</span>
              <span className="font-mono tabular-nums">
                ${Number(receiptModal.totalAmount).toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg"
            >
              Print Receipt
            </button>
          </div>
        </div>
      )}

      {/* Return & Refund Modal */}
      {refundOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">Process Return & Refund</h3>
              <button
                type="button"
                onClick={() => setRefundOpen(false)}
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRefundSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Product</label>
                <select
                  value={refundProductId}
                  onChange={(e) => setRefundProductId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Qty</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={refundQty}
                    onChange={(e) => setRefundQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Refund Amount (USD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Reason *</label>
                <input
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={canResell}
                  onChange={(e) => setCanResell(e.target.checked)}
                />
                Item can be resold (restore to sellable stock; otherwise log as defective loss)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRefundOpen(false)}
                  className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 rounded-lg text-xs font-semibold"
                >
                  Submit Refund
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
