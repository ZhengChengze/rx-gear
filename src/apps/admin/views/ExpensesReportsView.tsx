import React, { useState } from 'react';
import { Download, Loader2, Plus, Sparkles } from 'lucide-react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import { CurrencyCode, formatCurrencyValue } from '../../../shared/commerce';
import { CategoryItem, ProductItem } from '../../../types/catalog';
import { exportToCsv, exportToExcel, exportToPdf } from '../../../utils/exportReports';

interface ExpensesReportsViewProps {
  mode: 'expenses' | 'reports';
  expenses: any[];
  expenseCategories: any[];
  dashboardData: any;
  products: ProductItem[];
  categories: CategoryItem[];
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
  onFilterReports: (filters: {
    categoryId?: string;
    startDate?: string;
    endDate?: string;
  }) => Promise<void>;
}

export function ExpensesReportsView({
  mode,
  expenses,
  expenseCategories,
  dashboardData,
  products,
  categories,
  currency,
  exchangeRate,
  khrRounding,
  getToken,
  onRefresh,
  onFilterReports,
}: ExpensesReportsViewProps) {
  const [catId, setCatId] = useState(expenseCategories[0]?.id || '');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState<string | null>(null);

  // Report Filters
  const [filterCat, setFilterCat] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiInsights, setAiInsights] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const fmt = (val: number | string) =>
    formatCurrencyValue(val, currency, exchangeRate, khrRounding);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/expenses'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          categoryId: catId || expenseCategories[0]?.id,
          title,
          amount: Number(amount),
          currencyCode: 'USD',
          notes: notes || null,
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/expenses');
      if (!res.ok) throw new Error(data.error);
      setTitle('');
      setAmount('');
      setNotes('');
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    }
  };

  const handleApplyReportFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    await onFilterReports({
      categoryId: filterCat || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
    });
  };

  const handleGenerateAiInsights = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/ai-insights'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJsonOrThrow(res, '/api/admin/ai-insights');
      if (!res.ok) throw new Error(data.error);
      setAiInsights(data.analysis);
    } catch (error: any) {
      setAiError(error.message);
    } finally {
      setAiLoading(false);
    }
  };

  if (mode === 'expenses') {
    return (
      <div className="space-y-6">
        <form
          onSubmit={handleAddExpense}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Record Operating Expense</h2>
          {err && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {err}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={catId || expenseCategories[0]?.id || ''}
              onChange={(e) => setCatId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Expense title"
              className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount (USD)"
              className="px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="flex gap-3">
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg"
            >
              <Plus className="w-4 h-4" />
              Log Expense
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Title</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {expenses.map((ex) => (
                <tr key={ex.id} className="h-11 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {new Date(ex.expenseDate).toLocaleDateString()}
                  </td>
                  <td className="py-2 px-4 text-slate-700 dark:text-slate-200">{ex.categoryName}</td>
                  <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-50">{ex.title}</td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50">
                    {fmt(ex.amount)}
                  </td>
                  <td className="py-2 px-4 text-slate-500 dark:text-slate-400">{ex.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const kpis = dashboardData?.kpis || {
    totalRevenue: 0,
    totalDiscounts: 0,
    estimatedGrossProfit: 0,
    totalLostValue: 0,
    totalOperatingExpenses: 0,
    estimatedNetProfit: 0,
    totalPurchaseValue: 0,
    estimatedSellingValue: 0,
  };

  const inventoryReportHeaders = [
    'SKU',
    'Product Name',
    'Category',
    'Brand',
    'Stock Qty',
    'Purchase Price (USD)',
    'Selling Price (USD)',
    'Stock Cost Value (USD)',
    'Margin %',
  ];
  const inventoryReportRows = products
    .filter((p) => !filterCat || p.categoryId === filterCat)
    .map((p) => [
      p.sku,
      p.name,
      p.categoryName,
      p.brandName,
      p.stockQuantity,
      p.purchasePrice.toFixed(2),
      p.effectiveSellingPrice.toFixed(2),
      (p.purchasePrice * p.stockQuantity).toFixed(2),
      `${p.marginPercent}%`,
    ]);

  return (
    <div className="space-y-6">
      {/* Filters & Exports */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <form
          onSubmit={handleApplyReportFilter}
          className="flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Category</label>
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg"
          >
            Apply Filters
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() =>
                exportToCsv('rx-gear-inventory-report.csv', inventoryReportHeaders, inventoryReportRows)
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  'rx-gear-inventory-report.xlsx',
                  'Inventory Valuation',
                  inventoryReportHeaders,
                  inventoryReportRows
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <Download className="w-3.5 h-3.5" />
              Excel
            </button>
            <button
              type="button"
              onClick={() =>
                exportToPdf(
                  'rx-gear-inventory-report.pdf',
                  'RX Gear — Financial & Inventory Valuation Report',
                  `Generated ${new Date().toLocaleString()} | Exchange Rate: 1 USD = ${exchangeRate} KHR`,
                  inventoryReportHeaders,
                  inventoryReportRows
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/60"
            >
              <Download className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </form>
      </div>

      {/* Financial P&L Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Selling Revenue</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
            {fmt(kpis.totalRevenue)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Gross Profit</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {fmt(kpis.estimatedGrossProfit)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Operating Expenses + Losses</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {fmt(kpis.totalOperatingExpenses + kpis.totalLostValue)}
          </div>
        </div>
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Estimated Net Profit</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
            {fmt(kpis.estimatedNetProfit)}
          </div>
        </div>
      </div>

      {/* AI Margin & Stock Deep Analysis */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Executive Inventory & Margin Intelligence
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Runs deep reasoning across live valuation, shrinkage losses, and low-stock SKUs.
            </p>
          </div>
          <button
            type="button"
            disabled={aiLoading}
            onClick={handleGenerateAiInsights}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {aiLoading ? 'Analyzing Financial Data...' : 'Run Deep Margin Analysis'}
          </button>
        </div>

        {aiError && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {aiError}
          </div>
        )}

        {aiInsights && (
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-[#182132] border border-slate-200 dark:border-slate-800">
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
              {aiInsights}
            </pre>
          </div>
        )}
      </div>

      {/* Inventory Valuation Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Inventory Valuation Breakdown</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">SKU</th>
                <th className="py-3 px-4 font-medium">Product</th>
                <th className="py-3 px-4 font-medium text-right">Qty</th>
                <th className="py-3 px-4 font-medium text-right">Unit Cost</th>
                <th className="py-3 px-4 font-medium text-right">Total Cost Value</th>
                <th className="py-3 px-4 font-medium text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {products
                .filter((p) => !filterCat || p.categoryId === filterCat)
                .map((p) => (
                  <tr key={p.id} className="h-10 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="py-2 px-4 font-mono text-slate-600 dark:text-slate-300">{p.sku}</td>
                    <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-50">{p.name}</td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums">
                      {p.stockQuantity}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums">
                      {fmt(p.purchasePrice)}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold">
                      {fmt(p.purchasePrice * p.stockQuantity)}
                    </td>
                    <td className="py-2 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {p.marginPercent}%
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
