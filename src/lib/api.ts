const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_API_BASE ? `${RAW_API_BASE}${normalized}` : normalized;
}

export async function readJsonSafe<T = any>(res: Response): Promise<T | null> {
  const text = await res.text();
  if (!text) return null;
  const contentType = res.headers.get('content-type') || '';
  const trimmed = text.trim();
  const looksLikeJson =
    contentType.includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');
  if (!looksLikeJson) {
    return null;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function nonJsonApiError(path: string, status?: number): string {
  const suffix = status ? ` (HTTP ${status})` : '';
  return `Server returned non-JSON data from ${path}${suffix}. Ensure the Node backend is running and /api/* is proxied (or set VITE_API_BASE_URL).`;
}

export async function readJsonOrThrow<T = any>(res: Response, path: string): Promise<T> {
  const data = await readJsonSafe<T>(res);
  if (data === null) {
    throw new Error(nonJsonApiError(path, res.status));
  }
  return data;
}

