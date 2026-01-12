"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import type { WeeklyRow, DrilldownHandler } from "../../types/dashboard";
import { chartColor, chartCursor, chartActive } from "../../../lib/chartColor";

function parseYmdToDate(ymd: string): Date {
  // ymd: "YYYY-MM-DD"
  const [y, m, d] = ymd.split("-").map((n) => Number(n));
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

function toYmd(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function formatMdy(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function startOfWeekSunday(d: Date): Date {
  // JS: Sunday = 0
  const copy = new Date(d);
  const day = copy.getDay();
  copy.setDate(copy.getDate() - day);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

type ChartRow = WeeklyRow & {
  weekdayLabel: string; // "Sun"
  dateLabel: string; // "12/29/2025"
};

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function XTick({
  x,
  y,
  payload,
}: {
  x?: number;
  y?: number;
  payload?: { value?: string };
}) {
  const value = payload?.value ?? "";
  const [weekday, dateLabel] = value.split("|");

  return (
    <g transform={`translate(${x ?? 0},${y ?? 0})`}>
      <text x={0} y={0} dy={16} textAnchor="middle" fontSize={12}>
        {weekday}
      </text>
      <text x={0} y={0} dy={32} textAnchor="middle" fontSize={11}>
        {dateLabel}
      </text>
    </g>
  );
}

export function WeeklyNewConversationsChart({
  data,
  onDrilldown,
}: {
  data: WeeklyRow[];
  onDrilldown: DrilldownHandler;
}) {
  // Map existing rows by date for quick lookup
  const byDate = new Map<string, WeeklyRow>();
  for (const row of data) byDate.set(row.date, row);

  // Determine which week to show:
  // Use earliest date in data if present; otherwise today.
  const anchorDate = (() => {
    if (data.length === 0) return new Date();
    const min = data.reduce<Date>((acc, r) => {
      const d = parseYmdToDate(r.date);
      return d < acc ? d : acc;
    }, parseYmdToDate(data[0]!.date));
    return min;
  })();

  const weekStart = startOfWeekSunday(anchorDate);

  // Build 7-day array (Sun -> Sat)
  const fullWeek: ChartRow[] = Array.from({ length: 7 }).map((_, i) => {
    const d = addDays(weekStart, i);
    const ymd = toYmd(d);
    const existing = byDate.get(ymd);

    const weekdayLabel = WEEKDAY_SHORT[d.getDay()] ?? "";
    const dateLabel = formatMdy(d);

    return {
      date: ymd,
      weekday: existing?.weekday ?? weekdayLabel,
      count: existing?.count ?? 0,
      conversations: existing?.conversations ?? [],
      weekdayLabel,
      dateLabel,
    };
  });

  // Recharts X tick wants a single value, so we join with a separator.
  const chartData = fullWeek.map((r) => ({
    ...r,
    xLabel: `${r.weekdayLabel}|${r.dateLabel}`,
  }));

  const barFill = chartColor(1);

  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ bottom: 28 }}
          onClick={(state) => {
            const idx = state?.activeTooltipIndex;
            if (idx == null) return;
            const row = fullWeek[idx];
            if (!row) return;
            onDrilldown(`New conversations on ${row.date}`, row.conversations);
          }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="xLabel" tick={<XTick />} interval={0} height={45} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip
            cursor={{ fill: chartCursor }}
            labelFormatter={(label) => {
              const [weekday, dateLabel] = String(label).split("|");
              return `${weekday} ${dateLabel}`;
            }}
          />
          <Bar dataKey="count" fill={barFill} activeBar={{ fill: chartActive }} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
