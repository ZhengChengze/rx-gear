import React, { useState } from 'react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import { CurrencyCode } from '../../../shared/commerce';
import { StoreSettingsData } from '../../../types/catalog';

interface CurrencyStaffSettingsViewProps {
  mode: 'currency' | 'staff' | 'settings';
  settings: StoreSettingsData;
  exchangeRate: number;
  rateHistory: any[];
  staffData: { profiles: any[]; roles: any[]; permissions: any[] } | null;
  auditLogs: any[];
  canManageCurrency: boolean;
  canManageUsers: boolean;
  canManageSettings: boolean;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

export function CurrencyStaffSettingsView({
  mode,
  settings,
  exchangeRate,
  rateHistory,
  staffData,
  auditLogs,
  canManageCurrency,
  canManageUsers,
  canManageSettings,
  getToken,
  onRefresh,
}: CurrencyStaffSettingsViewProps) {
  const [rateInput, setRateInput] = useState(String(exchangeRate));
  const [khrRounding, setKhrRounding] = useState(String(settings.khrRounding || 100));
  const [primaryCurrency, setPrimaryCurrency] = useState<CurrencyCode>(
    settings.primaryCurrency
  );
  const [storefrontCurrency, setStorefrontCurrency] = useState<CurrencyCode>(
    settings.storefrontCurrency
  );
  const [rateNotes, setRateNotes] = useState('');

  // Store settings form
  const [storeName, setStoreName] = useState(settings.storeName);
  const [tagline, setTagline] = useState(settings.tagline || '');
  const [contactPhone, setContactPhone] = useState(settings.contactPhone);
  const [telegramUsername, setTelegramUsername] = useState(settings.telegramUsername);
  const [storeAddress, setStoreAddress] = useState(settings.storeAddress || '');
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter || '');

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handleSaveCurrency = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/currency/rate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rate: Number(rateInput),
          khrRounding: Number(khrRounding),
          primaryCurrency,
          storefrontCurrency,
          notes: rateNotes || 'Manual exchange rate update',
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/currency/rate');
      if (!res.ok) throw new Error(data.error);
      setMsg('Exchange rate and storefront currency configuration saved.');
      setRateNotes('');
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const res = await fetch(apiUrl('/api/admin/settings'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          storeName,
          tagline,
          contactPhone,
          telegramUsername,
          storeAddress,
          receiptFooter,
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/settings');
      if (!res.ok) throw new Error(data.error);
      setMsg('Store settings saved.');
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAssignRole = async (profileId: string, roleId: string) => {
    setErr(null);
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(apiUrl('/api/admin/staff/role'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ profileId, roleId }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/staff/role');
      if (!res.ok) throw new Error(data.error);
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    }
  };

  const handleToggleRolePermission = async (
    roleId: string,
    currentPermIds: string[],
    permId: string
  ) => {
    setErr(null);
    const nextIds = currentPermIds.includes(permId)
      ? currentPermIds.filter((id) => id !== permId)
      : [...currentPermIds, permId];
    try {
      const token = await getToken();
      if (!token) return;
      const res = await fetch(apiUrl('/api/admin/staff/permissions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ roleId, permissionIds: nextIds }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/staff/permissions');
      if (!res.ok) throw new Error(data.error);
      await onRefresh();
    } catch (error: any) {
      setErr(error.message);
    }
  };

  if (mode === 'currency') {
    return (
      <div className="space-y-6">
        {msg && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {msg}
          </div>
        )}
        {err && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {err}
          </div>
        )}

        <form
          onSubmit={handleSaveCurrency}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                USD & KHR Exchange Rate Configuration
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Updating the rate applies immediately to live pricing without altering historical
                sales or orders.
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500 dark:text-slate-400">Current Rate</div>
              <div className="text-lg font-bold font-mono text-slate-900 dark:text-slate-50">
                1 USD = {exchangeRate.toLocaleString()} KHR
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                1 USD equals (KHR)
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                disabled={!canManageCurrency}
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                KHR Price Rounding
              </label>
              <select
                disabled={!canManageCurrency}
                value={khrRounding}
                onChange={(e) => setKhrRounding(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              >
                <option value="1">Exact (1 ៛)</option>
                <option value="100">Nearest 100 ៛</option>
                <option value="500">Nearest 500 ៛</option>
                <option value="1000">Nearest 1,000 ៛</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                Admin Primary Currency
              </label>
              <select
                disabled={!canManageCurrency}
                value={primaryCurrency}
                onChange={(e) => setPrimaryCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              >
                <option value="USD">USD ($)</option>
                <option value="KHR">KHR (៛)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                Default Storefront Currency
              </label>
              <select
                disabled={!canManageCurrency}
                value={storefrontCurrency}
                onChange={(e) => setStorefrontCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
              >
                <option value="USD">USD ($)</option>
                <option value="KHR">KHR (៛)</option>
              </select>
            </div>
          </div>

          <div className="flex gap-3">
            <input
              disabled={!canManageCurrency}
              value={rateNotes}
              onChange={(e) => setRateNotes(e.target.value)}
              placeholder="Rate update note (e.g. NBC daily reference)"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
            {canManageCurrency && (
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200"
              >
                {saving ? 'Updating...' : 'Update Exchange Rate'}
              </button>
            )}
          </div>
        </form>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">Historical Exchange Rates</h3>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Effective From</th>
                <th className="py-3 px-4 font-medium">Pair</th>
                <th className="py-3 px-4 font-medium text-right">Rate</th>
                <th className="py-3 px-4 font-medium">Updated By</th>
                <th className="py-3 px-4 font-medium">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rateHistory.map((r) => (
                <tr key={r.id} className="h-10">
                  <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {new Date(r.effectiveFrom).toLocaleString()}
                  </td>
                  <td className="py-2 px-4 font-mono">
                    {r.baseCurrency} / {r.targetCurrency}
                  </td>
                  <td className="py-2 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50">
                    {Number(r.rate).toLocaleString()}
                  </td>
                  <td className="py-2 px-4 text-slate-700 dark:text-slate-200">{r.updatedByName}</td>
                  <td className="py-2 px-4 text-slate-500 dark:text-slate-400">{r.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === 'staff') {
    return (
      <div className="space-y-6">
        {err && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {err}
          </div>
        )}

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Staff Accounts & Roles</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Accounts are provisioned automatically on verified Google Sign-In and governed by
              PostgreSQL RBAC roles.
            </p>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Staff Member</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Assigned Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(staffData?.profiles || []).map((prof) => (
                <tr key={prof.id} className="h-12">
                  <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-50">{prof.fullName}</td>
                  <td className="py-2 px-4 font-mono text-slate-600 dark:text-slate-300">{prof.email}</td>
                  <td className="py-2 px-4">
                    <select
                      disabled={!canManageUsers}
                      value={prof.roleIds?.[0] || ''}
                      onChange={(e) => handleAssignRole(prof.id, e.target.value)}
                      className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827] text-xs"
                    >
                      {(staffData?.roles || []).map((r: any) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Role Permission Matrix</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4 font-medium">Permission</th>
                  {(staffData?.roles || []).map((r: any) => (
                    <th key={r.id} className="py-3 px-4 font-medium text-center">
                      {r.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(staffData?.permissions || []).map((perm: any) => (
                  <tr key={perm.id} className="h-11">
                    <td className="py-2 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-50">{perm.label}</div>
                      <div className="text-slate-500 dark:text-slate-400">{perm.description}</div>
                    </td>
                    {(staffData?.roles || []).map((role: any) => {
                      const checked = role.permissionIds.includes(perm.id);
                      const isSuper = role.name === 'Super Admin';
                      return (
                        <td key={role.id} className="py-2 px-4 text-center">
                          <input
                            type="checkbox"
                            disabled={!canManageUsers || isSuper}
                            checked={isSuper ? true : checked}
                            onChange={() =>
                              handleToggleRolePermission(role.id, role.permissionIds, perm.id)
                            }
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {err}
        </div>
      )}

      <form
        onSubmit={handleSaveSettings}
        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">Storefront & Receipt Settings</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Store Name</label>
            <input
              disabled={!canManageSettings}
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Contact Phone</label>
            <input
              disabled={!canManageSettings}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Telegram Username
            </label>
            <input
              disabled={!canManageSettings}
              value={telegramUsername}
              onChange={(e) => setTelegramUsername(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Store Address</label>
            <input
              disabled={!canManageSettings}
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Storefront Tagline
            </label>
            <input
              disabled={!canManageSettings}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Receipt Footer
            </label>
            <input
              disabled={!canManageSettings}
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>
        </div>
        {canManageSettings && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        )}
      </form>

      {/* Audit Logs */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">System Security & Audit Logs</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Timestamp</th>
                <th className="py-2.5 px-4 font-medium">Actor</th>
                <th className="py-2.5 px-4 font-medium">Action</th>
                <th className="py-2.5 px-4 font-medium">Entity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {auditLogs.map((log) => (
                <tr key={log.id} className="h-10">
                  <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-50">{log.actorName}</td>
                  <td className="py-2 px-4 font-mono text-slate-800 dark:text-slate-100">{log.action}</td>
                  <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">{log.entityType}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
