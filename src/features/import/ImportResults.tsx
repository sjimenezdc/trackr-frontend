import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import type { ImportResultCounts } from '../../api/types';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import panel from '../../ui/panel.module.css';
import styles from './ImportResults.module.css';
import { resultsText } from './review';

interface Props {
  results: ImportResultCounts;
  /** Just applied: focus moves here, as the button that was pressed is gone. */
  focus?: boolean;
}

/** What applying did (imports.md D12): "1,180 added · 12 updated", and "See your Library". */
export function ImportResults({ results, focus = false }: Props) {
  const words = useWords();
  const said = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (focus) said.current?.focus();
  }, [focus]);

  return (
    <div className={`${panel.panel} ${styles.results}`}>
      <p ref={said} className={styles.said} tabIndex={-1}>
        {resultsText(results, words)}
      </p>
      <Link className={button.button} to="/library">
        {words.imports.seeLibrary}
      </Link>
    </div>
  );
}
