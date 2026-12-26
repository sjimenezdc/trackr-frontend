import { useNavigate, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import { createList, deleteList, getMyList, updateList } from '../../api/lists';
import type { List, ListUpdate } from '../../api/types';
import { ListForm, type ListFormProblem, type ListFormValues } from '../../features/lists/ListForm';
import { ListNotFound, ListsSignedOut } from '../../features/lists/ListStates';
import { formatNumber } from '../../lib/format';
import { MAX_LIST_DESCRIPTION, MAX_LIST_NAME } from '../../lib/listLimits';
import { useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ListFormPage.module.css';

const NEW_LIST: ListFormValues = {
  name: '',
  description: '',
  ranked: false,
  visibility: 'private',
  coverTitleId: null,
};

/** `/lists/new` and `/lists/:listId/edit`: makes a list, or changes one of the user's (SL7). */
export function ListFormPage() {
  const { listId } = useParams();
  const { session, signInOffered } = useCurrentSession();

  if (session.status === 'unknown') return <FormSkeleton />;
  if (session.status !== 'signedIn') return <ListsSignedOut signInOffered={signInOffered} />;
  return listId === undefined ? (
    <NewList />
  ) : (
    <EditList key={listId} userId={session.user.id} listId={listId} />
  );
}

function NewList() {
  const words = useWords();
  const navigate = useNavigate();
  const save = async (values: ListFormValues): Promise<ListFormProblem | null> => {
    try {
      const { id } = await createList({
        name: values.name,
        description: values.description,
        ranked: values.ranked,
        visibility: values.visibility,
      });
      // The form isn't a step to go back to: the list takes its place.
      await navigate(`/lists/${encodeURIComponent(id)}`, { replace: true });
      return null;
    } catch (error) {
      return problemOf(error, words);
    }
  };
  return (
    <>
      <PageTitle>{words.lists.newList}</PageTitle>
      <ListForm listId={null} initial={NEW_LIST} items={[]} onSave={save} />
    </>
  );
}

function EditList({ userId, listId }: { userId: string; listId: string }) {
  const words = useWords();
  const navigate = useNavigate();
  const list = useAsync(`edit list ${userId} ${listId}`, (signal) => getMyList(listId, signal));

  if (list.status === 'error') {
    if (isNotFound(list.error)) return <ListNotFound />;
    return (
      <>
        <PageTitle>{words.lists.edit}</PageTitle>
        <ErrorState onRetry={list.retry}>
          {errorMessage(
            list.error,
            { tooMany: words.lists.tooMany, other: words.lists.listFailed },
            words,
          )}
        </ErrorState>
      </>
    );
  }
  if (list.status !== 'success') return <FormSkeleton />;

  const saved = list.data.data;
  const initial = valuesOf(saved);
  const listPath = `/lists/${encodeURIComponent(listId)}`;
  const save = async (values: ListFormValues): Promise<ListFormProblem | null> => {
    try {
      const change = changeOf(initial, values);
      if (Object.keys(change).length > 0) await updateList(listId, change);
      await back(listPath);
      return null;
    } catch (error) {
      return problemOf(error, words);
    }
  };
  const remove = async (): Promise<boolean> => {
    try {
      await deleteList(listId);
      await navigate('/lists', { replace: true });
      return true;
    } catch {
      return false;
    }
  };
  // To the list, where Edit was: back, so that Back from there doesn't come here again.
  const back = (to: string) =>
    (window.history.state as { idx?: number } | null)?.idx
      ? navigate(-1)
      : navigate(to, { replace: true });

  return (
    <>
      <PageTitle>{words.lists.edit}</PageTitle>
      <ListForm
        listId={listId}
        initial={initial}
        items={saved.items}
        onSave={save}
        onDelete={remove}
      />
    </>
  );
}

function FormSkeleton() {
  return (
    <div data-testid="list-form-skeleton" aria-busy="true">
      <Skeleton className={styles.skeleton} />
    </div>
  );
}

function valuesOf(list: List): ListFormValues {
  return {
    name: list.name,
    description: list.description ?? '',
    ranked: list.ranked,
    visibility: list.visibility,
    coverTitleId: list.coverTitleId,
  };
}

/** Only what changed: what is left out stays as it is (`updateList`). */
function changeOf(initial: ListFormValues, values: ListFormValues): ListUpdate {
  const change: ListUpdate = {};
  if (values.name !== initial.name) change.name = values.name;
  if (values.description !== initial.description) change.description = values.description;
  if (values.ranked !== initial.ranked) change.ranked = values.ranked;
  if (values.visibility !== initial.visibility) change.visibility = values.visibility;
  if (values.coverTitleId !== initial.coverTitleId) change.coverTitleId = values.coverTitleId;
  return change;
}

/**
 * What the API's answer says was wrong, as the form shows it: under the name or the description
 * for their limits (lists.md D7), else for the whole form.
 */
function problemOf(error: unknown, words: Words): ListFormProblem {
  const { form } = words.lists;
  if (error instanceof ApiError && error.status === 422) {
    const detail = error.problem?.detail ?? '';
    const paths = (error.problem?.errors ?? []).map(({ path }) => path);
    if (detail.startsWith('A list needs a name')) return { name: form.needsName };
    if (detail.startsWith('The name') || paths.includes('/body/name'))
      return { name: form.tooLong(formatNumber(MAX_LIST_NAME, words)) };
    if (detail.startsWith('The description') || paths.includes('/body/description'))
      return { description: form.tooLong(formatNumber(MAX_LIST_DESCRIPTION, words)) };
    if (detail.startsWith('You can have at most')) return { form: form.tooManyLists };
  }
  return {
    form: errorMessage(error, { tooMany: words.lists.tooMany, other: form.saveFailed }, words),
  };
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
