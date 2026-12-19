import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { WatchOptions as Options, WatchService } from '../../api/types';
import { countryName } from '../../lib/country';
import { arrangeServices } from '../../lib/myServices';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { CountrySelect } from '../../ui/CountrySelect';
import { Skeleton } from '../../ui/Skeleton';
import styles from './WatchOptions.module.css';

/** The country it is shown for, and how to choose another (P6). */
export interface CountryChoice {
  country: string;
  onChange: (country: string) => void;
}

interface Problem {
  message: string;
  onRetry: () => void;
}

export type WatchOptionsState =
  | { state: 'loading' }
  | { state: 'error'; message: string; onRetry: () => void }
  | {
      state: 'ready';
      options: Options;
      choice: CountryChoice;
      /** TMDB's ids of the user's services; null when signed out or not known (P12). */
      mine?: ReadonlySet<number> | null;
      /** Another country is loading: `options` are the last ones, shown until it comes. */
      updating?: boolean;
      /** Another country couldn't be loaded. The bar stays, so the choice keeps its focus. */
      problem?: Problem;
    };

const JUSTWATCH = 'https://www.justwatch.com';

/**
 * Where a title can be watched, as one bar (`watch-bar.md`): the first service that streams it as the
 * main button, the others and rent or buy behind "+N", and the country as a chip. Which services,
 * their order and their links are `watch-providers.md` P7 to P10, P12 and P15. A service links to the
 * title's own page on it when known, else to TMDB's page for the country, which links on to it.
 */
export function WatchOptions(props: WatchOptionsState) {
  const { errors } = useWords();
  if (props.state === 'loading') {
    return <Skeleton className={styles.skeleton} />;
  }
  if (props.state === 'error') {
    return (
      <div className={`${styles.bar} ${styles.failed}`}>
        <p className={styles.failedText} role="alert">
          {props.message}
        </p>
        <button type="button" className={styles.quiet} onClick={props.onRetry}>
          {errors.retry}
        </button>
      </div>
    );
  }
  return <Ready {...props} />;
}

function Ready({
  options,
  choice,
  mine = null,
  updating = false,
  problem,
}: Extract<WatchOptionsState, { state: 'ready' }>) {
  const words = useWords();
  const id = useId();
  const country = (
    <CountrySelect
      country={choice.country}
      countries={options.countries}
      onChange={choice.onChange}
      compact
      busy={updating}
    />
  );

  return (
    <section className={styles.watch} aria-labelledby={id} aria-busy={updating}>
      <h2 id={id} className="visually-hidden">
        {words.watch.title}
      </h2>
      <p className="visually-hidden" role="status">
        {updating ? words.watch.loading(countryName(choice.country, words.language)) : ''}
      </p>
      <Offers
        id={id}
        options={options}
        mine={mine}
        updating={updating}
        problem={problem}
        country={country}
      />
      <p className={styles.credit}>
        {words.watch.credit}{' '}
        <a href={JUSTWATCH} target="_blank" rel="noopener">
          JustWatch <span className="visually-hidden">{words.watch.newTab}</span>
        </a>
      </p>
    </section>
  );
}

interface Link {
  service: WatchService;
  href: string;
}

