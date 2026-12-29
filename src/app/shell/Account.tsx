import { useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../api/errorMessage';
import { languageName } from '../../lib/catalogLanguages';
import { useSession, type SessionStore, type SignedInUser } from '../../lib/session';
import { SIGN_IN_PANEL_ID } from '../../lib/sessionContext';
import { useTheme } from '../../lib/theme';
import { useWords } from '../../lib/words/context';
import { sessionStore } from '../sessionStore';
import { signInFlow } from '../signIn';
import type { SignInFlow } from '../signInFlow';
import { catalogLanguages, changeLanguage } from '../language';
import { themeStore } from '../themeStore';
import styles from './Account.module.css';

/** Choosing the catalogue's language: those it can be read in, and how to change it. */
export interface LanguageChoice {
  languages: readonly string[];
  change(language: string): Promise<void>;
}

interface Props {
  flow?: SignInFlow;
  session?: SessionStore;
  language?: LanguageChoice;
}

const LANGUAGE: LanguageChoice = { languages: catalogLanguages, change: changeLanguage };

/**
 * Sign in, or who is signed in and sign out. Nothing if the website has no Google client, nor
 * until Trackr says whether there is a session: "Sign in" would flash before the account.
 */
export function Account({ flow = signInFlow, session = sessionStore, language = LANGUAGE }: Props) {
  const current = useSession(session);
  if (!flow.offered || current.status === 'unknown') return null;
  return current.status === 'signedIn' ? (
    <AccountMenu user={current.user} flow={flow} language={language} />
  ) : (
    <SignIn flow={flow} />
  );
}

function SignIn({ flow }: { flow: SignInFlow }) {
  const status = useSyncExternalStore(flow.subscribe, flow.status);
  const dark = useTheme(themeStore) === 'dark';
  const button = useRef<HTMLDivElement>(null);
  const words = useWords();
  const { account } = words;

  const open = async () => {
    if (!(await flow.open()) || !button.current) return;
    button.current.replaceChildren();
    flow.renderButton(button.current, {
      theme: dark ? 'filled_black' : 'outline',
      // "Iniciar sesión con Google" when the website is in Spanish (W-D10).
      locale: words.language,
      // The app draws its own button (mobile-app.md D7).
      label: account.signInWithGoogle,
    });
  };

  return (
    <>
      <button type="button" className={styles.signIn} popoverTarget={SIGN_IN_PANEL_ID}>
        {account.signIn}
      </button>
      {/* Loads Google when it opens, whichever button opened it. */}
      <div
        id={SIGN_IN_PANEL_ID}
        popover="auto"
        className={styles.panel}
        onToggle={(event) => {
          if (event.newState === 'open') void open();
        }}
      >
        <p className={styles.lead}>{account.lead}</p>
        <div ref={button} className={styles.google} />
        <p role="status" className={styles.status}>
          {status.state === 'busy' && account.signingIn}
          {status.state === 'error' && account.failed[status.reason]}
        </p>
      </div>
    </>
  );
}

function AccountMenu({
  user,
  flow,
  language,
}: {
  user: SignedInUser;
  flow: SignInFlow;
  language: LanguageChoice;
}) {
  const status = useSyncExternalStore(flow.subscribe, flow.status);
  const { account } = useWords();

  return (
    <>
      <button
        type="button"
        className={styles.avatar}
        popoverTarget="account"
        aria-label={user.name ? account.accountOf(user.name) : account.yourAccount}
      >
        <Avatar user={user} />
      </button>
      <div id="account" popover="auto" className={styles.panel}>
        {user.name && <p className={styles.name}>{user.name}</p>}
        <Link
          to="/services"
          className={styles.item}
          // A link doesn't close the menu it is in: going to the page does.
          onClick={() => document.getElementById('account')?.hidePopover()}
        >
          {account.myServices}
        </Link>
        {language.languages.length > 1 && <Languages user={user} choice={language} />}
        <button
          type="button"
          className={styles.signOut}
          disabled={status.state === 'busy'}
          // Signing out removes this menu, which closes it.
          onClick={() => void flow.signOut()}
        >
          {account.signOut}
        </button>
        <p role="status" className={styles.status}>
          {status.state === 'busy' && account.signingOut}
          {status.state === 'error' && account.failed[status.reason]}
        </p>
      </div>
    </>
  );
}

/**
 * The languages of titles, each named in itself. Choosing one makes it the account's; what is on
 * screen then loads again in it.
 */
function Languages({ user, choice }: { user: SignedInUser; choice: LanguageChoice }) {
  const words = useWords();
  const { account } = words;
  // The error, not its message: the message is said in the words of the moment.
  const [state, setState] = useState<{ busy: boolean; error: unknown }>({
    busy: false,
    error: null,
  });

  const change = async (language: string) => {
    setState({ busy: true, error: null });
    try {
      await choice.change(language);
      setState({ busy: false, error: null });
    } catch (error) {
      setState({ busy: false, error });
    }
  };

  return (
    <fieldset className={styles.languages} disabled={state.busy}>
      <legend className={styles.legend}>{account.languages}</legend>
      {choice.languages.map((language) => (
        <label key={language} className={styles.language} lang={language}>
          <input
            type="radio"
            name="catalogue-language"
            value={language}
            checked={user.language === language}
            onChange={() => void change(language)}
          />
          {languageName(language, choice.languages)}
        </label>
      ))}
      <p role="status" className={styles.status}>
        {state.busy && account.changingLanguage}
        {state.error !== null &&
          errorMessage(
            state.error,
            { tooMany: account.languageTooMany, other: account.languageFailed },
            words,
          )}
      </p>
    </fieldset>
  );
}

function Avatar({ user }: { user: SignedInUser }) {
  const [broken, setBroken] = useState(false);
  if (user.picture && !broken) {
    return (
      // Google's pictures may refuse requests that say where they come from.
      <img
        className={styles.picture}
        src={user.picture}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
      />
    );
  }
  const initial = (user.name ?? '?').trim().charAt(0).toUpperCase();
  return <span aria-hidden="true">{initial}</span>;
}
