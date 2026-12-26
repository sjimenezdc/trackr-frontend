import { Link } from 'react-router';
import type { ListSummary } from '../../api/types';
import { formatPlural } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import { Poster } from '../../ui/Poster';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ListBanner.module.css';

/** How many covers a banner shows side by side. */
const BANNER_COVERS = 3;

/**
 * A list as a banner card (lists.md D2): its first covers side by side, its name, who can see it
 * and how many titles it has. Opens the list.
 */
export function ListBanner({ list }: { list: ListSummary }) {
  return (
    <Link className={styles.banner} to={`/lists/${encodeURIComponent(list.id)}`}>
      <BannerParts list={list} />
    </Link>
  );
}

/**
 * How a list's banner will look, while it is made or changed: not a link, and hidden from screen
 * readers, as the form says the same.
 */
export function ListBannerPreview({ list }: { list: BannerList }) {
  return (
    <div className={styles.banner} aria-hidden="true">
      <BannerParts list={list} />
    </div>
  );
}

/** What a banner shows of a list. */
type BannerList = Pick<ListSummary, 'id' | 'name' | 'visibility' | 'itemCount' | 'covers'>;

function BannerParts({ list }: { list: BannerList }) {
  const words = useWords();
  const { lists } = words;
  const covers = list.covers.slice(0, BANNER_COVERS);
  return (
    <>
      <span className={styles.covers} aria-hidden="true">
        {covers.map((title) => (
          <Poster key={title.id} id={title.id} name="" coverUrl={title.coverUrl} />
        ))}
        {covers.length === 0 && <Poster id={list.id} name="" coverUrl={null} />}
      </span>
      <span className={styles.name}>{list.name}</span>
      <span className={styles.summary}>
        {[
          lists.visibility[list.visibility],
          formatPlural(list.itemCount, lists.titles, words),
        ].join(' · ')}
      </span>
    </>
  );
}

/** A banner's place while lists load. */
export function ListBannerSkeleton() {
  return <Skeleton className={styles.skeleton} />;
}

/** A banner-sized link to make a list: "New list", or "Make your first list" when there is none. */
export function NewListCard({ first = false }: { first?: boolean }) {
  const { lists } = useWords();
  return (
    <Link className={`${styles.banner} ${styles.new}`} to="/lists/new">
      <span aria-hidden="true">+</span>
      {first ? lists.first : lists.newList}
    </Link>
  );
}