/** The bar for the country the answer is for, and the list "+N" opens under it. */
function Offers({
  id,
  options,
  mine,
  updating,
  problem,
  country,
}: {
  id: string;
  options: Options;
  mine: ReadonlySet<number> | null;
  updating: boolean;
  problem: Problem | undefined;
  country: ReactNode;
}) {
  const words = useWords();
  const { watch } = words;
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  const { link } = options;
  // Subscription first, then free, then with ads (P12); a service in two of them once, and only
  // those there is somewhere to send to.
  const streaming = unique([...options.subscription, ...options.free, ...options.ads]).flatMap(
    (service): Link[] => {
      const href = service.url ?? link;
      return href === null ? [] : [{ service, href }];
    },
  );
  const { main, yours, others, othersLabel } = arrangeServices(
    streaming,
    ({ service }) => service.id,
    mine,
  );
  const rentOrBuy = link !== null && options.rent.length + options.buy.length > 0 ? link : null;
  // "Rent or buy" is in the list when there is a main button, else in the bar itself (D5).
  // Without the last country's services when another failed: only the message, in the same bar, so the
  // country chip is not remounted and keeps its focus.
  const count = problem ? 0 : yours.length + others.length + (main && rentOrBuy ? 1 : 0);
  const listId = `${id}-more`;

  const list = useRef<HTMLDivElement>(null);

  // Escape in the list closes it, and the focus goes back to "+N" (D3).
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !list.current?.contains(document.activeElement)) return;
      setOpen(false);
      more.current?.focus();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  // Open, the bar and its list are one box: the list continues the bar under a line.
  return (
    <div className={`${styles.box} ${open && count > 0 ? styles.open : ''}`}>
      <div className={`${styles.bar} ${problem ? styles.failedBar : ''}`}>
        <div className={`${styles.offers} ${updating ? styles.updating : ''}`} inert={updating}>
          {problem ? (
            <>
              <p className={styles.failedText} role="alert">
                {problem.message}
              </p>
              <button type="button" className={styles.quiet} onClick={problem.onRetry}>
                {words.errors.retry}
              </button>
            </>
          ) : main ? (
            <a
              className={`${button.button} ${styles.main}`}
              href={main.href}
              target="_blank"
              rel="noopener"
            >
              <Logo service={main.service} />
              <span className={styles.name}>{watch.watchOn(main.service.name)}</span>
              <NewTab />
            </a>
          ) : (
            <>
              <p className={styles.none}>{watch.notStreaming}</p>
              {rentOrBuy && (
                <a className={styles.quiet} href={rentOrBuy} target="_blank" rel="noopener">
                  {watch.rentOrBuy}
                  <NewTab />
                </a>
              )}
            </>
          )}
          {count > 0 && (
            <button
              ref={more}
              type="button"
              className={styles.more}
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => setOpen(!open)}
            >
              +{count} <span className="visually-hidden">{watch.moreWays}</span>
            </button>
          )}
        </div>
        {country}
      </div>
      {count > 0 && (
        <div
          ref={list}
          id={listId}
          className={`${styles.list} ${updating ? styles.updating : ''}`}
          hidden={!open}
          inert={updating}
        >
          <Services id={`${id}-yours`} label={watch.alsoYours} services={yours} />
          <Services
            id={`${id}-others`}
            label={othersLabel === 'Elsewhere' ? watch.elsewhere : watch.alsoOn}
            services={others}
          />
          {main && rentOrBuy && (
            <a className={styles.row} href={rentOrBuy} target="_blank" rel="noopener">
              <span className={styles.rowName}>{watch.rentOrBuy}</span>
              <NewTab />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

/** A group of the list under its label. Nothing if there are none. */
function Services({
  id,
  label,
  services,
}: {
  id: string;
  label: string;
  services: readonly Link[];
}) {
  if (services.length === 0) return null;
  return (
    <>
      <span id={id} className={styles.label}>
        {label}
      </span>
      <ul className={styles.services} aria-labelledby={id}>
        {services.map(({ service, href }) => (
          <li key={service.id}>
            <a className={styles.row} href={href} target="_blank" rel="noopener">
              <Logo service={service} />
              <span className={styles.rowName}>{service.name}</span>
              <NewTab />
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The service's name is always beside it: the logo says nothing more. */
function Logo({ service }: { service: WatchService }) {
  if (service.logoUrl === null) return null;
  return <img className={styles.logo} src={service.logoUrl} alt="" width={20} height={20} />;
}

function NewTab() {
  const { watch } = useWords();
  return (
    <>
      <span aria-hidden="true"> ↗</span> <span className="visually-hidden">{watch.newTab}</span>
    </>
  );
}

function unique(services: readonly WatchService[]): WatchService[] {
  const seen = new Set<number>();
  return services.filter(({ id }) => !seen.has(id) && seen.add(id));
}
