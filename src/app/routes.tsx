import type { RouteObject } from 'react-router';
import { DiscoverPage } from '../pages/discover/DiscoverPage';
import { FeedPage } from '../pages/feed/FeedPage';
import { HomePage } from '../pages/home/HomePage';
import { ImportPage } from '../pages/import/ImportPage';
import { ImportsPage } from '../pages/import/ImportsPage';
import { LibraryPage } from '../pages/library/LibraryPage';
import { ListFormPage } from '../pages/lists/ListFormPage';
import { ListPage } from '../pages/lists/ListPage';
import { ListsPage } from '../pages/lists/ListsPage';
import { SharedListPage } from '../pages/lists/SharedListPage';
import { NotFoundPage } from '../pages/notFound/NotFoundPage';
import { SearchPage } from '../pages/search/SearchPage';
import { MyServicesPage } from '../pages/services/MyServicesPage';
import { TitlePage } from '../pages/title/TitlePage';
import { CrashScreen } from './CrashScreen';
import { AppShell } from './shell/AppShell';
import type { RouteHandle } from './shell/TopBar';

const withBack: RouteHandle = { hasBack: true };

const pages: RouteObject[] = [
  { index: true, element: <HomePage /> },
  { path: 'search', element: <SearchPage />, handle: withBack },
  { path: 'title/:titleId', element: <TitlePage />, handle: withBack },
  { path: 'feed', element: <FeedPage /> },
  { path: 'library', element: <LibraryPage /> },
  { path: 'library/import', element: <ImportsPage /> },
  { path: 'library/import/:importId', element: <ImportPage /> },
  { path: 'discover', element: <DiscoverPage /> },
  { path: 'lists', element: <ListsPage />, handle: withBack },
  { path: 'lists/new', element: <ListFormPage />, handle: withBack },
  { path: 'lists/:listId', element: <ListPage />, handle: withBack },
  { path: 'lists/:listId/edit', element: <ListFormPage />, handle: withBack },
  { path: 'l/:token', element: <SharedListPage /> },
  { path: 'services', element: <MyServicesPage />, handle: withBack },
  { path: '*', element: <NotFoundPage /> },
];

/** Puts pages inside the shell. If one crashes, only the page is replaced: the shell stays. */
export const withShell = (children: RouteObject[]): RouteObject[] => [
  {
    path: '/',
    element: <AppShell />,
    // For a crash in the shell itself.
    errorElement: <CrashScreen />,
    children: [{ errorElement: <CrashScreen />, children }],
  },
];

export const routes = withShell(pages);
