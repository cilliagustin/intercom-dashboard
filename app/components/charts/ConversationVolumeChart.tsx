"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import type { WeeklyRow, DrilldownHandler } from "../../types/dashboard";

export function ConversationVolumeChart({
  data,
  onDrilldown,
}: {
  data: WeeklyRow[];
  onDrilldown: DrilldownHandler;
}) {
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          onClick={(state) => {
            const idx = state?.activeTooltipIndex;
            if (idx == null) return;
            const row = data[idx];
            if (!row) return;
            onDrilldown(`Conversation volume on ${row.date}`, row.conversations);
          }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip />
          {/* Use dot as an object (not a function) so no implicit any */}
          <Line type="monotone" dataKey="count" dot={{ r: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
