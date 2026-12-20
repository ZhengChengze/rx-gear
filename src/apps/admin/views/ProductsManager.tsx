import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Search, Trash2, X } from 'lucide-react';
import { HardwareImage } from '../../../components/HardwareImage';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import {
  calculateProductMargin,
  CurrencyCode,
  formatCurrencyValue,
} from '../../../shared/commerce';
import { BrandItem, CategoryItem, ProductItem } from '../../../types/catalog';

interface ProductsManagerProps {
  products: ProductItem[];
  categories: CategoryItem[];
  brands: BrandItem[];
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  canManage: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

const PRESET_IMAGES = [
  { label: 'GPU Studio Shot', url: '/src/assets/images/product_gpu_rtx_1794829217102.jpg' },
  { label: 'CPU Studio Shot', url: '/src/assets/images/product_cpu_processor_1794829217988.jpg' },
  { label: 'Keyboard Studio Shot', url: '/src/assets/images/product_keyboard_mech_1794829217109.jpg' },
  { label: 'OLED Monitor Shot', url: '/src/assets/images/product_monitor_oled_1794829217332.jpg' },
  { label: 'RAM & SSD Shot', url: '/src/assets/images/product_nvme_ram_1794829219154.jpg' },
  { label: 'Workstation Bench', url: '/src/assets/images/hero_pc_hardware_1794829216467.jpg' },
];

export function ProductsManager({
  products,
  categories,
  brands,
  currency,
  exchangeRate,
  khrRounding,
  canManage,
  getToken,
  onRefresh,
}: ProductsManagerProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [model, setModel] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [description, setDescription] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('100');
  const [sellingPrice, setSellingPrice] = useState('149');
  const [discountPrice, setDiscountPrice] = useState('');
  const [condition, setCondition] = useState<'Brand New' | 'Used' | 'Refurbished' | 'Open Box'>('Brand New');
  const [serialTracked, setSerialTracked] = useState(false);
  const [warrantyMonths, setWarrantyMonths] = useState('12');
  const [warrantyTerms, setWarrantyTerms] = useState('');
  const [minStockLevel, setMinStockLevel] = useState('3');
  const [initialQuantity, setInitialQuantity] = useState('5');
  const [isPublic, setIsPublic] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [imageUrl, setImageUrl] = useState(PRESET_IMAGES[0].url);
  const [specsList, setSpecsList] = useState<Array<{ specKey: string; specValue: string }>>([
    { specKey: 'Interface', specValue: 'PCIe 4.0' },
  ]);

  const openCreateModal = () => {
    setEditing(null);
    setErr(null);
    setName('');
    setSku('');
    setBarcode('');
    setModel('');
    setCategoryId(categories[0]?.id || '');
    setBrandId(brands[0]?.id || '');
    setDescription('');
    setPurchasePrice('100');
    setSellingPrice('149');
    setDiscountPrice('');
    setCondition('Brand New');
    setSerialTracked(false);
    setWarrantyMonths('12');
    setWarrantyTerms('1-Year Official Hardware Warranty');
    setMinStockLevel('3');
    setInitialQuantity('5');
    setIsPublic(true);
    setIsFeatured(false);
    setImageUrl(PRESET_IMAGES[0].url);
    setSpecsList([{ specKey: 'Warranty', specValue: '12 Months' }]);
    setModalOpen(true);
  };

  const openEditModal = (p: ProductItem) => {
    setEditing(p);
    setErr(null);
    setName(p.name);
    setSku(p.sku);
    setBarcode(p.barcode || '');
    setModel(p.model);
    setCategoryId(p.categoryId);
    setBrandId(p.brandId);
    setDescription(p.description);
    setPurchasePrice(String(p.purchasePrice));
    setSellingPrice(String(p.sellingPrice));
    setDiscountPrice(p.discountPrice ? String(p.discountPrice) : '');
    setCondition(p.condition);
    setSerialTracked(p.serialTracked);
    setWarrantyMonths(String(p.warrantyMonths));
    setWarrantyTerms(p.warrantyTerms || '');
    setMinStockLevel(String(p.minStockLevel));
    setIsPublic(p.isPublic);
    setIsFeatured(p.isFeatured);
    setImageUrl(p.primaryImage || PRESET_IMAGES[0].url);
    setSpecsList(
      p.specifications.length > 0
        ? p.specifications.map((s) => ({ specKey: s.specKey, specValue: s.specValue }))
        : [{ specKey: 'Model', specValue: p.model }]
    );
    setModalOpen(true);
  };

  const liveMargin = useMemo(
    () => calculateProductMargin(purchasePrice, sellingPrice, discountPrice || null),
    [purchasePrice, sellingPrice, discountPrice]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.model} ${p.brandName}`.toLowerCase().includes(q);
    });
  }, [products, search, catFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const payload = {
        name,
        sku,
        barcode: barcode || null,
        model,
        categoryId,
        brandId,
        description,
        purchasePrice: Number(purchasePrice),
        sellingPrice: Number(sellingPrice),
        discountPrice: discountPrice ? Number(discountPrice) : null,
        currencyCode: 'USD',
        condition,
        serialTracked,
        warrantyMonths: Number(warrantyMonths) || 0,
        warrantyTerms: warrantyTerms || null,
        minStockLevel: Number(minStockLevel) || 0,
        isPublic,
        isFeatured,
        ...(editing ? {} : { initialQuantity: Number(initialQuantity) || 0 }),
        images: imageUrl ? [{ url: imageUrl, altText: name, isPrimary: true }] : [],
        specifications: specsList.filter((s) => s.specKey.trim() && s.specValue.trim()),
      };

      const url = editing ? `/api/admin/products/${editing.id}` : '/api/admin/products';
      const method = editing ? 'PUT' : 'POST';

      const res = await fetch(apiUrl(url), {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await readJsonOrThrow(res, url);
      if (!res.ok) throw new Error(data.error || 'Failed to save product');
      await onRefresh();
      setModalOpen(false);
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: ProductItem) => {
    setErr(null);
    try {
      const token = await getToken();
      if (!token) return;
      const path = `/api/admin/products/${p.id}`;
      const res = await fetch(apiUrl(path), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJsonOrThrow(res, path);
      if (!res.ok) throw new Error(data.error);
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search SKU, name, model..."
              aria-label="Search admin products"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter products by category"
            className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        )}
      </div>

      {err && !modalOpen && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {err}
        </div>
      )}

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#182132] text-xs text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium">SKU / Category</th>
                <th className="py-3 px-4 font-medium text-right">Purchase</th>
                <th className="py-3 px-4 font-medium text-right">Selling</th>
                <th className="py-3 px-4 font-medium text-right">Margin</th>
                <th className="py-3 px-4 font-medium text-right">Stock</th>
                <th className="py-3 px-4 font-medium">Visibility</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginated.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-9 rounded border border-slate-200 dark:border-slate-800 overflow-hidden shrink-0 bg-slate-50 dark:bg-[#182132]">
                        <HardwareImage
                          src={p.primaryImage}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-50 max-w-[240px] truncate">
                          {p.name}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {p.brandName} · {p.condition}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-mono text-slate-800 dark:text-slate-100">{p.sku}</div>
                    <div className="text-slate-500 dark:text-slate-400">{p.categoryName}</div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {formatCurrencyValue(p.purchasePrice, currency, exchangeRate, khrRounding)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-50">
                    {formatCurrencyValue(
                      p.effectiveSellingPrice,
                      currency,
                      exchangeRate,
                      khrRounding
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700">
                    {p.marginPercent}%
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                      p.stockQuantity === 0
                        ? 'text-red-600'
                        : p.stockQuantity <= p.minStockLevel
                        ? 'text-amber-700'
                        : 'text-slate-900 dark:text-slate-50'
                    }`}
                  >
                    {p.stockQuantity}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                    {p.isPublic ? 'Public' : 'Hidden'}
                    {p.isFeatured ? ' · Featured' : ''}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {canManage && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          aria-label={`Edit ${p.name}`}
                          className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          aria-label={`Delete ${p.name}`}
                          className="p-1.5 rounded text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing {paginated.length} of {filtered.length} products
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded disabled:opacity-40"
            >
              Prev
            </button>
            <span className="font-mono">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Edit Product' : 'Add Product'}
        >
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-3xl overflow-hidden shadow-xl my-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                {editing ? `Edit Product — ${editing.sku}` : 'Create New Hardware Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close product modal"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              {err && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {err}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Product Name *
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">SKU *</label>
                  <input
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Model Number *
                  </label>
                  <input
                    required
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Category *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Brand *</label>
                  <select
                    value={brandId}
                    onChange={(e) => setBrandId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Purchase Price (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Selling Price (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Discount Price (USD, optional)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">Gross Profit / Margin</span>
                  <span className="font-mono font-bold text-emerald-700">
                    ${liveMargin.grossProfit.toFixed(2)} ({liveMargin.marginPercent}%)
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Condition</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as any)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
                  >
                    <option value="Brand New">Brand New</option>
                    <option value="Open Box">Open Box</option>
                    <option value="Refurbished">Refurbished</option>
                    <option value="Used">Used</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Min Stock Level
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={minStockLevel}
                    onChange={(e) => setMinStockLevel(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                {!editing && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      Opening Stock Quantity
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={initialQuantity}
                      onChange={(e) => setInitialQuantity(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Warranty (Months)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={warrantyMonths}
                    onChange={(e) => setWarrantyMonths(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Barcode</label>
                  <input
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Product Image URL or Studio Asset
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={PRESET_IMAGES.some((i) => i.url === imageUrl) ? imageUrl : ''}
                      onChange={(e) => e.target.value && setImageUrl(e.target.value)}
                      className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
                    >
                      <option value="">Custom URL...</option>
                      {PRESET_IMAGES.map((img) => (
                        <option key={img.url} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                    </select>
                    <input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Description *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">Specifications</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSpecsList((prev) => [...prev, { specKey: '', specValue: '' }])
                      }
                      className="text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white"
                    >
                      + Add Spec Row
                    </button>
                  </div>
                  <div className="space-y-2">
                    {specsList.map((row, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input
                          placeholder="Spec Key (e.g. VRAM)"
                          value={row.specKey}
                          onChange={(e) =>
                            setSpecsList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, specKey: e.target.value } : item
                              )
                            )
                          }
                          className="w-1/3 px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                        <input
                          placeholder="Spec Value (e.g. 16GB GDDR6X)"
                          value={row.specValue}
                          onChange={(e) =>
                            setSpecsList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, specValue: e.target.value } : item
                              )
                            )
                          }
                          className="flex-1 px-3 py-1.5 text-xs border border-slate-300 dark:border-slate-700 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSpecsList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="px-2 text-xs text-slate-400 hover:text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                  />
                  Visible on Public Storefront
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                  />
                  Featured Product
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={serialTracked}
                    onChange={(e) => setSerialTracked(e.target.checked)}
                  />
                  Track Individual Serial Numbers
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 rounded-lg text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
