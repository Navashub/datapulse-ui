import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';
import { ToastProvider } from './components/ui/Toasts';

const documents = [
  { id: 'd1', filename: 'handbook.txt', file_type: 'text', char_count: 100, chunk_count: 6, vector_store: 'pgvector', created_at: new Date().toISOString() },
  { id: 'd2', filename: 'glossary.md', file_type: 'markdown', char_count: 100, chunk_count: 10, vector_store: 'pgvector', created_at: new Date().toISOString() },
];

const answer = {
  query_id: 'q1',
  question: 'What is the leave policy?',
  answer: 'Employees get **21 days** of annual leave.\n\n- Sick leave: 10 days',
  sources: [{ chunk_index: 4, text: 'Annual leave: 21 working days', document_id: 'd1', filename: 'handbook.txt', score: 0.71 }],
  chunks_retrieved: 1,
  response_time_seconds: 1.4,
  model_used: 'openai/gpt-oss-120b',
};

/** The answer above as the Server-Sent Events that /query/stream sends. */
function streamOf(a: typeof answer, pieces = [a.answer.slice(0, 20), a.answer.slice(20)]) {
  const encoder = new TextEncoder();
  const events = [
    { sources: a.sources, reranking_applied: true, done: false },
    ...pieces.map((token) => ({ token, done: false })),
    { done: true, query_id: a.query_id, answer: a.answer, chunks_retrieved: 1, response_time_seconds: 1.4, model_used: a.model_used },
  ];
  return new Response(
    new ReadableStream({
      start(c) {
        for (const e of events) c.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
        c.close();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
}

function mockApi(stream: (signal?: AbortSignal | null) => Response | Promise<Response> = () => streamOf(answer)) {
  const calls: { url: string; body?: unknown }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url.endsWith('/health')) return Response.json({ status: 'ok' });
    if (url.endsWith('/documents')) return Response.json({ total: documents.length, documents });
    if (url.endsWith('/query/stream')) return stream(init?.signal);
    if (url.endsWith('/analytics')) return Response.json(analytics);
    if (url.includes('/queries') && init?.method === 'DELETE') return new Response(null, { status: 204 });
    if (url.includes('/queries')) return Response.json({ total: 1, items: [pastItem] });
    return new Response('{}', { status: 404 });
  });
  return calls;
}

const analytics = {
  documents: 4,
  chunks: 339,
  queries: 34,
  queries_last_7_days: 29,
  avg_response_time_seconds: 2.66,
  p95_response_time_seconds: 6.87,
  not_found_rate: 0.21,
  reranked_rate: 1,
  top_documents: [{ document_id: 'd1', filename: 'handbook.txt', citations: 12 }],
  queries_per_day: ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'].map(
    (date, i) => ({ date, queries: i === 6 ? 29 : i }),
  ),
};

const pastItem = {
  ...answer,
  query_id: 'past-1',
  question: 'What is the remote work policy?',
  answer: 'Remote work is allowed on **Wednesdays and Fridays** [1].',
  document_ids: null,
  reranking_applied: true,
  created_at: new Date().toISOString(),
};

const renderApp = () =>
  render(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('lists documents and scopes questions to the selected ones', async () => {
  const calls = mockApi();
  const user = userEvent.setup();
  renderApp();

  const handbook = await screen.findByRole('option', { name: /handbook\.txt/ });
  expect(screen.getByText(/All 2 documents/)).toBeInTheDocument();

  await user.click(handbook);
  expect(handbook).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByText(/1 document selected/)).toBeInTheDocument();

  await user.type(screen.getByLabelText('Your question'), 'What is the leave policy?{Enter}');

  // Answer renders as markdown, not raw asterisks
  const bold = await screen.findByText('21 days');
  expect(bold.tagName).toBe('STRONG');

  const query = calls.find((c) => c.url.endsWith('/query/stream'));
  expect(query?.body).toMatchObject({ question: 'What is the leave policy?', document_ids: ['d1'] });
  expect(screen.getByText('Reranked')).toBeInTheDocument();

  // Sources expand on demand and open the full text in a panel
  await user.click(screen.getByRole('button', { name: /1 source from 1 document/ }));
  await user.click(screen.getByRole('button', { name: /Annual leave: 21 working days/ }));
  expect(await screen.findByRole('dialog')).toHaveTextContent('Annual leave: 21 working days');
});

