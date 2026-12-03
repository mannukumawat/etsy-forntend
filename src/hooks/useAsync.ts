import { useCallback, useEffect, useRef, useState } from 'react';

// Small stale-while-revalidate query cache. Admin can update the storefront from
// another tab/device, so cached responses must expire and refetch on focus.

type Status = 'idle' | 'loading' | 'success' | 'error';

interface State<T> {
  key: string | null;
  status: Status;
  data?: T;
  error?: unknown;
}

const MAX_ENTRIES = 80;
const DEFAULT_STALE_MS = 15_000;
type CacheEntry = { value: unknown; updatedAt: number };
const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();
const invalidationListeners = new Set<(prefix: string) => void>();

function remember(key: string, value: unknown) {
  cache.delete(key);
  cache.set(key, { value, updatedAt: Date.now() });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
}

function read(key: string | null): CacheEntry | undefined {
  return key ? cache.get(key) : undefined;
}

function fetchOnce<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const running = inFlight.get(key) as Promise<T> | undefined;
  if (running) return running;
  const request = fetcher()
    .then((data) => {
      remember(key, data);
      return data;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, request);
  return request;
}

/** Drop cached entries whose key starts with `prefix` (e.g. after an order changes stock). */
export function invalidateQueries(prefix: string) {
  for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k);
  for (const listener of invalidationListeners) listener(prefix);
}

export function useAsync<T>(
  key: string | null,
  fetcher: () => Promise<T>,
  options: { keepPrevious?: boolean; staleMs?: number; refetchOnFocus?: boolean } = {},
) {
  const { keepPrevious = false, staleMs = DEFAULT_STALE_MS, refetchOnFocus = true } = options;
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<State<T>>(() => {
    const cached = read(key);
    return cached ? { key, status: 'success', data: cached.value as T } : { key, status: key ? 'loading' : 'idle' };
  });

  useEffect(() => {
    if (!key) {
      setState({ key, status: 'idle' });
      return;
    }
    const cached = read(key);
    if (cached && Date.now() - cached.updatedAt <= staleMs) {
      setState({ key, status: 'success', data: cached.value as T });
      return;
    }
    let cancelled = false;
    // Keep stale data visible while refreshing instead of flashing a mobile skeleton.
    setState((prev) => cached
      ? { key, status: 'success', data: cached.value as T }
      : { key, status: 'loading', data: keepPrevious ? prev.data : undefined });
    fetchOnce(key, fetcherRef.current).then(
      (data) => {
        if (!cancelled) setState({ key, status: 'success', data });
      },
      (error: unknown) => {
        if (!cancelled) setState((prev) => ({ key, status: 'error', error, data: keepPrevious ? prev.data : undefined }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, nonce, keepPrevious, staleMs]);

  useEffect(() => {
    if (!key) return;
    const onInvalidate = (prefix: string) => {
      if (key.startsWith(prefix)) setNonce((value) => value + 1);
    };
    invalidationListeners.add(onInvalidate);
    return () => { invalidationListeners.delete(onInvalidate); };
  }, [key]);

  useEffect(() => {
    if (!key || !refetchOnFocus) return;
    const refreshIfStale = () => {
      const cached = read(key);
      if (!cached || Date.now() - cached.updatedAt > staleMs) setNonce((value) => value + 1);
    };
    const onVisibility = () => { if (document.visibilityState === 'visible') refreshIfStale(); };
    window.addEventListener('focus', refreshIfStale);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', refreshIfStale);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [key, refetchOnFocus, staleMs]);

  // While an effect for a new key hasn't run yet, derive a consistent view.
  let view: State<T> = state;
  if (state.key !== key) {
    const cached = read(key);
    view =
      cached
        ? { key, status: 'success', data: cached.value as T }
        : { key, status: key ? 'loading' : 'idle', data: keepPrevious ? state.data : undefined };
  }

  const reload = useCallback(() => {
    if (key) cache.delete(key);
    setNonce((n) => n + 1);
  }, [key]);

  return {
    data: view.data,
    error: view.error,
    status: view.status,
    isLoading: view.status === 'loading',
    isError: view.status === 'error',
    reload,
  };
}
