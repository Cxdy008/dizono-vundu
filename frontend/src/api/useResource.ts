import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { isNotFound } from "./client";

export type Resource<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "error"; notFound: boolean };

/**
 * Loads on mount, again whenever `deps` change, and on `retry()`.
 * - While a retry runs, the error stays on screen and `retrying` is true, so the
 *   "Try again" button shows its loading state without the section jumping back to a skeleton.
 * - When `deps` change after data arrived (a new page or filter), the old data stays and
 *   `refreshing` is true, so the list can dim in place instead of turning into a skeleton.
 * - A 404 from the API is reported as `notFound`, so pages can say "isn't here" instead of
 *   "couldn't load".
 */
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, deps: readonly unknown[] = []) {
  const [state, setState] = useState<Resource<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // The latest `load` (it may close over new params); reloading is driven by `deps`.
  const loadRef = useRef(load);
  useLayoutEffect(() => { loadRef.current = load; });
  const first = useRef(true);

  useEffect(() => {
    const controller = new AbortController();
    if (!first.current) setRefreshing(true);
    first.current = false;
    loadRef.current(controller.signal).then(
      (data) => setState({ status: "ok", data }),
      (error) => { if (!controller.signal.aborted) setState({ status: "error", notFound: isNotFound(error) }); },
    ).finally(() => {
      if (!controller.signal.aborted) { setRetrying(false); setRefreshing(false); }
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, ...deps]);

  const retry = useCallback(() => {
    setRetrying(true);
    setAttempt((n) => n + 1);
  }, []);

  return { state, retry, retrying, refreshing };
}
