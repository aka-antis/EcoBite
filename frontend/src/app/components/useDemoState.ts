import { useState } from 'react';

export function useDemoState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) as T : initial;
    } catch { return initial; }
  });
  const [storageError, setStorageError] = useState(false);
  const update = (next: T) => {
    setValue(next);
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { setStorageError(true); }
  };
  return [value, update, storageError] as const;
}