it('keeps samples separate and read-only, and identifies itself on every library call', async () => {
  const calls: { url: string; method: string; client: string | null }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    calls.push({ url, method: init?.method ?? 'GET', client: new Headers(init?.headers).get('X-Client-Id') });
    if (init?.method === 'DELETE') return new Response(null, { status: 204 });
    if (url.endsWith('/documents'))
      return Response.json({ total: 2, documents: [documents[0], { ...documents[1], is_sample: true }] });
    return Response.json({ status: 'ok' });
  });
  const user = userEvent.setup();
  renderApp();

  const samples = await screen.findByRole('group', { name: 'Samples for everyone' });
  expect(within(samples).getByRole('option', { name: /glossary\.md/ })).toBeInTheDocument();
  expect(within(samples).queryByRole('option', { name: /handbook\.txt/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete glossary.md' })).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Delete handbook.txt' }));
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText(/visible only in this browser/)).toBeInTheDocument();

  const library = calls.filter((c) => c.url.includes('/documents'));
  expect(library.map((c) => c.method)).toEqual(['GET', 'DELETE']);
  expect(new Set(library.map((c) => c.client))).toEqual(new Set([localStorage.getItem('datapulse.clientId')]));
});

it('asks across all documents when none are selected', async () => {
  const calls = mockApi();
  const user = userEvent.setup();
  renderApp();

  await screen.findByRole('option', { name: /glossary\.md/ });
  await user.type(screen.getByLabelText('Your question'), 'Summarise everything{Enter}');

  await waitFor(() => expect(calls.some((c) => c.url.endsWith('/query/stream'))).toBe(true));
  const query = calls.find((c) => c.url.endsWith('/query/stream'));
  expect(query?.body).not.toHaveProperty('document_ids');
});

