// app/organizations/[id]/page.tsx
"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { Skeleton } from "../../../components/ui/skeleton";
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
} from "recharts";

import { chartColor, chartCursor, chartActive } from "../../../lib/chartColor";
import { normalizeKey } from "../../../lib/normalizeKey";
import { useOrganizationNames } from "../../hooks/useOrganizationNames";

import {
  ConversationDetailsDialog,
  type ConversationDetails,
} from "../../components/conversations/ConversationDetailsDialog";
import { SentimentBadge } from "../../components/conversations/SentimentBadge";

import { OrganizationCustomersDialog } from "../../components/organizations/OrganizationCustomersDialog";
import { useAppLoading } from "../../components/loading/loading-context";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

type OrgProfile = {
  id: string;
  name: string | null;
  createdAt: string | null;
};

type OrgKpis = {
  totalConversations: number;
  closedConversations: number;
  uniqueCustomers: number;
  lastClosedAt: string | null;
};

type TimelineRow = { date: string; count: number };
type FlagRow = { flag: string; count: number };
type ProductRow = { product: string; count: number };

type SentimentDistribution =
  | { positive: number; neutral: number; negative: number }
  | {
      positive: { count: number };
      neutral: { count: number };
      negative: { count: number };
    };

type TopCustomerRow = {
  customer_id: string;
  name: string | null;
  conversations: number;
  flags?: string[] | null;
};

type OrganizationDetailResponse = {
  profile: OrgProfile;
  kpis: OrgKpis;

  conversationVolume: TimelineRow[] | null;
  sentimentDistribution: SentimentDistribution;

  flagFrequency: FlagRow[] | null;
  productMentions: ProductRow[] | null;

  topCustomers: TopCustomerRow[] | null;
};

type ConversationsResult = {
  rows: ConversationDetails[];
  total: number;
  page: number;
  pageSize: number;
};

type Drill =
  | { kind: "sentiment"; value: "positive" | "neutral" | "negative" }
  | { kind: "flag"; value: string }
  | { kind: "product"; value: string }
  | { kind: "date"; value: string } // YYYY-MM-DD
  | null;

function safeFormatDateTime(iso?: string | null) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return format(dt, "MM/dd/yyyy HH:mm");
}

