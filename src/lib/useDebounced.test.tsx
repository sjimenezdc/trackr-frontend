import { renderHook, act } from '@testing-library/react';

import { useDebounced } from './useDebounced';

describe('useDebounced', () => {
  let hook: ReturnType<typeof renderHook<string, { value: string; delay: number }>>;

  const type = (value: string, delay = 300) => hook.rerender({ value, delay });
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  beforeEach(() => {
    vi.useFakeTimers();
    hook = renderHook(({ value, delay }) => useDebounced(value, delay), {
      initialProps: { value: 'd', delay: 300 },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('render', () => {
    describe('when it is used for the first time', () => {
      it('should return the value at once', () => {
        expect(hook.result.current).toBe('d');
      });
    });

    describe('when the value changes', () => {
      beforeEach(() => {
        type('du');
      });

      it('should keep the old value before the delay is over', () => {
        wait(299);
        expect(hook.result.current).toBe('d');
      });

      it('should return the new value after the delay', () => {
        wait(300);
        expect(hook.result.current).toBe('du');
      });
    });

    describe('when the value changes again before the delay is over', () => {
      beforeEach(() => {
        type('du');
        wait(200);
        type('dun');
      });

      it('should start waiting again', () => {
        wait(299);
        expect(hook.result.current).toBe('d');
      });

      it('should return the last value', () => {
        wait(300);
        expect(hook.result.current).toBe('dun');
      });
    });

    describe('when it renders again with the same value', () => {
      beforeEach(() => {
        type('du');
        wait(200);
        type('du');
      });

      it('should not start waiting again', () => {
        wait(100);
        expect(hook.result.current).toBe('du');
      });
    });

    describe('when the delay changes while waiting', () => {
      beforeEach(() => {
        type('du');
        type('du', 50);
      });

      it('should use the new one', () => {
        wait(50);
        expect(hook.result.current).toBe('du');
      });
    });

    describe('when the component goes away while waiting', () => {
      beforeEach(() => {
        type('du');
      });

      it('should leave no timer running', () => {
        hook.unmount();
        expect(vi.getTimerCount()).toBe(0);
      });
    });
  });
});
