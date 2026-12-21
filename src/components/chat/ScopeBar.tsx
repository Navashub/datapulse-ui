import { History, Layers, SquarePen, X } from 'lucide-react';
import type { DocumentInfo } from '../../api/types';
import styles from './Chat.module.css';

interface Props {
  selected: DocumentInfo[];
  total: number;
  onRemove: (id: string) => void;
  onNewChat: () => void;
  onShowHistory: () => void;
  canReset: boolean;
}

const MAX_CHIPS = 3;

export function ScopeBar({ selected, total, onRemove, onNewChat, onShowHistory, canReset }: Props) {
  return (
    <div className={styles.scopeBar}>
      <div className={styles.scope} aria-live="polite">
        <span className={styles.scopeLabel}>
          <Layers size={14} /> Chatting with
        </span>
        {selected.length === 0 ? (
          <span className={`${styles.chip} ${styles.chipAll}`}>
            {total ? `All ${total} documents` : 'No documents yet'}
          </span>
        ) : (
          <>
            {selected.slice(0, MAX_CHIPS).map((d) => (
              <span key={d.id} className={styles.chip} title={d.filename}>
                <span className={styles.chipText}>{d.filename}</span>
                <button onClick={() => onRemove(d.id)} aria-label={`Stop chatting with ${d.filename}`}>
                  <X size={12} />
                </button>
              </span>
            ))}
            {selected.length > MAX_CHIPS && (
              <span className={`${styles.chip} ${styles.chipAll}`}>+{selected.length - MAX_CHIPS} more</span>
            )}
          </>
        )}
      </div>
      <div className={styles.scopeActions}>
        <button className={styles.ghost} onClick={onShowHistory} aria-label="Your past questions">
          <History size={14} /> <span className={styles.hideNarrow}>History</span>
        </button>
        <button className={styles.ghost} onClick={onNewChat} disabled={!canReset}>
          <SquarePen size={14} /> New chat
        </button>
      </div>
    </div>
  );
}
