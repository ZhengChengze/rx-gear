import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import { ProductItem } from '../../../types/catalog';

interface SerialsWarrantiesViewProps {
  mode: 'serials' | 'warranties';
  serials: any[];
  warranties: any[];
  products: ProductItem[];
  canManage: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

export function SerialsWarrantiesView({
  mode,
  serials,
  warranties,
  products,
  canManage,
  getToken,
  onRefresh,
}: SerialsWarrantiesViewProps) {
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [serialNumber, setSerialNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const handleRegisterSerial = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/serials'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productId, serialNumber, notes }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/serials');
      if (!res.ok) throw new Error(data.error);
      setSerialNumber('');
      setNotes('');
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    }
  };

  const handleUpdateWarranty = async (id: string, status: string) => {
    const token = await getToken();
    if (!token) return;
    await fetch(apiUrl(`/api/admin/warranties/${id}`), {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  if (mode === 'warranties') {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Hardware Warranty Registry</h2>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{warranties.length} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">Serial #</th>
                <th className="py-3 px-4 font-medium">Duration</th>
                <th className="py-3 px-4 font-medium">Expires</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {warranties.map((w) => (
                <tr key={w.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-50">{w.productName}</td>
                  <td className="py-2 px-4 font-mono text-slate-600 dark:text-slate-300">
                    {w.serialNumber || 'Unserialized'}
                  </td>
                  <td className="py-2 px-4 font-mono">{w.durationMonths} mo</td>
                  <td className="py-2 px-4 font-mono text-slate-600 dark:text-slate-300">
                    {new Date(w.endDate).toLocaleDateString()}
                  </td>
                  <td className="py-2 px-4 font-semibold capitalize text-slate-800 dark:text-slate-100">
                    {w.status}
                  </td>
                  <td className="py-2 px-4 text-right">
                    {canManage && (
                      <select
                        value={w.status}
                        onChange={(e) => handleUpdateWarranty(w.id, e.target.value)}
                        className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-[#111827] text-xs"
                      >
                        <option value="active">active</option>
                        <option value="claimed">claimed</option>
                        <option value="expired">expired</option>
                        <option value="void">void</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <form
          onSubmit={handleRegisterSerial}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-end"
        >
          <div className="flex-1 w-full">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Product</label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 w-full">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Serial Number *
            </label>
            <input
              required
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="e.g. SN-RTX4080-99104"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Register Serial
          </button>
        </form>
      )}

      {err && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {err}
        </div>
      )}

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4 font-medium">Serial Number</th>
              <th className="py-3 px-4 font-medium">Product</th>
              <th className="py-3 px-4 font-medium">SKU</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {serials.map((s) => (
              <tr key={s.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <td className="py-2 px-4 font-mono font-semibold text-slate-900 dark:text-slate-50">
                  {s.serialNumber}
                </td>
                <td className="py-2 px-4 text-slate-800 dark:text-slate-100">{s.productName}</td>
                <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">{s.sku}</td>
                <td className="py-2 px-4 font-mono font-semibold capitalize">{s.status}</td>
                <td className="py-2 px-4 text-slate-500 dark:text-slate-400">{s.notes || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
