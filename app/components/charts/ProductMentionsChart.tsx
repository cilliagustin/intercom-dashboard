"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from "recharts";

import type { DrilldownHandler, DashboardData } from "../../types/dashboard";
import { chartColor, chartCursor } from "../../../lib/chartColor";
import { normalizeKey } from "../../../lib/normalizeKey";

type Row = DashboardData["productMentions"][number];

export function ProductMentionsChart({
  data,
  onDrilldown,
}: {
  data: Row[];
  onDrilldown: DrilldownHandler;
}) {
  const chartData = data.map((r) => ({
    ...r,
    label: normalizeKey(r.product, { keepUpper: ["SMS", "AI"] }),
  }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ left: 8, right: 8 }}
          onClick={(state) => {
            const idx = state?.activeTooltipIndex;
            if (idx == null) return;
            const row = data[idx];
            if (!row) return;

            onDrilldown(
              `Product: ${normalizeKey(row.product, { keepUpper: ["SMS", "AI"] })}`,
              row.conversations
            );
          }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis type="number" tick={{ fontSize: 12 }} />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ fontSize: 12 }}
            width={160}
          />
          <Tooltip cursor={{ fill: chartCursor }} />

          {/* One bar, different color per row */}
          <Bar dataKey="count">
            {chartData.map((_, i) => (
              <Cell key={i} fill={chartColor(i)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
