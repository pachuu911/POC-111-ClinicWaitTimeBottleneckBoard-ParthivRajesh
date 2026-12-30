"use client";

import { useCallback, useEffect, useState } from "react";

interface State<T> { url: string | null; data: T | null; error: string }

/** Fetch JSON. The last good answer stays available while a new one loads. Pass null to skip. */
export function useApi<T>(url: string | null) {
  const [state, setState] = useState<State<T>>({ url: null, data: null, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url) return;
    const abort = new AbortController();
    fetch(url, { signal: abort.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(typeof body?.detail === "string" ? body.detail : `The data service answered with error ${response.status}.`);
        }
        setState({ url, data: body as T, error: "" });
      })
      .catch((err: Error) => {
        if (!abort.signal.aborted) {
          const message = err instanceof TypeError ? "The web server is not responding." : err.message;
          setState((old) => ({ ...old, url, error: message }));
        }
      });
    return () => abort.abort();
  }, [url, attempt]);

  const retry = useCallback(() => {
    setState((old) => ({ ...old, url: null, error: "" }));
    setAttempt((n) => n + 1);
  }, []);
  const loading = url !== null && state.url !== url;
  return { data: state.data, error: loading ? "" : state.error, loading, retry };
}
