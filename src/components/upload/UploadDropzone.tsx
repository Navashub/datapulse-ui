import { useRef, useState, type DragEvent } from 'react';
import { CloudUpload } from 'lucide-react';
import { ACCEPTED_EXTENSIONS } from '../../lib/format';
import styles from './Upload.module.css';

export function UploadDropzone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
  };

  return (
    <>
      <button
        type="button"
        className={`${styles.dropzone} ${dragging ? styles.dragging : ''}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <span className={styles.dropIcon}>
          <CloudUpload size={20} />
        </span>
        <span className={styles.dropTitle}>
          <strong>Click to upload</strong> or drag files here
        </span>
        <span className={styles.dropHint}>.txt, .md or .pdf · up to 10 MB each</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={ACCEPTED_EXTENSIONS.join(',')}
        data-testid="file-input"
        onChange={(e) => {
          if (e.target.files?.length) onFiles([...e.target.files]);
          e.target.value = '';
        }}
      />
    </>
  );
}
