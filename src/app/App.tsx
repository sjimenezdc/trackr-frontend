import { RouterProvider, type RouterProviderProps } from 'react-router/dom';
import { SessionContext, type SessionContextValue } from '../lib/sessionContext';
import { WordsProvider } from '../lib/words/context';
import { sessionStore } from './sessionStore';
import { signInFlow } from './signIn';
import { wordsStore } from './wordsStore';

interface Props {
  router: RouterProviderProps['router'];
}

const session: SessionContextValue = { store: sessionStore, signInOffered: signInFlow.offered };

export function App({ router }: Props) {
  return (
    <SessionContext value={session}>
      <WordsProvider store={wordsStore}>
        <RouterProvider router={router} />
      </WordsProvider>
    </SessionContext>
  );
}
