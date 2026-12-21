import { api, ApiError, parseSse, queryStream, resolveApiBase } from './client';

afterEach(() => vi.restoreAllMocks());

describe('resolveApiBase', () => {
  it('uses ?api= when present and strips trailing slashes', () => {
    expect(resolveApiBase('?api=http://localhost:8000/')).toBe('http://localhost:8000');
  });

  it('falls back to the production API', () => {
    expect(resolveApiBase('')).toMatch(/^https:\/\//);
  });
});

describe('request errors', () => {
  it('surfaces the API detail message with its status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'No relevant content found.' }), { status: 404 }),
    );
    const err = await api.query({ question: 'Anything?' }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(404);
    expect(err.message).toBe('No relevant content found.');
  });

  it('joins validation errors', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: [{ msg: 'too short' }, { msg: 'too many ids' }] }), { status: 422 }),
    );
    const err = await api.query({ question: 'x' }).catch((e) => e);
    expect(err.message).toBe('too short; too many ids');
  });

  it('turns network failures into a friendly error', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
    const err = await api.listDocuments().catch((e) => e);
    expect(err.kind).toBe('network');
    expect(err.message).toMatch(/Could not reach the server/);
  });
});

/** A fetch Response whose body arrives in the given pieces, like a real stream. */
function sseResponse(pieces: string[]) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const p of pieces) controller.enqueue(encoder.encode(p));
      controller.close();
    },
  });
  return new Response(body, { headers: { 'Content-Type': 'text/event-stream' } });
}

const source = { chunk_index: 0, text: 'Launch: 14 March', document_id: 'd1', filename: 'falcon.md', score: 0.8 };
const final = { done: true, query_id: 'q9', answer: 'Falcon launches 14 March [1].', chunks_retrieved: 1, response_time_seconds: 0.9, model_used: 'm' };

describe('parseSse', () => {
  it('returns complete events and keeps the unfinished tail', () => {
    const { events, rest } = parseSse('data: {"token":"a","done":false}\n\ndata: {"tok');
    expect(events).toEqual([{ token: 'a', done: false }]);
    expect(rest).toBe('data: {"tok');
  });

  it('handles CRLF line endings', () => {
    expect(parseSse('data: {"token":"b","done":false}\r\n\r\n').events).toHaveLength(1);
  });
});

describe('queryStream', () => {
  it('reports sources and tokens as they arrive, even split mid-event', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([
        `data: ${JSON.stringify({ sources: [source], reranking_applied: true, done: false })}\n\n`,
        'data: {"token":"Falcon ","do',
        'ne":false}\n\ndata: {"token":"launches","done":false}\n\n',
        `data: ${JSON.stringify(final)}\n\n`,
      ]),
    );
    const tokens: string[] = [];
    const onSources = vi.fn();
    const result = await queryStream({ question: 'When?' }, { onSources, onToken: (_t, soFar) => tokens.push(soFar) });

    expect(onSources).toHaveBeenCalledWith([source], true);
    expect(tokens).toEqual(['Falcon ', 'Falcon launches']);
    expect(result).toMatchObject({ query_id: 'q9', question: 'When?', answer: final.answer, sources: [source], reranking_applied: true });
  });

  it('turns an error event into an ApiError', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      sseResponse([`data: ${JSON.stringify({ error: 'The language model failed to respond.', done: true })}\n\n`]),
    );
    const err = await queryStream({ question: 'When?' }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toMatch(/failed to respond/);
  });

  it('treats a stream that ends early as cut off', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(sseResponse(['data: {"token":"Half","done":false}\n\n']));
    const err = await queryStream({ question: 'When?' }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.kind).toBe('network');
  });

  it('keeps HTTP errors such as 404 before the stream opens', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'No relevant content found.' }), { status: 404 }),
    );
    const err = await queryStream({ question: 'When?' }).catch((e) => e);
    expect(err.status).toBe(404);
  });
});
