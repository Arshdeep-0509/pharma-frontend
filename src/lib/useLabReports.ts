import { useCallback, useEffect, useState } from "react";
import { labReportsApi } from "@/lib/api";
import { LabReport } from "@/lib/labTests";
import { Paged } from "@/lib/medicines";
import { useDebouncedValue } from "@/lib/useDebouncedValue";

/**
 * Searchable, paged lab reports. Search runs on the server, so it covers every report.
 * With `enabled` false nothing is fetched (for people without lab report access).
 */
export function useLabReports(enabled = true) {
  const [query, setQueryState] = useState("");
  const search = useDebouncedValue(query).trim();
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0); // bumped to reload the list
  const [result, setResult] = useState<Paged<LabReport> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let stale = false; // ignore a slow response once the search or page has moved on
    labReportsApi.list({ q: search, page }).then(
      (r) => {
        if (stale) return;
        setResult(r);
        setError(null);
      },
      (e) => {
        if (!stale) setError((e as Error).message);
      },
    );
    return () => {
      stale = true;
    };
  }, [enabled, search, page, version]);

  const setQuery = useCallback((q: string) => {
    setQueryState(q);
    setPage(1);
  }, []);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { query, setQuery, search, setPage, result, error, reload };
}
