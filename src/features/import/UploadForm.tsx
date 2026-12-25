import { useId, useState, type ReactNode } from 'react';
import type { ImportSource } from '../../api/types';
import { acceptFor, sourceHelp, uploadProblem } from './sources';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import styles from './UploadForm.module.css';

interface Props {
  source: ImportSource;
  uploading: boolean;
  /** What went wrong with the last upload, if anything. */
  error: ReactNode;
  /** Called with a file the source can take: picked, and not too large. */
  onUpload: (file: File) => void;
}

/** How to get the service's export, and the file to upload (imports.md D3, D4). */
export function UploadForm({ source, uploading, error, onUpload }: Props) {
  const words = useWords();
  const { imports } = words;
  const input = useId();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const shown = problem ?? error;

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const found = uploadProblem(file, source, words);
        setProblem(found);
        if (found === null && file) onUpload(file);
      }}
    >
      {sourceHelp(source.source, words).map((paragraph) => (
        <p key={paragraph} className={styles.help}>
          {paragraph}
        </p>
      ))}
      <label className={styles.label} htmlFor={input}>
        {imports.file}
      </label>
      <input
        id={input}
        className={styles.file}
        type="file"
        accept={acceptFor(source)}
        aria-invalid={shown ? true : undefined}
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          setProblem(null);
        }}
      />
      <div>
        <button type="submit" className={button.button} disabled={uploading}>
          {uploading ? imports.uploading : imports.upload}
        </button>
      </div>
      {shown ? (
        <div role="alert" className={styles.error}>
          {shown}
        </div>
      ) : null}
    </form>
  );
}
