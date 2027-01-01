import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { useRouteLink } from '../../hooks/useRoute';
import appPhone from '../../assets/app-phone.webp';
import appWide from '../../assets/app-wide.webp';
import { PulseMark } from '../ui/PulseMark';
import { LeaseDemo } from './LeaseDemo';
import styles from './Landing.module.css';

const AUTHOR = 'https://github.com/Navashub';
const REPO = `${AUTHOR}/datapulse-ai`;

const READS = [
  { doc: 'The staff handbook', q: 'How much leave can I carry over?' },
  { doc: 'The 60-page report', q: 'So what do they actually recommend?' },
  { doc: 'The insurance policy', q: 'Am I covered if I lose my phone abroad?' },
  { doc: 'Your own meeting notes', q: 'What did we decide about pricing?' },
];

export function Landing() {
  const open = useRouteLink('app');

  // The API sleeps when idle: wake it now so it is ready by the time the app opens
  useEffect(() => {
    api.health().catch(() => {});
  }, []);

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <header className={styles.nav}>
          <span className={styles.brand}>
            <PulseMark size={30} /> DataPulse AI
          </span>
          <a {...open} className={styles.navLink}>
            Open the app
          </a>
        </header>
        <main className={styles.heroBody}>
          <div className={styles.pitch}>
            <h1>It’s in there somewhere. Just ask.</h1>
            <p>
              Hand over the long document you’ve been putting off. Ask about it the way you’d ask a friend, and get a
              short answer with the exact passage it came from.
            </p>
            <a {...open} className={styles.cta}>
              Ask your own document <ArrowRight size={18} />
            </a>
            <p className={styles.small}>Free, no sign-up. Other visitors can’t see what you upload.</p>
          </div>
          <LeaseDemo />
        </main>
      </div>

      <section className={styles.reads}>
        <h2>For everything you meant to read properly</h2>
        <ul>
          {READS.map(({ doc, q }) => (
            <li key={doc}>
              <span>{doc}</span>
              <q>{q}</q>
            </li>
          ))}
        </ul>
      </section>

      <section className={`on-black ${styles.trust}`}>
        <div className={styles.trustInner}>
          <h2>You don’t have to take its word for it</h2>
          <figure className={styles.shot}>
            <picture>
              <source media="(max-width: 560px)" srcSet={appPhone} width={780} height={1400} />
              <img
                src={appWide}
                width={2560}
                height={1440}
                loading="lazy"
                alt="The DataPulse AI app answering “How much leave can I carry over?” with numbered links to its sources"
              />
            </picture>
            <figcaption>The app itself, with sample documents and a sample answer.</figcaption>
          </figure>
          <div className={styles.points}>
            <div>
              <h3>It shows you where</h3>
              <p>Answers carry small numbers. Click one and you’re reading the original passage, in full.</p>
            </div>
            <div>
              <h3>It can say “I couldn’t find that”</h3>
              <p>It’s told to answer only from your documents, and to say so when the answer isn’t in them.</p>
            </div>
            <div>
              <h3>It reads across files</h3>
              <p>Ask about one document, a handful, or everything at once, and see which file each part came from.</p>
            </div>
          </div>
          <p className={styles.caveat}>It can still get things wrong. For anything that matters, check the passage.</p>
        </div>
      </section>

      <section className={styles.start}>
        <div className={styles.startPitch}>
          <h2>Got something you’ve been avoiding?</h2>
          <p>Bring a PDF, a text file or a Markdown file, up to 10 MB each.</p>
          <a {...open} className={styles.ctaRed}>
            Ask your own document <ArrowRight size={18} />
          </a>
        </div>
        <aside id="privacy" className={styles.notice}>
          <h3>Before you upload</h3>
          <p>
            Your documents belong to this browser: other visitors can’t see them, and neither can your other devices.
            There are no accounts, so if you clear your browsing data you lose access to them, and nobody can get it
            back for you. Delete anything you don’t want kept.
          </p>
          <p>
            To write an answer, the relevant passages are sent to Groq, the AI service behind this demo. For anything
            confidential,{' '}
            <a href={REPO} target="_blank" rel="noopener noreferrer">
              run your own copy from GitHub
            </a>
            .
          </p>
        </aside>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span className={styles.brand}>
            <PulseMark size={26} /> DataPulse AI
          </span>
          <p>
            Built by{' '}
            <a href={AUTHOR} target="_blank" rel="noopener noreferrer">
              Navashub
            </a>
          </p>
          <nav aria-label="Footer">
            <a href="#privacy">Privacy</a>
            <a href={REPO} target="_blank" rel="noopener noreferrer">
              Source on GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
