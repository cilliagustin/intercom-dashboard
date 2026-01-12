// app/customers/[id]/page.tsx
"use client";

import { useEffect, useMemo, useState, useRef } from "react";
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

import { ConversationDetailsDialog, type ConversationDetails } from "../../components/conversations/ConversationDetailsDialog";
import { SentimentBadge } from "../../components/conversations/SentimentBadge";

import { useAppLoading } from "../../components/loading/loading-context";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

type CustomerProfile = {
  id: string;
  name: string | null;
  email: string | null;
  organizations: string[];
};

type CustomerKpis = {
  orgCount: number;
  lastClosedAt: string | null;
  totalConversations: number;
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

type CustomerDetailResponse = {
  kpis: CustomerKpis;
  profile: CustomerProfile;
  conversationTimeline: TimelineRow[];
  sentimentDistribution: SentimentDistribution;
  flagFrequency: FlagRow[];
  productMentions: ProductRow[];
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

/**
 * IMPORTANT:
 * Many of your APIs return dates as ISO strings like "2026-01-05T00:00:00.000Z".
 * If you do `new Date(iso).getFullYear()` you are converting in LOCAL TZ, which can shift the day.
 * We want a stable YYYY-MM-DD in UTC.
 */
function toYmdUtc(input: string): string {
  // If the backend already sends YYYY-MM-DD, keep it.
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;

  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return input.slice(0, 10);

  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Recharts click state is not strongly typed unless you import internal types.
// We'll safely read activePayload without using `any`.
function pickTimelineYmdFromClickState(state: unknown): string | null {
  if (!state || typeof state !== "object") return null;

  const activePayload = (state as Record<string, unknown>)["activePayload"];
  if (!Array.isArray(activePayload) || activePayload.length === 0) return null;

  const first = activePayload[0];
  if (!first || typeof first !== "object") return null;

  const payload = (first as Record<string, unknown>)["payload"];
  if (!payload || typeof payload !== "object") return null;

  const date = (payload as Record<string, unknown>)["date"];
  if (typeof date !== "string" || date.length < 10) return null;

  // Our timelineData uses YYYY-MM-DD already
  return date.slice(0, 10);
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

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const customerId = params?.id ?? "";

  const { startLoading, stopLoading } = useAppLoading();
  const didShowGlobalLoaderRef = useRef(false);

  // Top-level customer data
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetailResponse | null>(null);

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

  const openDetails = (c: ConversationDetails) => {
    setActiveConversation(c);
    setDetailsOpen(true);
  };

  // 1) Load top-level customer detail (global loader only the first time)
  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);
      setErr(null);

      const useGlobalLoaderThisRun = !didShowGlobalLoaderRef.current;
      if (useGlobalLoaderThisRun) {
        didShowGlobalLoaderRef.current = true;
        startLoading();
      }

      try {
        const json = await fetchJson<CustomerDetailResponse>(`/api/customers/${customerId}`);
        if (!mounted) return;

        if (!json.success) {
          setErr(typeof json.error === "string" ? json.error : "Could not load customer.");
          setDetail(null);
          return;
        }

        setDetail(json.data);
      } finally {
        if (mounted) setLoading(false);
        if (useGlobalLoaderThisRun) stopLoading();
      }
    };

    if (customerId) void load();

    return () => {
      mounted = false;
    };
  }, [customerId, startLoading, stopLoading]);

  // Organization names for profile org badges
  const profileOrgIds = detail?.profile.organizations ?? [];
  const orgNamesResult = useOrganizationNames(profileOrgIds);

  // 2) Load bottom conversations table (NEVER use global loader here, skeleton only)
  useEffect(() => {
    let mounted = true;

    const loadTable = async () => {
      setTableLoading(true);
      setTableErr(null);

      const params2 = new URLSearchParams();
      params2.set("customerId", customerId);
      params2.set("page", String(page));
      params2.set("pageSize", String(pageSize));
      params2.set("sortBy", "last_closed_at");
      params2.set("sortDir", "desc");

      if (drill?.kind === "sentiment") params2.set("sentiment", drill.value);
      if (drill?.kind === "flag") params2.set("flags", drill.value);
      if (drill?.kind === "product") params2.set("products", drill.value);
      if (drill?.kind === "date") {
        params2.set("from", drill.value);
        params2.set("to", drill.value);
      }

      const json = await fetchJson<ConversationsResult>(`/api/conversations?${params2.toString()}`);
      if (!mounted) return;

      if (!json.success) {
        setTableErr(typeof json.error === "string" ? json.error : "Could not load conversations.");
        setRows([]);
        setTotal(0);
        setTableLoading(false);
        return;
      }

      setRows(json.data.rows ?? []);
      setTotal(typeof json.data.total === "number" ? json.data.total : 0);
      setTableLoading(false);
    };

    if (customerId) void loadTable();

    return () => {
      mounted = false;
    };
  }, [customerId, page, drill]);

  const totalPages = useMemo(() => {
    if (!total) return 1;
    return Math.max(1, Math.ceil(total / pageSize));
  }, [total, pageSize]);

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

  const productChartData = useMemo(() => {
    const rows2 = detail?.productMentions ?? [];
    return rows2.map((r) => ({
      ...r,
      label: normalizeKey(r.product, { keepUpper: ["SMS", "AI"] }),
    }));
  }, [detail]);

  const flagChartData = useMemo(() => {
    const rows2 = detail?.flagFrequency ?? [];
    return rows2.map((r) => ({
      ...r,
      label: normalizeKey(r.flag),
    }));
  }, [detail]);

  const timelineData = useMemo(() => {
    const rows2 = detail?.conversationTimeline ?? [];
    return rows2.map((r) => ({
      date: toYmdUtc(r.date), // FIX: stable YYYY-MM-DD
      count: r.count,
    }));
  }, [detail]);

  const productBar = useClampedBarChartHeight(productChartData.length);
  const flagBar = useClampedBarChartHeight(flagChartData.length);

  const profileName = detail?.profile.name?.trim() ?? "";
  const profileEmail = detail?.profile.email?.trim() ?? "";
  const kpis = detail?.kpis;

  const drillLabel = useMemo(() => {
    if (!drill) return null;
    if (drill.kind === "sentiment") return `Sentiment: ${normalizeKey(drill.value)}`;
    if (drill.kind === "flag") return `Flag: ${normalizeKey(drill.value)}`;
    if (drill.kind === "product") return `Product: ${normalizeKey(drill.value, { keepUpper: ["SMS", "AI"] })}`;
    if (drill.kind === "date") return `Date: ${drill.value}`;
    return null;
  }, [drill]);

  return (
    <div className="p-6 space-y-6">
      {/* Customer Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{loading ? "Loading..." : profileName || "Customer"}</CardTitle>
          <div className="text-sm text-muted-foreground">{customerId ? `Customer ID: ${customerId}` : ""}</div>
        </CardHeader>

        <CardContent>
          {loading && (
            <div className="space-y-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-28 w-full" />
            </div>
          )}

          {!loading && err && <div className="text-sm text-muted-foreground">Could not load customer: {err}</div>}

          {!loading && !err && detail && (
            <div className="space-y-4">
              <div className="text-sm">
                <span className="text-muted-foreground">Email:</span>{" "}
                <span className="font-medium">{profileEmail || "-"}</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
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
                    <div className="text-xs text-muted-foreground">Number of Orgs</div>
                    <div className="text-2xl font-semibold">{kpis?.orgCount ?? 0}</div>
                  </CardContent>
                </Card>

                <Card className="border-dashed">
                  <CardContent className="pt-6">
                    <div className="text-xs text-muted-foreground">Organizations involved</div>

                    <div className="mt-3 max-h-28 overflow-y-auto pr-1">
                      <div className="overflow-x-auto">
                        <div className="flex flex-col gap-2 min-w-[240px]">
                          {profileOrgIds.length === 0 && <span className="text-xs text-muted-foreground">-</span>}

                          {profileOrgIds.map((oid) => {
                            const name = orgNamesResult.names[oid] ?? oid;
                            return (
                              <Link key={oid} href={`/organizations/${oid}`} className="w-fit">
                                <Badge variant="secondary" title={name} className="hover:opacity-80">
                                  {name}
                                </Badge>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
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
                      const ymd = pickTimelineYmdFromClickState(state);
                      if (!ymd) return;

                      setDrill({ kind: "date", value: ymd });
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
                      const s = state as unknown;
                      // keep your existing logic here; it already works
                      const idx = (s as Record<string, unknown>)["activeTooltipIndex"];
                      if (typeof idx !== "number") return;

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
                      const s = state as unknown;
                      const idx = (s as Record<string, unknown>)["activeTooltipIndex"];
                      if (typeof idx !== "number") return;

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
                    <Bar dataKey="count" barSize={productBar.barSize} maxBarSize={60} activeBar={{ fill: chartActive }}>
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
                  title="Clear chart filter"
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
                      <TableCell colSpan={6} className="text-sm text-muted-foreground">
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
              <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} title="Previous page">
                Prev
              </Button>

              <div className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </div>

              <Button type="button" variant="outline" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} title="Next page">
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
    </div>
  );
}
