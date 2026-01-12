"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type CustomerNameMap = Record<string, string>;

function isAbortError(err: unknown) {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (typeof err === "object" &&
      err !== null &&
      "name" in err &&
      (err as { name?: string }).name === "AbortError")
  );
}

export function useCustomerNames(ids: string[]) {
  const idsKey = useMemo(() => {
    const unique = Array.from(new Set(ids)).filter(Boolean).sort();
    return unique.join(",");
  }, [ids]);

  const [names, setNames] = useState<CustomerNameMap>({});
  const [loading, setLoading] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!idsKey) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);

    (async () => {
      try {
        const params = new URLSearchParams({ ids: idsKey });
        const res = await fetch(`/api/customers/keys?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(`Failed fetching customer names: ${res.status}`);

        const json = (await res.json()) as CustomerNameMap;
        if (!controller.signal.aborted) setNames(json);
      } catch (err) {
        if (!isAbortError(err)) {
          console.error("Failed fetching customer names", err);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [idsKey]);

  if (!idsKey) {
    return { loading: false, names: {} as CustomerNameMap };
  }

  return { loading, names };
}
