import { isStaffOrAdminProfile } from '../src/shared/storeConfig';
import { verifyFirebaseIdToken, verifySessionToken } from './crypto';
import { OWNER_SUPER_ADMIN_EMAIL, ensureD1Seeded, genId, nowIso } from './db';
import type { AuthenticatedProfile, D1Database, VerifiedFirebaseToken, WorkerEnv } from './types';

export { OWNER_SUPER_ADMIN_EMAIL };

export async function hydrateProfilePermissionsD1(
  db: D1Database,
  profileRow: Record<string, unknown>
): Promise<AuthenticatedProfile> {
  const profileId = String(profileRow.id);
  const email = String(profileRow.email || '').toLowerCase();

  let userRoleRes = await db
    .prepare(
      `SELECT r.id, r.name
       FROM user_roles ur
       INNER JOIN roles r ON r.id = ur.role_id
       WHERE ur.profile_id = ?`
    )
    .bind(profileId)
    .all<{ id: string; name: string }>();

  let assignedRoles = userRoleRes.results;

  if (email === OWNER_SUPER_ADMIN_EMAIL && !assignedRoles.some((r) => r.name === 'Super Admin')) {
    const superRole = await db
      .prepare('SELECT id, name FROM roles WHERE name = ? LIMIT 1')
      .bind('Super Admin')
      .first<{ id: string; name: string }>();
    if (superRole) {
      await db
        .prepare('INSERT OR IGNORE INTO user_roles (profile_id, role_id) VALUES (?, ?)')
        .bind(profileId, superRole.id)
        .run();
      assignedRoles = [...assignedRoles, superRole];
    }
  }

  if (assignedRoles.length === 0) {
    const custRole = await db
      .prepare('SELECT id, name FROM roles WHERE name = ? LIMIT 1')
      .bind('Customer')
      .first<{ id: string; name: string }>();
    if (custRole) {
      await db
        .prepare('INSERT OR IGNORE INTO user_roles (profile_id, role_id) VALUES (?, ?)')
        .bind(profileId, custRole.id)
        .run();
      assignedRoles = [custRole];
    }
  }

  const roleIds = assignedRoles.map((r) => r.id);
  const roleNames = Array.from(new Set(assignedRoles.map((r) => r.name)));
  const permKeys = new Set<string>();

  if (roleIds.length > 0) {
    const placeholders = roleIds.map(() => '?').join(', ');
    const permRes = await db
      .prepare(
        `SELECT DISTINCT p.key
         FROM role_permissions rp
         INNER JOIN permissions p ON p.id = rp.permission_id
         WHERE rp.role_id IN (${placeholders})`
      )
      .bind(...roleIds)
      .all<{ key: string }>();

    for (const row of permRes.results) {
      permKeys.add(row.key);
    }
  }

  if (roleNames.includes('Super Admin')) {
    const allPerms = await db.prepare('SELECT key FROM permissions').all<{ key: string }>();
    for (const row of allPerms.results) {
      permKeys.add(row.key);
    }
  }

  return {
    id: profileId,
    uid: String(profileRow.uid),
    email,
    fullName: String(profileRow.full_name || 'User'),
    avatarUrl: profileRow.avatar_url ? String(profileRow.avatar_url) : null,
    roles: roleNames,
    permissions: Array.from(permKeys),
  };
}

