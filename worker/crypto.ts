import firebaseConfig from '../firebase-applet-config.json';
import type { VerifiedFirebaseToken, WorkerEnv } from './types';

const PBKDF2_ITERATIONS = 100_000;
const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let jwksCache: { keys: JsonWebKey[]; expiresAt: number } | null = null;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? encoder.encode(input) : input;
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(input: string): Uint8Array<ArrayBuffer> {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function getSessionSecret(env: WorkerEnv): string {
  return (env.SESSION_SECRET || '').trim() || 'rx-gear-cf-session-fallback-set-SESSION_SECRET';
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(bits))}`;
}

export async function verifyPassword(password: string, storedHash: string | null | undefined): Promise<boolean> {
  if (!password || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'pbkdf2') return false;
  const [, saltHex, expectedHex] = parts;
  if (!saltHex || !expectedHex) return false;
  try {
    const salt = hexToBytes(saltHex);
    const expected = hexToBytes(expectedHex);
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt,
        iterations: PBKDF2_ITERATIONS,
        hash: 'SHA-256',
      },
      keyMaterial,
      256
    );
    return timingSafeEqual(new Uint8Array(bits), expected);
  } catch {
    return false;
  }
}

export interface SessionPayload {
  uid: string;
  email: string;
  exp: number;
}

export async function signSessionToken(
  env: WorkerEnv,
  input: { uid: string; email: string },
  ttlSeconds = 60 * 60 * 12
): Promise<string> {
  const payload: SessionPayload = {
    uid: input.uid,
    email: input.email.toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(getSessionSecret(env)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(encoded)));
  return `cf.${encoded}.${base64UrlEncode(sig)}`;
}

export async function verifySessionToken(
  env: WorkerEnv,
  token: string
): Promise<SessionPayload | null> {
  if (!token || !token.startsWith('cf.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sigB64] = parts;
  if (!encoded || !sigB64) return null;

  try {
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(getSessionSecret(env)),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    const expectedSig = new Uint8Array(
      await crypto.subtle.sign('HMAC', key, encoder.encode(encoded))
    );
    const providedSig = base64UrlDecode(sigB64);
    if (!timingSafeEqual(expectedSig, providedSig)) return null;

    const payload = JSON.parse(decoder.decode(base64UrlDecode(encoded))) as SessionPayload;
    if (!payload.uid || !payload.email || typeof payload.exp !== 'number') return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

async function getFirebasePublicKeys(): Promise<JsonWebKey[]> {
  if (jwksCache && jwksCache.expiresAt > Date.now()) {
    return jwksCache.keys;
  }
  const res = await fetch(FIREBASE_JWKS_URL);
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase public signing keys.');
  }
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 3600) : 1800;
  const json = (await res.json()) as { keys?: JsonWebKey[] };
  const keys = Array.isArray(json.keys) ? json.keys : [];
  jwksCache = { keys, expiresAt: Date.now() + maxAgeSec * 1000 };
  return keys;
}

export async function verifyFirebaseIdToken(
  env: WorkerEnv,
  token: string
): Promise<VerifiedFirebaseToken> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed Firebase ID token.');
  const [headerB64, payloadB64, sigB64] = parts;

  const header = JSON.parse(decoder.decode(base64UrlDecode(headerB64))) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase ID token header.');
  }

  const projectId = (env.FIREBASE_PROJECT_ID || firebaseConfig.projectId || '').trim();
  const payload = JSON.parse(decoder.decode(base64UrlDecode(payloadB64))) as Record<string, any>;
  const now = Math.floor(Date.now() / 1000);

  if (payload.aud !== projectId) throw new Error('Invalid token audience.');
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Invalid token issuer.');
  }
  if (typeof payload.exp !== 'number' || payload.exp < now) {
    throw new Error('Firebase ID token expired.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub) {
    throw new Error('Firebase ID token missing subject.');
  }

  const keys = await getFirebasePublicKeys();
  const jwk = keys.find((k: any) => k.kid === header.kid);
  if (!jwk) {
    jwksCache = null;
    const refreshed = await getFirebasePublicKeys();
    const retryJwk = refreshed.find((k: any) => k.kid === header.kid);
    if (!retryJwk) throw new Error('Matching Firebase signing key not found.');
    return verifyWithJwk(retryJwk, headerB64, payloadB64, sigB64, payload);
  }
  return verifyWithJwk(jwk, headerB64, payloadB64, sigB64, payload);
}

async function verifyWithJwk(
  jwk: JsonWebKey,
  headerB64: string,
  payloadB64: string,
  sigB64: string,
  payload: Record<string, any>
): Promise<VerifiedFirebaseToken> {
  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const ok = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    base64UrlDecode(sigB64),
    encoder.encode(`${headerB64}.${payloadB64}`)
  );
  if (!ok) throw new Error('Firebase ID token signature invalid.');
  return {
    uid: String(payload.sub),
    email: String(payload.email || '').toLowerCase(),
    name: payload.name ? String(payload.name) : undefined,
    picture: payload.picture ? String(payload.picture) : undefined,
  };
}
