import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { applyImport, chooseImportRow, keepForAllImportRows } from '../../api/imports';
import type {
  ImportKeepAllInput,
  ImportResultCounts,
  ImportRow,
  ImportRowChoiceInput,
} from '../../api/types';
import { ApplyBar } from '../../features/import/ApplyBar';
import { ImportProblems } from '../../features/import/ImportProblems';
import { ImportProgress } from '../../features/import/ImportProgress';
import { ImportResults } from '../../features/import/ImportResults';
import { applyCounts, groupOf, resultsOf } from '../../features/import/review';
import { ReviewGroups } from '../../features/import/ReviewGroups';
import { rowId } from '../../features/import/ReviewRow';
import { importName } from '../../features/import/sources';
import { formatNumber } from '../../lib/format';
import { SIGN_IN_PANEL_ID, useCurrentSession } from '../../lib/sessionContext';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ImportPage.module.css';
import { FindTitleSheet } from './FindTitleSheet';
import { useImportReview } from './useImportReview';

/** One import, from matching to applied (imports.md D1): its progress, then its review by group. */
export function ImportPage() {
  const words = useWords();
  const { session, signInOffered } = useCurrentSession();
  const back = (
    <Link className={styles.back} to="/library/import">
      {words.imports.back}
    </Link>
  );

  if (session.status === 'unknown') {
    return (
      <>
        {back}
        <PageTitle hidden>{words.imports.title}</PageTitle>
        <Skeleton className={styles.skeleton} />
      </>
    );
  }
  if (session.status !== 'signedIn') {
    return (
      <>
        {back}
        <PageTitle>{words.imports.title}</PageTitle>
        <EmptyState
          action={
            signInOffered && (
              <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
                {words.account.signIn}
              </button>
            )
          }
        >
          {words.imports.signedOut}
        </EmptyState>
      </>
    );
  }
  return (
    <>
      {back}
      <OneImport key={session.user.id} />
    </>
  );
}

function OneImport() {
  const words = useWords();
  const { imports } = words;
  const { importId = '' } = useParams();
  const found = useImportReview(importId);
  const [chosen, setChosen] = useState<ReadonlyMap<number, ImportRow>>(new Map());
  const [finding, setFinding] = useState<ImportRow | null>(null);
  // Where a row went once chosen, for screen readers: its button is gone with it.
  const [said, setSaid] = useState('');
  const [moved, setMoved] = useState<number | null>(null);
  // What applying did, as answered: shown at once, before the rows are read again.
  const [applied, setApplied] = useState<ImportResultCounts | null>(null);

  // Once a row has moved, focus goes to it; to its group's heading if that is folded.
  useEffect(() => {
    if (moved === null) return;
    const element = document.getElementById(rowId(moved));
    const folded = element?.closest('details:not([open])');
    (folded?.querySelector('summary') ?? element)?.focus();
  }, [moved, chosen]);

  if (found.status === 'error') {
    if (found.error instanceof ApiError && found.error.status === 404) {
      return (
        <>
          <PageTitle>{imports.title}</PageTitle>
          <EmptyState>{imports.notFound}</EmptyState>
        </>
      );
    }
    return (
      <>
        <PageTitle>{imports.title}</PageTitle>
        <ErrorState onRetry={found.retry}>
          {errorMessage(
            found.error,
            { tooMany: imports.tooMany, other: imports.importFailed },
            words,
          )}
        </ErrorState>
      </>
    );
  }
  if (found.status !== 'ready') {
    return (
      <>
        <PageTitle hidden>{imports.title}</PageTitle>
        <Skeleton className={styles.skeleton} />
      </>
    );
  }
  const { import: shown, loadingRows, rowsError, retryRows, reload } = found;
  // Rows as chosen since they were loaded.
  const rows = found.rows.map((row) => chosen.get(row.position) ?? row);
  // Every row on the list changes: read them again, then drop what was chosen before.
  const keepAll = async (keep: ImportKeepAllInput['keep']) => {
    await keepForAllImportRows(importId, keep);
    await reload();
    setChosen(new Map());
  };
  const apply = async () => {
    const { results } = await applyImport(importId);
    setApplied(results);
    // The rows get their results; what was answered is shown meanwhile, and if this fails.
    reload().catch(() => undefined);
  };
  const isApplied = applied !== null || shown.status === 'applied';
  // An import applied before: what was done, once every row is in.
  const results = applied ?? (isApplied && !loadingRows ? resultsOf(rows) : null);
  const choose = async (row: ImportRow, choice: ImportRowChoiceInput) => {
    const answer = await chooseImportRow(importId, row.position, choice);
    setChosen((before) => new Map(before).set(answer.position, answer));
    const group = groupOf(answer);
    if (group !== groupOf(row) && group !== null) {
      setSaid(imports.moved(answer.title?.name ?? answer.record.name, imports.groups[group]));
      setMoved(answer.position);
    }
  };
  return (
    <>
      <PageTitle>{importName(shown, words)}</PageTitle>
      <p className={styles.lead} role="status">
        {shown.status === 'matching'
          ? imports.matching
          : loadingRows && applied === null
            ? imports.loadingRows(
                formatNumber(rows.length, words),
                formatNumber(shown.rowCount, words),
              )
            : imports.statuses[isApplied ? 'applied' : shown.status]}
      </p>
      {shown.status === 'matching' && <ImportProgress found={shown} />}
      <ImportProblems found={shown} />
      {results && <ImportResults results={results} focus={applied !== null} />}
      {shown.status === 'ready' && !isApplied && (
        <ReviewGroups rows={rows} onChoose={choose} onFind={setFinding} onKeepAll={keepAll} />
      )}
      {shown.status === 'ready' && !isApplied && !loadingRows && rowsError === null && (
        <ApplyBar {...applyCounts(rows)} onApply={apply} />
      )}
      <p className="visually-hidden" role="status">
        {said}
      </p>
      {finding && (
        <FindTitleSheet
          row={finding}
          onChoose={(titleId) => choose(finding, { titleId })}
          onClose={() => setFinding(null)}
        />
      )}
      {rowsError !== null && (
        <ErrorState onRetry={retryRows}>
          {errorMessage(rowsError, { tooMany: imports.tooMany, other: imports.rowsFailed }, words)}
        </ErrorState>
      )}
    </>
  );
}
