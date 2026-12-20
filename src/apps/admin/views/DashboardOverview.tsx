import { usePreferences } from '../../../contexts/PreferencesContext';
import { CurrencyCode, formatCurrencyValue } from '../../../shared/commerce';

interface DashboardOverviewProps {
  data: any;
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  onNavigateSection: (section: string) => void;
}

export function DashboardOverview({
  data,
  currency,
  exchangeRate,
  khrRounding,
  onNavigateSection,
}: DashboardOverviewProps) {
  const { t } = usePreferences();

  if (!data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-24 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  const kpis = data.kpis;
  const fmt = (val: number) =>
    formatCurrencyValue(val, currency, exchangeRate, khrRounding);

  const metricCards = [
    { label: t('dash.totalProducts'), value: kpis.totalProducts.toLocaleString() },
    { label: t('dash.totalStockUnits'), value: kpis.totalStockQuantity.toLocaleString() },
    { label: t('dash.inventoryCost'), value: fmt(kpis.totalPurchaseValue) },
    { label: t('dash.estSelling'), value: fmt(kpis.estimatedSellingValue) },
    { label: t('dash.totalSalesOrders'), value: kpis.totalSalesCount.toLocaleString() },
    { label: t('dash.totalRevenue'), value: fmt(kpis.totalRevenue) },
    { label: t('dash.estGrossProfit'), value: fmt(kpis.estimatedGrossProfit) },
    { label: t('dash.lostInventory'), value: fmt(kpis.totalLostValue) },
  ];

  const stockCats: Array<{ category: string; value: number; units: number }> =
    data.charts?.inventoryByCategory || [];
  const maxCatVal = Math.max(1, ...stockCats.map((c) => c.value));

  return (
    <div className="space-y-6">
      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metricCards.map((card) => (
          <div
            key={card.label}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5"
          >
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</div>
            <div className="text-2xl font-bold text-slate-900 dark:text-slate-50 font-mono tabular-nums">
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Alert & Queue Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigateSection('inventory')}
          className="text-left bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
        >
          <div className="text-xs font-medium text-amber-700 dark:text-amber-400">{t('dash.lowStock')}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
            {kpis.lowStockCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('dash.lowStockHint')}</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('inventory')}
          className="text-left bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
        >
          <div className="text-xs font-medium text-red-700 dark:text-rose-400">{t('dash.outOfStock')}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
            {kpis.outOfStockCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('dash.outOfStockHint')}</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('orders')}
          className="text-left bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 hover:border-slate-400 dark:hover:border-slate-600 transition-colors"
        >
          <div className="text-xs font-medium text-blue-700 dark:text-blue-400">{t('dash.pendingOrders')}</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50 mt-1">
            {kpis.pendingOrdersCount}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t('dash.pendingOrdersHint')}</div>
        </button>
      </div>

      {/* Charts & Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inventory Valuation by Category Chart */}
        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              {t('dash.valuationChart')}
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
              {t('dash.topCategories')}
            </span>
          </div>

          <div className="space-y-3 pt-2">
            {stockCats.length === 0 ? (
              <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                {t('dash.noInventoryData')}
              </div>
            ) : (
              stockCats.map((cat) => {
                const pct = Math.max(4, Math.round((cat.value / maxCatVal) * 100));
                return (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cat.category} ({cat.units} {t('dash.units')})
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {fmt(cat.value)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-900 dark:bg-slate-100 rounded-sm"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Low Stock & Out of Stock Table */}
        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              {t('dash.restockWatchlist')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigateSection('inventory')}
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
            >
              {t('dash.manageStock')}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <th className="py-2 font-medium">{t('dash.colSku')}</th>
                  <th className="py-2 font-medium">{t('dash.colProduct')}</th>
                  <th className="py-2 font-medium text-right">{t('dash.colStock')}</th>
                  <th className="py-2 font-medium text-right">{t('dash.colMin')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {[...(data.outOfStockProducts || []), ...(data.lowStockProducts || [])]
                  .slice(0, 6)
                  .map((item: any) => (
                    <tr key={item.id} className="h-10 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-2 font-mono text-slate-600 dark:text-slate-400 pr-3">{item.sku}</td>
                      <td className="py-2 font-medium text-slate-900 dark:text-slate-100 pr-3 truncate max-w-[200px]">
                        {item.name}
                      </td>
                      <td
                        className={`py-2 text-right font-mono tabular-nums font-semibold ${
                          item.stockQuantity === 0
                            ? 'text-red-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {item.stockQuantity}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {item.minStockLevel}
                      </td>
                    </tr>
                  ))}
                {data.outOfStockProducts?.length === 0 &&
                  data.lowStockProducts?.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        {t('dash.allAboveThreshold')}
                      </td>
                    </tr>
                  )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
            {t('dash.recentMovements')}
          </h2>
          <button
            type="button"
            onClick={() => onNavigateSection('stock-movements')}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
          >
            {t('dash.viewFullLedger')}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 font-medium">{t('dash.colTimestamp')}</th>
                <th className="py-2.5 font-medium">{t('dash.colType')}</th>
                <th className="py-2.5 font-medium">{t('dash.colProduct')}</th>
                <th className="py-2.5 font-medium text-right">{t('dash.colPrev')}</th>
                <th className="py-2.5 font-medium text-right">{t('dash.colDelta')}</th>
                <th className="py-2.5 font-medium text-right">{t('dash.colNew')}</th>
                <th className="py-2.5 font-medium pl-4">{t('dash.colStaff')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {(data.recentMovements || []).slice(0, 8).map((m: any) => (
                <tr key={m.id} className="h-10 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="py-2 font-mono text-slate-500 dark:text-slate-400 pr-3 whitespace-nowrap">
                    {new Date(m.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2 font-mono font-semibold text-slate-800 dark:text-slate-200 pr-3">
                    {m.movementType}
                  </td>
                  <td className="py-2 font-medium text-slate-900 dark:text-slate-100 pr-3">{m.productName}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {m.previousQty}
                  </td>
                  <td
                    className={`py-2 text-right font-mono tabular-nums font-semibold ${
                      m.movementQty > 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-rose-400'
                    }`}
                  >
                    {m.movementQty > 0 ? `+${m.movementQty}` : m.movementQty}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50">
                    {m.newQty}
                  </td>
                  <td className="py-2 pl-4 text-slate-600 dark:text-slate-300">{m.adminName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
