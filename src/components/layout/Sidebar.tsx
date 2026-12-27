import type { ReactNode } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { API_BASE } from '../../api/client';
import type { ApiStatus } from '../../hooks/useApiStatus';
import { useRouteLink } from '../../hooks/useRoute';
import { PulseMark } from '../ui/PulseMark';
import { StatusPill } from './StatusPill';
import styles from './Layout.module.css';

interface Props {
  status: ApiStatus;
  onRetry: () => void;
  onClose: () => void;
  children: ReactNode;
}

/** The black column: brand, then the document library, then status and links. */
export function Sidebar({ status, onRetry, onClose, children }: Props) {
  const home = useRouteLink('landing');
  return (
    <aside className={`on-black ${styles.sidebar}`} aria-label="Documents">
      <div className={styles.brandRow}>
        <a {...home} className={styles.brand} title="Back to the home page">
          <span className={styles.logo}>
            <PulseMark size={24} />
          </span>
          DataPulse AI
        </a>
        <button className={styles.closeDrawer} onClick={onClose} aria-label="Hide documents">
          <X size={18} />
        </button>
      </div>
      {children}
      <footer className={styles.foot}>
        <StatusPill status={status} onRetry={onRetry} />
        <nav className={styles.links} aria-label="Project links">
          <a href={`${API_BASE}/docs`} target="_blank" rel="noopener noreferrer">
            API docs <ArrowUpRight size={12} />
          </a>
          <a href="https://github.com/Navashub/datapulse-ai" target="_blank" rel="noopener noreferrer">
            GitHub <ArrowUpRight size={12} />
          </a>
        </nav>
      </footer>
    </aside>
  );
}
