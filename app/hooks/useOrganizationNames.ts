"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type OrgNameMap = Record<string, string>;

function isAbortError(err: unknown) {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (typeof err === "object" &&
      err !== null &&
      "name" in err &&
      (err as { name?: string }).name === "AbortError")
  );
}

export function useOrganizationNames(ids: string[]) {
  // Stable, deduped key so the effect does not rerun unnecessarily
  const idsKey = useMemo(() => {
    const unique = Array.from(new Set(ids)).filter(Boolean).sort();
    return unique.join(",");
  }, [ids]);

  const [names, setNames] = useState<OrgNameMap>({});
  const [loading, setLoading] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // If no ids, do nothing (and do NOT setState here)
    if (!idsKey) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);

    (async () => {
      try {
        const params = new URLSearchParams({ ids: idsKey });
        const res = await fetch(`/api/organizations/keys?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(`Failed fetching org names: ${res.status}`);

        const json = (await res.json()) as OrgNameMap;
        if (!controller.signal.aborted) setNames(json);
      } catch (err) {
        if (!isAbortError(err)) {
          console.error("Failed fetching org names", err);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [idsKey]);

  // If ids is empty, return stable values without touching state
  if (!idsKey) {
    return { loading: false, names: {} as OrgNameMap };
  }

  return { loading, names };
}
