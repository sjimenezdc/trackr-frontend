import { useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { useSession, type SessionStore, type SignedInUser } from '../../lib/session';
import { SIGN_IN_PANEL_ID } from '../../lib/sessionContext';
import { useTheme } from '../../lib/theme';
import { sessionStore } from '../sessionStore';
import { signInFlow } from '../signIn';
import type { SignInFlow } from '../signInFlow';
import { themeStore } from '../themeStore';
import styles from './Account.module.css';

interface Props {
  flow?: SignInFlow;
  session?: SessionStore;
}

/**
 * Sign in, or who is signed in and sign out. Nothing if the website has no Google client, nor
 * until Trackr says whether there is a session: "Sign in" would flash before the account.
 */
export function Account({ flow = signInFlow, session = sessionStore }: Props) {
  const current = useSession(session);
  if (!flow.offered || current.status === 'unknown') return null;
  return current.status === 'signedIn' ? (
    <AccountMenu user={current.user} flow={flow} />
  ) : (
    <SignIn flow={flow} />
  );
}

function SignIn({ flow }: { flow: SignInFlow }) {
  const status = useSyncExternalStore(flow.subscribe, flow.status);
  const dark = useTheme(themeStore) === 'dark';
  const button = useRef<HTMLDivElement>(null);

  const open = async () => {
    if (!(await flow.open()) || !button.current) return;
    button.current.replaceChildren();
    flow.renderButton(button.current, { theme: dark ? 'filled_black' : 'outline' });
  };

  return (
    <>
      <button type="button" className={styles.signIn} popoverTarget={SIGN_IN_PANEL_ID}>
        Sign in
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
        <p className={styles.lead}>Sign in to see what you are watching and your list.</p>
        <div ref={button} className={styles.google} />
        <p role="status" className={styles.status}>
          {status.state === 'busy' && 'Signing in…'}
          {status.state === 'error' && status.message}
        </p>
      </div>
    </>
  );
}

function AccountMenu({ user, flow }: { user: SignedInUser; flow: SignInFlow }) {
  const status = useSyncExternalStore(flow.subscribe, flow.status);

  return (
    <>
      <button
        type="button"
        className={styles.avatar}
        popoverTarget="account"
        aria-label={user.name ? `Account of ${user.name}` : 'Your account'}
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
          My services
        </Link>
        <button
          type="button"
          className={styles.signOut}
          disabled={status.state === 'busy'}
          // Signing out removes this menu, which closes it.
          onClick={() => void flow.signOut()}
        >
          Sign out
        </button>
        <p role="status" className={styles.status}>
          {status.state === 'busy' && 'Signing out…'}
          {status.state === 'error' && status.message}
        </p>
      </div>
    </>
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