function isoToYmd(iso: string): string {
  const d = new Date(iso);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * IMPORTANT: When filtering a single day, many APIs treat `to` as exclusive:
 * created_at >= from AND created_at < to
 * So `from=2026-01-05&to=2026-01-05` returns nothing.
 * Fix: set `to` to the next day.
 */
function addDaysYmd(ymd: string, days: number) {
  const [y, m, d] = ymd.split("-").map((n) => Number(n));
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  dt.setDate(dt.getDate() + days);
  const yyyy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

async function fetchJson<T>(url: string): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return { success: false, error: `Request failed: ${res.status}` };
  return (await res.json()) as ApiResponse<T>;
}

function useClampedBarChartHeight(rowCount: number) {
  const BAR_SIZE = 18;
  const ROW_GAP = 10;
  const TOP_BOTTOM = 24;
  const MIN_H = 180;
  const MAX_H = 380;

  const computed = TOP_BOTTOM + rowCount * (BAR_SIZE + ROW_GAP);
  const height = Math.min(MAX_H, Math.max(MIN_H, computed));

  return { height, barSize: BAR_SIZE };
}

export default function OrganizationDetailPage() {
  const params = useParams<{ id: string }>();
  const orgId = params?.id ?? "";

  const { startLoading, stopLoading } = useAppLoading();

  /**
   * We only want the global FrameLoader for the VERY first load of this page,
   * not for pagination or chart drill changes.
   *
   * We also have TWO initial fetches: org detail and the table.
   * This ref coordinates them so the loader stays up until both complete.
   */
  const initialLoaderRef = useRef({
    started: false,
    pending: 0,
    done: false,
  });

  const beginInitial = useCallback(() => {
    const s = initialLoaderRef.current;
    if (s.done) return;
    if (!s.started) {
      s.started = true;
      startLoading();
    }
    s.pending += 1;
  }, [startLoading]);

  const endInitial = useCallback(() => {
    const s = initialLoaderRef.current;
    if (s.done) return;
    s.pending = Math.max(0, s.pending - 1);
    if (s.started && s.pending === 0) {
      s.done = true;
      stopLoading();
    }
  }, [stopLoading]);

  // Top-level org detail
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [detail, setDetail] = useState<OrganizationDetailResponse | null>(null);

  // Bottom table data (paginated)
  const pageSize = 20;
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<ConversationDetails[]>([]);
  const [total, setTotal] = useState(0);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableErr, setTableErr] = useState<string | null>(null);

  // Drill filter for the table
  const [drill, setDrill] = useState<Drill>(null);

  // Conversation details dialog
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activeConversation, setActiveConversation] = useState<ConversationDetails | null>(null);

  // Customers dialog
  const [customersOpen, setCustomersOpen] = useState(false);

  const openDetails = (c: ConversationDetails) => {
    setActiveConversation(c);
    setDetailsOpen(true);
  };

  // Load organization detail (first-load uses global loader)
  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const useGlobal = !initialLoaderRef.current.done;
      if (useGlobal) beginInitial();

      setLoading(true);
      setErr(null);

      try {
        const json = await fetchJson<OrganizationDetailResponse>(`/api/organizations/${orgId}`);
        if (!mounted) return;

        if (!json.success) {
          setErr(typeof json.error === "string" ? json.error : "Could not load organization.");
          setDetail(null);
          return;
        }

        setDetail(json.data);
      } finally {
        if (mounted) setLoading(false);
        if (useGlobal) endInitial();
      }
    };

    if (orgId) void load();

    return () => {
      mounted = false;
    };
  }, [orgId, beginInitial, endInitial]);

  // Load conversations table (global loader ONLY on first run; later runs use skeleton)
  useEffect(() => {
    let mounted = true;

    const loadTable = async () => {
      const useGlobal = !initialLoaderRef.current.done;
      if (useGlobal) beginInitial();

      setTableLoading(true);
      setTableErr(null);

      try {
        const params2 = new URLSearchParams();
        params2.set("orgId", orgId);
        params2.set("page", String(page));
        params2.set("pageSize", String(pageSize));
        params2.set("sortBy", "last_closed_at");
        params2.set("sortDir", "desc");

        if (drill?.kind === "sentiment") params2.set("sentiment", drill.value);
        if (drill?.kind === "flag") params2.set("flags", drill.value);
        if (drill?.kind === "product") params2.set("products", drill.value);

        // ✅ FIX: single-day filter must use `to = next day` (exclusive upper bound)
        if (drill?.kind === "date") {
          params2.set("from", drill.value);
          params2.set("to", addDaysYmd(drill.value, 1));
        }

        const json = await fetchJson<ConversationsResult>(`/api/conversations?${params2.toString()}`);
        if (!mounted) return;

        if (!json.success) {
          setTableErr(typeof json.error === "string" ? json.error : "Could not load conversations.");
          setRows([]);
          setTotal(0);
          return;
        }

        setRows(json.data.rows ?? []);
        setTotal(typeof json.data.total === "number" ? json.data.total : 0);
      } finally {
        if (mounted) setTableLoading(false);
        if (useGlobal) endInitial();
      }
    };

    if (orgId) void loadTable();

    return () => {
      mounted = false;
    };
  }, [orgId, page, drill, beginInitial, endInitial]);

  const totalPages = useMemo(() => {
    if (!total) return 1;
    return Math.max(1, Math.ceil(total / pageSize));
  }, [total, pageSize]);

  // Org names for ConversationDetailsDialog badges
  const orgIdsForHook = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      const ids = r.organization_ids ?? [];
      for (const id of ids) set.add(id);
    }
    if (orgId) set.add(orgId);
    return Array.from(set);
  }, [rows, orgId]);

  const orgNamesResult = useOrganizationNames(orgIdsForHook);

  const sentimentRows = useMemo(() => {
    const s = detail?.sentimentDistribution;

    const getCount = (k: "positive" | "neutral" | "negative") => {
      if (!s) return 0;
      const v = (s as Record<string, unknown>)[k];
      if (typeof v === "number") return v;
      if (v && typeof v === "object" && "count" in v && typeof (v as { count?: unknown }).count === "number") {
        return (v as { count: number }).count;
      }
      return 0;
    };

    return [
      { key: "positive" as const, label: "Positive", count: getCount("positive") },
      { key: "neutral" as const, label: "Neutral", count: getCount("neutral") },
      { key: "negative" as const, label: "Negative", count: getCount("negative") },
    ];
  }, [detail]);

  const timelineData = useMemo(() => {
    const rows2 = detail?.conversationVolume ?? [];
    return rows2.map((r) => ({
      date: isoToYmd(r.date),
      count: r.count,
    }));
  }, [detail]);

  const flagChartData = useMemo(() => {
    const rows2 = detail?.flagFrequency ?? [];
    return rows2.map((r) => ({
      ...r,
      label: normalizeKey(r.flag),
    }));
  }, [detail]);

  const productChartData = useMemo(() => {
    const rows2 = detail?.productMentions ?? [];
    return rows2.map((r) => ({
      ...r,
      label: normalizeKey(r.product, { keepUpper: ["SMS", "AI"] }),
    }));
  }, [detail]);

  const productBar = useClampedBarChartHeight(productChartData.length);
  const flagBar = useClampedBarChartHeight(flagChartData.length);

  const profileName = (detail?.profile.name ?? "").trim();
  const profileLabel = profileName || orgId;

  const drillLabel = useMemo(() => {
    if (!drill) return null;
    if (drill.kind === "sentiment") return `Sentiment: ${normalizeKey(drill.value)}`;
    if (drill.kind === "flag") return `Flag: ${normalizeKey(drill.value)}`;
    if (drill.kind === "product") return `Product: ${normalizeKey(drill.value, { keepUpper: ["SMS", "AI"] })}`;
    if (drill.kind === "date") return `Date: ${drill.value}`;
    return null;
  }, [drill]);

  const kpis = detail?.kpis;

  return (
    <div className="p-6 space-y-6">
      {/* Organization Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{loading ? "Loading..." : profileLabel || "Organization"}</CardTitle>
          <div className="text-sm text-muted-foreground">{orgId ? `Organization ID: ${orgId}` : ""}</div>
        </CardHeader>

        <CardContent>
          {loading && (
            <div className="space-y-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-28 w-full" />
            </div>
          )}

          {!loading && err && <div className="text-sm text-muted-foreground">Could not load organization: {err}</div>}

          {!loading && !err && detail && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="border-dashed">
                  <CardContent className="pt-6">
                    <div className="text-xs text-muted-foreground">Total Conversations</div>
                    <div className="text-2xl font-semibold">{kpis?.totalConversations ?? 0}</div>
                  </CardContent>
                </Card>

                <Card className="border-dashed">
                  <CardContent className="pt-6">
                    <div className="text-xs text-muted-foreground">Last Closed At</div>
                    <div className="text-sm font-medium">{safeFormatDateTime(kpis?.lastClosedAt ?? null) || "-"}</div>
                  </CardContent>
                </Card>

                <Card className="border-dashed">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-muted-foreground">Customers</div>
                        <div className="text-2xl font-semibold">{kpis?.uniqueCustomers ?? 0}</div>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        className="h-8"
                        onClick={() => setCustomersOpen(true)}
                        disabled={(kpis?.uniqueCustomers ?? 0) === 0}
                      >
                        View all
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Conversation Timeline</CardTitle>
            <div className="text-xs text-muted-foreground">Click a point to filter table by date</div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={timelineData}
                    onClick={(state) => {
                      const idx = state?.activeTooltipIndex;
                      if (idx == null) return;
                      const row = timelineData[idx];
                      if (!row) return;

                      setDrill({ kind: "date", value: row.date });
                      setPage(1);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" dot={{ r: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Sentiment Distribution</CardTitle>
            <div className="text-xs text-muted-foreground">Click a slice to filter table by sentiment</div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip cursor={{ fill: chartCursor }} />
                    <Pie
                      data={sentimentRows}
                      dataKey="count"
                      nameKey="label"
                      outerRadius="80%"
                      onClick={(_, idx) => {
                        const row = sentimentRows[idx];
                        if (!row) return;

                        setDrill({ kind: "sentiment", value: row.key });
                        setPage(1);
                      }}
                    >
                      <Cell fill={chartColor(2)} stroke={chartActive} strokeWidth={0} />
                      <Cell fill={chartColor(3)} stroke={chartActive} strokeWidth={0} />
                      <Cell fill={chartColor(4)} stroke={chartActive} strokeWidth={0} />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Flag Frequency</CardTitle>
            <div className="text-xs text-muted-foreground">Click a bar to filter table by flag</div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div style={{ height: flagBar.height }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={flagChartData}
                    layout="vertical"
                    margin={{ left: 8, right: 8 }}
                    onClick={(state) => {
                      const idx = state?.activeTooltipIndex;
                      if (idx == null) return;
                      const row = flagChartData[idx];
                      if (!row) return;

                      setDrill({ kind: "flag", value: row.flag });
                      setPage(1);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="label" tick={{ fontSize: 12 }} width={180} />
                    <Tooltip cursor={{ fill: chartCursor }} />
                    <Bar dataKey="count" barSize={flagBar.barSize} maxBarSize={60} activeBar={{ fill: chartActive }}>
                      {flagChartData.map((_, i) => (
                        <Cell key={i} fill={chartColor(i)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Product Mentions</CardTitle>
            <div className="text-xs text-muted-foreground">Click a bar to filter table by product</div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div style={{ height: productBar.height }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={productChartData}
                    layout="vertical"
                    margin={{ left: 8, right: 8 }}
                    onClick={(state) => {
                      const idx = state?.activeTooltipIndex;
                      if (idx == null) return;
                      const row = productChartData[idx];
                      if (!row) return;

                      setDrill({ kind: "product", value: row.product });
                      setPage(1);
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fontSize: 12 }} />
                    <YAxis type="category" dataKey="label" tick={{ fontSize: 12 }} width={180} />
                    <Tooltip cursor={{ fill: chartCursor }} />
                    <Bar
                      dataKey="count"
                      barSize={productBar.barSize}
                      maxBarSize={60}
                      activeBar={{ fill: chartActive }}
                    >
                      {productChartData.map((_, i) => (
                        <Cell key={i} fill={chartColor(i)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Conversations table */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="text-sm">Conversations</CardTitle>
            <div className="text-xs text-muted-foreground">Showing 20 per page, sorted by last closed</div>
          </div>

          <div className="flex items-center gap-3">
            {drillLabel && (
              <div className="flex items-center gap-2">
                <Badge variant="secondary" title={drillLabel}>
                  {drillLabel}
                </Badge>
                <Button
                  type="button"
                  variant="outline"
                  className="h-8"
                  onClick={() => {
                    setDrill(null);
                    setPage(1);
                  }}
                >
                  Clear
                </Button>
              </div>
            )}

            <div className="text-xs text-muted-foreground">
              Page {page} of {totalPages}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {tableLoading && (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}

          {!tableLoading && tableErr && <div className="text-sm text-muted-foreground">Could not load conversations: {tableErr}</div>}

          {!tableLoading && !tableErr && (
            <div className="w-full overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-40">ID</TableHead>
                    <TableHead className="min-w-56">Customer</TableHead>
                    <TableHead className="min-w-30">Sentiment</TableHead>
                    <TableHead className="min-w-65">Flags</TableHead>
                    <TableHead className="min-w-65">Products</TableHead>
                    <TableHead className="min-w-42.5">Last closed</TableHead>
                    <TableHead className="min-w-30 text-right">Closed count</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {rows.map((r) => {
                    const flagsDetected = r.flags_detected ?? [];
                    const productsDetected = r.products_detected ?? [];
                    const customerLabel = (r.customer_name ?? "").trim() || r.customer_id;

                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono text-xs">
                          <button
                            type="button"
                            onClick={() => openDetails(r)}
                            className="underline underline-offset-4 hover:opacity-80"
                            title="Open details"
                          >
                            {r.id}
                          </button>
                        </TableCell>

                        <TableCell className="max-w-[320px]">
                          <Link
                            href={`/customers/${r.customer_id}`}
                            className="block truncate underline underline-offset-4 hover:opacity-80"
                            title={customerLabel}
                          >
                            {customerLabel}
                          </Link>
                        </TableCell>

                        <TableCell>
                          <SentimentBadge value={r.sentiment_label ?? "neutral"} />
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            {flagsDetected.length === 0 && <span className="text-xs text-muted-foreground">-</span>}
                            {flagsDetected.map((k) => {
                              const reason = (r.flag_explanations?.[k] ?? "").trim();
                              return (
                                <Badge key={k} variant="secondary" title={reason || normalizeKey(k)}>
                                  {normalizeKey(k)}
                                </Badge>
                              );
                            })}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-wrap gap-2">
                            {productsDetected.length === 0 && <span className="text-xs text-muted-foreground">-</span>}
                            {productsDetected.map((k) => {
                              const reason = (r.products_explanations?.[k] ?? "").trim();
                              return (
                                <Badge
                                  key={k}
                                  variant="secondary"
                                  title={reason || normalizeKey(k, { keepUpper: ["SMS", "AI"] })}
                                >
                                  {normalizeKey(k, { keepUpper: ["SMS", "AI"] })}
                                </Badge>
                              );
                            })}
                          </div>
                        </TableCell>

                        <TableCell className="text-xs" title={r.last_closed_at ?? ""}>
                          {safeFormatDateTime(r.last_closed_at)}
                        </TableCell>

                        <TableCell className="text-right tabular-nums" title={`${r.closed_count ?? 0}`}>
                          {r.closed_count ?? 0}
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-sm text-muted-foreground">
                        No conversations found.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {!tableLoading && !tableErr && (
            <div className="flex items-center justify-between gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Prev
              </Button>

              <div className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </div>

              <Button type="button" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ConversationDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        conversation={activeConversation}
        orgNames={orgNamesResult.names}
        orgNamesLoading={orgNamesResult.loading}
      />

      <OrganizationCustomersDialog
        key={orgId || "none"}
        open={customersOpen}
        onOpenChange={setCustomersOpen}
        orgId={orgId || null}
        orgName={profileLabel || null}
      />
    </div>
  );
}
