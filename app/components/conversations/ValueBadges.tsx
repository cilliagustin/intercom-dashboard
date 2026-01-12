// app/components/conversations/ValueBadges.tsx
"use client";

import { Badge } from "../../../components/ui/badge";
import { normalizeKey } from "../../../lib/normalizeKey";

export function ValueBadges({
  values,
  titlePrefix,
}: {
  values: string[];
  titlePrefix: string;
}) {
  if (!values?.length) {
    return <span className="text-xs text-muted-foreground">-</span>;
    }

  return (
    <div className="flex flex-wrap gap-1">
      {values.map((v) => {
        const label = normalizeKey(v);
        return (
          <Badge
            key={v}
            variant="secondary"
            className="text-[11px]"
            title={`${titlePrefix}: ${v} (${label})`}
          >
            {label}
          </Badge>
        );
      })}
    </div>
  );
}
