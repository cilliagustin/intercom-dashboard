"use client";

import { useEffect, useRef, useState } from "react";
import { Conversation } from "../types/conversation";

type ApiOk<T> = { success: true; data: T };
type ApiFail = { success: false; error?: string; message?: string };

type RpcResult = {
  page: number;
  pageSize: number;
  total: number;
  rows: Conversation[];
};

function isAbortError(err: unknown) {
  return (
    (err instanceof DOMException && err.name === "AbortError") ||
    (typeof err === "object" &&
      err !== null &&
      "name" in err &&
      (err as { name?: string }).name === "AbortError")
  );
}

export function useConversationDetails(conversationId?: string | null) {
  const [data, setData] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!conversationId) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    (async () => {
      try {
        const params = new URLSearchParams({
          search: conversationId,
          page: "1",
          pageSize: "1",
        });

        const res = await fetch(`/api/conversations?${params.toString()}`, {
          signal: controller.signal,
        });

        if (!res.ok) throw new Error(`Failed fetching conversation: ${res.status}`);

        const json = (await res.json()) as ApiOk<RpcResult> | ApiFail;

        if (!("success" in json) || json.success !== true) {
          throw new Error((json as ApiFail).message || (json as ApiFail).error || "Request failed");
        }

        const row = json.data?.rows?.[0] ?? null;

        if (!controller.signal.aborted) setData(row);
      } catch (e) {
        if (!isAbortError(e)) {
          const msg = e instanceof Error ? e.message : "Unknown error";
          console.error("useConversationDetails error", e);
          if (!controller.signal.aborted) setError(msg);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [conversationId]);

  return { data, loading, error };
}
