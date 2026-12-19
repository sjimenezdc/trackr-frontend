import { act, renderHook } from '@testing-library/react';
import type { InLanguage } from '../../api/client';
import type { Async } from '../../lib/useAsync';
import { TRIES, useInLanguage, WAIT_MS } from './useInLanguage';

describe('useInLanguage', () => {
  let load: ReturnType<typeof vi.fn<(signal: AbortSignal) => Promise<InLanguage<string>>>>;
  let result: { current: Async<InLanguage<string>> };
  let rerender: (props: { key: string }) => void;

  const loaded = (data: string, language: string | null): Async<InLanguage<string>> => ({
    status: 'success',
    data: { data, language },
    retry: () => {},
    refresh: () => {},
  });
  const show = (answer: Async<InLanguage<string>>, language = 'es') => {
    ({ result, rerender } = renderHook(
      ({ key }: { key: string }) => useInLanguage(key, answer, language, load),
      { initialProps: { key: 'bb' } },
    ));
  };
  const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  const shown = () => (result.current.status === 'success' ? result.current.data : null);

  beforeEach(() => {
    vi.useFakeTimers();
    load = vi.fn<(signal: AbortSignal) => Promise<InLanguage<string>>>();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('useInLanguage', () => {
    describe('when the answer is in the asked language', () => {
      beforeEach(async () => {
        show(loaded('Un profesor de química.', 'es-ES'));
        await wait(WAIT_MS * TRIES);
      });

      it('should show it, and ask nothing more', () => {
        expect(shown()).toEqual({ data: 'Un profesor de química.', language: 'es-ES' });
        expect(load).not.toHaveBeenCalled();
      });
    });

    describe('when the answer says no language', () => {
      beforeEach(async () => {
        show(loaded('A chemistry teacher.', null));
        await wait(WAIT_MS * TRIES);
      });

      it('should ask nothing more', () => {
        expect(load).not.toHaveBeenCalled();
      });
    });

    describe('when the answer is in another language', () => {
      beforeEach(async () => {
        load.mockResolvedValue({ data: 'Un profesor de química.', language: 'es-ES' });
        show(loaded('A chemistry teacher.', 'en-US'));
        await wait(WAIT_MS - 1);
      });

      it('should show it while the API fetches the asked one', () => {
        expect(shown()).toEqual({ data: 'A chemistry teacher.', language: 'en-US' });
        expect(load).not.toHaveBeenCalled();
      });

      describe('when the API has had time to fetch it', () => {
        beforeEach(async () => {
          await wait(1);
        });

        it('should ask again once, and show the answer in the asked language', () => {
          expect(load).toHaveBeenCalledTimes(1);
          expect(shown()).toEqual({ data: 'Un profesor de química.', language: 'es-ES' });
        });

        it('should ask nothing more', async () => {
          await wait(WAIT_MS * TRIES);

          expect(load).toHaveBeenCalledTimes(1);
        });
      });

      describe('when another title is shown then', () => {
        beforeEach(async () => {
          await wait(1);
          rerender({ key: 'other' });
        });

        it("should show that one's own answer", () => {
          expect(shown()).toEqual({ data: 'A chemistry teacher.', language: 'en-US' });
        });
      });
    });

    describe('when the API never has it in the asked language', () => {
      beforeEach(async () => {
        load.mockResolvedValue({ data: 'A chemistry teacher.', language: 'en-US' });
        show(loaded('A chemistry teacher.', 'en-US'));
        await wait(WAIT_MS * (TRIES + 2));
      });

      it(`should ask ${TRIES} times, and keep what it has`, () => {
        expect(load).toHaveBeenCalledTimes(TRIES);
        expect(shown()).toEqual({ data: 'A chemistry teacher.', language: 'en-US' });
      });
    });

    describe('when asking again fails', () => {
      beforeEach(async () => {
        load.mockRejectedValue(new Error('offline'));
        show(loaded('A chemistry teacher.', 'en-US'));
        await wait(WAIT_MS * (TRIES + 2));
      });

      it('should keep what it has, and not ask again', () => {
        expect(load).toHaveBeenCalledTimes(1);
        expect(shown()).toEqual({ data: 'A chemistry teacher.', language: 'en-US' });
      });
    });

    describe('when another title is shown while it waits', () => {
      beforeEach(async () => {
        load.mockResolvedValue({ data: 'Un profesor de química.', language: 'es-ES' });
        show(loaded('A chemistry teacher.', 'en-US'));
        await wait(WAIT_MS / 2);
        rerender({ key: 'other' });
        await wait(WAIT_MS / 2);
      });

      it("should not ask for the first one's", () => {
        expect(load).not.toHaveBeenCalled();
      });
    });

    describe('when it is still loading', () => {
      beforeEach(async () => {
        show({ status: 'loading', retry: () => {}, refresh: () => {} });
        await wait(WAIT_MS * TRIES);
      });

      it('should say so, and ask nothing', () => {
        expect(result.current.status).toBe('loading');
        expect(load).not.toHaveBeenCalled();
      });
    });
  });
});
