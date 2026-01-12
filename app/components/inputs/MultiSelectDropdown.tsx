// app/components/inputs/MultiSelectDropdown.tsx
"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Option = {
  value: string;
  label: string;
};

type Props = {
  title: string;
  allLabel: string;
  options: Option[];
  value: string[]; // controlled selected values
  onChange: (next: string[]) => void;
  className?: string;
};

export function MultiSelectDropdown({
  title,
  allLabel,
  options,
  value,
  onChange,
  className,
}: Props) {
  const [open, setOpen] = React.useState(false);

  const allValues = React.useMemo(() => options.map((o) => o.value), [options]);

  const selectedSet = React.useMemo(() => new Set(value), [value]);

  const selectedCount = value.length;
  const totalCount = options.length;

  const isAllSelected = totalCount > 0 && selectedCount === totalCount;

  const toggleOne = (v: string) => {
    const next = new Set(value);
    if (next.has(v)) next.delete(v);
    else next.add(v);
    onChange(Array.from(next));
  };

  const toggleAll = () => {
    if (isAllSelected) {
      onChange([]);
      return;
    }
    onChange(allValues);
  };

  const buttonLabel = React.useMemo(() => {
    if (totalCount === 0) return "No options";
    if (isAllSelected) return "All";
    if (selectedCount === 0) return "None";
    if (selectedCount === 1) {
      const one = options.find((o) => o.value === value[0]);
      return one?.label ?? "1 selected";
    }
    return `${selectedCount} selected`;
  }, [isAllSelected, selectedCount, totalCount, options, value]);

  return (
    <div className={cn("space-y-1", className)}>
      <div className="text-xs text-muted-foreground">{title}</div>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between"
            disabled={totalCount === 0}
          >
            <span className="truncate">{buttonLabel}</span>
            <ChevronDown className="h-4 w-4 opacity-60" />
          </Button>
        </PopoverTrigger>

        <PopoverContent className="w-[320px] max-w-[90vw] p-2" align="start">
          {/* All row */}
          <button
            type="button"
            onClick={toggleAll}
            className={cn(
              "w-full flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted",
              isAllSelected && "bg-muted"
            )}
          >
            <span
              className={cn(
                "flex h-4 w-4 items-center justify-center rounded-sm border",
                isAllSelected && "bg-foreground text-background"
              )}
            >
              {isAllSelected && <Check className="h-3 w-3" />}
            </span>
            <span className="font-medium">{allLabel}</span>
          </button>

          <div className="my-2 h-px bg-border" />

          {/* Options */}
          <div className="max-h-56 overflow-auto">
            {options.map((opt) => {
              const checked = selectedSet.has(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleOne(opt.value)}
                  className={cn(
                    "w-full flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted",
                    checked && "bg-muted"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-sm border",
                      checked && "bg-foreground text-background"
                    )}
                  >
                    {checked && <Check className="h-3 w-3" />}
                  </span>
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-2 text-xs text-muted-foreground">
            Selected {selectedCount} of {totalCount}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
