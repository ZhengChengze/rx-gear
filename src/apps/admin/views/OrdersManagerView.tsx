import { useState } from 'react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import { CurrencyCode, formatCurrencyValue, OrderStatus } from '../../../shared/commerce';
import { OrderRecord } from '../../../types/catalog';

interface OrdersManagerViewProps {
  orders: OrderRecord[];
  currency: CurrencyCode;
  exchangeRate: number;
  khrRounding: number;
  canManageOrders: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

export function OrdersManagerView({
  orders,
  currency,
  exchangeRate,
  khrRounding,
  canManageOrders,
  getToken,
  onRefresh,
}: OrdersManagerViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTransition = async (
    orderId: string,
    targetStatus: 'Confirmed' | 'Processing' | 'Completed' | 'Cancelled'
  ) => {
    setBusyId(orderId);
    setErrorMsg(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const path = `/api/admin/orders/${orderId}/status`;
      const res = await fetch(apiUrl(path), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: targetStatus }),
      });
      const data = await readJsonOrThrow(res, path);
      if (!res.ok) throw new Error(data.error || 'Failed to update order status.');
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const filtered =
    statusFilter === 'All' ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg overflow-x-auto">
          {(['All', 'Pending', 'Confirmed', 'Processing', 'Completed', 'Cancelled'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            )
          )}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Stock is deducted atomically when Confirmed and restored if Cancelled post-confirmation.
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No orders in {statusFilter} status.
          </div>
        ) : (
          filtered.map((order) => (
            <div
              key={order.id}
              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-slate-900 dark:text-slate-50">
                      {order.orderNumber}
                    </span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Status: {order.status}
                    </span>
                    {order.stockDeducted && (
                      <span className="text-xs font-mono text-emerald-700">
                        · Stock Deducted
                      </span>
                    )}
                    {order.stockRestored && (
                      <span className="text-xs font-mono text-amber-700">
                        · Stock Restored
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {order.customerName} · {order.customerPhone}
                    {order.telegramUsername ? ` · @${order.telegramUsername.replace(/^@/, '')}` : ''}
                    {order.deliveryAddress ? ` · ${order.deliveryAddress}` : ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                    {formatCurrencyValue(
                      order.totalAmount,
                      currency,
                      exchangeRate,
                      khrRounding
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {new Date(order.createdAt).toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                {order.items.map((item) => (
                  <div key={item.id} className="flex justify-between text-slate-700 dark:text-slate-200">
                    <span>
                      <span className="font-mono font-semibold">{item.quantity}x</span>{' '}
                      {item.productName}{' '}
                      <span className="font-mono text-slate-400">({item.sku})</span>
                    </span>
                    <span className="font-mono tabular-nums">
                      ${Number(item.lineTotal).toFixed(2)}
                    </span>
                  </div>
                ))}
                {order.orderNotes && (
                  <div className="pt-1 text-slate-500 dark:text-slate-400 italic">Note: {order.orderNotes}</div>
                )}
              </div>

              {canManageOrders &&
                order.status !== 'Completed' &&
                order.status !== 'Cancelled' && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {order.status === 'Pending' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleTransition(order.id, 'Confirmed')}
                        className="px-3.5 py-1.5 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50"
                      >
                        Confirm Order (Deduct Stock)
                      </button>
                    )}
                    {order.status === 'Confirmed' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleTransition(order.id, 'Processing')}
                        className="px-3.5 py-1.5 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200"
                      >
                        Mark Processing
                      </button>
                    )}
                    {(order.status === 'Confirmed' || order.status === 'Processing') && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleTransition(order.id, 'Completed')}
                        className="px-3.5 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800"
                      >
                        Complete Order
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleTransition(order.id, 'Cancelled')}
                      className="px-3.5 py-1.5 border border-red-300 text-red-700 text-xs font-semibold rounded-lg hover:bg-red-50"
                    >
                      {order.status === 'Pending' ? 'Reject / Cancel' : 'Cancel & Restore Stock'}
                    </button>
                  </div>
                )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
