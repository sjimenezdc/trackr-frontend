import type { LibraryItem } from '../../api/types';
import { LibraryCard, LibraryCardSkeleton } from './LibraryCard';
import styles from './LibraryGrid.module.css';

const PLACEHOLDERS = [1, 2, 3, 4, 5, 6];

interface Props {
  items: readonly LibraryItem[];
  language: string | null;
}

/** Titles on the user's list, as a grid of covers. */
export function LibraryGrid({ items, language }: Props) {
  return (
    <ul className={styles.grid}>
      {items.map((item) => (
        <li key={item.title.id}>
          <LibraryCard item={item} language={language} />
        </li>
      ))}
    </ul>
  );
}

/** Takes the place of the grid while it loads. */
export function LibraryGridSkeleton() {
  return (
    <div className={styles.grid} aria-hidden="true" data-testid="library-skeleton">
      {PLACEHOLDERS.map((key) => (
        <LibraryCardSkeleton key={key} />
      ))}
    </div>
  );
}
