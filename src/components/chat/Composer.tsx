import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import styles from './Chat.module.css';

export interface ComposerHandle {
  focus: () => void;
  fill: (text: string) => void;
}

interface Props {
  disabled: boolean;
  placeholder: string;
  onSubmit: (question: string) => void;
  /** When set and an answer is in flight, the send button becomes Stop. */
  onStop?: () => void;
}

const MAX_LEN = 1000;

export const Composer = forwardRef<ComposerHandle, Props>(function Composer({ disabled, placeholder, onSubmit, onStop }, ref) {
  const [value, setValue] = useState('');
  const textarea = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => textarea.current?.focus(),
    fill: (text) => {
      setValue(text);
      textarea.current?.focus();
    },
  }));

  // Grow with the content, up to a limit
  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [value]);

  // "/" focuses the question box from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes(target.tagName)) {
        e.preventDefault();
        textarea.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const question = value.trim();
  const canSend = question.length >= 3 && !disabled;

  const submit = () => {
    if (!canSend) return;
    onSubmit(question);
    setValue('');
  };

  return (
    <div className={styles.composerWrap}>
      <form
        className={styles.composer}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <textarea
          id="question"
          ref={textarea}
          rows={1}
          value={value}
          maxLength={MAX_LEN}
          placeholder={placeholder}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        {disabled && onStop ? (
          <button type="button" className={`${styles.send} ${styles.stop}`} onClick={onStop} aria-label="Stop answer">
            <Square size={13} fill="currentColor" />
          </button>
        ) : (
          <button type="submit" className={styles.send} disabled={!canSend} aria-label="Send question">
            <ArrowUp size={18} />
          </button>
        )}
      </form>
      <div className={styles.composerHint}>
        <span>
          <kbd>Enter</kbd> to send · <kbd>Shift</kbd>+<kbd>Enter</kbd> new line · <kbd>/</kbd> to focus
        </span>
        {value.length > MAX_LEN * 0.8 && (
          <span>
            {value.length}/{MAX_LEN}
          </span>
        )}
      </div>
    </div>
  );
});
