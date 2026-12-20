import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { apiUrl, readJsonOrThrow } from '../../../lib/api';
import {
  AdminPanelModuleItem,
  mergeAdminPanelModules,
} from '../../../shared/storeConfig';
import { AdminProfile } from '../../../types/catalog';

interface SuperAdminPanelViewProps {
  currentProfile: AdminProfile;
  panelModules: AdminPanelModuleItem[];
  staffData: { profiles: any[]; roles: any[]; permissions: any[] } | null;
  getToken: () => Promise<string | null>;
  onRefresh: () => Promise<void>;
}

const ROLE_NAMES = ['Super Admin', 'Admin', 'Staff'] as const;

export function SuperAdminPanelView({
  currentProfile,
  panelModules,
  staffData,
  getToken,
  onRefresh,
}: SuperAdminPanelViewProps) {
  const [modules, setModules] = useState<AdminPanelModuleItem[]>(() =>
    mergeAdminPanelModules(panelModules)
  );
  const [newModLabel, setNewModLabel] = useState('');
  const [newModTitle, setNewModTitle] = useState('');
  const [newModNotes, setNewModNotes] = useState('');
  const [newModLink, setNewModLink] = useState('');
  const [newModRoles, setNewModRoles] = useState<string[]>(['Super Admin', 'Admin']);

  // User management form state
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRoleId, setNewUserRoleId] = useState('');

  // Account edit modal/inline state
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserRoleId, setEditUserRoleId] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');
  const [editUserActive, setEditUserActive] = useState(true);

  const [resetConfirmChecked, setResetConfirmChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setModules(mergeAdminPanelModules(panelModules));
  }, [panelModules]);

  useEffect(() => {
    if (!newUserRoleId && staffData?.roles?.length) {
      const staffRole = staffData.roles.find((r: any) => r.name === 'Admin') || staffData.roles[0];
      setNewUserRoleId(staffRole.id);
    }
  }, [staffData, newUserRoleId]);

  const toggleModuleRole = (modId: string, roleName: string) => {
    setModules((prev) =>
      prev.map((m) => {
        if (m.id !== modId) return m;
        const has = m.rolesAllowed.includes(roleName);
        const nextRoles = has
          ? m.rolesAllowed.filter((r) => r !== roleName)
          : [...m.rolesAllowed, roleName];
        return {
          ...m,
          rolesAllowed: nextRoles.length > 0 ? nextRoles : ['Super Admin'],
        };
      })
    );
  };

  const moveModuleOrder = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= modules.length) return;
    const copy = [...modules];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setModules(copy.map((m, idx) => ({ ...m, sortOrder: idx + 1 })));
  };

  const handleCreateCustomModule = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    if (newModLabel.trim().length < 2) {
      setErr('Module sidebar label must be at least 2 characters.');
      return;
    }
    const slug = newModLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = `custom-${slug || 'panel'}-${Date.now().toString(36)}`;
    const next: AdminPanelModuleItem = {
      id,
      label: newModLabel.trim(),
      enabled: true,
      rolesAllowed: newModRoles.length > 0 ? newModRoles : ['Super Admin'],
      sortOrder: modules.length + 1,
      isCustom: true,
      customTitle: newModTitle.trim() || newModLabel.trim(),
      customNotes: newModNotes.trim(),
      customLink: newModLink.trim(),
    };
    setModules((prev) => [...prev, next]);
    setNewModLabel('');
    setNewModTitle('');
    setNewModNotes('');
    setNewModLink('');
    setMsg(`Custom panel module "${next.label}" added. Click Save Panel Layout to apply.`);
  };

  const handleRemoveModule = (id: string) => {
    setModules((prev) =>
      prev
        .filter((m) => m.id !== id)
        .map((m, idx) => ({ ...m, sortOrder: idx + 1 }))
    );
  };

  const handleSavePanelLayout = async () => {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch(apiUrl('/api/admin/super/panel-config'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ modules }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/super/panel-config');
      if (!res.ok) throw new Error(data.error || 'Failed to save panel control config.');
      await onRefresh();
      setMsg('Admin Panel sidebar modules and permissions updated.');
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch(apiUrl('/api/admin/super/users'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: newUserName.trim(),
          email: newUserEmail.trim(),
          password: newUserPassword,
          roleId: newUserRoleId,
          isActive: true,
        }),
      });
      const data = await readJsonOrThrow(res, '/api/admin/super/users');
      if (!res.ok) throw new Error(data.error || 'Failed to create account.');
      setNewUserName('');
      setNewUserEmail('');
      setNewUserPassword('');
      await onRefresh();
      setMsg('Account created. Google Sign-In will automatically sync if email matches Google.');
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const startEditUser = (prof: any) => {
    setEditingUserId(prof.id);
    setEditUserName(prof.fullName);
    setEditUserEmail(prof.email);
    setEditUserRoleId(prof.roleIds?.[0] || '');
    setEditUserPassword('');
    setEditUserActive(prof.isActive !== false);
  };

  const handleSaveUserChanges = async (userId: string) => {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch(apiUrl(`/api/admin/super/users/${userId}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: editUserName.trim(),
          email: editUserEmail.trim(),
          roleId: editUserRoleId,
          isActive: editUserActive,
          ...(editUserPassword.length >= 4 ? { password: editUserPassword } : {}),
        }),
      });
      const data = await readJsonOrThrow(res, `/api/admin/super/users/${userId}`);
      if (!res.ok) throw new Error(data.error || 'Failed to modify account.');
      setEditingUserId(null);
      await onRefresh();
      setMsg('Account updated successfully.');
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteUser = async (userId: string, email: string) => {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch(apiUrl(`/api/admin/super/users/${userId}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJsonOrThrow(res, `/api/admin/super/users/${userId}`);
      if (!res.ok) throw new Error(data.error || 'Failed to delete account.');
      await onRefresh();
      setMsg(`Removed account ${email}.`);
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetAllDataToZero = async () => {
    if (!resetConfirmChecked) {
      setErr('Check the confirmation box before clearing all operational data.');
      return;
    }
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch(apiUrl('/api/admin/super/reset-data'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await readJsonOrThrow(res, '/api/admin/super/reset-data');
      if (!res.ok) throw new Error(data.error || 'Failed to reset system data.');
      setResetConfirmChecked(false);
      await onRefresh();
      setMsg('All products, stock, orders, sales, customers, and expenses cleared back to 0.');
    } catch (error: any) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-slate-300">
            Super Admin Exclusive · Google Sync: rithysith.ream@gmail.com
          </div>
          <h2 className="text-lg font-bold mt-0.5">
            Master Panel Control (Create / Change / Modify / Remove)
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Signed in as {currentProfile.fullName} ({currentProfile.email}). Only Super Admin can
            view or modify sidebar structure, accounts, and system data reset.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSavePanelLayout}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-50 text-xs font-bold rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save Panel Layout'}
        </button>
      </div>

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

      {/* 1. Admin Sidebar Modules (Create / Rename / Reorder / Toggle / Remove) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Admin Sidebar Modules & Visibility
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Rename labels, enable/disable panels, control role visibility, or create custom
              operational modules.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSavePanelLayout}
            className="px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
          >
            Save Sidebar Changes
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Order</th>
                <th className="py-3 px-4 font-medium">Sidebar Label</th>
                <th className="py-3 px-4 font-medium">Type</th>
                <th className="py-3 px-4 font-medium text-center">Visible</th>
                <th className="py-3 px-4 font-medium">Allowed Roles</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {modules.map((mod, idx) => (
                <tr key={mod.id} className="h-12 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                  <td className="py-2 px-4 font-mono tabular-nums whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveModuleOrder(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${mod.label} up`}
                        className="p-1 border border-slate-200 dark:border-slate-800 rounded disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveModuleOrder(idx, 1)}
                        disabled={idx === modules.length - 1}
                        aria-label={`Move ${mod.label} down`}
                        className="p-1 border border-slate-200 dark:border-slate-800 rounded disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="py-2 px-4">
                    <input
                      value={mod.label}
                      onChange={(e) =>
                        setModules((prev) =>
                          prev.map((m) =>
                            m.id === mod.id ? { ...m, label: e.target.value } : m
                          )
                        )
                      }
                      aria-label={`Label for module ${mod.id}`}
                      className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md text-xs font-medium text-slate-900 dark:text-slate-50 bg-white dark:bg-[#111827] w-48"
                    />
                  </td>
                  <td className="py-2 px-4 font-mono text-slate-500 dark:text-slate-400">
                    {mod.isCustom ? 'Custom' : 'Built-in'}
                  </td>
                  <td className="py-2 px-4 text-center">
                    <input
                      type="checkbox"
                      checked={mod.enabled}
                      aria-label={`Enable module ${mod.label}`}
                      onChange={(e) =>
                        setModules((prev) =>
                          prev.map((m) =>
                            m.id === mod.id ? { ...m, enabled: e.target.checked } : m
                          )
                        )
                      }
                    />
                  </td>
                  <td className="py-2 px-4">
                    <div className="flex flex-wrap gap-3">
                      {ROLE_NAMES.map((r) => (
                        <label key={r} className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={mod.rolesAllowed.includes(r)}
                            disabled={r === 'Super Admin'}
                            onChange={() => toggleModuleRole(mod.id, r)}
                          />
                          <span>{r}</span>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td className="py-2 px-4 text-right">
                    {mod.isCustom ? (
                      <button
                        type="button"
                        onClick={() => handleRemoveModule(mod.id)}
                        aria-label={`Remove custom module ${mod.label}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-red-200 text-red-600 rounded-md hover:bg-red-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    ) : (
                      <span className="text-slate-400">Core</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Create Custom Module Form */}
        <form
          onSubmit={handleCreateCustomModule}
          className="p-5 bg-slate-50 dark:bg-[#182132] border-t border-slate-200 dark:border-slate-800 space-y-3"
        >
          <div className="text-xs font-bold text-slate-900 dark:text-slate-50">
            Create Custom Admin Sidebar Module
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              value={newModLabel}
              onChange={(e) => setNewModLabel(e.target.value)}
              placeholder="Sidebar Label (e.g. Supplier Portal)"
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            />
            <input
              value={newModTitle}
              onChange={(e) => setNewModTitle(e.target.value)}
              placeholder="Panel Heading (optional)"
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            />
            <input
              value={newModNotes}
              onChange={(e) => setNewModNotes(e.target.value)}
              placeholder="Instructions / Notes for team"
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            />
            <input
              value={newModLink}
              onChange={(e) => setNewModLink(e.target.value)}
              placeholder="External Link URL (optional)"
              className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs text-slate-700 dark:text-slate-200">
              <span>Allow Roles:</span>
              {ROLE_NAMES.map((r) => (
                <label key={r} className="inline-flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={newModRoles.includes(r)}
                    disabled={r === 'Super Admin'}
                    onChange={() =>
                      setNewModRoles((prev) =>
                        prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
                      )
                    }
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Module
            </button>
          </div>
        </form>
      </div>

      {/* 2. Staff & Admin Account Management (Create / Modify / Remove) */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
            Account Control & Google Email Sync
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create staff/admin accounts (Google email pre-provisioning or password credentials),
            modify roles or passwords, or remove access.
          </p>
        </div>

        <form
          onSubmit={handleCreateUser}
          className="p-5 bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Full Name</label>
            <input
              required
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="Sokha Dara"
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Email (Google or Local)
            </label>
            <input
              required
              type="email"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              placeholder="member@gmail.com"
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Password (optional)
            </label>
            <input
              type="password"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="Leave blank for Google-only"
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Role</label>
            <select
              value={newUserRoleId}
              onChange={(e) => setNewUserRoleId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#111827]"
            >
              {(staffData?.roles || []).map((r: any) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 text-xs font-semibold rounded-lg hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Create Account
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#182132] border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4 font-medium">Name</th>
                <th className="py-3 px-4 font-medium">Email</th>
                <th className="py-3 px-4 font-medium">Role</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {(staffData?.profiles || []).map((prof: any) => {
                const isOwner = prof.email.toLowerCase() === 'rithysith.ream@gmail.com';
                const isSelf = prof.id === currentProfile.id;
                const isEditing = editingUserId === prof.id;
                const roleName =
                  staffData?.roles?.find((r: any) => r.id === prof.roleIds?.[0])?.name || 'Staff';

                if (isEditing) {
                  return (
                    <tr key={prof.id} className="bg-slate-50 dark:bg-[#182132]">
                      <td className="py-2 px-4">
                        <input
                          value={editUserName}
                          onChange={(e) => setEditUserName(e.target.value)}
                          className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-[#111827] w-full"
                        />
                      </td>
                      <td className="py-2 px-4 space-y-1">
                        <input
                          value={editUserEmail}
                          disabled={isOwner}
                          onChange={(e) => setEditUserEmail(e.target.value)}
                          className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-[#111827] w-full font-mono"
                        />
                        <input
                          type="password"
                          value={editUserPassword}
                          onChange={(e) => setEditUserPassword(e.target.value)}
                          placeholder="New password (optional)"
                          className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-[#111827] w-full"
                        />
                      </td>
                      <td className="py-2 px-4">
                        <select
                          disabled={isOwner}
                          value={editUserRoleId}
                          onChange={(e) => setEditUserRoleId(e.target.value)}
                          className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-[#111827]"
                        >
                          {(staffData?.roles || []).map((r: any) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2 px-4">
                        <label className="inline-flex items-center gap-1">
                          <input
                            type="checkbox"
                            disabled={isOwner}
                            checked={editUserActive}
                            onChange={(e) => setEditUserActive(e.target.checked)}
                          />
                          <span>{editUserActive ? 'Active' : 'Suspended'}</span>
                        </label>
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => handleSaveUserChanges(prof.id)}
                          className="px-2.5 py-1 bg-slate-900 dark:bg-slate-50 text-white dark:text-slate-950 rounded"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingUserId(null)}
                          className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded bg-white dark:bg-[#111827]"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={prof.id} className="h-12 hover:bg-slate-50 dark:hover:bg-slate-800/60">
                    <td className="py-2 px-4 font-semibold text-slate-900 dark:text-slate-50">{prof.fullName}</td>
                    <td className="py-2 px-4 font-mono text-slate-600 dark:text-slate-300">{prof.email}</td>
                    <td className="py-2 px-4 font-medium text-slate-800 dark:text-slate-100">{roleName}</td>
                    <td className="py-2 px-4">
                      <span
                        className={
                          prof.isActive !== false ? 'text-emerald-700 font-medium' : 'text-red-600'
                        }
                      >
                        {prof.isActive !== false ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => startEditUser(prof)}
                        className="px-2.5 py-1 border border-slate-200 dark:border-slate-800 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                      >
                        Modify
                      </button>
                      {!isOwner && !isSelf && (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(prof.id, prof.email)}
                          className="px-2.5 py-1 border border-red-200 rounded text-red-600 hover:bg-red-50"
                        >
                          Remove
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

      {/* 3. Master Data Reset (Start at 0) */}
      <div className="bg-white dark:bg-[#111827] border border-red-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
              Clear All Operational Data (Start at 0)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Deletes all products, stock quantities, movements, sales, orders, customers, serial
              numbers, warranties, losses, expenses, and notifications while keeping store
              settings, categories, brands, currencies, and user accounts intact.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={resetConfirmChecked}
              onChange={(e) => setResetConfirmChecked(e.target.checked)}
            />
            <span>I understand this clears all catalog, stock, sales, and order records to 0</span>
          </label>
          <button
            type="button"
            disabled={!resetConfirmChecked || saving}
            onClick={handleResetAllDataToZero}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 disabled:opacity-40 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Clear All Data to 0
          </button>
        </div>
      </div>
    </div>
  );
}
