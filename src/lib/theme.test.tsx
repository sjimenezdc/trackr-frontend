import { act, render, screen } from '@testing-library/react';
import { createThemeStore, THEME_KEY, useTheme, type ThemeStore } from './theme';

describe('theme', () => {
  let systemIsDark: boolean;
  let notifySystem: () => void;
  let store: ThemeStore;

  const applied = () => document.documentElement.dataset.theme;
  const blockStorage = () => {
    const blocked = () => {
      throw new DOMException('Blocked', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
  };
  const create = () => {
    store = createThemeStore(window);
  };

  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    systemIsDark = false;
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return systemIsDark;
      },
      addEventListener: (_type: string, listener: () => void) => {
        notifySystem = listener;
      },
    }));
  });

  describe('createThemeStore', () => {
    describe.each([
      [true, 'dark'],
      [false, 'light'],
    ])('when nothing was chosen and the system being dark is %s', (dark, expected) => {
      beforeEach(() => {
        systemIsDark = dark;
      });

      it(`should be ${expected}`, () => {
        create();

        expect([store.get(), applied()]).toEqual([expected, expected]);
      });
    });

    describe.each([
      ['light', true],
      ['dark', false],
    ])('when %s was chosen before and the system being dark is %s', (choice, dark) => {
      beforeEach(() => {
        localStorage.setItem(THEME_KEY, choice);
        systemIsDark = dark;
      });

      it('should use the choice', () => {
        create();

        expect([store.get(), applied()]).toEqual([choice, choice]);
      });
    });

    describe('when the stored value is not a theme', () => {
      beforeEach(() => {
        localStorage.setItem(THEME_KEY, 'purple');
        systemIsDark = true;
      });

      it('should follow the system', () => {
        create();

        expect(store.get()).toBe('dark');
      });
    });

    describe('when the storage is blocked', () => {
      beforeEach(() => {
        blockStorage();
        systemIsDark = true;
      });

      it('should follow the system', () => {
        create();

        expect(store.get()).toBe('dark');
      });
    });
  });

  describe('toggle', () => {
    describe('when the theme came from the system', () => {
      beforeEach(() => {
        create();
      });

      it('should switch, apply and remember it', () => {
        store.toggle();

        expect([store.get(), applied(), localStorage.getItem(THEME_KEY)]).toEqual([
          'dark',
          'dark',
          'dark',
        ]);
      });
    });

    describe('when it was already toggled', () => {
      beforeEach(() => {
        create();
        store.toggle();
      });

      it('should switch back', () => {
        store.toggle();

        expect([store.get(), applied()]).toEqual(['light', 'light']);
      });
    });

    describe('when the storage is blocked', () => {
      beforeEach(() => {
        blockStorage();
        create();
      });

      it('should still switch', () => {
        store.toggle();

        expect([store.get(), applied()]).toEqual(['dark', 'dark']);
      });
    });
  });

  describe('system changes', () => {
    beforeEach(() => {
      create();
    });

    describe('when nothing was chosen', () => {
      beforeEach(() => {
        systemIsDark = true;
      });

      it('should follow the system', () => {
        notifySystem();

        expect([store.get(), applied()]).toEqual(['dark', 'dark']);
      });
    });

    describe('when a theme was chosen', () => {
      beforeEach(() => {
        store.toggle();
        store.toggle();
        systemIsDark = true;
      });

      it('should keep the choice', () => {
        notifySystem();

        expect([store.get(), applied()]).toEqual(['light', 'light']);
      });
    });
  });

  describe('changes in another tab', () => {
    beforeEach(() => {
      create();
      localStorage.setItem(THEME_KEY, 'dark');
    });

    describe.each([
      ['it changes the theme', THEME_KEY, 'dark'],
      ['it changes everything', null, 'dark'],
      ['it changes something else', 'other', 'light'],
    ])('when %s', (_label, key, expected) => {
      it(`should be ${expected}`, () => {
        window.dispatchEvent(new StorageEvent('storage', { key }));

        expect([store.get(), applied()]).toEqual([expected, expected]);
      });
    });
  });

  describe('subscribe', () => {
    let listener: () => void;

    beforeEach(() => {
      listener = vi.fn();
      create();
    });

    describe('when subscribed', () => {
      beforeEach(() => {
        store.subscribe(listener);
      });

      it('should tell about changes', () => {
        store.toggle();

        expect(listener).toHaveBeenCalledTimes(1);
      });
    });

    describe('when unsubscribed', () => {
      beforeEach(() => {
        store.subscribe(listener)();
      });

      it('should stay quiet', () => {
        store.toggle();

        expect(listener).not.toHaveBeenCalled();
      });
    });
  });

  describe('useTheme', () => {
    describe('when the theme changes', () => {
      const Probe = () => <p>{useTheme(store)}</p>;

      beforeEach(() => {
        create();
        render(<Probe />);
      });

      it('should update the component', () => {
        act(() => store.toggle());

        expect(screen.getByText('dark')).toBeVisible();
      });
    });
  });
});
