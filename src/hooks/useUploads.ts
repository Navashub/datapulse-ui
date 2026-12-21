import { useCallback, useEffect, useRef } from 'react';
import { api, ApiError } from '../api/client';
import type { IngestJob, JobStage } from '../api/types';
import { validateFile } from '../lib/format';
import { usePersistentState } from './usePersistentState';

export type UploadPhase = 'rejected' | 'sending' | 'queued' | 'processing' | 'done' | 'failed';

export interface Upload {
  id: string;
  filename: string;
  size: number;
  phase: UploadPhase;
  stage: JobStage | null;
  progress: number;
  chunksDone: number;
  chunksTotal: number | null;
  error: string | null;
  jobId: string | null;
  documentId: string | null;
}

const POLL_MS = 1500;
const MAX_KEPT = 20;

export const isActive = (u: Upload) => u.phase === 'sending' || u.phase === 'queued' || u.phase === 'processing';

function fromJob(job: IngestJob): Partial<Upload> {
  return {
    jobId: job.job_id,
    phase: job.status,
    stage: job.stage,
    progress: job.progress,
    chunksDone: job.chunks_done,
    chunksTotal: job.chunks_total,
    error: job.error,
    documentId: job.document_id,
  };
}

/**
 * Upload queue backed by the API's background jobs.
 *
 * Files are sent one after another (each POST returns at once with a job),
 * then every active job is polled until it is done or failed. The list is
 * saved to localStorage, so a page reload keeps showing progress.
 */
export function useUploads(onReady: (documentId: string, filename: string) => void) {
  const [uploads, setUploads] = usePersistentState<Upload[]>('datapulse.uploads', []);

  const uploadsRef = useRef(uploads);
  uploadsRef.current = uploads;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const notified = useRef(new Set<string>());

  const patch = useCallback(
    (id: string, changes: Partial<Upload>) =>
      setUploads((list) => list.map((u) => (u.id === id ? { ...u, ...changes } : u))),
    [setUploads],
  );

  // A file still "sending" when the page was closed never got a job: mark it failed.
  useEffect(() => {
    setUploads((list) =>
      list.map((u) =>
        u.phase === 'sending' ? { ...u, phase: 'failed', error: 'The upload was interrupted. Please try again.' } : u,
      ),
    );
    for (const u of uploadsRef.current) if (u.phase === 'done') notified.current.add(u.id);
  }, [setUploads]);

  const addFiles = useCallback(
    async (files: File[]) => {
      const items: Upload[] = files.map((f) => {
        const problem = validateFile(f);
        return {
          id: crypto.randomUUID(),
          filename: f.name,
          size: f.size,
          phase: problem ? 'rejected' : 'sending',
          stage: null,
          progress: 0,
          chunksDone: 0,
          chunksTotal: null,
          error: problem,
          jobId: null,
          documentId: null,
        };
      });
      setUploads((list) => [...items, ...list].slice(0, MAX_KEPT));

      for (const [i, file] of files.entries()) {
        const item = items[i];
        if (item.phase === 'rejected') continue;
        try {
          patch(item.id, fromJob(await api.upload(file)));
        } catch (e) {
          patch(item.id, { phase: 'failed', error: (e as Error).message });
        }
      }
    },
    [patch, setUploads],
  );

  // Poll every job that is queued or processing.
  const activeKey = uploads
    .filter((u) => u.jobId && (u.phase === 'queued' || u.phase === 'processing'))
    .map((u) => u.jobId)
    .join(',');

  useEffect(() => {
    if (!activeKey) return;
    let cancelled = false;

    const tick = async () => {
      const active = uploadsRef.current.filter(
        (u) => u.jobId && (u.phase === 'queued' || u.phase === 'processing'),
      );
      await Promise.all(
        active.map(async (u) => {
          try {
            const job = await api.job(u.jobId!);
            if (cancelled) return;
            patch(u.id, fromJob(job));
            if (job.status === 'done' && job.document_id && !notified.current.has(u.id)) {
              notified.current.add(u.id);
              onReadyRef.current(job.document_id, u.filename);
            }
          } catch (e) {
            // A 404 means the job is gone; network blips are retried on the next tick.
            if (!cancelled && e instanceof ApiError && e.status === 404) {
              patch(u.id, { phase: 'failed', error: 'This upload could not be found on the server.' });
            }
          }
        }),
      );
    };

    void tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeKey, patch]);

  const dismiss = useCallback((id: string) => setUploads((list) => list.filter((u) => u.id !== id)), [setUploads]);
  const clearFinished = useCallback(() => setUploads((list) => list.filter(isActive)), [setUploads]);

  return { uploads, addFiles, dismiss, clearFinished };
}
