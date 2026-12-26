import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { ListSummary } from '../../api/types';
import { formatNumber, formatPlural } from '../../lib/format';
import { characterCount, MAX_LIST_NAME, MAX_LIST_NOTE } from '../../lib/listLimits';
import type { Async } from '../../lib/useAsync';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import chips from '../../ui/chips.module.css';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './AddToListSheet.module.css';

/** Where to put the title, and its note. Without a position, at the end. */
export interface NewItem {
  position?: number;
  note: string | null;
}

/** Where the title went, or what to say about why it couldn't. */
export type AddResult = { position: number } | { error: string };

/** The list made, or what to say about why it couldn't be. */
export type CreateResult = { list: ListSummary } | { error: string };

/** How many places a ranked list offers as chips before "Another place" (lists.md D16). */
const PLACES = 5;

type Step = { kind: 'pick' } | { kind: 'new' } | { kind: 'details'; list: ListSummary };

interface Props {
  name: string;
  language: string | null;
  lists: Async<readonly ListSummary[]>;
  onAdd: (list: ListSummary, item: NewItem) => Promise<AddResult>;
  onCreate: (name: string) => Promise<CreateResult>;
  /** It closed: on Escape, Close, or once added. */
  onClose: () => void;
}

/**
 * The sheet that adds a title to a list (lists.md D16): pick a list (each says whether the title is
 * in it and where, D11) or make one; then the place, for a ranked list, and a note. A modal
 * <dialog>: Tab stays inside, Escape closes it.
 */
export function AddToListSheet({ name, language, lists, onAdd, onCreate, onClose }: Props) {
  const { add } = useWords().lists;
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>({ kind: 'pick' });

  useEffect(() => {
    const element = dialog.current;
    // No close() on the way out (see TrailerSheet): removed from the page, it leaves the top layer.
    if (element && !element.open) element.showModal();
  }, []);

  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      className={styles.sheet}
      aria-label={step.kind === 'details' ? add.to(step.list.name) : add.heading(name)}
      onClose={onClose}
    >
      <div className={styles.bar}>
        {step.kind === 'details' ? (
          <h2 className={styles.title}>{add.to(step.list.name)}</h2>
        ) : (
          <div className={styles.heading}>
            <p className={styles.kicker}>{add.button}</p>
            <h2 className={styles.title} lang={language ?? undefined}>
              {name}
            </h2>
          </div>
        )}
        <button type="button" className={styles.close} aria-label={add.close} onClick={close}>
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className={styles.body}>
        {step.kind === 'pick' && (
          <PickList
            lists={lists}
            onPick={(list) => setStep({ kind: 'details', list })}
            onNew={() => setStep({ kind: 'new' })}
          />
        )}
        {step.kind === 'new' && (
          <NewListStep
            onCreate={onCreate}
            onCreated={(list) => setStep({ kind: 'details', list })}
            onBack={() => setStep({ kind: 'pick' })}
          />
        )}
        {step.kind === 'details' && (
          <DetailsStep
            list={step.list}
            onAdd={async (item) => {
              const result = await onAdd(step.list, item);
              if ('position' in result) close();
              return result;
            }}
            onBack={() => setStep({ kind: 'pick' })}
          />
        )}
      </div>
    </dialog>
  );
}

