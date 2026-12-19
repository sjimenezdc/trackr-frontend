import { act, renderHook } from '@testing-library/react';
import { useMarks } from './useMarks';

describe('useMarks', () => {
  let hook: ReturnType<typeof renderHook<ReturnType<typeof useMarks>, { scope: string }>>;
  let undo: ReturnType<typeof vi.fn<() => Promise<void>>>;

  const marked = () => Promise.resolve(undo);

  beforeEach(() => {
    undo = vi.fn<() => Promise<void>>(() => Promise.resolve());
    hook = renderHook(({ scope }) => useMarks(scope), { initialProps: { scope: 'ana' } });
  });

  describe('mark', () => {
    describe('when something is marked', () => {
      beforeEach(async () => {
        await act(async () => hook.result.current.mark('a', 'Aired 1', marked));
      });

      it('should hide it and offer Undo', () => {
        expect(hook.result.current).toMatchObject({
          hidden: new Set(['a']),
          saving: null,
          notice: { kind: 'marked', label: 'Aired 1', undoing: false },
        });
      });
    });

    describe('when another is marked while the first saves', () => {
      let second: ReturnType<typeof vi.fn<() => Promise<() => Promise<void>>>>;

      beforeEach(() => {
        second = vi.fn<() => Promise<() => Promise<void>>>(marked);
        act(() => hook.result.current.mark('a', 'Aired 1', () => new Promise(() => {})));
        act(() => hook.result.current.mark('b', 'Aired 2', second));
      });

      it('should leave the second alone', () => {
        expect(second).not.toHaveBeenCalled();
        expect(hook.result.current.saving).toBe('a');
      });
    });

    describe('when another user is signed in', () => {
      beforeEach(async () => {
        await act(async () => hook.result.current.mark('a', 'Aired 1', marked));
        hook.rerender({ scope: 'bea' });
      });

      it('should start again, hiding nothing', () => {
        expect(hook.result.current).toMatchObject({ hidden: new Set(), notice: null });
      });
    });

    describe('when the user changes while it saves', () => {
      beforeEach(async () => {
        let finish: (undo: () => Promise<void>) => void = () => {};
        act(() =>
          hook.result.current.mark(
            'a',
            'Aired 1',
            () => new Promise((resolve) => (finish = resolve)),
          ),
        );
        hook.rerender({ scope: 'bea' });
        await act(async () => finish(undo));
      });

      it('should not hide it for the new one', () => {
        expect(hook.result.current).toMatchObject({
          hidden: new Set(),
          saving: null,
          notice: null,
        });
      });
    });
  });

  describe('undo', () => {
    describe('when the last mark is undone', () => {
      beforeEach(async () => {
        await act(async () => hook.result.current.mark('a', 'Aired 1', marked));
        await act(async () => hook.result.current.undo());
      });

      it('should put it back, and say nothing more', () => {
        expect(undo).toHaveBeenCalledTimes(1);
        expect(hook.result.current).toMatchObject({ hidden: new Set(), notice: null });
      });
    });

    describe('when nothing was marked', () => {
      beforeEach(async () => {
        await act(async () => hook.result.current.undo());
      });

      it('should do nothing', () => {
        expect(undo).not.toHaveBeenCalled();
      });
    });
  });
});
