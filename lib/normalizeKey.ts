// app/lib/normalizeKey.ts

type NormalizeOptions = {

  keepUpper?: string[];
};

export function normalizeKey(input: string, options: NormalizeOptions = {}): string {
  const keepUpper = new Set((options.keepUpper ?? []).map((w) => w.toLowerCase()));

  const cleaned = String(input ?? "")
    .trim()
    // turn underscores/dashes into spaces
    .replace(/[_-]+/g, " ")
    // collapse multiple spaces
    .replace(/\s+/g, " ");

  if (!cleaned) return "";

  return cleaned
    .split(" ")
    .map((word) => {
      const lower = word.toLowerCase();
      if (keepUpper.has(lower)) return lower.toUpperCase();
      // Capitalize first letter, rest lowercase
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}
