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
  if (!data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  const kpis = data.kpis;
  const fmt = (val: number) =>
    formatCurrencyValue(val, currency, exchangeRate, khrRounding);

  const metricCards = [
    { label: 'Total Products', value: kpis.totalProducts.toLocaleString(), mono: true },
    { label: 'Total Stock Units', value: kpis.totalStockQuantity.toLocaleString(), mono: true },
    { label: 'Inventory Cost Value', value: fmt(kpis.totalPurchaseValue), mono: true },
    { label: 'Est. Selling Value', value: fmt(kpis.estimatedSellingValue), mono: true },
    { label: 'Total Sales & Orders', value: kpis.totalSalesCount.toLocaleString(), mono: true },
    { label: 'Total Revenue', value: fmt(kpis.totalRevenue), mono: true },
    { label: 'Est. Gross Profit', value: fmt(kpis.estimatedGrossProfit), mono: true },
    { label: 'Lost Inventory Value', value: fmt(kpis.totalLostValue), mono: true },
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
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5"
          >
            <div className="text-xs font-medium text-slate-500">{card.label}</div>
            <div className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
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
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-400 transition-colors"
        >
          <div className="text-xs font-medium text-amber-700">Low-Stock Products</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {kpis.lowStockCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">At or below minimum stock threshold</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('inventory')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-400 transition-colors"
        >
          <div className="text-xs font-medium text-red-700">Out-of-Stock Products</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {kpis.outOfStockCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Zero units across showroom & warehouse</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateSection('orders')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-400 transition-colors"
        >
          <div className="text-xs font-medium text-blue-700">Pending Storefront Orders</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {kpis.pendingOrdersCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">Awaiting admin stock confirmation</div>
        </button>
      </div>

      {/* Charts & Watchlist */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Inventory Valuation by Category Chart */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Inventory Cost Valuation by Category
            </h2>
            <span className="text-xs font-mono text-slate-500">Top Categories</span>
          </div>

          <div className="space-y-3 pt-2">
            {stockCats.length === 0 ? (
              <div className="text-sm text-slate-500 py-8 text-center">No inventory data</div>
            ) : (
              stockCats.map((cat) => {
                const pct = Math.max(4, Math.round((cat.value / maxCatVal) * 100));
                return (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        {cat.category} ({cat.units} units)
                      </span>
                      <span className="font-mono tabular-nums text-slate-700">
                        {fmt(cat.value)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-slate-900 rounded-sm"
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
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Restock Watchlist</h2>
            <button
              type="button"
              onClick={() => onNavigateSection('inventory')}
              className="text-xs font-semibold text-slate-700 hover:text-slate-900"
            >
              Manage Stock →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 font-medium">SKU</th>
                  <th className="py-2 font-medium">Product</th>
                  <th className="py-2 font-medium text-right">Stock</th>
                  <th className="py-2 font-medium text-right">Min</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {[...(data.outOfStockProducts || []), ...(data.lowStockProducts || [])]
                  .slice(0, 6)
                  .map((item: any) => (
                    <tr key={item.id} className="h-10 hover:bg-slate-50">
                      <td className="py-2 font-mono text-slate-600 pr-3">{item.sku}</td>
                      <td className="py-2 font-medium text-slate-900 pr-3 truncate max-w-[200px]">
                        {item.name}
                      </td>
                      <td
                        className={`py-2 text-right font-mono tabular-nums font-semibold ${
                          item.stockQuantity === 0 ? 'text-red-600' : 'text-amber-700'
                        }`}
                      >
                        {item.stockQuantity}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-slate-500">
                        {item.minStockLevel}
                      </td>
                    </tr>
                  ))}
                {data.outOfStockProducts?.length === 0 &&
                  data.lowStockProducts?.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-500">
                        All products are above minimum stock thresholds.
                      </td>
                    </tr>
                  )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Recent Stock Movements</h2>
          <button
            type="button"
            onClick={() => onNavigateSection('stock-movements')}
            className="text-xs font-semibold text-slate-700 hover:text-slate-900"
          >
            View Full Ledger →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2.5 font-medium">Timestamp</th>
                <th className="py-2.5 font-medium">Type</th>
                <th className="py-2.5 font-medium">Product</th>
                <th className="py-2.5 font-medium text-right">Prev</th>
                <th className="py-2.5 font-medium text-right">Delta</th>
                <th className="py-2.5 font-medium text-right">New</th>
                <th className="py-2.5 font-medium pl-4">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {(data.recentMovements || []).slice(0, 8).map((m: any) => (
                <tr key={m.id} className="h-10 hover:bg-slate-50">
                  <td className="py-2 font-mono text-slate-500 pr-3 whitespace-nowrap">
                    {new Date(m.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2 font-mono font-semibold text-slate-800 pr-3">
                    {m.movementType}
                  </td>
                  <td className="py-2 font-medium text-slate-900 pr-3">{m.productName}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-slate-500">
                    {m.previousQty}
                  </td>
                  <td
                    className={`py-2 text-right font-mono tabular-nums font-semibold ${
                      m.movementQty > 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {m.movementQty > 0 ? `+${m.movementQty}` : m.movementQty}
                  </td>
                  <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-900">
                    {m.newQty}
                  </td>
                  <td className="py-2 pl-4 text-slate-600">{m.adminName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
