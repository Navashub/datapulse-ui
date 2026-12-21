import { api, ApiError, resolveApiBase } from './client';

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
