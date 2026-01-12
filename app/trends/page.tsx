// app/trends/page.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { endOfMonth, startOfMonth, subMonths } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import type { DateRange } from "react-day-picker";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  type TooltipProps,
} from "recharts";

import { DateRangePicker } from "../components/datePickers/DateRangePicker";
import { WeekRangePicker } from "../components/datePickers/WeekRangePicker";
import { MonthRangePicker } from "../components/datePickers/MonthRangePicker";

import { normalizeKey } from "@/lib/normalizeKey";
import { chartColor, altChartColor } from "@/lib/chartColor";
import { FLAG_CATALOG, PRODUCT_CATALOG } from "@/lib/catalog";

import { MultiSelectDropdown } from "../components/inputs/MultiSelectDropdown";

import { ConversationDrilldownModal } from "../components/drilldown/ConversationDrilldownModal";
import type { Conversation } from "@/app/types/conversation";

import { useAppLoading } from "../components/loading/loading-context";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

async function fetchJson<T>(url: string): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return { success: false, error: `Request failed: ${res.status}` };
  return (await res.json()) as ApiResponse<T>;
}

type BucketKey = "day" | "week" | "month";

type TrendsKpis = {
  conversations: number;
  customers_distinct: number;
  orgs_distinct: number;
};

type SeriesPoint = {
  bucket_start: string;
  bucket_end: string;
  conversations: number;
  customers_distinct: number;
  orgs_distinct: number;
  flagged_conversations: number;
};

type FlagsOverTimeRow = {
  bucket_start: string;
  bucket_end: string;
  flag: string;
  count: number;
};

type ProductsOverTimeRow = {
  bucket_start: string;
  bucket_end: string;
  product: string;
  count: number;
};

type TrendsResponse = {
  kpis: TrendsKpis;
  series: SeriesPoint[];
  flagsOverTime: FlagsOverTimeRow[];
  productsOverTime: ProductsOverTimeRow[];
};

type ConversationsResult = {
  rows: Conversation[];
  total: number;
  page: number;
  pageSize: number;
};

function toIsoStart(d: Date) {
  // UTC day boundary
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0)).toISOString();
}

function toIsoEnd(d: Date) {
  // UTC day boundary
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)).toISOString();
}

function defaultTwoMonthsRange(): DateRange {
  const now = new Date();
  const from = startOfMonth(subMonths(now, 1));
  const to = endOfMonth(now);
  return { from, to };
}

function labelForBucket(bucket: BucketKey, bucketStartIso: string, bucketEndIso: string) {
  // Format in UTC so buckets never show as the prior day locally
  if (bucket === "day") return formatInTimeZone(bucketStartIso, "UTC", "MM/dd/yyyy");

  const s = formatInTimeZone(bucketStartIso, "UTC", "MM/dd/yyyy");
  const e = formatInTimeZone(bucketEndIso, "UTC", "MM/dd/yyyy");
  return `${s} - ${e}`;
}

