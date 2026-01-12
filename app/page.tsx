"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import type { Conversation } from "./types/conversation";
import type { DashboardData } from "./types/dashboard";

import { ConversationDrilldownModal } from "./components/drilldown/ConversationDrilldownModal";
import { WeeklyNewConversationsChart } from "./components/charts/WeeklyNewConversationsChart";
import { ConversationVolumeChart } from "./components/charts/ConversationVolumeChart";
import { SentimentDistributionChart } from "./components/charts/SentimentDistributionChart";
import { FlagFrequencyChart } from "./components/charts/FlagFrequencyChart";
import { ProductMentionsChart } from "./components/charts/ProductMentionsChart";
import { TopOrganizationsChart } from "./components/charts/TopOrganizationsChart";
import { TopCustomersChart } from "./components/charts/TopCustomersChart";

import { DateRangePicker } from "./components/datePickers/DateRangePicker";
import type { DateRange } from "react-day-picker";

import { FlipStatCard } from "./components/FlipStatCard";
import { useAppLoading } from "./components/loading/loading-context";

type ApiOk<T> = { success: true; data: T };
type ApiErr = { success: false; error: string; details?: unknown };
type ApiResponse<T> = ApiOk<T> | ApiErr;

type Totals = {
  totalConversations: number;
  totalCustomers: number;
  totalOrganizations: number;
};

type CurrentWeekData = {
  weekRange: { start: string; end: string };
  weeklyNewConversations: Array<{
    date: string;
    weekday?: string;
    count: number;
    conversations: Conversation[];
  }>;
};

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

function formatMdyFromYmd(ymd: string): string {
  const [y, m, d] = ymd.split("-").map((n) => Number(n));
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1);
  const mm = String(dt.getMonth() + 1).padStart(2, "0");
  const dd = String(dt.getDate()).padStart(2, "0");
  const yyyy = dt.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

