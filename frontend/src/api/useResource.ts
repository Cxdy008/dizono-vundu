import { useCallback, useEffect, useState } from "react";

export type Resource<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "error" };

/**
 * Loads once on mount and again on `retry()`. While a retry runs, the previous state
 * (the error) stays on screen and `retrying` is true, so the "Try again" button can
 * show its loading state without the section jumping back to a skeleton.
 */
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<Resource<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => setState({ status: "ok", data }),
      () => { if (!controller.signal.aborted) setState({ status: "error" }); },
    ).finally(() => { if (!controller.signal.aborted) setRetrying(false); });
    return () => controller.abort();
    // `load` is expected to be stable; reloading is driven by `attempt` only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const retry = useCallback(() => {
    setRetrying(true);
    setAttempt((n) => n + 1);
  }, []);

  return { state, retry, retrying };
}
