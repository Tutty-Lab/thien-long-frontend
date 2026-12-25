import { useCallback, useEffect, useRef, useState } from 'react';
import { apiUrl } from './tenant';

export type LiveProblem = 'signed-out' | 'offline' | null;

/**
 * Keeps one API answer up to date: asks again every `every` ms, at once when the page comes back to the
 * front, and sends the ETag it holds so an unchanged list costs an empty 304. It also keeps asking while
 * the page is in the background, because that is when a new order has to ring.
 * Pass `null` as the action to stand still.
 */
export function useLive<T>(action: string | null, every: number, initial: T) {
  const [data, setData] = useState<T>(initial);
  const [problem, setProblem] = useState<LiveProblem>(null);
  const [loaded, setLoaded] = useState(false);
  const load = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!action) return;
    let live = true;
    let etag = '';
    let latest = 0;
    let timer: ReturnType<typeof setTimeout>;
    load.current = async () => {
      clearTimeout(timer);
      const turn = ++latest;
      let next: LiveProblem = null;
      try {
        const response = await fetch(apiUrl(action), etag ? { headers: { 'If-None-Match': etag } } : {});
        if (response.status === 401) next = 'signed-out';
        else if (!response.ok && response.status !== 304) next = 'offline';
        else if (response.status !== 304) {
          const body = (await response.json()) as T;
          if (live && turn === latest) {
            etag = response.headers.get('ETag') ?? '';
            setData(body);
          }
        }
      } catch {
        next = 'offline';
      }
      if (!live || turn !== latest) return; // a newer request is on its way
      setProblem(next);
      setLoaded(true);
      if (next !== 'signed-out') timer = setTimeout(() => void load.current(), next ? every * 2 : every);
    };
    const wake = () => {
      if (!document.hidden) void load.current();
    };
    void load.current();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      live = false;
      clearTimeout(timer);
      load.current = async () => {};
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    };
  }, [action, every]);

  const reload = useCallback(() => load.current(), []);
  return { data, setData, problem, loaded, reload };
}

/** The current time, refreshed often enough for "3 minutes ago". */
export function useNow(every = 20_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}
