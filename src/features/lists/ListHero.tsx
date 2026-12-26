import { Link } from 'react-router';
import type { List } from '../../api/types';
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
 * Edit.
 */
export function ListHero({ list, itemCount, now, onAdd, reordering = false, onReorder }: Props) {
  const words = useWords();
  const { lists } = words;
  useTabTitle(`${list.name} · Trackr`);
  const covers = list.covers.slice(0, HERO_COVERS);
  return (
    <header className={styles.hero}>
      <span className={styles.covers} aria-hidden="true">
        {covers.map((title) => (
          <Poster key={title.id} id={title.id} name="" coverUrl={title.coverUrl} />
        ))}
        {covers.length === 0 && <Poster id={list.id} name="" coverUrl={null} />}
      </span>
      <h1 className={styles.name}>{list.name}</h1>
      {list.description && <p className={styles.description}>{list.description}</p>}
      <p className={styles.by}>
        {[lists.you, lists.changed(formatAgo(list.updatedAt, now, words))].join(' · ')}
      </p>
      <ul className={styles.facts}>
        <li>{lists.visibility[list.visibility]}</li>
        {list.ranked && <li>{lists.ranked}</li>}
        <li>{formatPlural(itemCount, lists.titles, words)}</li>
      </ul>
      <div className={styles.actions}>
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
      </div>
    </header>
  );
}

/** The banner's place while the list loads. */
export function ListHeroSkeleton() {
  return <Skeleton className={styles.skeleton} />;
}
