import { useState } from 'react';
import { errorMessage } from '../../api/errorMessage';
import { getMyServices, listWatchProviders, setMyServices } from '../../api/services';
import { ServiceToggles, ServiceTogglesSkeleton } from '../../features/services/ServiceToggles';
import { allCountries, countryName } from '../../lib/country';
import { shownServices } from '../../lib/myServices';
import { SIGN_IN_PANEL_ID, useCurrentSession } from '../../lib/sessionContext';
import { useAsync } from '../../lib/useAsync';
import { useCountry } from '../../lib/useCountry';
import { useWords } from '../../lib/words/context';
import button from '../../ui/button.module.css';
import { CountrySelect } from '../../ui/CountrySelect';
import { EmptyState } from '../../ui/EmptyState';
import { ErrorState } from '../../ui/ErrorState';
import { PageTitle } from '../../ui/PageTitle';
import styles from './MyServicesPage.module.css';

/** The streaming services the user has, chosen from those of their country (`watch-providers.md` W9). */
export function MyServicesPage() {
  const { account, services } = useWords();
  const { session, signInOffered } = useCurrentSession();

  if (session.status === 'unknown') {
    return (
      <>
        <PageTitle>{account.myServices}</PageTitle>
        <ServiceTogglesSkeleton />
      </>
    );
  }
  if (session.status !== 'signedIn') {
    return (
      <>
        <PageTitle>{account.myServices}</PageTitle>
        <EmptyState
          action={
            signInOffered && (
              <button type="button" className={button.button} popoverTarget={SIGN_IN_PANEL_ID}>
                {account.signIn}
              </button>
            )
          }
        >
          {services.signedOut}
        </EmptyState>
      </>
    );
  }
  // Another user starts again.
  return <Services key={session.user.id} />;
}

interface Saved {
  /** What the API answered to the last change, which replaces what was loaded. */
  ids?: number[];
  saving: boolean;
  /** Worded when shown, so that it follows the language. */
  error: unknown;
}

function Services() {
  const words = useWords();
  const { services } = words;
  const [country, changeCountry] = useCountry();
  const providers = useAsync(country, (signal) => listWatchProviders(country, signal));
  const loaded = useAsync('mine', (signal) => getMyServices(signal));
  const [saved, setSaved] = useState<Saved>({ saving: false, error: null });
  const [all, setAll] = useState(false);

  const head = (
    <>
      <PageTitle>{words.account.myServices}</PageTitle>
      <p className={styles.lead}>{services.lead}</p>
      <div className={styles.bar}>
        <CountrySelect
          country={country}
          countries={allCountries()}
          onChange={(next) => {
            setAll(false);
            changeCountry(next);
          }}
        />
        <p className={styles.status} role="status">
          {saved.saving ? words.title.saving : ''}
        </p>
      </div>
    </>
  );

  const failed =
    loaded.status === 'error' ? loaded : providers.status === 'error' ? providers : null;
  if (failed) {
    return (
      <>
        {head}
        <ErrorState onRetry={failed.retry}>
          {errorMessage(
            failed.error,
            { tooMany: services.tooMany, other: services.loadFailed },
            words,
          )}
        </ErrorState>
      </>
    );
  }
  if (loaded.status !== 'success' || providers.status !== 'success') {
    return (
      <>
        {head}
        <ServiceTogglesSkeleton />
      </>
    );
  }

  const ids = saved.ids ?? loaded.data;
  const mine = new Set(ids);
  const shown = shownServices(providers.data, (service) => service.id, mine, all);

  const toggle = async (id: number) => {
    // The whole list goes, with services of other countries kept as they are.
    const next = mine.has(id) ? ids.filter((each) => each !== id) : [...ids, id];
    setSaved({ ids, saving: true, error: null });
    try {
      setSaved({ ids: await setMyServices(next), saving: false, error: null });
    } catch (error) {
      setSaved({ ids, saving: false, error });
    }
  };

  return (
    <>
      {head}
      {saved.error !== null && (
        <p className={styles.error} role="alert">
          {errorMessage(
            saved.error,
            { tooMany: services.tooMany, other: services.changeFailed },
            words,
          )}
        </p>
      )}
      {providers.data.length === 0 ? (
        <EmptyState>{services.none}</EmptyState>
      ) : (
        <ServiceToggles
          label={services.inCountry(countryName(country, words.language))}
          services={shown}
          mine={mine}
          saving={saved.saving}
          onToggle={(id) => void toggle(id)}
          hidden={providers.data.length - shown.length}
          onShowAll={() => setAll(true)}
        />
      )}
    </>
  );
}
