import { useCallback, useState } from 'react';
import { saveSetting } from '../lib/storage.js';

export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggle = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      saveSetting('tempmail.theme', next ? 'dark' : 'light');
      return next;
    });
  }, []);

  return { dark, toggle };
}
