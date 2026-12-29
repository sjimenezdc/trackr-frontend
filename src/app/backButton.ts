import { historyIndex } from './shell/useGoBack';

/**
 * What Android's back button does in the app (mobile-app.md D8). The first that applies:
 * closes the sheet on top, closes the open menu, goes back a page, or closes the app on the first page.
 */
export function goBackInApp(win: Window, exitApp: () => void): void {
  const sheets = win.document.querySelectorAll<HTMLDialogElement>('dialog[open]');
  const sheet = sheets.item(sheets.length - 1);
  if (sheet) {
    closeSheet(sheet);
    return;
  }
  const menu = [...win.document.querySelectorAll<HTMLElement>('[popover]')].find((element) =>
    element.matches(':popover-open'),
  );
  if (menu) {
    menu.hidePopover();
    return;
  }
  if (historyIndex(win.history) > 0) win.history.back();
  else exitApp();
}

// Like Escape: the sheet hears "cancel" first, as it does on the website. Older WebViews only close.
function closeSheet(sheet: HTMLDialogElement): void {
  if (typeof sheet.requestClose === 'function') sheet.requestClose();
  else sheet.close();
}
