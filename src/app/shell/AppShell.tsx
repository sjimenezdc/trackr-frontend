import { Outlet, ScrollRestoration } from 'react-router';

/** What surrounds every page. */
export function AppShell() {
  return (
    <>
      <main>
        <Outlet />
      </main>
      <ScrollRestoration />
    </>
  );
}
