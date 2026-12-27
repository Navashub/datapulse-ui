import { useState } from 'react';
import { Check, Search, Trash2 } from 'lucide-react';
import type { DocumentInfo } from '../../api/types';
import { extensionOf, formatDate, plural } from '../../lib/format';
import styles from './DocumentList.module.css';

interface Props {
  documents: DocumentInfo[];
  loaded: boolean;
  error: string | null;
  selected: Set<string>;
  onToggle: (id: string) => void;
  onSelectAll: () => void;
  onClear: () => void;
  onDelete: (doc: DocumentInfo) => Promise<void>;
  onRetry: () => void;
}

export function DocumentList({
  documents,
  loaded,
  error,
  selected,
  onToggle,
  onSelectAll,
  onClear,
  onDelete,
  onRetry,
}: Props) {
  const [filter, setFilter] = useState('');
  const visible = filter
    ? documents.filter((d) => d.filename.toLowerCase().includes(filter.toLowerCase()))
    : documents;

  const own = visible.filter((d) => !d.is_sample);
  const samples = visible.filter((d) => d.is_sample);
  const row = (doc: DocumentInfo) => (
    <DocumentRow
      key={doc.id}
      doc={doc}
      selected={selected.has(doc.id)}
      onToggle={() => onToggle(doc.id)}
      onDelete={doc.is_sample ? undefined : () => onDelete(doc)}
    />
  );

  return (
    <section className={styles.section} aria-labelledby="library-heading">
      <div className={styles.head}>
        <h2 id="library-heading" className={styles.label}>
          Library {documents.length > 0 && <span className={styles.count}>{documents.length}</span>}
        </h2>
        {documents.length > 0 && (
          <div className={styles.actions}>
            <button onClick={onSelectAll} disabled={selected.size === documents.length}>
              Select all
            </button>
            <button onClick={onClear} disabled={selected.size === 0}>
              Clear
            </button>
          </div>
        )}
      </div>

      <p className={styles.hint}>
        {!loaded
          ? 'Loading your library…'
          : !documents.length
          ? 'Uploaded documents appear here.'
          : selected.size
            ? `${plural(selected.size, 'document')} selected for your questions`
            : 'None selected, so all are searched'}
      </p>

      {documents.length > 5 && (
        <label className={styles.filter}>
          <Search size={14} />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter documents"
            aria-label="Filter documents"
          />
        </label>
      )}

      <div className={styles.list} role="listbox" aria-multiselectable="true" aria-label="Documents to chat with">
        {!loaded && [0, 1, 2].map((i) => <div key={i} className={styles.skeleton} />)}

        {loaded && error && (
          <div className={styles.empty}>
            Could not load documents.
            <button className={styles.retry} onClick={onRetry}>
              Try again
            </button>
          </div>
        )}

        {loaded && !error && !documents.length && (
          <div className={styles.empty}>No documents yet. Upload one to get started.</div>
        )}

        {loaded && !error && !filter && samples.length > 0 && !own.length && (
          <div className={styles.empty}>Your uploads will appear here, visible only in this browser.</div>
        )}
        {own.map(row)}
        {samples.length > 0 && (
          <div role="group" aria-labelledby="samples-heading">
            <h3 id="samples-heading" className={styles.groupLabel}>
              Samples for everyone
            </h3>
            {samples.map(row)}
          </div>
        )}

        {filter && !visible.length && <div className={styles.empty}>No documents match “{filter}”.</div>}
      </div>
    </section>
  );
}

function DocumentRow({
  doc,
  selected,
  onToggle,
  onDelete,
}: {
  doc: DocumentInfo;
  selected: boolean;
  onToggle: () => void;
  /** Left out for samples, which can't be deleted. */
  onDelete?: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const ext = extensionOf(doc.filename).slice(1) || doc.file_type;

  return (
    <div
      className={`${styles.row} ${selected ? styles.selected : ''}`}
      role="option"
      aria-selected={selected}
      tabIndex={0}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          onToggle();
        }
      }}
    >
      <span className={styles.check} aria-hidden="true">
        {selected && <Check size={12} strokeWidth={3} />}
      </span>
      <span className={styles.badge}>{ext}</span>
      <span className={styles.meta}>
        <span className={styles.name} title={doc.filename}>
          {doc.filename}
        </span>
        <span className={styles.info}>
          {plural(doc.chunk_count, 'chunk')} · {formatDate(doc.created_at)}
        </span>
      </span>

      {!onDelete ? null : confirming ? (
        <span className={styles.confirm} onClick={(e) => e.stopPropagation()}>
          <button
            className={styles.danger}
            disabled={deleting}
            onClick={async () => {
              setDeleting(true);
              try {
                await onDelete();
              } finally {
                setDeleting(false);
                setConfirming(false);
              }
            }}
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
          <button onClick={() => setConfirming(false)}>Cancel</button>
        </span>
      ) : (
        <button
          className={styles.trash}
          aria-label={`Delete ${doc.filename}`}
          title="Delete"
          onClick={(e) => {
            e.stopPropagation();
            setConfirming(true);
          }}
        >
          <Trash2 size={14} />
        </button>
      )}
    </div>
  );
}