it('streams the answer in and lets you stop it', async () => {
  // A stream that sends the sources and a first token, then waits until stopped
  mockApi(
    (signal) =>
      new Response(
        new ReadableStream({
          start(c) {
            const enc = new TextEncoder();
            c.enqueue(enc.encode(`data: ${JSON.stringify({ sources: answer.sources, done: false })}\n\n`));
            c.enqueue(enc.encode(`data: ${JSON.stringify({ token: 'Employees get ', done: false })}\n\n`));
            signal?.addEventListener('abort', () => c.error(new DOMException('Aborted', 'AbortError')));
          },
        }),
      ),
  );
  const user = userEvent.setup();
  renderApp();
  await screen.findByRole('option', { name: /handbook\.txt/ });

  await user.type(screen.getByLabelText('Your question'), 'What is the leave policy?{Enter}');
  expect(await screen.findByText(/Employees get/)).toBeInTheDocument();
  // Sources are available while the answer is still being written
  expect(screen.getByRole('button', { name: /1 source from 1 document/ })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Stop answer' }));
  expect(await screen.findByText('Stopped')).toBeInTheDocument();
  expect(screen.getByText(/Employees get/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Send question' })).toBeInTheDocument();
});

it('replaces a failed stream with an error you can retry', async () => {
  const enc = new TextEncoder();
  mockApi(
    () =>
      new Response(
        new ReadableStream({
          start(c) {
            c.enqueue(enc.encode(`data: ${JSON.stringify({ sources: answer.sources, done: false })}\n\n`));
            c.enqueue(enc.encode(`data: ${JSON.stringify({ token: 'Half an ans', done: false })}\n\n`));
            c.enqueue(enc.encode(`data: ${JSON.stringify({ error: 'The language model failed to respond.', done: true })}\n\n`));
            c.close();
          },
        }),
      ),
  );
  const user = userEvent.setup();
  renderApp();
  await screen.findByRole('option', { name: /handbook\.txt/ });

  await user.type(screen.getByLabelText('Your question'), 'What is the leave policy?{Enter}');
  expect(await screen.findByText(/failed to respond/)).toBeInTheDocument();
  expect(screen.queryByText(/Half an ans/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument();
});

it('sends an anonymous client id with questions', async () => {
  const spy = vi.spyOn(globalThis, 'fetch');
  mockApi();
  const user = userEvent.setup();
  renderApp();
  await screen.findByRole('option', { name: /handbook\.txt/ });
  await user.type(screen.getByLabelText('Your question'), 'What is the leave policy?{Enter}');
  await screen.findByText('21 days');

  const streamCall = spy.mock.calls.find(([url]) => String(url).endsWith('/query/stream'));
  const headers = streamCall?.[1]?.headers as Record<string, string>;
  expect(headers['X-Client-Id']).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  expect(localStorage.getItem('datapulse.clientId')).toBe(headers['X-Client-Id']);
});

it('shows usage analytics with a chart and a table view', async () => {
  mockApi();
  const user = userEvent.setup();
  renderApp();
  await user.click(screen.getByRole('button', { name: /Insights/ }));

  expect(await screen.findByText('Questions asked')).toBeInTheDocument();
  expect(screen.getByText('34')).toBeInTheDocument();
  expect(screen.getByText('21%')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /Questions asked per day/ })).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toHaveTextContent(/handbook\.txt\s*12/);

  await user.click(screen.getByRole('button', { name: /Show table/ }));
  expect(screen.getByRole('table')).toHaveTextContent('2026-12-21');
});

it('reopens a past answer from your history', async () => {
  const calls = mockApi();
  const user = userEvent.setup();
  renderApp();
  await screen.findByRole('option', { name: /handbook\.txt/ });
  await user.click(screen.getByRole('button', { name: 'Your past questions' }));

  const item = await screen.findByRole('button', { name: /What is the remote work policy\?/ });
  await user.click(item);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('Wednesdays and Fridays').tagName).toBe('STRONG');
  expect(screen.getByRole('button', { name: 'Open source 1' })).toBeInTheDocument();

  // Clearing asks first, then deletes
  await user.click(screen.getByRole('button', { name: 'Your past questions' }));
  await user.click(await screen.findByRole('button', { name: /Clear history/ }));
  await user.click(screen.getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText(/No questions yet/)).toBeInTheDocument();
  expect(calls.some((c) => c.url.includes('/queries'))).toBe(true);
});

it('docks the sources beside the answer on wide screens', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  mockApi(() =>
    streamOf({
      ...answer,
      answer: 'Employees get 21 days of leave [1].',
      sources: [...answer.sources, { ...answer.sources[0], chunk_index: 5, text: 'Unrelated passage' }],
    }),
  );
  const user = userEvent.setup();
  renderApp();
  await screen.findByRole('option', { name: /handbook\.txt/ });
  await user.type(screen.getByLabelText('Your question'), 'What is the leave policy?{Enter}');

  const panel = await screen.findByRole('complementary', { name: 'Sources' });
  expect(await within(panel).findByText('not cited')).toBeInTheDocument();
  const [first] = within(panel).getAllByRole('button', { name: /handbook\.txt/ });
  expect(first).toHaveAttribute('aria-expanded', 'false');

  // A citation opens its passage in the panel, with no dialog over the answer
  await user.click(screen.getByRole('button', { name: 'Open source 1' }));
  expect(first).toHaveAttribute('aria-expanded', 'true');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  // It can be hidden, and brought back from the answer
  await user.click(within(panel).getByRole('button', { name: 'Hide sources' }));
  expect(screen.queryByRole('complementary', { name: 'Sources' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /2 sources from 1 document/ }));
  expect(screen.getByRole('complementary', { name: 'Sources' })).toBeInTheDocument();
});

it('previews answers as plain text', async () => {
  const { preview } = await import('./components/insights/InsightsPanel');
  expect(preview('Employees get **21 days**【1†L1-L3】 of leave [2].\n\n- Sick: 10')).toBe('Employees get 21 days of leave. - Sick: 10');
});

describe('linkCitations', async () => {
  const { linkCitations } = await import('./components/chat/Messages');

  it('links in-range citations and leaves others alone', () => {
    expect(linkCitations('Budget is KES 2.4M [1][2]. See [9].', 2)).toBe(
      'Budget is KES 2.4M [1](#cite-1)[2](#cite-2). See [9].',
    );
  });

  it('normalises gpt-oss style citations', () => {
    expect(linkCitations('Launch is 14 March【3†source】.', 3)).toBe('Launch is 14 March[3](#cite-3).');
  });

  it('does not touch existing markdown links', () => {
    expect(linkCitations('[1](https://example.com)', 1)).toBe('[1](https://example.com)');
  });
});
