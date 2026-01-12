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
import { chartColor } from "../../../lib/chartColor";

type Row = DashboardData["topOrganizations"][number];

export function TopOrganizationsChart({
  data,
  onDrilldown,
}: {
  data: Row[];
  onDrilldown: DrilldownHandler;
}) {
  const chartData = data.map((r) => ({
    ...r,
    label: r.name,
    count: r.conversationCount,
  }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          onClick={(state) => {
            const idx = state?.activeTooltipIndex;
            if (idx == null) return;
            const row = data[idx];
            if (!row) return;
            onDrilldown(`Organization: ${row.name}`, row.conversations);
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
          <Tooltip />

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
