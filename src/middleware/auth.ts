import { Request, Response, NextFunction } from 'express';
import { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyLocalSessionToken } from '../lib/local-auth.ts';
import { db } from '../db/index.ts';
import {
  permissions,
  profiles,
  rolePermissions,
  roles,
  userRoles,
} from '../db/schema.ts';
import { isStaffOrAdminProfile } from '../shared/storeConfig.ts';

export interface AuthenticatedProfile {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: AuthenticatedProfile;
}

export const OWNER_SUPER_ADMIN_EMAIL = 'rithysith.ream@gmail.com';

export async function hydrateProfilePermissions(
  profileRow: typeof profiles.$inferSelect
): Promise<AuthenticatedProfile> {
  const emailLower = profileRow.email.toLowerCase();

  let assignedRoles = await db
    .select({ roleId: roles.id, roleName: roles.name })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.profileId, profileRow.id));

  // Ensure designated owner Google account always holds Super Admin
  if (
    emailLower === OWNER_SUPER_ADMIN_EMAIL &&
    !assignedRoles.some((r) => r.roleName === 'Super Admin')
  ) {
    const [superRole] = await db
      .select()
      .from(roles)
      .where(eq(roles.name, 'Super Admin'));
    if (superRole) {
      await db.delete(userRoles).where(eq(userRoles.profileId, profileRow.id));
      await db
        .insert(userRoles)
        .values({ profileId: profileRow.id, roleId: superRole.id })
        .onConflictDoNothing();
      assignedRoles = [{ roleId: superRole.id, roleName: superRole.name }];
    }
  }

  if (assignedRoles.length === 0) {
    const targetRoleName =
      emailLower === OWNER_SUPER_ADMIN_EMAIL ? 'Super Admin' : 'Customer';

    const [roleRow] = await db
      .select()
      .from(roles)
      .where(eq(roles.name, targetRoleName));

    if (roleRow) {
      await db
        .insert(userRoles)
        .values({ profileId: profileRow.id, roleId: roleRow.id })
        .onConflictDoNothing();
      assignedRoles = [{ roleId: roleRow.id, roleName: roleRow.name }];
    }
  }

  const permSet = new Set<string>();
  for (const r of assignedRoles) {
    const perms = await db
      .select({ key: permissions.key })
      .from(rolePermissions)
      .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
      .where(eq(rolePermissions.roleId, r.roleId));
    for (const p of perms) {
      permSet.add(p.key);
    }
  }

  return {
    id: profileRow.id,
    uid: profileRow.uid,
    email: profileRow.email,
    fullName: profileRow.fullName,
    avatarUrl: profileRow.avatarUrl,
    roles: assignedRoles.map((r) => r.roleName),
    permissions: Array.from(permSet),
  };
}

export async function getOrCreateAdminProfile(
  decoded: DecodedIdToken
): Promise<AuthenticatedProfile> {
  const email = (decoded.email || '').toLowerCase();
  const fullName = decoded.name || email.split('@')[0] || 'Administrator';
  const avatarUrl = decoded.picture || null;

  // 1. Check by Firebase UID
  const [byUid] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.uid, decoded.uid));

  if (byUid) {
    const [updated] = await db
      .update(profiles)
      .set({
        email,
        fullName,
        avatarUrl,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, byUid.id))
      .returning();
    return hydrateProfilePermissions(updated);
  }

  // 2. Sync pre-provisioned Google account (e.g. rithysith.ream@gmail.com or Panel-created staff) by email
  if (email) {
    const matchingByEmail = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email));
    const preProvisioned =
      matchingByEmail.find((p) => !p.passwordHash) || matchingByEmail[0];

    if (preProvisioned) {
      const [synced] = await db
        .update(profiles)
        .set({
          uid: decoded.uid,
          fullName: decoded.name || preProvisioned.fullName,
          avatarUrl,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, preProvisioned.id))
        .returning();
      return hydrateProfilePermissions(synced);
    }
  }

  // 3. Otherwise create profile
  const [created] = await db
    .insert(profiles)
    .values({
      uid: decoded.uid,
      email,
      fullName,
      avatarUrl,
      isActive: true,
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: {
        email,
        fullName,
        avatarUrl,
        updatedAt: new Date(),
      },
    })
    .returning();

  return hydrateProfilePermissions(created);
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing Bearer token' });
  }

  const token = authHeader.split('Bearer ')[1];

  const localSession = verifyLocalSessionToken(token);
  if (localSession) {
    try {
      const [profileRow] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.uid, localSession.uid));

      if (!profileRow || !profileRow.isActive) {
        return res.status(401).json({ error: 'Unauthorized: Account disabled or missing' });
      }
      req.profile = await hydrateProfilePermissions(profileRow);
      return next();
    } catch (error) {
      console.error('Error hydrating local session profile:', error);
      return res.status(401).json({ error: 'Unauthorized: Invalid session' });
    }
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.profile = await getOrCreateAdminProfile(decoded);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired session token' });
  }
};

export const requirePermission = (permissionKey: string) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.profile) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (
      req.profile.roles.includes('Super Admin') ||
      req.profile.permissions.includes(permissionKey)
    ) {
      return next();
    }
    return res.status(403).json({
      error: `Forbidden: Missing required permission (${permissionKey})`,
    });
  };
};

export const requireStaff = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.profile) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (isStaffOrAdminProfile(req.profile.roles, req.profile.permissions)) {
    return next();
  }
  return res.status(403).json({
    error: 'Forbidden: Staff or Admin permission required to access Admin Portal',
  });
};

export const requireSuperAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.profile) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (req.profile.roles.includes('Super Admin')) {
    return next();
  }
  return res.status(403).json({
    error: 'Forbidden: Only Super Admin can access Panel Control',
  });
};
