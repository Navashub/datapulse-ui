import { useEffect, useState } from 'react';

/** useState that is saved to localStorage (or sessionStorage) under `key`. */
export function usePersistentState<T>(
  key: string,
  initial: T,
  storage: Storage = localStorage,
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = storage.getItem(key);
      return raw === null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage full or unavailable — state still works in memory */
    }
  }, [key, value, storage]);

  return [value, setValue];
}
