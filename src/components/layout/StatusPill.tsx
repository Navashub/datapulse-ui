import type { ApiStatus } from '../../hooks/useApiStatus';
import styles from './Layout.module.css';

const STATUS_LABEL: Record<ApiStatus, string> = {
  connecting: 'Connecting…',
  waking: 'Waking up server…',
  online: 'Online',
  offline: 'Offline · retry',
};

export function StatusPill({ status, onRetry }: { status: ApiStatus; onRetry: () => void }) {
  const content = (
    <>
      <span className={styles.dot} />
      {STATUS_LABEL[status]}
    </>
  );
  const className = `${styles.status} ${styles[status]}`;
  return status === 'offline' ? (
    <button className={className} onClick={onRetry} title="Retry connection">
      {content}
    </button>
  ) : (
    <span className={className} role="status" title="API status">
      {content}
    </span>
  );
}