function isAbortError(e: unknown) {
  return (e as { name?: string })?.name === "AbortError";
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<ApiResponse<T>> {
  const res = await fetch(url, { cache: "no-store", signal });
  if (!res.ok) return { success: false, error: `Request failed: ${res.status}` };
  return (await res.json()) as ApiResponse<T>;
}

export default function DashboardPage() {
  const { startLoading, stopLoading } = useAppLoading();

  const today = useMemo(() => new Date(), []);
  const defaultTo = useMemo(() => toYmd(today), [today]);
  const defaultFrom = useMemo(() => toYmd(addDays(today, -30)), [today]);

  const [range, setRange] = useState<DateRange | undefined>(() => ({
    from: parseYmd(defaultFrom),
    to: parseYmd(defaultTo),
  }));

  const from = useMemo(() => (range?.from ? toYmd(range.from) : defaultFrom), [range, defaultFrom]);
  const to = useMemo(() => (range?.to ? toYmd(range.to) : defaultTo), [range, defaultTo]);

  const [weekLoading, setWeekLoading] = useState(true);
  const [totalsLoading, setTotalsLoading] = useState(true);
  const [filteredLoading, setFilteredLoading] = useState(true);

  const [currentWeek, setCurrentWeek] = useState<CurrentWeekData | null>(null);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [filtered, setFiltered] = useState<DashboardData | null>(null);

  const [rangeTotalsLoading, setRangeTotalsLoading] = useState(true);
  const [rangeTotals, setRangeTotals] = useState<Totals | null>(null);

  const [flip, setFlip] = useState({
    conversations: false,
    orgs: false,
    customers: false,
  });

  const onRangeChange = (next: DateRange | undefined) => {
    setRange(next);
    setFlip({ conversations: false, orgs: false, customers: false });
  };

  const [drillOpen, setDrillOpen] = useState(false);
  const [drillTitle, setDrillTitle] = useState("");
  const [drillConversations, setDrillConversations] = useState<Conversation[]>([]);

  const openDrilldown = (title: string, conversations: Conversation[]) => {
    setDrillTitle(title);
    setDrillConversations(conversations);
    setDrillOpen(true);
  };

  // Boot guard for dev strict mode
  const bootStatusRef = useRef<"idle" | "loading" | "done">("idle");
  const [bootDone, setBootDone] = useState(false);

  // BOOT: show FrameLoader once, fetch everything once
  useEffect(() => {
    if (bootStatusRef.current !== "idle") return;
    bootStatusRef.current = "loading";

    const ac = new AbortController();
    let mounted = true;

    const loadBoot = async () => {
      setWeekLoading(true);
      setTotalsLoading(true);
      setRangeTotalsLoading(true);
      setFilteredLoading(true);

      startLoading();

      try {
        const params = new URLSearchParams();
        params.set("from", from);
        params.set("to", to);

        const [rWeek, rTotals, rRangeTotals, rFiltered] = await Promise.all([
          fetchJson<CurrentWeekData>("/api/dashboard/current-week", ac.signal),
          fetchJson<Totals>("/api/dashboard/totals", ac.signal),
          fetchJson<Totals>(`/api/dashboard/totals-range?${params.toString()}`, ac.signal),
          fetchJson<DashboardData>(`/api/dashboard/filtered?${params.toString()}`, ac.signal),
        ]);

        if (!mounted) return;

        setCurrentWeek(rWeek.success ? rWeek.data : null);
        setTotals(rTotals.success ? rTotals.data : null);
        setRangeTotals(rRangeTotals.success ? rRangeTotals.data : null);
        setFiltered(rFiltered.success ? rFiltered.data : null);

        bootStatusRef.current = "done";
        setBootDone(true);
      } catch (e) {
        if (isAbortError(e)) return;
        if (!mounted) return;

        setCurrentWeek(null);
        setTotals(null);
        setRangeTotals(null);
        setFiltered(null);

        bootStatusRef.current = "done";
        setBootDone(true);
      } finally {
        stopLoading();

        if (mounted) {
          setWeekLoading(false);
          setTotalsLoading(false);
          setRangeTotalsLoading(false);
          setFilteredLoading(false);
        }
      }
    };

    void loadBoot();

    return () => {
      mounted = false;
      ac.abort();

      // dev strict mode safety
      if (bootStatusRef.current === "loading") bootStatusRef.current = "idle";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startLoading, stopLoading]);

  // RANGE CHANGES: skeleton only, no FrameLoader
  useEffect(() => {
    if (!bootDone) return;

    const ac = new AbortController();
    let mounted = true;

    const loadRange = async () => {
      setRangeTotalsLoading(true);
      setFilteredLoading(true);

      try {
        const params = new URLSearchParams();
        params.set("from", from);
        params.set("to", to);

        const [rRangeTotals, rFiltered] = await Promise.all([
          fetchJson<Totals>(`/api/dashboard/totals-range?${params.toString()}`, ac.signal),
          fetchJson<DashboardData>(`/api/dashboard/filtered?${params.toString()}`, ac.signal),
        ]);

        if (!mounted) return;

        setRangeTotals(rRangeTotals.success ? rRangeTotals.data : null);
        setFiltered(rFiltered.success ? rFiltered.data : null);
      } catch (e) {
        if (isAbortError(e)) return;
        if (!mounted) return;
        setRangeTotals(null);
        setFiltered(null);
      } finally {
        if (mounted) {
          setRangeTotalsLoading(false);
          setFilteredLoading(false);
        }
      }
    };

    void loadRange();

    return () => {
      mounted = false;
      ac.abort();
    };
  }, [bootDone, from, to]);

  const currentWeekLabel = useMemo(() => {
    if (!currentWeek?.weekRange) return "";
    return `${currentWeek.weekRange.start} to ${currentWeek.weekRange.end}`;
  }, [currentWeek]);

  const rangeLabel = useMemo(() => {
    return `${formatMdyFromYmd(from)} - ${formatMdyFromYmd(to)}`;
  }, [from, to]);

  return (
    <div className="p-6 space-y-6">
      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle className="text-2xl">Conversations flagged this week</CardTitle>
          <div className="text-sm text-muted-foreground">{weekLoading ? "Loading..." : currentWeekLabel}</div>
        </CardHeader>
        <CardContent>
          {weekLoading && <Skeleton className="h-64 w-full" />}

          {!weekLoading && currentWeek && (
            <WeeklyNewConversationsChart data={currentWeek.weeklyNewConversations} onDrilldown={openDrilldown} />
          )}

          {!weekLoading && !currentWeek && (
            <div className="text-sm text-muted-foreground">Could not load current week data.</div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <FlipStatCard
          titleFront="Total Conversations Flagged"
          valueFront={totals?.totalConversations ?? "-"}
          loadingFront={totalsLoading}
          titleBack={`Conversations for: ${rangeLabel}`}
          valueBack={rangeTotals?.totalConversations ?? "-"}
          loadingBack={rangeTotalsLoading}
          flipped={flip.conversations}
          onToggle={() => setFlip((s) => ({ ...s, conversations: !s.conversations }))}
        />

        <FlipStatCard
          titleFront="Total Organizations"
          valueFront={totals?.totalOrganizations ?? "-"}
          loadingFront={totalsLoading}
          titleBack={`Organizations for: ${rangeLabel}`}
          valueBack={rangeTotals?.totalOrganizations ?? "-"}
          loadingBack={rangeTotalsLoading}
          flipped={flip.orgs}
          onToggle={() => setFlip((s) => ({ ...s, orgs: !s.orgs }))}
        />

        <FlipStatCard
          titleFront="Total Customers"
          valueFront={totals?.totalCustomers ?? "-"}
          loadingFront={totalsLoading}
          titleBack={`Customers for: ${rangeLabel}`}
          valueBack={rangeTotals?.totalCustomers ?? "-"}
          loadingBack={rangeTotalsLoading}
          flipped={flip.customers}
          onToggle={() => setFlip((s) => ({ ...s, customers: !s.customers }))}
        />

        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="text-sm">Date selector</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <DateRangePicker value={range} onChange={onRangeChange} />
            <div className="text-xs text-muted-foreground">Showing {from} to {to}</div>
          </CardContent>
        </Card>
      </div>

      {filteredLoading && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="min-h-80">
              <CardHeader>
                <CardTitle>
                  <Skeleton className="h-5 w-48" />
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Skeleton className="h-56 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!filteredLoading && !filtered && (
        <Card>
          <CardHeader>
            <CardTitle>Could not load filtered dashboard</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Check your /api/dashboard/filtered route and server logs.
          </CardContent>
        </Card>
      )}

      {!filteredLoading && filtered && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="min-h-80">
            <CardHeader>
              <CardTitle>Conversation Volume</CardTitle>
              <div className="text-xs text-muted-foreground">Showing {from} to {to}</div>
            </CardHeader>
            <CardContent>
              <ConversationVolumeChart data={filtered.conversationVolume} onDrilldown={openDrilldown} />
            </CardContent>
          </Card>

          <Card className="min-h-80">
            <CardHeader>
              <CardTitle>Sentiment Distribution</CardTitle>
              <div className="text-xs text-muted-foreground">Showing {from} to {to}</div>
            </CardHeader>
            <CardContent>
              <SentimentDistributionChart data={filtered.sentimentDistribution} onDrilldown={openDrilldown} />
            </CardContent>
          </Card>

          <Card className="min-h-80 col-span-2">
            <CardHeader>
              <CardTitle>Flags raised</CardTitle>
              <div className="text-xs text-muted-foreground">Showing {from} to {to}</div>
            </CardHeader>
            <CardContent>
              <FlagFrequencyChart data={filtered.flagFrequency} onDrilldown={openDrilldown} />
            </CardContent>
          </Card>

          <Card className="min-h-80 col-span-2">
            <CardHeader>
              <CardTitle>Product Mentions</CardTitle>
              <div className="text-xs text-muted-foreground">Showing {from} to {to}</div>
            </CardHeader>
            <CardContent>
              <ProductMentionsChart data={filtered.productMentions} onDrilldown={openDrilldown} />
            </CardContent>
          </Card>

          <Card className="min-h-80">
            <CardHeader>
              <CardTitle>Organizations with the most conversations</CardTitle>
              <div className="text-xs text-muted-foreground">Showing {from} to {to}</div>
            </CardHeader>
            <CardContent>
              <TopOrganizationsChart data={filtered.topOrganizations} onDrilldown={openDrilldown} />
            </CardContent>
          </Card>

          <Card className="min-h-80">
            <CardHeader>
              <CardTitle>Customers with the most conversations</CardTitle>
              <div className="text-xs text-muted-foreground">Showing {from} to {to}</div>
            </CardHeader>
            <CardContent>
              <TopCustomersChart data={filtered.topCustomers} onDrilldown={openDrilldown} />
            </CardContent>
          </Card>
        </div>
      )}

      <ConversationDrilldownModal
        title={drillTitle}
        open={drillOpen}
        onClose={() => setDrillOpen(false)}
        conversations={drillConversations}
      />
    </div>
  );
}