function PickList({
  lists,
  onPick,
  onNew,
}: {
  lists: Async<readonly ListSummary[]>;
  onPick: (list: ListSummary) => void;
  onNew: () => void;
}) {
  const words = useWords();
  const { lists: listWords } = words;
  const { add } = listWords;
  const newList = (
    <button type="button" className={styles.newList} onClick={onNew}>
      <span aria-hidden="true">+</span>
      {listWords.newList}
    </button>
  );

  if (lists.status === 'error') {
    return (
      <div role="alert" className={styles.problem}>
        <p>{listWords.failed}</p>
        <button type="button" className={button.button} onClick={lists.retry}>
          {words.errors.retry}
        </button>
      </div>
    );
  }
  if (lists.status !== 'success') {
    return (
      <div className={styles.lists} aria-busy="true" data-testid="add-lists-skeleton">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className={styles.rowSkeleton} />
        ))}
      </div>
    );
  }
  return (
    <>
      {newList}
      {lists.data.length === 0 ? (
        <p className={styles.none}>{add.none}</p>
      ) : (
        <ul className={styles.lists}>
          {lists.data.map((list) => {
            const cover = list.covers[0];
            const parts = (
              <>
                <span className={styles.thumb} aria-hidden="true">
                  <Poster id={cover?.id ?? list.id} name="" coverUrl={cover?.coverUrl ?? null} />
                </span>
                <span className={styles.rowText}>
                  <span className={styles.rowName}>{list.name}</span>
                  <span className={styles.rowFacts}>
                    {list.contains
                      ? add.alreadyIn(formatNumber(list.contains.position, words))
                      : [
                          list.ranked && listWords.ranked,
                          formatPlural(list.itemCount, listWords.titles, words),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                  </span>
                </span>
              </>
            );
            return (
              <li key={list.id}>
                {/* Already there, it is said and not offered: adding again changes nothing (D11). */}
                {list.contains ? (
                  <div className={styles.row} data-in>
                    {parts}
                  </div>
                ) : (
                  <button type="button" className={styles.row} onClick={() => onPick(list)}>
                    {parts}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function NewListStep({
  onCreate,
  onCreated,
  onBack,
}: {
  onCreate: (name: string) => Promise<CreateResult>;
  onCreated: (list: ListSummary) => void;
  onBack: () => void;
}) {
  const words = useWords();
  const { add, form } = words.lists;
  const id = useId();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (name.trim() === '') return setError(form.needsName);
    if (characterCount(name) > MAX_LIST_NAME)
      return setError(form.tooLong(formatNumber(MAX_LIST_NAME, words)));
    setBusy(true);
    setError(null);
    const result = await onCreate(name);
    if ('list' in result) return onCreated(result.list);
    setBusy(false);
    setError(result.error);
  };
  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      <label className={styles.label} htmlFor={`${id}-name`}>
        {add.newListName}
      </label>
      <input
        id={`${id}-name`}
        className={styles.input}
        type="text"
        autoComplete="off"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- the one thing this step asks.
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error && (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={button.button} aria-disabled={busy || undefined}>
          {busy ? form.saving : form.create}
        </button>
        <button type="button" className={styles.secondary} onClick={onBack}>
          {add.back}
        </button>
      </div>
    </form>
  );
}

function DetailsStep({
  list,
  onAdd,
  onBack,
}: {
  list: ListSummary;
  onAdd: (item: NewItem) => Promise<AddResult>;
  onBack: () => void;
}) {
  const words = useWords();
  const { add, form } = words.lists;
  const id = useId();
  // The places it can take: 1 to one past the last, which is the end.
  const last = list.itemCount + 1;
  const [place, setPlace] = useState<'end' | 'other' | number>('end');
  const [other, setOther] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noteCount = characterCount(note);
  const near = noteCount >= MAX_LIST_NOTE * 0.8;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (noteCount > MAX_LIST_NOTE)
      return setError(form.tooLong(formatNumber(MAX_LIST_NOTE, words)));
    const position =
      place === 'end' ? undefined : place === 'other' ? Math.trunc(Number(other)) : place;
    // An empty or impossible number is the end, as the API puts any place past it.
    const valid = position !== undefined && position >= 1 && position < last ? position : undefined;
    setBusy(true);
    setError(null);
    const result = await onAdd({ position: valid, note: note.trim() || null });
    if ('position' in result) return;
    setBusy(false);
    setError(result.error);
  };

  const numbers = Array.from({ length: Math.min(PLACES, list.itemCount) }, (_, index) => index + 1);
  return (
    <form className={styles.form} onSubmit={(event) => void submit(event)} noValidate>
      {list.ranked && list.itemCount > 0 && (
        <fieldset className={styles.fieldset}>
          <legend className={styles.label}>{add.place}</legend>
          <div className={styles.places}>
            {numbers.map((number) => (
              <label key={number} className={chips.chip}>
                <input
                  type="radio"
                  className={chips.radio}
                  name={`${id}-place`}
                  checked={place === number}
                  onChange={() => setPlace(number)}
                />
                {`#${formatNumber(number, words)}`}
              </label>
            ))}
            {list.itemCount > PLACES && (
              <label className={chips.chip}>
                <input
                  type="radio"
                  className={chips.radio}
                  name={`${id}-place`}
                  checked={place === 'other'}
                  onChange={() => setPlace('other')}
                  aria-label={add.otherPlace}
                />
                <span aria-hidden="true">…</span>
              </label>
            )}
            <label className={chips.chip}>
              <input
                type="radio"
                className={chips.radio}
                name={`${id}-place`}
                checked={place === 'end'}
                onChange={() => setPlace('end')}
              />
              {add.atTheEnd}
            </label>
          </div>
          {place === 'other' && (
            <div className={styles.other}>
              <label className={styles.label} htmlFor={`${id}-other`}>
                {add.placeNumber}
              </label>
              <input
                id={`${id}-other`}
                className={`${styles.input} ${styles.number}`}
                type="number"
                inputMode="numeric"
                min={1}
                max={last}
                value={other}
                onChange={(event) => setOther(event.target.value)}
              />
            </div>
          )}
        </fieldset>
      )}
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={`${id}-note`}>
          {add.note}
          <span className={styles.optional}>· {form.optional}</span>
        </label>
        {near && (
          <span
            id={`${id}-count`}
            className={styles.counter}
            data-over={noteCount > MAX_LIST_NOTE || undefined}
          >
            {noteCount > MAX_LIST_NOTE
              ? form.charactersOver(formatNumber(noteCount - MAX_LIST_NOTE, words))
              : form.charactersLeft(formatNumber(MAX_LIST_NOTE - noteCount, words))}
          </span>
        )}
      </div>
      <textarea
        id={`${id}-note`}
        className={styles.textarea}
        rows={3}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        aria-describedby={near ? `${id}-count` : undefined}
      />
      <p className={styles.error} role="alert">
        {error ?? ''}
      </p>
      <div className={styles.actions}>
        <button type="submit" className={button.button} aria-disabled={busy || undefined}>
          {busy ? add.adding : add.add}
        </button>
        <button type="button" className={styles.secondary} onClick={onBack}>
          {add.back}
        </button>
      </div>
    </form>
  );
}
