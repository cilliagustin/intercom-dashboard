// app/components/conversations/MultiSelectChips.tsx
"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "../../../components/ui/popover";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { Input } from "../../../components/ui/input";

type Opt = { value: string; label: string };

export function MultiSelectChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Opt[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase();
    if (!qq) return options;
    return options.filter((o) => o.label.toLowerCase().includes(qq) || o.value.toLowerCase().includes(qq));
  }, [options, q]);

  const selectedSet = useMemo(() => new Set(value), [value]);

  const toggle = (v: string) => {
    if (selectedSet.has(v)) onChange(value.filter((x) => x !== v));
    else onChange([...value, v]);
  };

  const clearOne = (v: string) => onChange(value.filter((x) => x !== v));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="w-full justify-between" title={label}>
          <span className="truncate text-left">
            {value.length ? `${value.length} selected` : label}
          </span>
          <ChevronDown className="h-4 w-4 opacity-70" />
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[320px] p-3" align="start">
        <div className="space-y-2">
          <Input
            placeholder="Filter…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            title="Filter options"
          />

          <div className="max-h-56 overflow-auto rounded-md border">
            {filtered.map((o) => {
              const checked = selectedSet.has(o.value);
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => toggle(o.value)}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-muted"
                  title={`${o.label} (${o.value})`}
                >
                  <span className="truncate">{o.label}</span>
                  {checked && <Check className="h-4 w-4 opacity-80" />}
                </button>
              );
            })}

            {!filtered.length && (
              <div className="px-3 py-2 text-sm text-muted-foreground">No matches</div>
            )}
          </div>

          {value.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {value.map((v) => {
                const opt = options.find((o) => o.value === v);
                const text = opt?.label ?? v;
                return (
                  <Badge
                    key={v}
                    variant="secondary"
                    className="gap-1"
                    title={text}
                  >
                    <span className="max-w-50 truncate">{text}</span>
                    <button
                      type="button"
                      onClick={() => clearOne(v)}
                      className="opacity-70 hover:opacity-100"
                      title="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                );
              })}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
