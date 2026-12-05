import { RouterProvider, type RouterProviderProps } from 'react-router/dom';
import { SessionContext, type SessionContextValue } from '../lib/sessionContext';
import { sessionStore } from './sessionStore';
import { signInFlow } from './signIn';

interface Props {
  router: RouterProviderProps['router'];
}

const session: SessionContextValue = { store: sessionStore, signInOffered: signInFlow.offered };

export function App({ router }: Props) {
  return (
    <SessionContext value={session}>
      <RouterProvider router={router} />
    </SessionContext>
  );
}
