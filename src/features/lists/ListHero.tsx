import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { List, SharedList, Title } from '../../api/types';
import { formatAgo, formatPlural } from '../../lib/format';
import { useTabTitle } from '../../lib/useTabTitle';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ListHero.module.css';

/** How many covers the banner shows side by side. */
const HERO_COVERS = 4;

interface Props {
  list: List;
  /** How many titles it has now: fewer than the list says once some are removed here. */
  itemCount: number;
  /** For "changed 3 days ago"; now if left out. */
  now?: Date;
  /** Opens the search to add titles (lists.md D17); no Add without it. */
  onAdd?: () => void;
  /** Whether Reorder is on (D18), and turns it on or off; no Reorder without it. */
  reordering?: boolean;
  onReorder?: () => void;
}

/**
 * The top of the user's own list (lists.md SL6, option D): its covers as a banner, its name as the
 * page's heading, its description, when it last changed, who can see it, the page's buttons and
 * Edit. Share when anyone with its link can read it (SL10).
 */
export function ListHero({ list, itemCount, now, onAdd, reordering = false, onReorder }: Props) {
  const words = useWords();
  const { lists } = words;
  return (
    <Banner
      name={list.name}
      description={list.description}
      covers={list.covers}
      by={[lists.you, lists.changed(formatAgo(list.updatedAt, now, words))].join(' · ')}
      facts={[
        lists.visibility[list.visibility],
        list.ranked && lists.ranked,
        formatPlural(itemCount, lists.titles, words),
      ]}
    >
      {onAdd && (
        <button type="button" className={styles.action} aria-haspopup="dialog" onClick={onAdd}>
          <span aria-hidden="true">+&nbsp;</span>
          {lists.manage.add}
        </button>
      )}
      {onReorder && (
        <button
          type="button"
          className={styles.action}
          aria-pressed={reordering}
          onClick={onReorder}
        >
          {lists.manage.reorder}
        </button>
      )}
      <Link className={styles.action} to={`/lists/${encodeURIComponent(list.id)}/edit`}>
        {lists.edit}
      </Link>
      {list.visibility === 'link' && list.shareToken && (
        <ShareButton name={list.name} path={`/l/${encodeURIComponent(list.shareToken)}`} />
      )}
    </Banner>
  );
}

/**
 * The top of a list read by its link (lists.md SL10, D5): the same banner, with the owner's first
 * name in place of "You", and nothing to change.
 */
export function SharedListHero({ list, now }: { list: SharedList; now?: Date }) {
  const words = useWords();
  const { lists } = words;
  const owner = list.owner.firstName ?? lists.shared.someone;
  return (
    <Banner
      name={list.name}
      description={list.description}
      covers={list.covers}
      by={[lists.shared.by(owner), lists.changed(formatAgo(list.updatedAt, now, words))].join(
        ' · ',
      )}
      facts={[list.ranked && lists.ranked, formatPlural(list.itemCount, lists.titles, words)]}
    />
  );
}

function Banner({
  name,
  description,
  covers: all,
  by,
  facts,
  children,
}: {
  name: string;
  description: string | null;
  covers: readonly Title[];
  by: string;
  facts: (string | false)[];
  /** The page's buttons; none for a list read by its link. */
  children?: ReactNode;
}) {
  useTabTitle(`${name} · Trackr`);
  const covers = all.slice(0, HERO_COVERS);
  return (
    <header className={styles.hero}>
      <span className={styles.covers} aria-hidden="true">
        {covers.map((title) => (
          <Poster key={title.id} id={title.id} name="" coverUrl={title.coverUrl} />
        ))}
        {covers.length === 0 && <Poster id={name} name="" coverUrl={null} />}
      </span>
      <h1 className={styles.name}>{name}</h1>
      {description && <p className={styles.description}>{description}</p>}
      <p className={styles.by}>{by}</p>
      <ul className={styles.facts}>
        {facts.filter(Boolean).map((fact) => (
          <li key={fact as string}>{fact}</li>
        ))}
      </ul>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  );
}

/**
 * The device's own share sheet where there is one (phones, mostly); else "Copy link", which says
 * when it is copied (lists.md SL10).
 */
function ShareButton({ name, path }: { name: string; path: string }) {
  const { lists } = useWords();
  const [said, setSaid] = useState('');
  const url = new URL(path, window.location.origin).href;
  const canShare = typeof navigator.share === 'function';

  const share = async () => {
    setSaid('');
    if (canShare) {
      try {
        await navigator.share({ title: name, url });
      } catch {
        // Closed without sharing, or refused: nothing to say.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setSaid(lists.shared.copied);
    } catch {
      setSaid(lists.shared.copyFailed);
    }
  };

  return (
    <>
      <button type="button" className={styles.action} onClick={() => void share()}>
        {canShare ? lists.shared.share : lists.shared.copyLink}
      </button>
      {/* Always there, or screen readers miss what appears in it. */}
      <p className={said ? styles.said : 'visually-hidden'} role="status">
        {said}
      </p>
    </>
  );
}

/** The banner's place while the list loads. */
export function ListHeroSkeleton() {
  return <Skeleton className={styles.skeleton} />;
}
