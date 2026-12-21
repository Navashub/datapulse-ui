import type { DocumentInfo, IngestJob, QueryRequest, QueryResponse } from './types';

/**
 * API base URL, in order of precedence:
 *   1. ?api=http://localhost:8000 in the page URL (handy for one-off testing)
 *   2. VITE_API_URL at build time (.env.local for development)
 *   3. the production API
 */
export function resolveApiBase(search = typeof location !== 'undefined' ? location.search : ''): string {
  const fromQuery = new URLSearchParams(search).get('api');
  const base = fromQuery || import.meta.env.VITE_API_URL || 'https://datapulse-ai.fastapicloud.dev';
  return base.replace(/\/+$/, '');
}

export const API_BASE = resolveApiBase();
const API = `${API_BASE}/api/v1`;

/** An error with a message that is safe and useful to show to people. */
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number | null = null,
    public readonly kind: 'http' | 'network' | 'timeout' = 'http',
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function readDetail(res: Response): Promise<string> {
  try {
    const data = await res.json();
    if (typeof data?.detail === 'string') return data.detail;
    if (Array.isArray(data?.detail)) return data.detail.map((d: { msg: string }) => d.msg).join('; ');
  } catch {
    /* body was not JSON */
  }
  return `Request failed (HTTP ${res.status}).`;
}

async function request<T>(path: string, init: RequestInit = {}, timeoutMs = 60_000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { ...init, signal: controller.signal });
  } catch (err) {
    if ((err as Error).name === 'AbortError') {
      throw new ApiError('The server took too long to respond.', null, 'timeout');
    }
    throw new ApiError('Could not reach the server. Check your connection and try again.', null, 'network');
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new ApiError(await readDetail(res), res.status);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ status: string }>('/health', {}, 60_000),

  listDocuments: () =>
    request<{ total: number; documents: DocumentInfo[] }>('/documents').then((r) => r.documents),

  deleteDocument: (id: string) => request<void>(`/documents/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<IngestJob>('/ingest', { method: 'POST', body: form }, 120_000);
  },

  job: (jobId: string) => request<IngestJob>(`/ingest/${encodeURIComponent(jobId)}`, {}, 30_000),

  query: (body: QueryRequest) =>
    request<QueryResponse>(
      '/query',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      120_000,
    ),
};
