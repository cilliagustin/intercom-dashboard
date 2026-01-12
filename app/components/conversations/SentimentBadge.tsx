// app/components/conversations/SentimentBadge.tsx
"use client";

import { Badge } from "../../../components/ui/badge";

function cls(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(" ");
}

export function SentimentBadge({ value }: { value: string }) {
  const v = (value ?? "neutral").toLowerCase();

  const className =
    v === "positive"
      ? "bg-emerald-500/15 text-emerald-700 border-emerald-500/25"
      : v === "negative"
      ? "bg-rose-500/15 text-rose-700 border-rose-500/25"
      : "bg-slate-500/15 text-slate-700 border-slate-500/25";

  const label = v === "positive" ? "Positive" : v === "negative" ? "Negative" : "Neutral";

  return (
    <Badge
      variant="outline"
      className={cls("capitalize border", className)}
      title={label}
    >
      {label}
    </Badge>
  );
}
