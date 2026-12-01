import { useEffect } from 'react';

/** Names the browser tab. */
export function useTabTitle(title: string): void {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
