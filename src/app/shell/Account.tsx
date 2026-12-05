import { useRef, useState, useSyncExternalStore } from 'react';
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

/** Sign in, or who is signed in and sign out. Nothing if the website has no Google client. */
export function Account({ flow = signInFlow, session = sessionStore }: Props) {
  const current = useSession(session);
  if (!flow.offered) return null;
  return current.status === 'signedIn' ? (
    <AccountMenu user={current.user} onSignOut={flow.signOut} />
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

function AccountMenu({ user, onSignOut }: { user: SignedInUser; onSignOut: () => void }) {
  const who = user.name ?? user.email ?? 'you';

  return (
    <>
      <button
        type="button"
        className={styles.avatar}
        popoverTarget="account"
        aria-label={`Account of ${who}`}
      >
        <Avatar user={user} />
      </button>
      <div id="account" popover="auto" className={styles.panel}>
        {user.name && <p className={styles.name}>{user.name}</p>}
        {user.email && <p className={styles.email}>{user.email}</p>}
        <button
          type="button"
          className={styles.signOut}
          // Signing out removes this menu, which closes it.
          onClick={onSignOut}
        >
          Sign out
        </button>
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
  const initial = (user.name ?? user.email ?? '?').trim().charAt(0).toUpperCase();
  return <span aria-hidden="true">{initial}</span>;
}
