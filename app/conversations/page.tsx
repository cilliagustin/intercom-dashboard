// app/conversations/page.tsx
"use client";

import { useEffect, useMemo, useState, useReducer, useRef } from "react";
import Link from "next/link";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card";
import { Skeleton } from "../../components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";

import { DateRangePicker } from "../components/datePickers/DateRangePicker";
import type { DateRange } from "react-day-picker";

import { useOrganizationNames } from "../hooks/useOrganizationNames";
import { normalizeKey } from "../../lib/normalizeKey";

import { OrgSelect } from "../components/conversations/OrgSelect";
import { CustomerSelect } from "../components/conversations/CustomerSelect";
import { SentimentBadge } from "../components/conversations/SentimentBadge";
import { OrgsCell } from "../components/conversations/OrgsCell";
import {
  ConversationDetailsDialog,
  type ConversationDetails,
} from "../components/conversations/ConversationDetailsDialog";

import { MultiSelectDropdown } from "../components/inputs/MultiSelectDropdown";
import { FLAG_CATALOG, PRODUCT_CATALOG } from "@/lib/catalog";

import { useAppLoading } from "../components/loading/loading-context";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

type ConversationsResult = {
  rows: ConversationDetails[];
  total: number;
  page: number;
  pageSize: number;
};

type Option = { id: string; name: string };

type SortBy = "created_at" | "last_closed_at";
type SortDir = "asc" | "desc";

function toYmd(d: Date) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map((n) => Number(n));
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function addDays(d: Date, days: number) {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function safeFormatDateTime(iso?: string | null) {
  if (!iso) return "";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return format(dt, "MM/dd/yyyy HH:mm");
}

async function fetchJson<T>(url: string): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return { success: false, error: `Request failed: ${res.status}` };
  return (await res.json()) as ApiResponse<T>;
}

function buildCsv(values: string[]) {
  return values.join(",");
}

function sameSet(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  for (const x of b) if (!s.has(x)) return false;
  return true;
}

type QueryState = {
  range: DateRange | undefined;
  org: Option | null;
  customer: Option | null;
  sentiment: string;
  flags: string[]; // [] means "no filter" (all)
  products: string[]; // [] means "no filter" (all)
  sortBy: SortBy;
  sortDir: SortDir;
  page: number;
};

type Action =
  | { type: "setRange"; value: DateRange | undefined }
  | { type: "setOrg"; value: Option | null }
  | { type: "setCustomer"; value: Option | null }
  | { type: "setSentiment"; value: string }
  | { type: "setFlags"; value: string[] }
  | { type: "setProducts"; value: string[] }
  | { type: "setSortBy"; value: SortBy }
  | { type: "toggleSortDir" }
  | { type: "setPage"; value: number }
  | { type: "clearAll"; value: { range: DateRange | undefined; sortBy: SortBy; sortDir: SortDir } };

function reducer(state: QueryState, action: Action): QueryState {
  switch (action.type) {
    case "setRange":
      return { ...state, range: action.value, page: 1 };
    case "setOrg":
      return { ...state, org: action.value, page: 1 };
    case "setCustomer":
      return { ...state, customer: action.value, page: 1 };
    case "setSentiment":
      return { ...state, sentiment: action.value, page: 1 };
    case "setFlags":
      return { ...state, flags: action.value, page: 1 };
    case "setProducts":
      return { ...state, products: action.value, page: 1 };
    case "setSortBy":
      return { ...state, sortBy: action.value, page: 1 };
    case "toggleSortDir":
      return { ...state, sortDir: state.sortDir === "asc" ? "desc" : "asc", page: 1 };
    case "setPage":
      return { ...state, page: action.value };
    case "clearAll":
      return {
        ...state,
        range: action.value.range,
        org: null,
        customer: null,
        sentiment: "all",
        flags: [],
        products: [],
        sortBy: action.value.sortBy,
        sortDir: action.value.sortDir,
        page: 1,
      };
    default:
      return state;
  }
}

