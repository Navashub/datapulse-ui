import { useEffect } from 'react';
import { Crosshair, FileText, X } from 'lucide-react';
import type { SourceChunk } from '../../api/types';
import styles from './Chat.module.css';

interface Props {
  source: SourceChunk;
  index: number;
  onClose: () => void;
  onFocusDocument: (documentId: string) => void;
}

/** Slide-over panel showing the full text of one retrieved source. */
export function SourcePanel({ source, index, onClose, onFocusDocument }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <div className={styles.panelBackdrop} onClick={onClose} />
      <aside className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="source-title">
        <header className={styles.panelHead}>
          <div>
            <div className={styles.panelEyebrow}>Source {index + 1}</div>
            <h2 id="source-title" className={styles.panelTitle}>
              <FileText size={16} /> {source.filename}
            </h2>
          </div>
          <button className={styles.iconBtn} onClick={onClose} aria-label="Close source">
            <X size={16} />
          </button>
        </header>

        <dl className={styles.panelStats}>
          <div>
            <dt>Chunk</dt>
            <dd>#{source.chunk_index}</dd>
          </div>
          {source.score != null && (
            <div>
              <dt>Similarity</dt>
              <dd>
                {Math.round(source.score * 100)}%
                <span className={styles.scoreBar}>
                  <span style={{ width: `${Math.round(source.score * 100)}%` }} />
                </span>
              </dd>
            </div>
          )}
        </dl>

        <div className={styles.panelText}>{source.text}</div>

        <footer className={styles.panelFoot}>
          <button
            className={styles.primary}
            onClick={() => {
              onFocusDocument(source.document_id);
              onClose();
            }}
          >
            <Crosshair size={15} /> Chat with only this document
          </button>
        </footer>
      </aside>
    </>
  );
}
