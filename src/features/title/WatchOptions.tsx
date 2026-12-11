import { useId } from 'react';
import type { WatchOptions as Options, WatchService } from '../../api/types';
import { countryName } from '../../lib/country';
import { arrangeServices } from '../../lib/myServices';
import button from '../../ui/button.module.css';
import panel from '../../ui/panel.module.css';
import { CountrySelect } from '../../ui/CountrySelect';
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
      /** TMDB's ids of the user's services; null when signed out or not known (P12). */
      mine?: ReadonlySet<number> | null;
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
  mine = null,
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
        <CountrySelect
          country={choice.country}
          countries={options.countries}
          onChange={choice.onChange}
        />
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
          <Offers id={id} options={options} mine={mine} />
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

/** The services and rent or buy, for the country the answer is for. */
function Offers({
  id,
  options,
  mine,
}: {
  id: string;
  options: Options;
  mine: ReadonlySet<number> | null;
}) {
  const { link } = options;
  // Subscription first, then free, then with ads (P12); a service in two of them once, and only
  // those there is somewhere to send to.
  const streaming = unique([...options.subscription, ...options.free, ...options.ads]).flatMap(
    (service) => {
      const href = service.url ?? link;
      return href === null ? [] : [{ service, href }];
    },
  );
  const { main, yours, others, othersLabel } = arrangeServices(
    streaming,
    ({ service }) => service.id,
    mine,
  );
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
      <Services id={`${id}-yours`} label="Also yours" services={yours} />
      <Services id={`${id}-others`} label={othersLabel} services={others} />
      {rentOrBuy && link && (
        <a className={styles.quiet} href={link} target="_blank" rel="noopener">
          Rent or buy
          <NewTab />
        </a>
      )}
    </>
  );
}

/** A row of services under a label. Nothing if there are none. */
function Services({
  id,
  label,
  services,
}: {
  id: string;
  label: string;
  services: readonly { service: WatchService; href: string }[];
}) {
  if (services.length === 0) return null;
  return (
    <div className={styles.also}>
      <span id={id} className={styles.label}>
        {label}
      </span>
      <ul className={styles.services} aria-labelledby={id}>
        {services.map(({ service, href }) => (
          <li key={service.id}>
            <a className={styles.service} href={href} target="_blank" rel="noopener">
              <Logo service={service} />
              {service.name} <span className="visually-hidden">(opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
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
