import React, { useState } from 'react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import { CurrencyCode, formatCurrencyValue } from '../../../shared/commerce';
import { ProductItem } from '../../../types/catalog';

interface LossesCustomersViewProps {
  mode: 'losses' | 'customers';
  losses: any[];
  customers: any[];
  products: ProductItem[];
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  canManageInventory: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

export function LossesCustomersView({
  mode,
  losses,
  customers,
  products,
  currency,
  exchangeRate,
  khrRounding,
  canManageInventory,
  getToken,
  onRefresh,
}: LossesCustomersViewProps) {
  const [productId, setProductId] = useState(
    products.find((p) => p.stockQuantity > 0)?.id || ''
  );
  const [lossType, setLossType] = useState<'LOST' | 'DAMAGED'>('DAMAGED');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const fmt = (val: number | string) =>
    formatCurrencyValue(val, currency, exchangeRate, khrRounding);

  const handleLogLoss = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/inventory/move'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId,
          movementType: lossType,
          quantity: Number(quantity),
          reason,
          notes: reason,
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/inventory/move');
      if (!res.ok) throw new Error(data.error);
      setReason('');
      setQuantity('1');
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'customers') {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Customer Directory</h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {customers.length} customers
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Phone</th>
                <th className="py-3 px-4 font-medium">Telegram</th>
                <th className="py-3 px-4 font-medium">Address</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">POS Sales</th>
                <th className="py-3 px-4 font-medium text-right">Total Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {customers.map((c) => (
                <tr key={c.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-50">{c.fullName}</td>
                  <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200">{c.phone}</td>
                  <td className="py-2 px-4 text-slate-600 dark:text-slate-300">
                    {c.telegramUsername ? `@${c.telegramUsername.replace(/^@/, '')}` : '—'}
                  </td>
                  <td className="py-2 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                    {c.address || '—'}
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{c.orderCount}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{c.saleCount}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-50">
                    {fmt(c.totalSpent)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const totalLossUsd = losses.reduce((a, l) => a + Number(l.totalLossValue), 0);

  return (
    <div className="space-y-6">
      {canManageInventory && (
        <form
          onSubmit={handleLogLoss}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Record Lost or Damaged Hardware
            </h2>
            <span className="text-xs font-mono text-red-700 font-semibold">
              Cumulative Loss: {fmt(totalLossUsd)}
            </span>
          </div>

          {err && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {err}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            >
              {products
                .filter((p) => p.stockQuantity > 0)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} ({p.stockQuantity} in stock)
                  </option>
                ))}
            </select>
            <select
              value={lossType}
              onChange={(e) => setLossType(e.target.value as any)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            >
              <option value="DAMAGED">DAMAGED</option>
              <option value="LOST">LOST</option>
            </select>
            <input
              type="number"
              min={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Qty"
              className="px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mandatory reason (e.g. ESD failure, transit damage, missing during audit)..."
              className="flex-1 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg hover:bg-red-800 whitespace-nowrap"
            >
              {submitting ? 'Recording...' : 'Record Loss & Deduct Stock'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium text-right">Qty</th>
                <th className="py-3 px-4 font-medium text-right">Unit Cost</th>
                <th className="py-3 px-4 font-medium text-right">Total Loss</th>
                <th className="py-3 px-4 font-medium">Reason</th>
                <th className="py-3 px-4 font-medium">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {losses.map((l) => (
                <tr key={l.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {new Date(l.lossDate).toLocaleDateString()}
                  </td>
                  <td className="py-2 px-4 font-mono font-semibold text-red-700">
                    {l.lossType}
                  </td>
                  <td className="py-2 px-4">
                    <div className="font-semibold text-slate-900 dark:text-slate-50">{l.productName}</div>
                    <div className="font-mono text-slate-400">{l.sku}</div>
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">{l.quantity}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums">
                    {fmt(l.unitPurchaseCost)}
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-red-700">
                    {fmt(l.totalLossValue)}
                  </td>
                  <td className="py-2 px-4 text-slate-600 dark:text-slate-300">{l.reason}</td>
                  <td className="py-2 px-4 text-slate-600 dark:text-slate-300">{l.staffName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
