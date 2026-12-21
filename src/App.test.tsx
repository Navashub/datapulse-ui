import { render, screen, waitFor } from '@testing-library/react';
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
    return new Response('{}', { status: 404 });
  });
  return calls;
}

const renderApp = () =>
  render(
    <ToastProvider>
      <App />
    </ToastProvider>,
  );

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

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
