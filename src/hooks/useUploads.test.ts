import { act, renderHook, waitFor } from '@testing-library/react';
import { api } from '../api/client';
import type { IngestJob } from '../api/types';
import { useUploads } from './useUploads';

const job = (overrides: Partial<IngestJob> = {}): IngestJob => ({
  job_id: 'job-1',
  filename: 'notes.txt',
  file_type: 'text',
  status: 'queued',
  stage: null,
  progress: 0,
  chunks_total: null,
  chunks_done: 0,
  document_id: null,
  error: null,
  created_at: new Date().toISOString(),
  completed_at: null,
  ...overrides,
});

afterEach(() => vi.restoreAllMocks());

it('uploads, polls the job and reports the finished document once', async () => {
  vi.spyOn(api, 'upload').mockResolvedValue(job());
  const poll = vi
    .spyOn(api, 'job')
    .mockResolvedValueOnce(job({ status: 'processing', stage: 'embedding', chunks_total: 10, chunks_done: 5, progress: 0.5 }))
    .mockResolvedValue(job({ status: 'done', document_id: 'doc-1', chunks_total: 10, chunks_done: 10, progress: 1 }));
  const onReady = vi.fn();

  const { result } = renderHook(() => useUploads(onReady));
  await act(() => result.current.addFiles([new File(['hello world'], 'notes.txt')]));

  await waitFor(() => expect(result.current.uploads[0].phase).toBe('done'), { timeout: 5000 });
  expect(onReady).toHaveBeenCalledTimes(1);
  expect(onReady).toHaveBeenCalledWith('doc-1', 'notes.txt');
  expect(poll).toHaveBeenCalled();
});

it('rejects unsupported files without calling the API', async () => {
  const upload = vi.spyOn(api, 'upload');
  const { result } = renderHook(() => useUploads(vi.fn()));

  await act(() => result.current.addFiles([new File(['x'], 'contract.docx')]));

  expect(upload).not.toHaveBeenCalled();
  expect(result.current.uploads[0].phase).toBe('rejected');
  expect(result.current.uploads[0].error).toMatch(/Only \.txt/);
});

it('shows server-side failures from the job', async () => {
  vi.spyOn(api, 'upload').mockResolvedValue(job());
  vi.spyOn(api, 'job').mockResolvedValue(job({ status: 'failed', error: 'Could not read PDF' }));
  const { result } = renderHook(() => useUploads(vi.fn()));

  await act(() => result.current.addFiles([new File(['%PDF'], 'scan.pdf')]));

  await waitFor(() => expect(result.current.uploads[0].phase).toBe('failed'), { timeout: 5000 });
  expect(result.current.uploads[0].error).toBe('Could not read PDF');
});
