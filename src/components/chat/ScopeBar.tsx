import { BarChart3, History, Menu, SquarePen, X } from 'lucide-react';
import type { DocumentInfo } from '../../api/types';
import type { ApiStatus } from '../../hooks/useApiStatus';
import { StatusPill } from '../layout/StatusPill';
import styles from './ScopeBar.module.css';

interface Props {
  selected: DocumentInfo[];
  total: number;
  status: ApiStatus;
  onRetryStatus: () => void;
  onRemove: (id: string) => void;
  onNewChat: () => void;
  onShowHistory: () => void;
  onOpenInsights: () => void;
  onOpenLibrary: () => void;
  canReset: boolean;
}

const MAX_CHIPS = 2;

/** Header of the reading area: which documents answers come from, and chat actions. */
export function ScopeBar({
  selected,
  total,
  status,
  onRetryStatus,
  onRemove,
  onNewChat,
  onShowHistory,
  onOpenInsights,
  onOpenLibrary,
  canReset,
}: Props) {
  return (
    <header className={styles.bar}>
      <button className={styles.menu} onClick={onOpenLibrary} aria-label="Show documents">
        <Menu size={20} />
      </button>
      <div className={styles.scope} aria-live="polite">
        {total > 0 && <span className={styles.label}>Asking</span>}
        {selected.length === 0 ? (
          <span className={styles.all}>{total ? `All ${total} documents` : 'No documents yet'}</span>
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
              <span className={styles.more}>+{selected.length - MAX_CHIPS} more</span>
            )}
          </>
        )}
      </div>
      {status !== 'online' && (
        <div className={styles.narrowStatus}>
          <StatusPill status={status} onRetry={onRetryStatus} />
        </div>
      )}
      <div className={styles.actions}>
        <button onClick={onOpenInsights} aria-label="Insights: usage and your questions" title="Insights">
          <BarChart3 size={16} /> <span>Insights</span>
        </button>
        <button onClick={onShowHistory} aria-label="Your past questions" title="History">
          <History size={16} /> <span>History</span>
        </button>
        <button className={styles.newChat} onClick={onNewChat} disabled={!canReset} aria-label="New chat" title="New chat">
          <SquarePen size={16} /> <span>New chat</span>
        </button>
      </div>
    </header>
  );
}
