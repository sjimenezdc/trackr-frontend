import { Link } from 'react-router';
import type { ListSummary } from '../../api/types';
import { formatPlural } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import styles from './ListRail.module.css';

interface Props {
  lists: readonly ListSummary[];
  /** The list open beside it. */
  currentId: string;
  /** More lists than these: "See all" is offered. */
  hasMore: boolean;
}

/** The user's lists beside the one open, on wide screens only (lists.md D2). */
export function ListRail({ lists: all, currentId, hasMore }: Props) {
  const words = useWords();
  const { lists } = words;
  return (
    <nav className={styles.rail} aria-label={lists.others}>
      <p className={styles.heading}>{lists.yours}</p>
      <ul className={styles.links}>
        {all.map((list) => (
          <li key={list.id}>
            <Link
              className={styles.link}
              to={`/lists/${encodeURIComponent(list.id)}`}
              aria-current={list.id === currentId ? 'page' : undefined}
            >
              <span className={styles.thumb} aria-hidden="true">
                <Poster
                  id={list.covers[0]?.id ?? list.id}
                  name=""
                  coverUrl={list.covers[0]?.coverUrl ?? null}
                />
              </span>
              <span className={styles.text}>
                <span className={styles.name}>{list.name}</span>
                <span className={styles.count}>
                  {formatPlural(list.itemCount, lists.titles, words)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Link className={styles.extra} to="/lists/new">
        <span aria-hidden="true">+&nbsp;</span>
        {lists.newList}
      </Link>
      {hasMore && (
        <Link className={styles.extra} to="/lists" aria-label={lists.seeAllLabel}>
          {lists.seeAll}
        </Link>
      )}
    </nav>
  );
}
