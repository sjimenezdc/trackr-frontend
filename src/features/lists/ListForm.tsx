import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { ListItem, ListSummary } from '../../api/types';
import { formatNumber } from '../../lib/format';
import { characterCount, MAX_LIST_DESCRIPTION, MAX_LIST_NAME } from '../../lib/listLimits';
import { useWords } from '../../lib/words/context';
import type { Words } from '../../lib/words/index';
import button from '../../ui/button.module.css';
import { Poster } from '../../ui/Poster';
import { ListBannerPreview } from './ListBanner';
import styles from './ListForm.module.css';

/** What the form makes or changes of a list. */
export interface ListFormValues {
  name: string;
  description: string;
  ranked: boolean;
  visibility: ListSummary['visibility'];
  /** A title of the list as its cover; null for the first covers (lists.md D9). */
  coverTitleId: string | null;
}

/** What went wrong saving, by field: the words to show under each, or for the whole form. */
export interface ListFormProblem {
  name?: string;
  description?: string;
  form?: string;
}

interface Props {
  /** The list's id when changing one, for its preview's colours; null when making one. */
  listId: string | null;
  initial: ListFormValues;
  /** The list's titles, to choose a cover among; none for a new list. */
  items: readonly ListItem[];
  /** Saves; resolves to what was wrong, or to nothing once saved (and the page has moved on). */
  onSave: (values: ListFormValues) => Promise<ListFormProblem | null>;
  /** Deletes the list, when changing one; resolves to whether it was deleted. */
  onDelete?: () => Promise<boolean>;
}

/**
 * Makes or changes a list (lists.md SL7): its banner as it will look, name, description, cover,
 * Ranked, and who can see it (D3, D7, D9); Delete list asks first (D13).
 */
