import { SystemBarsStyle } from '@capacitor/core';
import type { Theme, ThemeStore } from '../lib/theme';
import { followTheme } from './systemBars';

describe('systemBars', () => {
  describe('followTheme', () => {
    let theme: Theme;
    let listeners: Set<() => void>;
    let store: ThemeStore;
    let setStyle: ReturnType<typeof vi.fn<(style: SystemBarsStyle) => Promise<void>>>;

    const switchTo = (next: Theme) => {
      theme = next;
      listeners.forEach((listener) => listener());
    };

    beforeEach(() => {
      theme = 'dark';
      listeners = new Set();
      store = {
        get: () => theme,
        toggle: () => {},
        subscribe: (listener) => {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
      setStyle = vi.fn(() => Promise.resolve());
    });

    describe('when it starts on the dark theme', () => {
      it('should give the bar light icons', () => {
        followTheme(store, setStyle);

        expect(setStyle).toHaveBeenCalledExactlyOnceWith(SystemBarsStyle.Dark);
      });
    });

    describe('when it starts on the light theme', () => {
      beforeEach(() => {
        theme = 'light';
      });

      it('should give the bar dark icons', () => {
        followTheme(store, setStyle);

        expect(setStyle).toHaveBeenCalledExactlyOnceWith(SystemBarsStyle.Light);
      });
    });

    describe('when the theme changes', () => {
      beforeEach(() => {
        followTheme(store, setStyle);
        setStyle.mockClear();
      });

      it('should follow it', () => {
        switchTo('light');

        expect(setStyle).toHaveBeenCalledExactlyOnceWith(SystemBarsStyle.Light);
      });
    });

    describe('when it has been stopped', () => {
      beforeEach(() => {
        followTheme(store, setStyle)();
        setStyle.mockClear();
      });

      it('should no longer follow the theme', () => {
        switchTo('light');

        expect(setStyle).not.toHaveBeenCalled();
      });
    });

    describe('when the bar refuses the style', () => {
      let unhandled: ReturnType<typeof vi.fn<(reason: unknown) => void>>;

      beforeEach(() => {
        unhandled = vi.fn<(reason: unknown) => void>();
        process.on('unhandledRejection', unhandled);
      });

      afterEach(() => {
        process.off('unhandledRejection', unhandled);
      });

      it('should not let the failure escape', async () => {
        // Not a mock: a mock keeps the promises it returns, which counts as handling them.
        followTheme(store, () => Promise.reject(new Error('not implemented')));
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(unhandled).not.toHaveBeenCalled();
      });
    });
  });
});
