"use client";

import Link from "next/link";

import { Popover, PopoverContent, PopoverTrigger } from "../../../components/ui/popover";
import { Button } from "../../../components/ui/button";

export function OrgsCell({
  orgIds,
  orgNames,
  loading,
}: {
  orgIds: string[];
  orgNames: Record<string, string>;
  loading?: boolean;
}) {
  const ids = orgIds ?? [];

  if (ids.length === 0) {
    return <span className="text-xs text-muted-foreground">-</span>;
  }

  if (ids.length === 1) {
    const id = ids[0]!;
    const name = orgNames?.[id];

    const label = name ?? (loading ? "Loading…" : id);

    return (
      <Link
        href={`/organizations/${id}`}
        className="block max-w-55 truncate underline underline-offset-4 hover:opacity-80"
        title={name ?? id}
      >
        {label}
      </Link>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" title="Multiple orgs">
          Multiple orgs
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[320px] p-2" align="start">
        <div className="text-xs text-muted-foreground px-2 pb-2">Organizations</div>

        <div className="max-h-56 overflow-auto">
          {ids.map((id) => {
            const name = orgNames?.[id];
            const label = name ?? (loading ? "Loading…" : id);

            return (
              <Link
                key={id}
                href={`/organizations/${id}`}
                className="block px-2 py-2 rounded-md hover:bg-muted text-sm truncate"
                title={name ?? id}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
