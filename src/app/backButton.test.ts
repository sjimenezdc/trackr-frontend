import { goBackInApp } from './backButton';

describe('backButton', () => {
  describe('goBackInApp', () => {
    let exitApp: ReturnType<typeof vi.fn<() => void>>;
    let back: ReturnType<typeof vi.fn<() => void>>;

    const pagesBefore = (idx: number) => window.history.replaceState({ key: 'abc', idx }, '');
    const openSheet = (requestClose?: () => void) => {
      const sheet = document.createElement('dialog');
      document.body.append(sheet);
      sheet.showModal();
      if (requestClose) Object.assign(sheet, { requestClose });
      return sheet;
    };
    const openMenu = () => {
      const menu = document.createElement('div');
      menu.setAttribute('popover', 'auto');
      document.body.append(menu);
      // jsdom has no popovers: this one says it is open, and closes when asked.
      vi.spyOn(menu, 'matches').mockImplementation((selector) => selector === ':popover-open');
      menu.hidePopover = vi.fn();
      return menu;
    };

    beforeEach(() => {
      exitApp = vi.fn<() => void>();
      back = vi.fn<() => void>();
      vi.spyOn(window.history, 'back').mockImplementation(back);
    });

    afterEach(() => {
      document.body.replaceChildren();
      window.history.replaceState(null, '');
    });

    describe('when there are pages before this one', () => {
      beforeEach(() => {
        pagesBefore(2);
      });

      it('should go back a page', () => {
        goBackInApp(window, exitApp);

        expect(back).toHaveBeenCalledOnce();
        expect(exitApp).not.toHaveBeenCalled();
      });
    });

    describe.each([
      ['no history state', null],
      ['no pages before this one', { key: 'abc', idx: 0 }],
    ])('when there is %s', (_, state) => {
      beforeEach(() => {
        window.history.replaceState(state, '');
      });

      it('should close the app', () => {
        goBackInApp(window, exitApp);

        expect(exitApp).toHaveBeenCalledOnce();
        expect(back).not.toHaveBeenCalled();
      });
    });

    describe('when a sheet is open', () => {
      let sheet: HTMLDialogElement;
      let requestClose: ReturnType<typeof vi.fn<() => void>>;

      beforeEach(() => {
        pagesBefore(2);
        requestClose = vi.fn<() => void>();
        sheet = openSheet(requestClose);
      });

      it('should ask the sheet to close, as Escape does, and stay on the page', () => {
        goBackInApp(window, exitApp);

        expect(requestClose).toHaveBeenCalledOnce();
        expect(sheet.open).toBe(true);
        expect(back).not.toHaveBeenCalled();
        expect(exitApp).not.toHaveBeenCalled();
      });
    });

    describe('when a sheet is open in a WebView that cannot ask it to close', () => {
      let sheet: HTMLDialogElement;

      beforeEach(() => {
        pagesBefore(0);
        sheet = openSheet();
        Object.assign(sheet, { requestClose: undefined });
      });

      it('should close the sheet and keep the app open', () => {
        goBackInApp(window, exitApp);

        expect(sheet.open).toBe(false);
        expect(exitApp).not.toHaveBeenCalled();
      });
    });

    describe('when two sheets are open', () => {
      let below: HTMLDialogElement;
      let top: HTMLDialogElement;

      beforeEach(() => {
        below = openSheet(vi.fn());
        top = openSheet(vi.fn());
      });

      it('should close only the one on top', () => {
        goBackInApp(window, exitApp);

        expect(top.requestClose).toHaveBeenCalledOnce();
        expect(below.requestClose).not.toHaveBeenCalled();
      });
    });

    describe('when a menu is open', () => {
      let menu: HTMLElement;

      beforeEach(() => {
        pagesBefore(2);
        menu = openMenu();
      });

      it('should close the menu and stay on the page', () => {
        goBackInApp(window, exitApp);

        expect(menu.hidePopover).toHaveBeenCalledOnce();
        expect(back).not.toHaveBeenCalled();
      });
    });

    describe('when a menu is open on the first page', () => {
      beforeEach(() => {
        pagesBefore(0);
        openMenu();
      });

      it('should keep the app open', () => {
        goBackInApp(window, exitApp);

        expect(exitApp).not.toHaveBeenCalled();
      });
    });

    describe('when a menu exists but is closed', () => {
      let menu: HTMLElement;

      beforeEach(() => {
        pagesBefore(2);
        menu = document.createElement('div');
        menu.setAttribute('popover', 'auto');
        menu.hidePopover = vi.fn();
        document.body.append(menu);
      });

      it('should go back a page', () => {
        goBackInApp(window, exitApp);

        expect(menu.hidePopover).not.toHaveBeenCalled();
        expect(back).toHaveBeenCalledOnce();
      });
    });
  });
});
