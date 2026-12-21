import { CloudUpload, MessagesSquare, ListChecks, Sparkles } from 'lucide-react';
import type { DocumentInfo } from '../../api/types';
import styles from './Chat.module.css';

function suggestionsFor(count: number): string[] {
  if (count === 1)
    return [
      'Summarise this document in 3 bullet points.',
      'What are the main topics covered?',
      'What conclusions or recommendations does it make?',
    ];
  if (count > 1)
    return [
      'What themes do these documents share?',
      'Compare the key points of each document.',
      'Where do these documents differ?',
    ];
  return [
    'What topics do my documents cover?',
    'Summarise the key points in 3 sentences.',
    'What conclusions or recommendations are made?',
  ];
}

interface Props {
  loaded: boolean;
  total: number;
  selected: DocumentInfo[];
  onAsk: (q: string) => void;
  onUpload: () => void;
}

export function Welcome({ loaded, total, selected, onAsk, onUpload }: Props) {
  if (loaded && total === 0) {
    return (
      <div className={styles.welcome}>
        <div className={styles.welcomeIcon}>
          <Sparkles size={22} />
        </div>
        <h1>Ask your documents anything</h1>
        <p>Upload a document, then ask questions about it in plain English. Every answer cites the passages it came from.</p>
        <ol className={styles.steps}>
          <li>
            <CloudUpload size={16} /> Upload a .txt, .md or .pdf file
          </li>
          <li>
            <ListChecks size={16} /> Tick the documents you want to chat with
          </li>
          <li>
            <MessagesSquare size={16} /> Ask anything and check the sources
          </li>
        </ol>
        <button className={styles.primary} onClick={onUpload}>
          <CloudUpload size={16} /> Upload a document
        </button>
      </div>
    );
  }

  const lead =
    selected.length === 0 ? (
      <>Ask across all {total || ''} documents, or tick specific ones in the library to focus.</>
    ) : selected.length === 1 ? (
      <>
        Ask anything about <strong>{selected[0].filename}</strong>.
      </>
    ) : (
      <>Ask a question across the {selected.length} selected documents.</>
    );

  return (
    <div className={styles.welcome}>
      <div className={styles.welcomeIcon}>
        <Sparkles size={22} />
      </div>
      <h1>Ask your documents anything</h1>
      <p>{loaded ? lead : 'Loading your library…'}</p>
      {loaded && (
        <div className={styles.suggestions}>
          {suggestionsFor(selected.length).map((q) => (
            <button key={q} onClick={() => onAsk(q)}>
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
