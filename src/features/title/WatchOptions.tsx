import { useId } from 'react';
import type { WatchOptions as Options, WatchService } from '../../api/types';
import { countryName } from '../../lib/country';
import button from '../../ui/button.module.css';
import panel from '../../ui/panel.module.css';
import { Skeleton } from '../../ui/Skeleton';
import styles from './WatchOptions.module.css';

/** The country it is shown for, and how to choose another (P6). */
export interface CountryChoice {
  country: string;
  onChange: (country: string) => void;
}

export type WatchOptionsState =
  | { state: 'loading' }
  | { state: 'error'; message: string; onRetry: () => void }
  | {
      state: 'ready';
      options: Options;
      choice: CountryChoice;
      /** Another country is loading: `options` are the last ones, shown until it comes. */
      updating?: boolean;
      /** Another country couldn't be loaded. The panel stays, so the choice keeps its focus. */
      problem?: { message: string; onRetry: () => void };
    };

const JUSTWATCH = 'https://www.justwatch.com';

/**
 * Where a title can be watched, as design v3 (`watch-providers.md` P7 to P10, P12, P15): one button
 * for the first service that streams it, the others beside it, then rent or buy. A service links to
 * the title's own page on it when known, else to TMDB's page for the country, which links on to it.
 */
export function WatchOptions(props: WatchOptionsState) {
  if (props.state === 'loading') {
    return <Skeleton className={styles.skeleton} />;
  }
  if (props.state === 'error') {
    return (
      <div className={styles.failed} role="alert">
        <p className={styles.message}>{props.message}</p>
        <button type="button" className={styles.retry} onClick={props.onRetry}>
          Try again
        </button>
      </div>
    );
  }
  return <Ready {...props} />;
}

function Ready({
  options,
  choice,
  updating = false,
  problem,
}: Extract<WatchOptionsState, { state: 'ready' }>) {
  const id = useId();

  return (
    <section className={`${panel.panel} ${styles.panel}`} aria-labelledby={id} aria-busy={updating}>
      <div className={styles.head}>
        <h2 id={id} className={styles.heading}>
          Where to watch
        </h2>
        <CountrySelect choice={choice} known={options.countries} />
      </div>
      <p className="visually-hidden" role="status">
        {updating ? `Loading ${countryName(choice.country)}…` : ''}
      </p>
      {problem ? (
        <div className={styles.failed} role="alert">
          <p className={styles.message}>{problem.message}</p>
          <button type="button" className={styles.retry} onClick={problem.onRetry}>
            Try again
          </button>
        </div>
      ) : (
        <div className={updating ? styles.updating : undefined} inert={updating}>
          <Offers id={id} options={options} />
        </div>
      )}
      <p className={styles.credit}>
        Availability from{' '}
        <a href={JUSTWATCH} target="_blank" rel="noopener">
          JustWatch <span className="visually-hidden">(opens in a new tab)</span>
        </a>
      </p>
    </section>
  );
}

/**
 * Every country something is known in for this title, and the chosen one, by name. A native
 * select: it keeps the focus while the panel changes under it.
 */
function CountrySelect({ choice, known }: { choice: CountryChoice; known: readonly string[] }) {
  const id = useId();
  const countries = [...new Set([...known, choice.country])]
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  return (
    <>
      <label htmlFor={id} className="visually-hidden">
        Country
      </label>
      <select
        id={id}
        className={styles.select}
        value={choice.country}
        onChange={(event) => choice.onChange(event.target.value)}
      >
        {countries.map(({ code, name }) => (
          <option key={code} value={code}>
            {name}
          </option>
        ))}
      </select>
    </>
  );
}

/** The services and rent or buy, for the country the answer is for. */
function Offers({ id, options }: { id: string; options: Options }) {
  const { link } = options;
  // Subscription first, then free, then with ads (P12); a service in two of them once, and only
  // those there is somewhere to send to.
  const streaming = unique([...options.subscription, ...options.free, ...options.ads]).flatMap(
    (service) => {
      const href = service.url ?? link;
      return href === null ? [] : [{ service, href }];
    },
  );
  const [main, ...others] = streaming;
  const rentOrBuy = link !== null && options.rent.length + options.buy.length > 0;

  return (
    <>
      {main ? (
        <a
          className={`${button.button} ${styles.main}`}
          href={main.href}
          target="_blank"
          rel="noopener"
        >
          <Logo service={main.service} />
          Watch on {main.service.name}
          <NewTab />
        </a>
      ) : (
        <p className={styles.none}>Not streaming right now.</p>
      )}
      {others.length > 0 && (
        <div className={styles.also}>
          <span id={`${id}-also`} className={styles.label}>
            Also on
          </span>
          <ul className={styles.services} aria-labelledby={`${id}-also`}>
            {others.map(({ service, href }) => (
              <li key={service.id}>
                <a className={styles.service} href={href} target="_blank" rel="noopener">
                  <Logo service={service} />
                  {service.name} <span className="visually-hidden">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {rentOrBuy && link && (
        <a className={styles.quiet} href={link} target="_blank" rel="noopener">
          Rent or buy
          <NewTab />
        </a>
      )}
    </>
  );
}

/** The service's name is always beside it: the logo says nothing more. */
function Logo({ service }: { service: WatchService }) {
  if (service.logoUrl === null) return null;
  return <img className={styles.logo} src={service.logoUrl} alt="" width={20} height={20} />;
}

function NewTab() {
  return (
    <>
      <span aria-hidden="true"> ↗</span>{' '}
      <span className="visually-hidden">(opens in a new tab)</span>
    </>
  );
}

function unique(services: readonly WatchService[]): WatchService[] {
  const seen = new Set<number>();
  return services.filter(({ id }) => !seen.has(id) && seen.add(id));
}
