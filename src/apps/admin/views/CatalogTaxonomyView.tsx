import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import { BrandItem, CategoryItem } from '../../../types/catalog';

interface CatalogTaxonomyViewProps {
  mode: 'categories' | 'brands';
  categories: CategoryItem[];
  brands: BrandItem[];
  canManage: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

export function CatalogTaxonomyView({
  mode,
  categories,
  brands,
  canManage,
  getToken,
  onRefresh,
}: CatalogTaxonomyViewProps) {
  const [name, setName] = useState('');
  const [extra, setExtra] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const endpoint = mode === 'categories' ? '/api/admin/categories' : '/api/admin/brands';
      const body =
        mode === 'categories'
          ? { name, description: extra }
          : { name, website: extra };
      const res = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await readJsonOrThrow(res, endpoint);
      if (!res.ok) throw new Error(data.error);
      setName('');
      setExtra('');
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      const token = await getToken();
      if (!token) return;
      const endpoint =
        mode === 'categories' ? `/api/admin/categories/${id}` : `/api/admin/brands/${id}`;
      const res = await fetch(apiUrl(endpoint), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJsonOrThrow(res, endpoint);
      if (!res.ok) throw new Error(data.error);
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const rows = mode === 'categories' ? categories : brands;

  return (
    <div className="space-y-6">
      {canManage && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-end"
        >
          <div className="flex-1 w-full">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              {mode === 'categories' ? 'New Category Name *' : 'New Brand Name *'}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={mode === 'categories' ? 'e.g. Capture Cards' : 'e.g. Fractal Design'}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="flex-1 w-full">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              {mode === 'categories' ? 'Description' : 'Website URL'}
            </label>
            <input
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              placeholder={
                mode === 'categories'
                  ? 'Internal notes or catalog summary'
                  : 'https://www.fractal-design.com'
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add {mode === 'categories' ? 'Category' : 'Brand'}
          </button>
        </form>
      )}

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#182132] text-xs text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4 font-medium">Name</th>
              <th className="py-3 px-4 font-medium">Slug</th>
              <th className="py-3 px-4 font-medium">
                {mode === 'categories' ? 'Description / Type' : 'Website'}
              </th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {rows.map((item: any) => (
              <tr key={item.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-50">{item.name}</td>
                <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">{item.slug}</td>
                <td className="py-2 px-4 text-slate-600 dark:text-slate-300">
                  {mode === 'categories'
                    ? item.description || (item.isDefault ? 'Default category' : 'Custom category')
                    : item.website || '—'}
                </td>
                <td className="py-2 px-4 text-right">
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Delete ${item.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
