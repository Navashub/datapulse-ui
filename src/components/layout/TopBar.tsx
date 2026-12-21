import { BarChart3, BookOpen, Menu } from 'lucide-react';
import { API_BASE } from '../../api/client';
import type { ApiStatus } from '../../hooks/useApiStatus';
import styles from './TopBar.module.css';

const STATUS_LABEL: Record<ApiStatus, string> = {
  connecting: 'Connecting…',
  waking: 'Waking up server…',
  online: 'Online',
  offline: 'Offline',
};

interface Props {
  status: ApiStatus;
  onRetry: () => void;
  onToggleSidebar: () => void;
  onOpenInsights: () => void;
}

export function TopBar({ status, onRetry, onToggleSidebar, onOpenInsights }: Props) {
  return (
    <header className={styles.bar}>
      <div className={styles.left}>
        <button className={styles.menu} onClick={onToggleSidebar} aria-label="Show documents">
          <Menu size={18} />
        </button>
        <div className={styles.brand}>
          <Logo />
          <span>DataPulse AI</span>
        </div>
        <button
          className={`${styles.status} ${styles[status]}`}
          onClick={status === 'offline' ? onRetry : undefined}
          title={status === 'offline' ? 'Retry connection' : 'API status'}
          aria-live="polite"
        >
          <span className={styles.dot} />
          {STATUS_LABEL[status]}
        </button>
      </div>
      <div className={styles.right}>
      <button className={styles.insights} onClick={onOpenInsights} aria-label="Insights: usage and your questions">
        <BarChart3 size={14} /> <span>Insights</span>
      </button>
      <nav className={styles.links}>
        <a href={`${API_BASE}/docs`} target="_blank" rel="noopener noreferrer">
          <BookOpen size={14} /> API docs
        </a>
        <a href="https://github.com/Navashub/datapulse-ai" target="_blank" rel="noopener noreferrer">
          <GithubMark /> GitHub
        </a>
      </nav>
      </div>
    </header>
  );
}

function Logo() {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--accent-soft)" stroke="var(--accent-ring)" />
      <path
        d="M5 17h5l3-8 5 15 3-9 2 2h4"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GithubMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}