export default function ConversationsPage() {
  const { startLoading, stopLoading } = useAppLoading();

  // Only show the global loader on the first page load
  const didShowGlobalLoaderRef = useRef(false);

  // Default date range: last 30 days -> today
  const today = useMemo(() => new Date(), []);
  const defaultTo = useMemo(() => toYmd(today), [today]);
  const defaultFrom = useMemo(() => toYmd(addDays(today, -30)), [today]);

  const defaultRange = useMemo<DateRange>(
    () => ({
      from: parseYmd(defaultFrom),
      to: parseYmd(defaultTo),
    }),
    [defaultFrom, defaultTo]
  );

  const [q, dispatch] = useReducer(reducer, {
    range: defaultRange,
    org: null,
    customer: null,
    sentiment: "all",
    flags: [],
    products: [],
    sortBy: "created_at",
    sortDir: "desc",
    page: 1,
  });

  const from = useMemo(() => (q.range?.from ? toYmd(q.range.from) : defaultFrom), [q.range, defaultFrom]);
  const to = useMemo(() => (q.range?.to ? toYmd(q.range.to) : defaultTo), [q.range, defaultTo]);

  // Pagination
  const pageSize = 20;

  // Data
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [rows, setRows] = useState<ConversationDetails[]>([]);
  const [total, setTotal] = useState(0);

  // Details dialog
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [activeConversation, setActiveConversation] = useState<ConversationDetails | null>(null);

  const openDetails = (c: ConversationDetails) => {
    setActiveConversation(c);
    setDetailsOpen(true);
  };

  // Dropdown catalogs
  const allFlags = useMemo(() => [...FLAG_CATALOG], []);
  const allProducts = useMemo(() => [...PRODUCT_CATALOG], []);

  // UI values: if state is empty, show all selected
  const flagsUiValue = useMemo(() => (q.flags.length ? q.flags : allFlags), [q.flags, allFlags]);
  const productsUiValue = useMemo(() => (q.products.length ? q.products : allProducts), [q.products, allProducts]);

  // Fetch conversations
  useEffect(() => {
    let mounted = true;

    const load = async () => {
      setLoading(true);
      setErr(null);

      // Global loader only on the first fetch for this page
      const useGlobalLoaderThisRun = !didShowGlobalLoaderRef.current;
      if (useGlobalLoaderThisRun) {
        didShowGlobalLoaderRef.current = true;
        startLoading();
      }

      try {
        const params = new URLSearchParams();
        params.set("from", from);
        params.set("to", to);
        params.set("page", String(q.page));
        params.set("pageSize", String(pageSize));

        if (q.org?.id) params.set("orgId", q.org.id);
        if (q.customer?.id) params.set("customerId", q.customer.id);
        if (q.sentiment && q.sentiment !== "all") params.set("sentiment", q.sentiment);
        if (q.flags.length) params.set("flags", buildCsv(q.flags));
        if (q.products.length) params.set("products", buildCsv(q.products));

        params.set("sortBy", q.sortBy);
        params.set("sortDir", q.sortDir);

        const json = await fetchJson<ConversationsResult | ConversationDetails[]>(
          `/api/conversations?${params.toString()}`
        );

        if (!mounted) return;

        if (!json.success) {
          setErr(typeof json.error === "string" ? json.error : "Could not load conversations.");
          setRows([]);
          setTotal(0);
          return;
        }

        const data = json.data as unknown;

        if (Array.isArray(data)) {
          setRows(data);
          setTotal(data.length);
        } else {
          const obj = data as ConversationsResult;
          setRows(obj.rows ?? []);
          setTotal(typeof obj.total === "number" ? obj.total : 0);
        }
      } finally {
        if (mounted) setLoading(false);
        if (useGlobalLoaderThisRun) stopLoading();
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [
    from,
    to,
    q.page,
    q.org?.id,
    q.customer?.id,
    q.sentiment,
    q.flags,
    q.products,
    q.sortBy,
    q.sortDir,
    pageSize,
    startLoading,
    stopLoading,
  ]);

  // Orgs name hydration for all visible rows
  const allOrgIds = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      for (const oid of r.organization_ids ?? []) set.add(oid);
    }
    return Array.from(set);
  }, [rows]);

  const orgNamesResult = useOrganizationNames(allOrgIds);

  const totalPages = useMemo(() => {
    if (!total) return 1;
    return Math.max(1, Math.ceil(total / pageSize));
  }, [total, pageSize]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Conversations</CardTitle>
          <div className="text-sm text-muted-foreground">Browse flagged Intercom conversations using filters.</div>
        </CardHeader>
      </Card>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Filters</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Row 1: 3 filters */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Date Range</div>
              <DateRangePicker value={q.range} onChange={(next) => dispatch({ type: "setRange", value: next })} />
              <div className="mt-2 text-[11px] text-muted-foreground">
                Showing {from} to {to}
              </div>
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1">Organization</div>
              <OrgSelect value={q.org} onChange={(v) => dispatch({ type: "setOrg", value: v })} />
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1">Customer</div>
              <CustomerSelect value={q.customer} onChange={(v) => dispatch({ type: "setCustomer", value: v })} />
            </div>
          </div>

          {/* Row 2: 3 filters */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div>
              <MultiSelectDropdown
                title="Flags"
                allLabel="All flags"
                options={allFlags.map((k) => ({ value: k, label: normalizeKey(k) }))}
                value={flagsUiValue}
                onChange={(next) => {
                  // If user selects all, store [] to mean "no filter"
                  const cleaned = next.filter(Boolean);
                  const store = sameSet(cleaned, allFlags) ? [] : cleaned;
                  dispatch({ type: "setFlags", value: store });
                }}
              />
              <div className="mt-1 text-[11px] text-muted-foreground">
                {q.flags.length ? `${q.flags.length} selected` : "No flag filter (all)"}
              </div>
            </div>

            <div>
              <MultiSelectDropdown
                title="Products"
                allLabel="All products"
                options={allProducts.map((k) => ({
                  value: k,
                  label: normalizeKey(k, { keepUpper: ["SMS", "AI"] }),
                }))}
                value={productsUiValue}
                onChange={(next) => {
                  const cleaned = next.filter(Boolean);
                  const store = sameSet(cleaned, allProducts) ? [] : cleaned;
                  dispatch({ type: "setProducts", value: store });
                }}
              />
              <div className="mt-1 text-[11px] text-muted-foreground">
                {q.products.length ? `${q.products.length} selected` : "No product filter (all)"}
              </div>
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1">Sentiment</div>
              <select
                className="w-full h-10 rounded-md border bg-background px-3 text-sm"
                value={q.sentiment}
                onChange={(e) => dispatch({ type: "setSentiment", value: e.target.value })}
                title="Sentiment filter"
              >
                <option value="all">All</option>
                <option value="positive">Positive</option>
                <option value="neutral">Neutral</option>
                <option value="negative">Negative</option>
              </select>
            </div>
          </div>

          {/* Row 3: actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="destructive"
              onClick={() =>
                dispatch({
                  type: "clearAll",
                  value: { range: defaultRange, sortBy: "created_at", sortDir: "desc" },
                })
              }
              title="Clear all filters"
            >
              Clear filters
            </Button>

            <div className="text-xs text-muted-foreground">{loading ? "Loading..." : `${total} results`}</div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card className="overflow-hidden">
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="text-sm">Results</CardTitle>
            <div className="text-xs text-muted-foreground">Up to {pageSize} conversations per page</div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="text-xs text-muted-foreground">Sort</div>
              <select
                className="h-9 rounded-md border bg-background px-2 text-sm"
                value={q.sortBy}
                onChange={(e) => dispatch({ type: "setSortBy", value: e.target.value as SortBy })}
                title="Sort by"
              >
                <option value="created_at">Created</option>
                <option value="last_closed_at">Last closed</option>
              </select>

              <Button
                type="button"
                variant="outline"
                className="h-9"
                onClick={() => dispatch({ type: "toggleSortDir" })}
                title="Toggle sort direction"
              >
                {q.sortDir === "asc" ? "Asc" : "Desc"}
              </Button>
            </div>

            <div className="text-xs text-muted-foreground">
              Page {q.page} of {totalPages}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {loading && (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          )}

          {!loading && err && <div className="text-sm text-muted-foreground">Could not load conversations: {err}</div>}

          {!loading && !err && (
            <div className="w-full overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-40">ID</TableHead>
                    <TableHead className="min-w-50">Customer</TableHead>
                    <TableHead className="min-w-45">Organizations</TableHead>
                    <TableHead className="min-w-30">Sentiment</TableHead>
                    <TableHead className="min-w-65">Flags</TableHead>
                    <TableHead className="min-w-65">Products</TableHead>
                    <TableHead className="min-w-42.5">Created</TableHead>
                    <TableHead className="min-w-42.5">Last closed</TableHead>
                    <TableHead className="min-w-30 text-right">Closed count</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {rows.map((r) => {
                    const flagsDetected = r.flags_detected ?? [];
                    const productsDetected = r.products_detected ?? [];
                    const customerLabel = (r.customer_name ?? r.customer_id ?? "").trim();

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

                        <TableCell className="max-w-60">
                          <Link
                            href={`/customers/${r.customer_id}`}
                            className="block truncate underline underline-offset-4 hover:opacity-80"
                            title={customerLabel}
                          >
                            {customerLabel || r.customer_id}
                          </Link>
                        </TableCell>

                        <TableCell>
                          <OrgsCell orgIds={r.organization_ids ?? []} orgNames={orgNamesResult.names} loading={orgNamesResult.loading} />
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
                                <Badge key={k} variant="secondary" title={reason || normalizeKey(k, { keepUpper: ["SMS", "AI"] })}>
                                  {normalizeKey(k, { keepUpper: ["SMS", "AI"] })}
                                </Badge>
                              );
                            })}
                          </div>
                        </TableCell>

                        <TableCell className="text-xs" title={r.created_at ?? ""}>
                          {safeFormatDateTime(r.created_at)}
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
                      <TableCell colSpan={9} className="text-sm text-muted-foreground">
                        No conversations found for these filters.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {/* Pagination */}
          {!loading && !err && (
            <div className="flex items-center justify-between gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={q.page <= 1}
                onClick={() => dispatch({ type: "setPage", value: Math.max(1, q.page - 1) })}
                title="Previous page"
              >
                Prev
              </Button>

              <div className="text-xs text-muted-foreground">
                Page {q.page} of {totalPages}
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={q.page >= totalPages}
                onClick={() => dispatch({ type: "setPage", value: q.page + 1 })}
                title="Next page"
              >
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
