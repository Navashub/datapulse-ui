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

function mockApi() {
  const calls: { url: string; body?: unknown }[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (url.endsWith('/health')) return Response.json({ status: 'ok' });
    if (url.endsWith('/documents')) return Response.json({ total: documents.length, documents });
    if (url.endsWith('/query')) return Response.json(answer);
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

  const query = calls.find((c) => c.url.endsWith('/query'));
  expect(query?.body).toMatchObject({ question: 'What is the leave policy?', document_ids: ['d1'] });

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

  await waitFor(() => expect(calls.some((c) => c.url.endsWith('/query'))).toBe(true));
  const query = calls.find((c) => c.url.endsWith('/query'));
  expect(query?.body).not.toHaveProperty('document_ids');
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
