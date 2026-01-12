"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "../../../components/ui/popover";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Badge } from "../../../components/ui/badge";

type Option = { id: string; name: string };

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null;
}

function getStr(o: Obj, key: string): string | null {
  const v = o[key];
  if (typeof v === "string") return v;
  if (v == null) return null;
  return String(v);
}

function extractArray(payload: unknown): unknown[] {
  // raw array
  if (Array.isArray(payload)) return payload;

  if (!isObj(payload)) return [];

  // common shapes:
  // { rows: [...] }
  if (Array.isArray(payload.rows)) return payload.rows as unknown[];

  // { data: [...] } or { data: { rows: [...] } } or { success: true, data: ... }
  const data = payload.data;
  if (Array.isArray(data)) return data;

  if (isObj(data) && Array.isArray(data.rows)) return data.rows as unknown[];

  return [];
}

function normalizeResults(payload: unknown): Option[] {
  const arr = extractArray(payload);

  return arr
    .map((item): Option | null => {
      if (!isObj(item)) return null;

      const id =
        getStr(item, "id") ??
        getStr(item, "org_id") ??
        getStr(item, "organization_id");

      if (!id) return null;

      const name =
        getStr(item, "name") ??
        getStr(item, "org_name") ??
        getStr(item, "organization_name") ??
        id;

      return { id, name };
    })
    .filter((x): x is Option => x !== null);
}

function useDebouncedValue<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export function OrgSelect({
  value,
  onChange,
}: {
  value: Option | null;
  onChange: (v: Option | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const dq = useDebouncedValue(q, 200);

  const [loading, setLoading] = useState(false);
  const [opts, setOpts] = useState<Option[]>([]);

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      const query = dq.trim();
      if (query.length < 2) {
        setOpts([]);
        return;
      }

      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("q", query);

        const res = await fetch(`/api/organizations/search?${params.toString()}`, {
          cache: "no-store",
        });

        const json: unknown = await res.json();
        if (!mounted) return;

        setOpts(normalizeResults(json));
      } catch {
        if (!mounted) return;
        setOpts([]);
      } finally {
        if (!mounted) return;
        setLoading(false);
      }
    };

    void run();
    return () => {
      mounted = false;
    };
  }, [dq]);

  const label = useMemo(() => value?.name ?? "Select org", [value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-between" title={label}>
          <span className="truncate text-left">{label}</span>
          <ChevronDown className="h-4 w-4 opacity-70" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-90 p-3" align="start">
        <div className="space-y-2">
          <Input
            placeholder="Type 2+ chars to search orgs…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            title="Search organizations"
          />

          {value && (
            <div className="flex items-center justify-between gap-2">
              <Badge variant="secondary" className="max-w-65 truncate" title={value.name}>
                {value.name}
              </Badge>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onChange(null)}
                title="Clear organization filter"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}

          <div className="max-h-56 overflow-auto rounded-md border">
            {loading && <div className="px-3 py-2 text-sm text-muted-foreground">Searching…</div>}

            {!loading &&
              opts.map((o) => {
                const selected = value?.id === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onChange(o);
                      setOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted"
                    title={o.name}
                  >
                    <span className="truncate">{o.name}</span>
                    {selected && <Check className="h-4 w-4 opacity-80" />}
                  </button>
                );
              })}

            {!loading && dq.trim().length >= 2 && opts.length === 0 && (
              <div className="px-3 py-2 text-sm text-muted-foreground">No results</div>
            )}

            {dq.trim().length < 2 && (
              <div className="px-3 py-2 text-sm text-muted-foreground">Start typing to search</div>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
