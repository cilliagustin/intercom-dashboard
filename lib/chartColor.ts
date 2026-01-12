const FALLBACK = "#3E54CF";

// Existing palette (bars, pies, etc)
const VARS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
  "var(--chart-7)",
  "var(--chart-8)",
  "var(--chart-9)",
];

// New palette (multi-line charts only)
const ALT_VARS = [
  "var(--alt-chart-1)",
  "var(--alt-chart-2)",
  "var(--alt-chart-3)",
  "var(--alt-chart-4)",
  "var(--alt-chart-5)",
  "var(--alt-chart-6)",
  "var(--alt-chart-7)",
  "var(--alt-chart-8)",
  "var(--alt-chart-9)",
  "var(--alt-chart-10)",
  "var(--alt-chart-11)",
  "var(--alt-chart-12)",
  "var(--alt-chart-13)",
  "var(--alt-chart-14)",
  "var(--alt-chart-15)",
  "var(--alt-chart-16)",
  "var(--alt-chart-17)",
  "var(--alt-chart-18)",
  "var(--alt-chart-19)",
  "var(--alt-chart-20)",
];

export function chartColor(i: number): string {
  return VARS[i % VARS.length] ?? FALLBACK;
}

// Use this ONLY for multi-line charts
export function altChartColor(i: number): string {
  return ALT_VARS[i % ALT_VARS.length] ?? FALLBACK;
}

export function chartPalette(count: number) {
  return Array.from({ length: count }, (_, i) => chartColor(i + 1));
}

// Optional helper if you ever want an alt palette array
export function altChartPalette(count: number) {
  return Array.from({ length: count }, (_, i) => altChartColor(i + 1));
}

export const chartCursor = "var(--chart-cursor)";
export const chartActive = "var(--chart-active)";
