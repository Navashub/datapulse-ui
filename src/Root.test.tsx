import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Root } from './Root';

beforeEach(() => {
  window.history.replaceState(null, '', '/?api=http://localhost:8000');
  window.scrollTo = vi.fn();
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) =>
    String(input).endsWith('/documents') ? Response.json({ total: 0, documents: [] }) : Response.json({ status: 'ok' }),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

it('answers sample questions and marks the clause they came from', async () => {
  const user = userEvent.setup();
  render(<Root />);
  const clause = (title: RegExp) => screen.getByText(title).closest('p');
  expect(clause(/9\. Pets/)).toHaveAttribute('data-found', 'true');

  await user.click(screen.getByRole('button', { name: 'Who fixes the boiler?' }));
  expect(screen.getByText('Found in clause 7')).toBeInTheDocument();
  expect(clause(/7\. Repairs/)).toHaveAttribute('data-found', 'true');
  expect(clause(/9\. Pets/)).toHaveAttribute('data-found', 'false');

  await user.click(screen.getByRole('button', { name: 'Can I paint the walls?' }));
  expect(screen.getByText(/could not find an answer/)).toBeInTheDocument();
  expect(screen.queryByText(/Found in clause/)).not.toBeInTheDocument();
});

it('says who can see uploads, and that access can be lost, before anyone uploads', () => {
  render(<Root />);
  expect(screen.getByText(/other visitors can’t see them/)).toHaveTextContent(/clear your browsing data you lose access/);
  expect(screen.getByText(/sent to Groq/)).toBeInTheDocument();
});

it('labels the demo as an example, shows the real app, and ends with a footer', () => {
  render(<Root />);
  expect(screen.getByText(/made-up lease, scripted answers/)).toBeInTheDocument();
  expect(screen.getByRole('img', { name: /The DataPulse AI app answering/ })).toBeInTheDocument();
  const footer = screen.getByRole('contentinfo');
  const privacy = within(footer).getByRole('link', { name: 'Privacy' });
  expect(document.querySelector(privacy.getAttribute('href')!)).toHaveTextContent('Before you upload');
  expect(within(footer).getByRole('link', { name: 'Source on GitHub' })).toBeInTheDocument();
});

it('opens the app without losing the query string, and Back returns', async () => {
  const user = userEvent.setup();
  render(<Root />);
  await user.click(screen.getByRole('link', { name: 'Open the app' }));
  expect(await screen.findByLabelText('Your question', {}, { timeout: 5000 })).toBeInTheDocument();
  expect(window.location.pathname + window.location.search).toBe('/app?api=http://localhost:8000');

  act(() => {
    window.history.replaceState(null, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(screen.getByRole('heading', { level: 1, name: /Just ask/ })).toBeInTheDocument();
});
