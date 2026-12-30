import { useCallback, useLayoutEffect, useMemo, useState } from "react";

export function useApi(load, deps) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ data: null, error: null, loading: true });

  useLayoutEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true }));
    load(controller.signal)
      .then((data) => ({ data, error: null }))
      .catch((error) => ({ data: null, error }))
      .then((result) => {
        if (!controller.signal.aborted) setState({ ...result, loading: false });
      });
    return () => controller.abort();
  }, [...deps, attempt]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  return useMemo(() => ({ ...state, reload }), [state, reload]);
}
