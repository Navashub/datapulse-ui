import type {
  Analytics,
  DocumentInfo,
  IngestJob,
  QueryHistoryList,
  QueryRequest,
  QueryResponse,
  SourceChunk,
} from './types';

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

const CLIENT_ID_KEY = 'datapulse.clientId';

/**
 * A random id for this browser, created once and kept in localStorage.
 * There are no accounts yet, so it is what makes the library and history
 * yours: the API only returns documents and questions sent with the same id.
 * It works like a password, so never show it or put it in a URL.
 */
export function clientId(): string {
  try {
    let id = localStorage.getItem(CLIENT_ID_KEY);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    // Storage blocked (private mode etc.): the library lasts until the page is closed
    return (fallbackId ??= crypto.randomUUID());
  }
}
let fallbackId: string | undefined;

const withClient = (headers: Record<string, string> = {}) => ({ ...headers, 'X-Client-Id': clientId() });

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
    res = await fetch(`${API}${path}`, {
      ...init,
      headers: withClient(init.headers as Record<string, string>),
      signal: controller.signal,
    });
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

  history: (limit = 30, offset = 0) =>
    request<QueryHistoryList>(`/queries?limit=${limit}&offset=${offset}`),

  clearHistory: () => request<void>('/queries', { method: 'DELETE' }),

  analytics: () => request<Analytics>('/analytics', {}, 60_000),
};

/** Events sent by POST /query/stream (see app/core/rag_pipeline.py). */
type StreamEvent =
  | { done: false; sources: SourceChunk[]; reranking_applied?: boolean }
  | { done: false; token: string }
  | { done: true; error: string }
  | {
      done: true;
      query_id: string;
      answer: string;
      chunks_retrieved: number;
      response_time_seconds: number;
      model_used: string;
      reranking_applied?: boolean;
    };

export interface StreamHandlers {
  onSources?: (sources: SourceChunk[], reranked: boolean) => void;
  onToken?: (token: string, answerSoFar: string) => void;
  signal?: AbortSignal;
}

/** Split a Server-Sent Events buffer into complete events and the unfinished rest. */
export function parseSse(buffer: string): { events: StreamEvent[]; rest: string } {
  const blocks = buffer.replace(/\r\n/g, '\n').split('\n\n');
  const rest = blocks.pop() ?? '';
  const events: StreamEvent[] = [];
  for (const block of blocks) {
    const data = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).replace(/^ /, ''))
      .join('\n');
    if (data) events.push(JSON.parse(data) as StreamEvent);
  }
  return { events, rest };
}

/**
 * Ask a question and receive the answer token by token.
 *
 * Uses fetch rather than EventSource because EventSource can only send GET
 * requests. Resolves with the full QueryResponse once the final event
 * arrives; rejects with an ApiError (an aborted request rejects with an
 * AbortError so callers can tell "stopped" apart from "failed").
 */
export async function queryStream(
  body: QueryRequest,
  { onSources, onToken, signal }: StreamHandlers = {},
  idleTimeoutMs = 90_000,
): Promise<QueryResponse> {
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  // A timeout on silence, not on the whole answer: a long answer is fine as
  // long as tokens keep arriving.
  const resetTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, idleTimeoutMs);
  };
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  resetTimer();

  try {
    let res: Response;
    try {
      res = await fetch(`${API}/query/stream`, {
        method: 'POST',
        headers: withClient({ 'Content-Type': 'application/json', Accept: 'text/event-stream' }),
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch (err) {
      throw toStreamError(err, timedOut, signal);
    }
    if (!res.ok) throw new ApiError(await readDetail(res), res.status);
    if (!res.body) throw new ApiError('Streaming is not supported in this browser.', null, 'network');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let answer = '';
    let sources: SourceChunk[] = [];
    let reranked = false;

    for (;;) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (err) {
        throw toStreamError(err, timedOut, signal);
      }
      if (chunk.done) break;
      resetTimer();
      buffer += decoder.decode(chunk.value, { stream: true });
      const parsed = parseSse(buffer);
      buffer = parsed.rest;

      for (const event of parsed.events) {
        if ('sources' in event) {
          sources = event.sources;
          reranked = event.reranking_applied ?? false;
          onSources?.(sources, reranked);
        } else if ('token' in event) {
          answer += event.token;
          onToken?.(event.token, answer);
        } else if ('error' in event) {
          throw new ApiError(event.error, 500);
        } else if (event.done) {
          return {
            query_id: event.query_id,
            question: body.question,
            answer: event.answer || answer,
            sources,
            chunks_retrieved: event.chunks_retrieved,
            response_time_seconds: event.response_time_seconds,
            model_used: event.model_used,
            reranking_applied: event.reranking_applied ?? reranked,
          };
        }
      }
    }
    throw new ApiError('The answer was cut off before it finished.', null, 'network');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

function toStreamError(err: unknown, timedOut: boolean, signal?: AbortSignal): Error {
  if (signal?.aborted) return err as Error; // stopped on purpose: let the caller see AbortError
  if (timedOut) return new ApiError('The server took too long to respond.', null, 'timeout');
  return new ApiError('Could not reach the server. Check your connection and try again.', null, 'network');
}
