import { useCallback, useEffect, useState } from 'react';
import { BarChart3, History, MessageSquareText, RotateCcw, Table2, Trash2, X } from 'lucide-react';
import { api } from '../../api/client';
import type { Analytics, QueryHistoryItem } from '../../api/types';
import { formatDate, plural } from '../../lib/format';
import { DailyChart } from './DailyChart';
import styles from './Insights.module.css';

export type InsightsTab = 'usage' | 'history';

interface Props {
  initialTab: InsightsTab;
  onClose: () => void;
  onOpenAnswer: (item: QueryHistoryItem) => void;
}

/** Slide-over with two tabs: service-wide usage, and your own past questions. */
export function InsightsPanel({ initialTab, onClose, onOpenAnswer }: Props) {
  const [tab, setTab] = useState<InsightsTab>(initialTab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} />
      <aside className={styles.panel} role="dialog" aria-modal="true" aria-labelledby="insights-title">
        <header className={styles.head}>
          <h2 id="insights-title" className={styles.title}>
            {tab === 'usage' ? <BarChart3 size={16} /> : <History size={16} />}
            {tab === 'usage' ? 'Usage' : 'Your questions'}
          </h2>
          <button className={styles.iconBtn} onClick={onClose} aria-label="Close insights">
            <X size={16} />
          </button>
        </header>
        <div className={styles.tabs} role="tablist">
          <button role="tab" aria-selected={tab === 'usage'} onClick={() => setTab('usage')}>
            <BarChart3 size={14} /> Usage
          </button>
          <button role="tab" aria-selected={tab === 'history'} onClick={() => setTab('history')}>
            <History size={14} /> Your questions
          </button>
        </div>
        <div className={styles.body} role="tabpanel">
          {tab === 'usage' ? <Usage /> : <HistoryList onOpenAnswer={onOpenAnswer} />}
        </div>
      </aside>
    </>
  );
}

function useLoad<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    setError(null);
    load()
      .then(setData)
      .catch((e: Error) => setError(e.message));
  }, [load]);
  useEffect(reload, [reload]);
  return { data, error, reload, setData };
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={styles.empty}>
      <p>Could not load this: {message}</p>
      <button className={styles.ghost} onClick={onRetry}>
        <RotateCcw size={13} /> Try again
      </button>
    </div>
  );
}

const pct = (v: number | null) => (v == null ? '–' : `${Math.round(v * 100)}%`);
const secs = (v: number | null) => (v == null ? '–' : `${v.toFixed(1)}s`);

function Usage() {
  const { data, error, reload } = useLoad(api.analytics);
  const [showTable, setShowTable] = useState(false);

  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Skeleton />;

  const a: Analytics = data;
  const topMax = Math.max(1, ...a.top_documents.map((d) => d.citations));

  return (
    <div className={styles.usage}>
      <div className={styles.kpis}>
        <Stat label="Questions asked" value={a.queries.toLocaleString()} note={`${a.queries_last_7_days.toLocaleString()} this week`} />
        <Stat label="Documents" value={a.documents.toLocaleString()} note={`${a.chunks.toLocaleString()} chunks`} />
        <Stat label="Avg response" value={secs(a.avg_response_time_seconds)} note={`p95 ${secs(a.p95_response_time_seconds)}`} />
        <Stat
          label="Not answered"
          value={pct(a.not_found_rate)}
          note="documents had no answer"
          title="Share of answers that said the documents did not contain an answer. Lower is better."
        />
      </div>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h3>Questions per day</h3>
          <button className={styles.linkBtn} onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
            <Table2 size={13} /> {showTable ? 'Show chart' : 'Show table'}
          </button>
        </div>
        <p className={styles.sub}>Last 7 days, UTC</p>
        {showTable ? (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Day</th>
                <th>Questions</th>
              </tr>
            </thead>
            <tbody>
              {a.queries_per_day.map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td>{d.queries.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <DailyChart days={a.queries_per_day} />
        )}
      </section>

      <section className={styles.section}>
        <h3>Most cited documents</h3>
        <p className={styles.sub}>How many answers used each document as a source</p>
        {a.top_documents.length === 0 ? (
          <p className={styles.muted}>No answers with sources yet. Ask a question to start the count.</p>
        ) : (
          <ul className={styles.bars}>
            {a.top_documents.map((d) => (
              <li key={d.document_id} title={`${d.filename}: cited in ${plural(d.citations, 'answer')}`}>
                <span className={styles.barName}>{d.filename}</span>
                <span className={styles.barTrack}>
                  <span className={styles.barFill} style={{ width: `${(d.citations / topMax) * 100}%` }} />
                </span>
                <span className={styles.barValue}>{d.citations.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {a.reranked_rate != null && (
        <p className={styles.footnote}>
          {pct(a.reranked_rate)} of recent answers had their sources chosen by the reranker. Figures cover everyone
          using this demo; question text is never shown here.
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, note, title }: { label: string; value: string; note: string; title?: string }) {
  return (
    <div className={styles.stat} title={title}>
      <span className={styles.statLabel}>{label}</span>
      <span className={styles.statValue}>{value}</span>
      <span className={styles.statNote}>{note}</span>
    </div>
  );
}

const loadHistory = () => api.history(30);

/** Plain-text preview of an answer: no markdown symbols or citation markers. */
export const preview = (answer: string) =>
  answer
    .replace(/【[^】]*】/g, '')
    .replace(/\[\d{1,2}\]/g, '')
    .replace(/[*#`>_]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ ([.,;:!?])/g, '$1')
    .trim()
    .slice(0, 140);

function HistoryList({ onOpenAnswer }: { onOpenAnswer: (item: QueryHistoryItem) => void }) {
  const { data, error, reload, setData } = useLoad(loadHistory);
  const [confirming, setConfirming] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  if (error) return <LoadError message={error} onRetry={reload} />;
  if (!data) return <Skeleton />;

  const clear = async () => {
    try {
      await api.clearHistory();
      setData({ total: 0, items: [] });
      setConfirming(false);
    } catch (e) {
      setClearError((e as Error).message);
    }
  };

  if (data.items.length === 0) {
    return (
      <div className={styles.empty}>
        <MessageSquareText size={22} />
        <p>No questions yet. The questions you ask in this browser show up here.</p>
      </div>
    );
  }

  return (
    <div>
      <p className={styles.sub}>
        {plural(data.total, 'question')} asked in this browser. Only you can see these.
      </p>
      <ul className={styles.history}>
        {data.items.map((item) => (
          <li key={item.query_id}>
            <button className={styles.historyItem} onClick={() => onOpenAnswer(item)}>
              <span className={styles.historyQ}>{item.question}</span>
              <span className={styles.historyA}>{preview(item.answer)}</span>
              <span className={styles.historyMeta}>
                {formatDate(item.created_at)} · {plural(item.sources.length, 'source')}
                {item.response_time_seconds != null && ` · ${item.response_time_seconds.toFixed(1)}s`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.clearRow}>
        {confirming ? (
          <>
            <span>Delete all {plural(data.total, 'question')} from your history?</span>
            <button className={styles.danger} onClick={() => void clear()}>
              Delete
            </button>
            <button className={styles.ghost} onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button className={styles.ghost} onClick={() => setConfirming(true)}>
            <Trash2 size={13} /> Clear history
          </button>
        )}
      </div>
      {clearError && <p className={styles.error}>Could not clear history: {clearError}</p>}
    </div>
  );
}

function Skeleton() {
  return (
    <div className={styles.skeleton} aria-label="Loading">
      <span />
      <span />
      <span />
    </div>
  );
}