export async function getOrCreateFirebaseProfileD1(
  db: D1Database,
  decoded: VerifiedFirebaseToken
): Promise<Record<string, unknown>> {
  const email = (decoded.email || '').trim().toLowerCase();
  const displayName = decoded.name?.trim() || email.split('@')[0] || 'RX Gear User';
  const now = nowIso();

  const byUid = await db
    .prepare('SELECT * FROM profiles WHERE uid = ? LIMIT 1')
    .bind(decoded.uid)
    .first<Record<string, unknown>>();
  if (byUid) {
    if (!byUid.is_active) {
      throw new Error('This account has been disabled by the Super Admin.');
    }
    if (decoded.picture && decoded.picture !== byUid.avatar_url) {
      await db
        .prepare('UPDATE profiles SET avatar_url = ?, updated_at = ? WHERE id = ?')
        .bind(decoded.picture, now, String(byUid.id))
        .run();
      return { ...byUid, avatar_url: decoded.picture };
    }
    return byUid;
  }

  if (email) {
    const byEmail = await db
      .prepare('SELECT * FROM profiles WHERE lower(email) = ? LIMIT 1')
      .bind(email)
      .first<Record<string, unknown>>();
    if (byEmail) {
      if (!byEmail.is_active) {
        throw new Error('This account has been disabled by the Super Admin.');
      }
      // Link Firebase UID to pre-provisioned account (including rithysith.ream@gmail.com)
      const nextUid = String(byEmail.uid || '').startsWith('google-pending-') ||
        String(byEmail.uid || '').startsWith('provisioned-')
        ? decoded.uid
        : String(byEmail.uid);
      const nextAvatar = decoded.picture || (byEmail.avatar_url ? String(byEmail.avatar_url) : null);
      await db
        .prepare('UPDATE profiles SET uid = ?, avatar_url = ?, updated_at = ? WHERE id = ?')
        .bind(nextUid, nextAvatar, now, String(byEmail.id))
        .run();
      return { ...byEmail, uid: nextUid, avatar_url: nextAvatar };
    }
  }

  const newId = genId();
  await db
    .prepare(
      `INSERT INTO profiles (id, uid, email, full_name, avatar_url, password_hash, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, NULL, 1, ?, ?)`
    )
    .bind(newId, decoded.uid, email || `${decoded.uid}@users.local`, displayName, decoded.picture || null, now, now)
    .run();

  const roleName = email === OWNER_SUPER_ADMIN_EMAIL ? 'Super Admin' : 'Customer';
  const roleRow = await db
    .prepare('SELECT id FROM roles WHERE name = ? LIMIT 1')
    .bind(roleName)
    .first<{ id: string }>();
  if (roleRow) {
    await db
      .prepare('INSERT OR IGNORE INTO user_roles (profile_id, role_id) VALUES (?, ?)')
      .bind(newId, roleRow.id)
      .run();
  }

  const created = await db
    .prepare('SELECT * FROM profiles WHERE id = ? LIMIT 1')
    .bind(newId)
    .first<Record<string, unknown>>();
  if (!created) throw new Error('Unable to create user profile.');
  return created;
}

export async function authenticateRequest(
  request: Request,
  env: WorkerEnv,
  db: D1Database
): Promise<AuthenticatedProfile | null> {
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  await ensureD1Seeded(db);

  if (token.startsWith('cf.')) {
    const payload = await verifySessionToken(env, token);
    if (!payload) return null;
    const row = await db
      .prepare('SELECT * FROM profiles WHERE uid = ? LIMIT 1')
      .bind(payload.uid)
      .first<Record<string, unknown>>();
    if (!row || !row.is_active) return null;
    return hydrateProfilePermissionsD1(db, row);
  }

  const decoded = await verifyFirebaseIdToken(env, token);
  const profileRow = await getOrCreateFirebaseProfileD1(db, decoded);
  return hydrateProfilePermissionsD1(db, profileRow);
}

export function isStaffProfile(profile: AuthenticatedProfile): boolean {
  return isStaffOrAdminProfile(profile.roles, profile.permissions);
}

export function isSuperAdmin(profile: AuthenticatedProfile): boolean {
  return (
    profile.roles.includes('Super Admin') ||
    profile.email.toLowerCase() === OWNER_SUPER_ADMIN_EMAIL
  );
}

export function hasPermission(profile: AuthenticatedProfile, permissionKey: string): boolean {
  if (isSuperAdmin(profile)) return true;
  return profile.permissions.includes(permissionKey);
}
