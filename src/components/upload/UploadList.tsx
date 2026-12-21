import { CircleAlert, CircleCheck, FileText, LoaderCircle, X } from 'lucide-react';
import { isActive, type Upload } from '../../hooks/useUploads';
import { formatBytes, plural } from '../../lib/format';
import styles from './Upload.module.css';

const STAGE_LABEL = {
  extracting: 'Reading file',
  chunking: 'Splitting into chunks',
  embedding: 'Embedding',
  storing: 'Saving',
} as const;

function statusText(u: Upload): string {
  switch (u.phase) {
    case 'sending':
      return 'Uploading…';
    case 'queued':
      return 'Waiting in queue…';
    case 'processing':
      if (u.stage === 'embedding' && u.chunksTotal) return `Embedding ${u.chunksDone} of ${u.chunksTotal} chunks`;
      return u.stage ? `${STAGE_LABEL[u.stage]}…` : 'Processing…';
    case 'done':
      return u.chunksTotal ? `Ready · ${plural(u.chunksTotal, 'chunk')}` : 'Ready';
    default:
      return u.error ?? 'Failed';
  }
}

interface Props {
  uploads: Upload[];
  onDismiss: (id: string) => void;
  onClearFinished: () => void;
}

export function UploadList({ uploads, onDismiss, onClearFinished }: Props) {
  if (!uploads.length) return null;
  const finished = uploads.filter((u) => !isActive(u)).length;

  return (
    <div className={styles.list} aria-live="polite">
      {uploads.map((u) => {
        const failed = u.phase === 'failed' || u.phase === 'rejected';
        const pct = Math.round((u.phase === 'done' ? 1 : u.progress) * 100);
        return (
          <div key={u.id} className={`${styles.item} ${styles[u.phase]}`}>
            <div className={styles.itemIcon}>
              {u.phase === 'done' ? (
                <CircleCheck size={16} />
              ) : failed ? (
                <CircleAlert size={16} />
              ) : isActive(u) ? (
                <LoaderCircle size={16} className={styles.spin} />
              ) : (
                <FileText size={16} />
              )}
            </div>
            <div className={styles.itemBody}>
              <div className={styles.itemRow}>
                <span className={styles.itemName} title={u.filename}>
                  {u.filename}
                </span>
                {isActive(u) && u.phase !== 'sending' && <span className={styles.itemPct}>{pct}%</span>}
              </div>
              <div className={styles.itemStatus}>
                {statusText(u)}
                {!failed && u.phase !== 'done' && <span className={styles.itemSize}> · {formatBytes(u.size)}</span>}
              </div>
              {isActive(u) && (
                <div
                  className={styles.track}
                  role="progressbar"
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${u.filename} progress`}
                >
                  <div
                    className={`${styles.fill} ${u.phase === 'sending' || u.phase === 'queued' ? styles.indeterminate : ''}`}
                    style={{ width: u.phase === 'processing' ? `${Math.max(pct, 4)}%` : undefined }}
                  />
                </div>
              )}
            </div>
            {!isActive(u) && (
              <button className={styles.dismiss} onClick={() => onDismiss(u.id)} aria-label={`Dismiss ${u.filename}`}>
                <X size={14} />
              </button>
            )}
          </div>
        );
      })}
      {finished > 1 && (
        <button className={styles.clear} onClick={onClearFinished}>
          Clear finished
        </button>
      )}
    </div>
  );
}
