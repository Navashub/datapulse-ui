import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChevronRight, CircleAlert, Copy, Check, ListOrdered, RotateCcw, Square, Zap } from 'lucide-react';
import type { QueryResponse } from '../../api/types';
import { plural, shortModelName } from '../../lib/format';
import { PulseLine } from '../ui/PulseMark';
import styles from './Chat.module.css';

/** The question, set as the heading of the answer that follows it. */
export function UserMessage({ text, scope }: { text: string; scope: string }) {
  return (
    <div className={styles.question}>
      <h2>{text}</h2>
      <p>{scope}</p>
    </div>
  );
}

export function AssistantMessage({
  response,
  streaming = false,
  stopped = false,
  activeSource = null,
  onOpenSource,
  onShowSources,
}: {
  response: QueryResponse;
  /** Tokens are still arriving: show a caret and hold back the footer. */
  streaming?: boolean;
  /** The person pressed Stop: the answer is incomplete. */
  stopped?: boolean;
  /** Index of the source open in the docked panel, so its citations can be marked. */
  activeSource?: number | null;
  onOpenSource: (index: number) => void;
  /** Set when a docked panel lists the sources; otherwise they expand in place. */
  onShowSources?: () => void;
}) {
  const [showSources, setShowSources] = useState(false);
  const [copied, setCopied] = useState(false);
  const docCount = new Set(response.sources.map((s) => s.document_id)).size;
  // Punctuation after a citation moves into its link, so the two never split across lines
  const answer = linkCitations(response.answer, response.sources.length).replace(
    /\[(\d+)\]\((#cite-\d+)\)([.,;:!?])/g,
    '[$1$3]($2)',
  );

  const copy = async () => {
    await navigator.clipboard.writeText(response.answer);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className={styles.message}>
      <div className={`${styles.answer} ${streaming ? styles.streaming : ''}`} aria-busy={streaming}>
        {streaming && !response.answer && <span className={styles.writing}>Writing an answer…</span>}
        <Markdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ href, children, ...props }) => {
              const cite = href?.match(/^#cite-(\d+)$/);
              if (cite) {
                const n = Number(cite[1]);
                return (
                  <span className={styles.citeWrap}>
                    <button
                      className={`${styles.citation} ${activeSource === n - 1 ? styles.citationActive : ''}`}
                      onClick={() => onOpenSource(n - 1)}
                      title={`Source ${n}: ${response.sources[n - 1].filename}`}
                      aria-label={`Open source ${n}`}
                    >
                      {n}
                    </button>
                    {String(children).replace(/^\d+/, '')}
                  </span>
                );
              }
              return (
                <a href={href} {...props} target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              );
            },
            table: (props) => (
              <div className={styles.tableWrap}>
                <table {...props} />
              </div>
            ),
          }}
        >
          {answer}
        </Markdown>
      </div>

      {response.sources.length > 0 && (
        <div className={styles.sources}>
          <button
            className={styles.sourcesToggle}
            onClick={onShowSources ?? (() => setShowSources((v) => !v))}
            aria-expanded={onShowSources ? undefined : showSources}
          >
            <ChevronRight size={14} className={showSources ? styles.rotated : ''} />
            {plural(response.sources.length, 'source')} from {plural(docCount, 'document')}
          </button>
          {response.reranking_applied && (
            <span
              className={styles.rerankedTag}
              title="A cross-encoder re-read the closest matches and picked the most relevant, in this order"
            >
              <ListOrdered size={12} /> Reranked
            </span>
          )}
          {showSources && !onShowSources && (
            <div className={styles.sourceGrid}>
              {response.sources.map((s, i) => (
                <button key={`${s.document_id}-${s.chunk_index}`} className={styles.sourceCard} onClick={() => onOpenSource(i)}>
                  <span className={styles.sourceHead}>
                    <span className={styles.sourceNum}>{i + 1}</span>
                    <span className={styles.sourceName}>{s.filename}</span>
                    {s.score != null && <span className={styles.sourceScore}>{Math.round(s.score * 100)}%</span>}
                  </span>
                  <span className={styles.sourceText}>{s.text}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {!streaming && (
        <div className={styles.metaRow}>
          {stopped ? (
            <span className={styles.stoppedTag}>
              <Square size={10} /> Stopped
            </span>
          ) : (
            <>
              <span>
                <Zap size={12} /> {response.response_time_seconds.toFixed(1)}s
              </span>
              <span>{shortModelName(response.model_used)}</span>
            </>
          )}
          <button onClick={copy} className={styles.metaBtn}>
            {copied ? <Check size={12} /> : <Copy size={12} />} {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Turn the model's source citations ("[2]", or gpt-oss style "【2†source】")
 * into markdown links that render as clickable citation buttons.
 * Numbers outside 1..count are left as plain text.
 */
export function linkCitations(answer: string, count: number): string {
  return answer
    .replace(/【(\d{1,2})[^】]*】/g, '[$1]')
    .replace(/\[(\d{1,2})\](?!\()/g, (match, n: string) => {
      const i = Number(n);
      return i >= 1 && i <= count ? `[${i}](#cite-${i})` : match;
    });
}

/** Indexes of the sources an answer actually cites. */
export function citedSources(answer: string, count: number): Set<number> {
  return new Set([...linkCitations(answer, count).matchAll(/\(#cite-(\d+)\)/g)].map((m) => Number(m[1]) - 1));
}

export function ErrorMessage({
  title,
  hint,
  onRetry,
}: {
  title: string;
  hint: string;
  onRetry?: () => void;
}) {
  return (
    <div className={styles.message}>
      <div className={styles.errorCard}>
        <strong>
          <CircleAlert size={16} /> {title}
        </strong>
        <span>{hint}</span>
        {onRetry && (
          <button onClick={onRetry} className={styles.retryBtn}>
            <RotateCcw size={13} /> Try again
          </button>
        )}
      </div>
    </div>
  );
}

// Shown until the sources arrive; after that the answer streams in its place
const THINKING_STEPS = ['Searching your documents…', 'Finding the most relevant passages…'];

export function Thinking() {
  const [step, setStep] = useState(0);
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const t1 = setInterval(() => setStep((s) => Math.min(s + 1, THINKING_STEPS.length - 1)), 1600);
    const t2 = setTimeout(() => setSlow(true), 10_000);
    return () => {
      clearInterval(t1);
      clearTimeout(t2);
    };
  }, []);

  return (
    <div className={styles.message} aria-live="polite">
      <div className={styles.thinking}>
        <PulseLine className={styles.pulse} running />
        {slow ? 'Still working (the server may be waking up)…' : THINKING_STEPS[step]}
      </div>
    </div>
  );
}
