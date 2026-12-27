import { useEffect, useRef } from 'react';
import { ChevronDown, Crosshair, X } from 'lucide-react';
import type { QueryResponse } from '../../api/types';
import { plural } from '../../lib/format';
import { citedSources } from './Messages';
import styles from './EvidencePanel.module.css';

interface Props {
  response: QueryResponse;
  streaming?: boolean;
  openIndex: number | null;
  onOpen: (index: number | null) => void;
  onClose: () => void;
  onFocusDocument: (documentId: string) => void;
}

/** Docked beside the chat on wide screens: every passage behind the current answer. */
export function EvidencePanel({ response, streaming = false, openIndex, onOpen, onClose, onFocusDocument }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const { sources, answer } = response;
  const cited = citedSources(answer, sources.length);
  const docCount = new Set(sources.map((s) => s.document_id)).size;

  // Following a citation brings its passage into view
  useEffect(() => {
    if (openIndex !== null) list.current?.children[openIndex]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [openIndex]);

  return (
    <aside className={styles.panel} aria-labelledby="evidence-title">
      <header className={styles.head}>
        <h2 id="evidence-title">Sources</h2>
        <span>
          {plural(sources.length, 'passage')}, {plural(docCount, 'document')}
        </span>
        <button onClick={onClose} aria-label="Hide sources" title="Hide sources">
          <X size={16} />
        </button>
      </header>
      <ol className={styles.list} ref={list}>
        {sources.map((s, i) => {
          const open = openIndex === i;
          // Only call a passage unused once the answer is finished and cites something
          const unused = !streaming && cited.size > 0 && !cited.has(i);
          return (
            <li key={`${s.document_id}-${s.chunk_index}`} className={`${styles.item} ${open ? styles.open : ''}`}>
              <button className={styles.toggle} aria-expanded={open} onClick={() => onOpen(open ? null : i)}>
                <span className={`${styles.num} ${unused ? styles.unused : ''}`}>{i + 1}</span>
                <span className={styles.name} title={s.filename}>
                  {s.filename}
                </span>
                <ChevronDown size={16} className={styles.chevron} />
              </button>
              <p className={styles.text}>{s.text}</p>
              <div className={styles.meta}>
                {s.score != null && <span>{Math.round(s.score * 100)}% match</span>}
                <span>chunk {s.chunk_index}</span>
                {unused && <span>not cited</span>}
              </div>
              {open && (
                <button className={styles.focus} onClick={() => onFocusDocument(s.document_id)}>
                  <Crosshair size={14} /> Chat with only this document
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
