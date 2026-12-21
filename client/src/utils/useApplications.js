import { useCallback, useEffect, useState } from 'react';
import { request } from '../api/client.js';
import { localToday } from './format.js';

/** Loads one page of applications plus the summary, and reloads when filters change. */
export function useApplications({ search, status, sort, page }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ sort, page });
    if (search.trim()) query.set('search', search.trim());
    if (status) query.set('status', status);

    // Wait briefly so typing in the search box does not send a request per key.
    const timer = setTimeout(async () => {
      try {
        const options = { signal: controller.signal };
        const [list, stats] = await Promise.all([
          request(`/applications?${query}`, options),
          request(`/applications/stats?today=${localToday()}`, options),
        ]);
        setData({ list, stats });
        setError('');
      } catch (err) {
        if (err.name !== 'AbortError') setError(err.message);
      }
    }, 250);

    // Cancelling stops an older, slower response from overwriting a newer one.
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, status, sort, page, version]);

  return { data, error, setError, reload };
}
