import type { WatchProvider } from '../../api/types';
import { formatNumber } from '../../lib/format';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { Skeleton } from '../../ui/Skeleton';
import styles from './ServiceToggles.module.css';

interface Props {
  /** What the list is called: "Services in Spain". */
  label: string;
  /** In the order to show them. */
  services: readonly WatchProvider[];
  mine: ReadonlySet<number>;
  /** A change is being saved: the others wait for it. */
  saving: boolean;
  onToggle: (id: number) => void;
  /** How many more "Show all" would show. None: no button. */
  hidden: number;
  onShowAll: () => void;
}

/** A country's services, each a button that says whether the user has it (`aria-pressed`). */
export function ServiceToggles({
  label,
  services,
  mine,
  saving,
  onToggle,
  hidden,
  onShowAll,
}: Props) {
  const words = useWords();
  return (
    <>
      <ul className={styles.services} aria-label={label}>
        {services.map((service) => {
          const pressed = mine.has(service.id);
          return (
            <li key={service.id}>
              <button
                type="button"
                className={styles.toggle}
                aria-pressed={pressed}
                // Not `disabled`, which would take the focus away from the one just pressed.
                aria-disabled={saving}
                onClick={() => {
                  if (!saving) onToggle(service.id);
                }}
              >
                {service.logoUrl === null ? (
                  <span className={styles.noLogo} />
                ) : (
                  <img
                    className={styles.logo}
                    src={service.logoUrl}
                    alt=""
                    width={28}
                    height={28}
                  />
                )}
                {service.name}
                <span className={styles.mark} aria-hidden="true">
                  {pressed ? '✓' : '+'}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <div className={styles.more}>
          <button type="button" className={button.button} onClick={onShowAll}>
            {words.services.showAll(formatNumber(hidden, words))}
          </button>
        </div>
      )}
    </>
  );
}

export function ServiceTogglesSkeleton() {
  return (
    <div className={styles.skeleton} data-testid="services-skeleton">
      {Array.from({ length: 12 }, (_, i) => (
        <Skeleton key={i} className={styles.skeletonChip} />
      ))}
    </div>
  );
}
