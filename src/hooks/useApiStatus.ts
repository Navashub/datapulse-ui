import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';

export type ApiStatus = 'connecting' | 'waking' | 'online' | 'offline';

/**
 * Pings /health on load. The free-tier API sleeps when idle, so if the
 * first response is slow the status shows "waking" instead of a silent wait.
 */
export function useApiStatus() {
  const [status, setStatus] = useState<ApiStatus>('connecting');

  const check = useCallback(async () => {
    const slow = setTimeout(() => setStatus((s) => (s === 'online' ? s : 'waking')), 1500);
    try {
      await api.health();
      setStatus('online');
      return true;
    } catch {
      setStatus('offline');
      return false;
    } finally {
      clearTimeout(slow);
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  return { status, check };
}
