import React from "react";

/**
 * Highlight `query` inside `text` by wrapping matches with a <mark>.
 * - Case-insensitive match
 * - Returns plain text when query is empty or not found
 */
export function highlightText(text: string, query: string) {
  const q = query.trim();
  if (!q) return text;

  const lower = text.toLowerCase();
  const qLower = q.toLowerCase();

  // Fast path: no match
  if (!lower.includes(qLower)) return text;

  const parts: React.ReactNode[] = [];
  let i = 0;

  while (i < text.length) {
    const idx = lower.indexOf(qLower, i);
    if (idx === -1) {
      parts.push(text.slice(i));
      break;
    }

    // Non-matching chunk
    if (idx > i) parts.push(text.slice(i, idx));

    // Matching chunk
    const match = text.slice(idx, idx + q.length);
    parts.push(
      <mark
        key={`${idx}-${match}`}
        className="rounded px-1 py-0.5 bg-yellow-200 text-foreground"
      >
        {match}
      </mark>
    );

    i = idx + q.length;
  }

  return <>{parts}</>;
}