// Converts "+00:00" style strings into "...Z" to satisfy zod datetime() on /api/conversations
function toIsoZ(isoLike: string) {
  const d = new Date(isoLike);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

type MultiLineRow = {
  bucket_start: string;
  bucket_end: string;
  label: string;
  values: Record<string, number>;
};

function buildMultiLineRows(
  bucket: BucketKey,
  items: Array<{ bucket_start: string; bucket_end: string; key: string; count: number }>,
  orderedKeys: readonly string[]
) {
  const sorted = [...items].sort((a, b) => {
    const ta = new Date(a.bucket_start).getTime();
    const tb = new Date(b.bucket_start).getTime();
    return ta - tb;
  });

  const allKeys = orderedKeys.filter(Boolean);

  const map = new Map<string, MultiLineRow>();

  for (const it of sorted) {
    const id = `${it.bucket_start}|${it.bucket_end}`;
    const existing = map.get(id);

    if (!existing) {
      map.set(id, {
        bucket_start: it.bucket_start,
        bucket_end: it.bucket_end,
        label: labelForBucket(bucket, it.bucket_start, it.bucket_end),
        values: { [it.key]: it.count },
      });
      continue;
    }

    existing.values[it.key] = (existing.values[it.key] ?? 0) + it.count;
  }

  const rows = Array.from(map.values()).sort((a, b) => {
    const ta = new Date(a.bucket_start).getTime();
    const tb = new Date(b.bucket_start).getTime();
    return ta - tb;
  });

  // Fill missing keys with 0 (for tooltip correctness), but we will NOT render flat lines
  for (const r of rows) {
    for (const k of allKeys) {
      if (typeof r.values[k] !== "number") r.values[k] = 0;
    }
  }

  // Identify which keys actually have data > 0 across the whole range
  const keysWithData = new Set<string>();
  for (const k of allKeys) {
    for (const r of rows) {
      if ((r.values[k] ?? 0) > 0) {
        keysWithData.add(k);
        break;
      }
    }
  }

  return { rows, allKeys, keysWithData };
}

function MultiLineTooltip({
  active,
  payload,
  label,
  selectedKeys,
  title,
  labelForKey,
}: {
  active?: boolean;
  payload?: TooltipProps<number, string>["payload"];
  label?: string;
  selectedKeys: string[];
  title: string;
  labelForKey: (k: string) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;

  const row = payload[0]?.payload as MultiLineRow | undefined;
  const values = row?.values ?? {};

  return (
    <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-sm">
      <div className="font-medium">{title}</div>
      <div className="text-muted-foreground">{label}</div>

      <div className="mt-2 space-y-1">
        {selectedKeys.map((k, i) => {
          const v = values[k] ?? 0;
          return (
            <div key={k} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: altChartColor(i) }} />
                <span className="truncate">{labelForKey(k)}</span>
              </div>
              <span className="tabular-nums">{v}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function TrendsPage() {
  const { startLoading, stopLoading } = useAppLoading();
  const didShowGlobalLoaderRef = useRef(false);

  const [bucket, setBucket] = useState<BucketKey>("day");

  const [dayRange, setDayRange] = useState<DateRange | undefined>(() => {
    const now = new Date();
    const from = new Date(now);
    from.setDate(from.getDate() - 30);
    return { from, to: now };
  });

  const [weekRange, setWeekRange] = useState<DateRange | undefined>(() => defaultTwoMonthsRange());
  const [monthRange, setMonthRange] = useState<DateRange | undefined>(() => defaultTwoMonthsRange());

  // Dropdowns only filter lines, they do not refetch
  const [selectedFlags, setSelectedFlags] = useState<string[]>(() => [...FLAG_CATALOG]);
  const [selectedProducts, setSelectedProducts] = useState<string[]>(() => [...PRODUCT_CATALOG]);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [data, setData] = useState<TrendsResponse | null>(null);

  // Drilldown modal state
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillTitle, setDrillTitle] = useState("");
  const [drillConversations, setDrillConversations] = useState<Conversation[]>([]);
  const [drillLoading, setDrillLoading] = useState(false);

  const activeRange = bucket === "day" ? dayRange : bucket === "week" ? weekRange : monthRange;

  const startDate = activeRange?.from ? toIsoStart(activeRange.from) : null;
  const endDate = activeRange?.to ? toIsoEnd(activeRange.to) : null;

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      if (!startDate || !endDate) return;

      const useGlobalLoaderThisRun = !didShowGlobalLoaderRef.current;
      if (useGlobalLoaderThisRun) {
        didShowGlobalLoaderRef.current = true;
        startLoading();
      }

      setLoading(true);
      setErr(null);

      try {
        const params = new URLSearchParams();
        params.set("bucket", bucket);
        params.set("startDate", startDate);
        params.set("endDate", endDate);

        const json = await fetchJson<TrendsResponse>(`/api/trends?${params.toString()}`);
        if (!mounted) return;

        if (!json.success) {
          setErr(typeof json.error === "string" ? json.error : "Could not load trends.");
          setData(null);
          return;
        }

        setData(json.data);
      } finally {
        if (mounted) setLoading(false);
        if (useGlobalLoaderThisRun) stopLoading();
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [bucket, startDate, endDate, startLoading, stopLoading]);

  const kpis = data?.kpis;

  const convSeries = useMemo(() => {
    const s = data?.series ?? [];
    return s.map((p) => ({
      ...p,
      label: labelForBucket(bucket, p.bucket_start, p.bucket_end),
    }));
  }, [data, bucket]);

  const flagsPivot = useMemo(() => {
    const items =
      (data?.flagsOverTime ?? [])
        .filter((r) => (r.flag ?? "").trim())
        .map((r) => ({
          bucket_start: r.bucket_start,
          bucket_end: r.bucket_end,
          key: r.flag,
          count: r.count,
        })) ?? [];

    return buildMultiLineRows(bucket, items, FLAG_CATALOG);
  }, [data, bucket]);

  const productsPivot = useMemo(() => {
    const items =
      (data?.productsOverTime ?? [])
        .filter((r) => (r.product ?? "").trim())
        .map((r) => ({
          bucket_start: r.bucket_start,
          bucket_end: r.bucket_end,
          key: r.product,
          count: r.count,
        })) ?? [];

    return buildMultiLineRows(bucket, items, PRODUCT_CATALOG);
  }, [data, bucket]);

  const shownFlagKeys = useMemo(() => {
    const allowed = new Set<string>(FLAG_CATALOG as readonly string[]);
    return selectedFlags.filter((k) => allowed.has(k));
  }, [selectedFlags]);

  const shownProductKeys = useMemo(() => {
    const allowed = new Set<string>(PRODUCT_CATALOG as readonly string[]);
    return selectedProducts.filter((k) => allowed.has(k));
  }, [selectedProducts]);

  const flagsLinesToRender = useMemo(
    () => shownFlagKeys.filter((k) => flagsPivot.keysWithData.has(k)),
    [shownFlagKeys, flagsPivot.keysWithData]
  );

  const productsLinesToRender = useMemo(
    () => shownProductKeys.filter((k) => productsPivot.keysWithData.has(k)),
    [shownProductKeys, productsPivot.keysWithData]
  );

  async function openDrilldownForBucket(bucketStart: string, bucketEnd: string, title: string) {
    const startIso = toIsoZ(bucketStart);
    const endIso = toIsoZ(bucketEnd);
    if (!startIso || !endIso) return;

    setDrillTitle(title);
    setDrillLoading(true);
    setDrillConversations([]);
    setDrillOpen(true);

    const params = new URLSearchParams();
    params.set("page", "1");
    params.set("pageSize", "500");
    params.set("sortBy", "last_closed_at");
    params.set("sortDir", "desc");
    params.set("startDate", startIso);
    params.set("endDate", endIso);

    const json = await fetchJson<ConversationsResult>(`/api/conversations?${params.toString()}`);

    if (!json.success) {
      setDrillConversations([]);
      setDrillLoading(false);
      return;
    }

    setDrillConversations(json.data.rows ?? []);
    setDrillLoading(false);
  }

  return (
    <div className="p-6 space-y-6">
      {/* Controls card */}
      <Card>
        <CardHeader className="flex flex-col gap-4">
          <div>
            <CardTitle className="text-2xl">Trends</CardTitle>
            <div className="text-sm text-muted-foreground">
              Explore how conversation volume changes over time.
            </div>
          </div>

          <div className="w-full flex flex-col lg:flex-row lg:items-start gap-3">
            {/* Bucket buttons + date picker */}
            <div className="w-full flex flex-col gap-2 lg:pt-2">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={bucket === "day" ? "secondary" : "outline"}
                  className="h-9"
                  onClick={() => setBucket("day")}
                >
                  Daily
                </Button>
                <Button
                  type="button"
                  variant={bucket === "week" ? "secondary" : "outline"}
                  className="h-9"
                  onClick={() => setBucket("week")}
                >
                  Weekly
                </Button>
                <Button
                  type="button"
                  variant={bucket === "month" ? "secondary" : "outline"}
                  className="h-9"
                  onClick={() => setBucket("month")}
                >
                  Monthly
                </Button>
              </div>

              <div>
                {bucket === "day" && <DateRangePicker value={dayRange} onChange={setDayRange} />}
                {bucket === "week" && <WeekRangePicker value={weekRange} onChange={setWeekRange} />}
                {bucket === "month" && <MonthRangePicker value={monthRange} onChange={setMonthRange} />}
              </div>
            </div>

            {/* Dropdowns only filter lines, no refetch */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 lg:w-full">
              <MultiSelectDropdown
                title="Flags to show"
                allLabel="All flags"
                options={[...FLAG_CATALOG].map((k) => ({ value: k, label: normalizeKey(k) }))}
                value={shownFlagKeys}
                onChange={(next) => setSelectedFlags(next)}
              />

              <MultiSelectDropdown
                title="Products to show"
                allLabel="All products"
                options={[...PRODUCT_CATALOG].map((k) => ({
                  value: k,
                  label: normalizeKey(k, { keepUpper: ["SMS", "AI"] }),
                }))}
                value={shownProductKeys}
                onChange={(next) => setSelectedProducts(next)}
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* KPI cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground">Conversations in range</div>
            <div className="text-2xl font-semibold">{kpis?.conversations ?? 0}</div>
          </CardContent>
        </Card>

        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground">Organizations in range</div>
            <div className="text-2xl font-semibold">{kpis?.orgs_distinct ?? 0}</div>
          </CardContent>
        </Card>

        <Card className="border-dashed">
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground">Customers in range</div>
            <div className="text-2xl font-semibold">{kpis?.customers_distinct ?? 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Conversations over time */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Conversations over time</CardTitle>
          <div className="text-xs text-muted-foreground">Click a point to see the conversations in that bucket.</div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <Skeleton className="h-72 w-full" />
          ) : err ? (
            <div className="text-sm text-muted-foreground">Could not load trends: {err}</div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={convSeries}
                  onClick={(state) => {
                    const idx = state?.activeTooltipIndex;
                    if (idx == null) return;
                    const row = convSeries[idx];
                    if (!row) return;
                    void openDrilldownForBucket(row.bucket_start, row.bucket_end, `Conversations: ${row.label}`);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="conversations" dot={{ r: 2 }} stroke={chartColor(1)} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Flags and products multi-line charts */}
      <div className="grid grid-cols-1 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Flags over time</CardTitle>
            <div className="text-xs text-muted-foreground">Lines with no data are hidden, but the tooltip still shows 0.</div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-72 w-full" />
            ) : shownFlagKeys.length === 0 ? (
              <div className="text-sm text-muted-foreground">Select at least one flag to display.</div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={flagsPivot.rows}
                    onClick={(state) => {
                      const idx = state?.activeTooltipIndex;
                      if (idx == null) return;
                      const row = flagsPivot.rows[idx];
                      if (!row) return;
                      void openDrilldownForBucket(row.bucket_start, row.bucket_end, `Flags: ${row.label}`);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      content={
                        <MultiLineTooltip
                          selectedKeys={shownFlagKeys}
                          title="Flags"
                          labelForKey={(k) => normalizeKey(k)}
                        />
                      }
                    />
                    {flagsLinesToRender.map((k, i) => (
                      <Line
                        key={k}
                        type="monotone"
                        dataKey={`values.${k}`}
                        name={normalizeKey(k)}
                        dot={false}
                        stroke={altChartColor(i)}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Products over time</CardTitle>
            <div className="text-xs text-muted-foreground">Lines with no data are hidden, but the tooltip still shows 0.</div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-72 w-full" />
            ) : shownProductKeys.length === 0 ? (
              <div className="text-sm text-muted-foreground">Select at least one product to display.</div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={productsPivot.rows}
                    onClick={(state) => {
                      const idx = state?.activeTooltipIndex;
                      if (idx == null) return;
                      const row = productsPivot.rows[idx];
                      if (!row) return;
                      void openDrilldownForBucket(row.bucket_start, row.bucket_end, `Products: ${row.label}`);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip
                      content={
                        <MultiLineTooltip
                          selectedKeys={shownProductKeys}
                          title="Products"
                          labelForKey={(k) => normalizeKey(k, { keepUpper: ["SMS", "AI"] })}
                        />
                      }
                    />
                    {productsLinesToRender.map((k, i) => (
                      <Line
                        key={k}
                        type="monotone"
                        dataKey={`values.${k}`}
                        name={normalizeKey(k, { keepUpper: ["SMS", "AI"] })}
                        dot={false}
                        stroke={altChartColor(i)}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConversationDrilldownModal
        title={drillLoading ? `${drillTitle} (loading...)` : drillTitle}
        open={drillOpen}
        onClose={() => setDrillOpen(false)}
        conversations={drillConversations}
      />
    </div>
  );
}
