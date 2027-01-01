import { useState } from 'react';
import styles from './Landing.module.css';

const CLAUSES = [
  { n: 4, title: 'Deposit', text: 'The deposit is returned within 14 days of the keys being handed back, less the cost of any damage beyond normal wear.' },
  { n: 7, title: 'Repairs', text: 'The landlord will repair heating and hot water within 48 hours of the tenant reporting a fault.' },
  { n: 9, title: 'Pets', text: 'One cat or small dog may be kept, provided the tenant tells the landlord in writing beforehand.' },
];

const QUESTIONS: { q: string; a: string; clause: number | null }[] = [
  { q: 'Can I get a cat?', a: 'Yes, one cat is fine. Just tell your landlord in writing first.', clause: 9 },
  { q: 'Who fixes the boiler?', a: 'Your landlord does, within 48 hours of you reporting it.', clause: 7 },
  { q: 'When do I get my deposit back?', a: 'Within 14 days of handing back the keys, minus any damage beyond normal wear.', clause: 4 },
  { q: 'Can I paint the walls?', a: 'I could not find an answer in this document. It’s worth asking your landlord.', clause: null },
];

/** A made-up lease people can question right on the page. Nothing here calls the API. */
export function LeaseDemo() {
  const [picked, setPicked] = useState(0);
  const { a, clause } = QUESTIONS[picked];

  return (
    <figure className={styles.demo}>
      <div className={styles.ask}>
        <p className={styles.askLabel}>Try an example: made-up lease, scripted answers</p>
        <div className={styles.questions}>
          {QUESTIONS.map(({ q }, i) => (
            <button key={q} aria-pressed={i === picked} onClick={() => setPicked(i)}>
              {q}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          <p key={picked} className={styles.reply}>
            {a}
            {clause !== null && <span className={styles.found}>Found in clause {clause}</span>}
          </p>
        </div>
      </div>
      <div className={styles.paper}>
        <p className={styles.paperTitle}>Tenancy agreement</p>
        {CLAUSES.map((c) => (
          <p key={c.n} className={styles.clause} data-found={c.n === clause}>
            <strong>
              {c.n}. {c.title}
            </strong>
            <span>{c.text}</span>
          </p>
        ))}
      </div>
    </figure>
  );
}