export function ListForm({ listId, initial, items, onSave, onDelete }: Props) {
  const words = useWords();
  const { form } = words.lists;
  const id = useId();
  const [values, setValues] = useState(initial);
  const [problem, setProblem] = useState<ListFormProblem>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const descriptionInput = useRef<HTMLTextAreaElement>(null);
  const change = <K extends keyof ListFormValues>(key: K, value: ListFormValues[K]) =>
    setValues((values) => ({ ...values, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const found = checked(values, words);
    const next = found ?? (await save());
    if (next === null) return;
    setProblem(next);
    if (next.name) nameInput.current?.focus();
    else if (next.description) descriptionInput.current?.focus();
  };
  const save = async (): Promise<ListFormProblem | null> => {
    setProblem({});
    setSaving(true);
    const found = await onSave(values);
    // Saved, the page moves on; still here only if something went wrong.
    if (found) setSaving(false);
    return found;
  };

  const chosen = items.find((item) => item.title.id === values.coverTitleId)?.title;
  const preview = {
    id: listId ?? 'new',
    name: values.name.trim() || form.name,
    visibility: values.visibility,
    itemCount: items.length,
    covers: chosen ? [chosen] : items.slice(0, 4).map((item) => item.title),
  };
  const turningLinkOff = initial.visibility === 'link' && values.visibility === 'private';

  return (
    <>
      <div className={styles.preview}>
        <ListBannerPreview list={preview} />
      </div>
      <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
        <TextField
          id={`${id}-name`}
          label={form.name}
          value={values.name}
          max={MAX_LIST_NAME}
          error={problem.name}
          onChange={(value) => change('name', value)}
        >
          {(props) => (
            <input
              ref={nameInput}
              {...props}
              className={styles.input}
              type="text"
              autoComplete="off"
              required
            />
          )}
        </TextField>
        <TextField
          id={`${id}-description`}
          label={form.description}
          optional={form.optional}
          value={values.description}
          max={MAX_LIST_DESCRIPTION}
          error={problem.description}
          onChange={(value) => change('description', value)}
        >
          {(props) => (
            <textarea ref={descriptionInput} {...props} className={styles.textarea} rows={4} />
          )}
        </TextField>

        {items.length > 0 && (
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>{form.cover}</legend>
            <div className={styles.covers}>
              <label className={styles.cover}>
                <input
                  type="radio"
                  className="visually-hidden"
                  name={`${id}-cover`}
                  checked={values.coverTitleId === null}
                  onChange={() => change('coverTitleId', null)}
                />
                <span className={styles.firstCovers} aria-hidden="true">
                  {items.slice(0, 4).map((item) => (
                    <Poster
                      key={item.title.id}
                      id={item.title.id}
                      name=""
                      coverUrl={item.title.coverUrl}
                    />
                  ))}
                </span>
                <span className={styles.coverName}>{form.firstCovers}</span>
              </label>
              {items.map((item) => (
                <label key={item.title.id} className={styles.cover}>
                  <input
                    type="radio"
                    className="visually-hidden"
                    name={`${id}-cover`}
                    checked={values.coverTitleId === item.title.id}
                    onChange={() => change('coverTitleId', item.title.id)}
                  />
                  <Poster
                    id={item.title.id}
                    name={item.title.name}
                    coverUrl={item.title.coverUrl}
                  />
                  <span className={styles.coverName}>{item.title.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label className={styles.check}>
          <input
            type="checkbox"
            checked={values.ranked}
            onChange={(event) => change('ranked', event.target.checked)}
            aria-describedby={`${id}-ranked`}
          />
          <span className={styles.checkText}>
            {words.lists.ranked}
            <span id={`${id}-ranked`} className={styles.hint}>
              {form.rankedHint}
            </span>
          </span>
        </label>

        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>{form.who}</legend>
          <div className={styles.choices}>
            {(['private', 'link'] as const).map((visibility) => (
              <label key={visibility} className={styles.choice}>
                <input
                  type="radio"
                  name={`${id}-who`}
                  checked={values.visibility === visibility}
                  onChange={() => change('visibility', visibility)}
                  aria-describedby={`${id}-who-${visibility}`}
                />
                <span className={styles.checkText}>
                  {visibility === 'private' ? words.lists.visibility.private : form.anyoneWithLink}
                  <span id={`${id}-who-${visibility}`} className={styles.hint}>
                    {visibility === 'private' ? form.privateHint : form.linkHint}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className={styles.warning} role="status">
            {turningLinkOff ? form.linkOff : ''}
          </p>
        </fieldset>

        <div className={styles.actions}>
          <button type="submit" className={button.button} aria-disabled={saving || undefined}>
            {saving ? form.saving : listId === null ? form.create : form.save}
          </button>
          <p className={styles.formError} role="alert">
            {problem.form ?? ''}
          </p>
        </div>
      </form>
      {onDelete && (
        <div className={styles.danger}>
          <button type="button" className={styles.delete} onClick={() => setDeleting(true)}>
            {form.delete}
          </button>
        </div>
      )}
      {onDelete && deleting && (
        <DeleteSheet name={initial.name} onDelete={onDelete} onClose={() => setDeleting(false)} />
      )}
    </>
  );
}

interface FieldProps {
  id: string;
  value: string;
  onChange: (event: { target: { value: string } }) => void;
  'aria-invalid': boolean | undefined;
  'aria-describedby': string | undefined;
}

/**
 * A text field with its label, its counter once near its limit (lists.md D7), and what is wrong
 * under it.
 */
function TextField({
  id,
  label,
  optional,
  value,
  max,
  error,
  onChange,
  children,
}: {
  id: string;
  label: string;
  optional?: string;
  value: string;
  max: number;
  error: string | undefined;
  onChange: (value: string) => void;
  children: (props: FieldProps) => ReactNode;
}) {
  const words = useWords();
  const { form } = words.lists;
  const count = characterCount(value);
  // From four fifths of the limit on: before, it only gets in the way.
  const near = count >= max * 0.8;
  const described = [near && `${id}-count`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={styles.field}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={id}>
          {label}
          {optional && <span className={styles.optional}>· {optional}</span>}
        </label>
        {near && (
          <span id={`${id}-count`} className={styles.counter} data-over={count > max || undefined}>
            {count > max
              ? form.charactersOver(formatNumber(count - max, words))
              : form.charactersLeft(formatNumber(max - count, words))}
          </span>
        )}
      </div>
      {children({
        id,
        value,
        onChange: (event) => onChange(event.target.value),
        'aria-invalid': error ? true : undefined,
        'aria-describedby': described || undefined,
      })}
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}

/** "Delete Best of 2025?", in a small modal sheet, as a title's menu (lists.md D13). */
function DeleteSheet({
  name,
  onDelete,
  onClose,
}: {
  name: string;
  onDelete: () => Promise<boolean>;
  onClose: () => void;
}) {
  const { lists } = useWords();
  const { form } = lists;
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const lead = useId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    // No close() on the way out (see TrailerSheet): removed from the page, it leaves the top layer.
    if (element && !element.open) element.showModal();
  }, []);

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    // Deleted, the page moves on.
    if (await onDelete()) return;
    setBusy(false);
    setFailed(true);
  };

  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      aria-labelledby={heading}
      aria-describedby={lead}
      onClose={onClose}
    >
      <h2 id={heading} className={styles.sheetTitle}>
        {form.deleteQuestion(name)}
      </h2>
      <p id={lead} className={styles.sheetLead}>
        {form.deleteLead}
      </p>
      <p className={styles.formError} role="alert">
        {failed ? form.deleteFailed : ''}
      </p>
      <div className={styles.sheetActions}>
        <button
          type="button"
          className={styles.confirm}
          aria-disabled={busy || undefined}
          onClick={() => void remove()}
        >
          {busy ? form.deleting : form.deleteConfirm}
        </button>
        <button type="button" className={styles.cancel} onClick={() => dialog.current?.close()}>
          {lists.cancel}
        </button>
      </div>
    </dialog>
  );
}

/** What is wrong before asking the API, as it would answer (lists.md D7); null if nothing. */
function checked(values: ListFormValues, words: Words): ListFormProblem | null {
  const { form } = words.lists;
  const problem: ListFormProblem = {};
  if (values.name.trim() === '') problem.name = form.needsName;
  else if (characterCount(values.name) > MAX_LIST_NAME)
    problem.name = form.tooLong(formatNumber(MAX_LIST_NAME, words));
  if (characterCount(values.description) > MAX_LIST_DESCRIPTION)
    problem.description = form.tooLong(formatNumber(MAX_LIST_DESCRIPTION, words));
  return problem.name || problem.description ? problem : null;
}
