import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import {
  deleteImport,
  listImports,
  listImportSources,
  rejectedProblems,
  startImport,
} from '../../api/imports';
import type { Import, ImportSource } from '../../api/types';
import { PastImports } from '../../features/import/PastImports';
import { SourcePicker } from '../../features/import/SourcePicker';
import { UploadForm } from '../../features/import/UploadForm';
import { contentTypeFor, formatMaxSize, sourceName } from '../../features/import/sources';
import { SIGN_IN_PANEL_ID, useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import button from '../../ui/button.module.css';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import { Section } from '../../ui/Section';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ImportPage.module.css';

/** Where to import from, how, the upload, and the user's past imports (imports.md D1 to D4, D13). */
export function ImportsPage() {
  const words = useWords();
  const { session, signInOffered } = useCurrentSession();

  const head = (
    <>
      <Link className={styles.back} to="/library">
        {words.library.back}
      </Link>
      <PageTitle>{words.imports.title}</PageTitle>
    </>
  );
  if (session.status === 'unknown') {
    return (
      <>
        {head}
        <Skeleton className={styles.skeleton} />
      </>
    );
  }
  if (session.status !== 'signedIn') {
    return (
      <>
        {head}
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
      {head}
      {/* Another user starts again. */}
      <Imports key={session.user.id} />
    </>
  );
}

function Imports() {
  const words = useWords();
  const { imports } = words;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // At once, and in the address for a reload: the address changes a moment later.
  const [picked, setPicked] = useState(params.get('source'));
  const sources = useAsync('sources', (signal) => listImportSources(signal));
  const past = useAsync('imports', (signal) => listImports(signal));
  const [uploading, setUploading] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  // Deleted here: gone at once, without reading the list again.
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set());
  const [said, setSaid] = useState('');
  const shownPast = past.status === 'success' ? past.data.filter(({ id }) => !deleted.has(id)) : [];

  const remove = async (importId: string) => {
    await deleteImport(importId);
    setDeleted((before) => new Set(before).add(importId));
    setSaid(imports.deleted);
  };

  const chosen =
    sources.status === 'success'
      ? (sources.data.find(({ source }) => source === picked) ?? null)
      : null;

  const upload = async (source: ImportSource, file: File) => {
    setUploading(true);
    setFailure(null);
    try {
      const started = await startImport(source.source, file, contentTypeFor(file, source));
      await navigate(`/library/import/${started.id}`);
    } catch (error) {
      setFailure(error);
      setUploading(false);
      // A 409: the one being matched is now in the list, to link to.
      past.refresh();
    }
  };

  return (
    <>
      <p className={styles.lead}>{imports.lead}</p>
      {sources.status === 'error' ? (
        <ErrorState onRetry={sources.retry}>
          {errorMessage(
            sources.error,
            { tooMany: imports.tooMany, other: imports.loadFailed },
            words,
          )}
        </ErrorState>
      ) : sources.status !== 'success' ? (
        <Skeleton className={styles.skeleton} />
      ) : (
        <SourcePicker
          sources={sources.data}
          value={chosen?.source ?? null}
          onChange={(source) => {
            setFailure(null);
            setPicked(source);
            setParams({ source }, { replace: true });
          }}
        />
      )}
      {chosen && (
        <Section title={sourceName(chosen.source)}>
          <UploadForm
            key={chosen.source}
            source={chosen}
            uploading={uploading}
            error={failure === null ? null : uploadFailure(failure, chosen, shownPast, words)}
            onUpload={(file) => void upload(chosen, file)}
          />
        </Section>
      )}
      {past.status === 'error' ? (
        <Section title={imports.past}>
          <ErrorState onRetry={past.retry}>
            {errorMessage(
              past.error,
              { tooMany: imports.tooMany, other: imports.pastFailed },
              words,
            )}
          </ErrorState>
        </Section>
      ) : shownPast.length > 0 ? (
        <Section title={imports.past}>
          <PastImports imports={shownPast} onDelete={remove} />
        </Section>
      ) : null}
      <p className="visually-hidden" role="status">
        {said}
      </p>
    </>
  );
}

/** Why the upload failed, in words (imports.md D4): another being matched, too large, nothing read. */
function uploadFailure(
  error: unknown,
  source: ImportSource,
  past: readonly Import[],
  words: Words,
): ReactNode {
  const { imports } = words;
  if (error instanceof ApiError && error.status === 409) {
    const busy = past.find(({ status }) => status === 'matching');
    return (
      <p>
        {imports.busy}{' '}
        {busy && (
          <Link className={styles.inline} to={`/library/import/${busy.id}`}>
            {imports.seeBusy}
          </Link>
        )}
      </p>
    );
  }
  if (error instanceof ApiError && error.status === 413) {
    return <p>{imports.tooLarge(formatMaxSize(source, words))}</p>;
  }
  if (error instanceof ApiError && error.status === 422) {
    const problems = rejectedProblems(error);
    return (
      <>
        <p>{imports.rejected}</p>
        {problems.length > 0 && (
          <ul>
            {problems.map((problem, index) => {
              const at = imports.at(problem.row, problem.file);
              const reason = imports.reasons[problem.reason] ?? problem.reason;
              return <li key={index}>{at ? `${at}: ${reason}` : reason}</li>;
            })}
          </ul>
        )}
      </>
    );
  }
  return (
    <p>{errorMessage(error, { tooMany: imports.tooMany, other: imports.uploadFailed }, words)}</p>
  );
}
