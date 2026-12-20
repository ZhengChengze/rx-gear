import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search, X } from 'lucide-react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import { MovementType } from '../../../shared/commerce';
import { ProductItem, StockMovementRecord } from '../../../types/catalog';

interface InventoryViewProps {
  mode: 'inventory' | 'stock-movements';
  products: ProductItem[];
  movements: StockMovementRecord[];
  canManage: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

export function InventoryView({
  mode,
  products,
  movements,
  canManage,
  getToken,
  onRefresh,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [moveTypeFilter, setMoveTypeFilter] = useState<string>('all');

  // Stock Movement Modal
  const [modalProduct, setModalProduct] = useState<ProductItem | null>(null);
  const [movementType, setMovementType] = useState<MovementType>('STOCK_IN');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'low' && !(p.stockQuantity > 0 && p.stockQuantity <= p.minStockLevel)) {
        return false;
      }
      if (stockFilter === 'out' && p.stockQuantity !== 0) {
        return false;
      }
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.categoryName}`.toLowerCase().includes(q);
    });
  }, [products, search, stockFilter]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (moveTypeFilter !== 'all' && m.movementType !== moveTypeFilter) return false;
      if (!q) return true;
      return `${m.productName} ${m.sku} ${m.adminName} ${m.notes || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [movements, search, moveTypeFilter]);

  const handleSubmitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalProduct) return;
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
          productId: modalProduct.id,
          movementType,
          quantity: Number(quantity),
          reason: reason || undefined,
          notes: notes || undefined,
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/inventory/move');
      if (!res.ok) throw new Error(data.error || 'Failed to record stock movement.');
      await onRefresh();
      setModalProduct(null);
      setReason('');
      setNotes('');
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              mode === 'inventory'
                ? 'Search inventory by SKU or name...'
                : 'Search movements by SKU, staff, or notes...'
            }
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
          />
        </div>

        {mode === 'inventory' ? (
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(
              [
                ['all', 'All Stock'],
                ['low', 'Low Stock'],
                ['out', 'Out of Stock'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStockFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  stockFilter === key
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <select
            value={moveTypeFilter}
            onChange={(e) => setMoveTypeFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
          >
            <option value="all">All Movement Types</option>
            <option value="STOCK_IN">STOCK_IN</option>
            <option value="STOCK_OUT">STOCK_OUT</option>
            <option value="LOST">LOST</option>
            <option value="DAMAGED">DAMAGED</option>
            <option value="RETURN">RETURN</option>
            <option value="ADJUSTMENT">ADJUSTMENT</option>
          </select>
        )}
      </div>

      {mode === 'inventory' ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#182132] text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-right">On Hand</th>
                  <th className="py-3 px-4 font-medium text-right">Min Level</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Operation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredProducts.map((p) => {
                  const statusLabel =
                    p.stockQuantity === 0
                      ? 'Out of Stock'
                      : p.stockQuantity <= p.minStockLevel
                      ? 'Low Stock'
                      : 'Healthy';
                  const statusCls =
                    p.stockQuantity === 0
                      ? 'text-red-600'
                      : p.stockQuantity <= p.minStockLevel
                      ? 'text-amber-700'
                      : 'text-emerald-700';

                  return (
                    <tr key={p.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <td className="py-2 px-4 font-mono text-slate-700 dark:text-slate-200">{p.sku}</td>
                      <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-50">{p.name}</td>
                      <td className="py-2 px-4 text-slate-600 dark:text-slate-300">{p.categoryName}</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50">
                        {p.stockQuantity}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {p.minStockLevel}
                      </td>
                      <td className={`py-2 px-4 font-semibold ${statusCls}`}>{statusLabel}</td>
                      <td className="py-2 px-4 text-right">
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => {
                              setModalProduct(p);
                              setMovementType('STOCK_IN');
                              setQuantity('1');
                              setErr(null);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            <ArrowUpDown className="w-3.5 h-3.5" />
                            Adjust / Move
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#182132] text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">SKU / Product</th>
                  <th className="py-3 px-4 font-medium text-right">Prev</th>
                  <th className="py-3 px-4 font-medium text-right">Delta</th>
                  <th className="py-3 px-4 font-medium text-right">New</th>
                  <th className="py-3 px-4 font-medium">Responsible</th>
                  <th className="py-3 px-4 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredMovements.map((m) => (
                  <tr key={m.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(m.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2 px-4 font-mono font-semibold text-slate-900 dark:text-slate-50">
                      {m.movementType}
                    </td>
                    <td className="py-2 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-50">{m.productName}</div>
                      <div className="font-mono text-slate-500 dark:text-slate-400">{m.sku}</div>
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {m.previousQty}
                    </td>
                    <td
                      className={`py-2 px-4 text-right font-mono tabular-nums font-bold ${
                        m.movementQty > 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {m.movementQty > 0 ? `+${m.movementQty}` : m.movementQty}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50">
                      {m.newQty}
                    </td>
                    <td className="py-2 px-4 text-slate-700 dark:text-slate-200">{m.adminName}</td>
                    <td className="py-2 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {m.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Atomic Stock Movement Modal */}
      {modalProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Record Stock Movement"
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Record Stock Operation</h2>
              <button
                type="button"
                onClick={() => setModalProduct(null)}
                aria-label="Close stock modal"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitMovement} className="p-6 space-y-4">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-800 text-xs">
                <div className="font-semibold text-slate-900 dark:text-slate-50">{modalProduct.name}</div>
                <div className="font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  SKU: {modalProduct.sku} · Current Stock: {modalProduct.stockQuantity}
                </div>
              </div>

              {err && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {err}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Movement Type
                </label>
                <select
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value as MovementType)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
                >
                  <option value="STOCK_IN">STOCK IN (Purchase / Restock +)</option>
                  <option value="STOCK_OUT">STOCK OUT (Manual Removal -)</option>
                  <option value="LOST">LOST (Missing Inventory -)</option>
                  <option value="DAMAGED">DAMAGED (Defective / Broken -)</option>
                  <option value="RETURN">RETURN (Customer Restock +)</option>
                  <option value="ADJUSTMENT">ADJUSTMENT (Signed Delta +/-)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  {movementType === 'ADJUSTMENT'
                    ? 'Signed Quantity Delta (e.g. -2 or 3)'
                    : 'Quantity'}
                </label>
                <input
                  type="number"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Reason {movementType === 'ADJUSTMENT' || movementType === 'LOST' || movementType === 'DAMAGED' ? '*' : ''}
                </label>
                <input
                  required={
                    movementType === 'ADJUSTMENT' ||
                    movementType === 'LOST' ||
                    movementType === 'DAMAGED'
                  }
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Supplier PO #, physical audit, transit damage..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalProduct(null)}
                  className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 rounded-lg text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50"
                >
                  {submitting ? 'Recording...' : 'Commit Movement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
