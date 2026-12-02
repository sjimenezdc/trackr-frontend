import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { useGoBack } from './useGoBack';

function Page() {
  return <button onClick={useGoBack()}>Go</button>;
}

describe('useGoBack', () => {
  let router: ReturnType<typeof createMemoryRouter>;

  // The memory router has a history of its own, so this one only says what the browser would.
  const browserSays = (state: unknown) => window.history.replaceState(state, '');
  const goBack = () => act(async () => screen.getByRole('button').click());
  const went = () => [router.state.location.pathname, router.state.historyAction];

  beforeEach(() => {
    router = createMemoryRouter(
      [
        { path: '/', element: <p>Home</p> },
        { path: '/before', element: <p>Before</p> },
        { path: '/page', element: <Page /> },
      ],
      { initialEntries: ['/before', '/page'] },
    );
    render(<RouterProvider router={router} />);
  });

  afterEach(() => {
    browserSays(null);
  });

  describe('call', () => {
    describe.each([1, 7])('when there are %i pages before this one', (idx) => {
      beforeEach(() => {
        browserSays({ key: 'abc', idx });
      });

      it('should go to the one before', async () => {
        await goBack();

        expect(went()).toEqual(['/before', 'POP']);
      });
    });

    describe.each([
      ['it is the first page', { idx: 0 }],
      ['it is the first page, and was replaced', { key: 'abc', idx: 0 }],
      ['the browser knows nothing', null],
      ['React Router no longer says it', { key: 'abc' }],
      ['it says something else', { idx: '3' }],
      ['the state is no object', 'x'],
    ])('when %s', (_label, state) => {
      beforeEach(() => {
        browserSays(state);
      });

      it('should go Home, in place of this page', async () => {
        await goBack();

        expect(went()).toEqual(['/', 'REPLACE']);
      });
    });
  });
});
