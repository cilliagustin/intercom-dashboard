"use client";

import { ResponsiveContainer, PieChart, Pie, Tooltip, Cell } from "recharts";
import type { DrilldownHandler, DashboardData } from "../../types/dashboard";
import { chartColor, chartCursor, chartActive } from "../../../lib/chartColor";

type Props = {
  data: DashboardData["sentimentDistribution"];
  onDrilldown: DrilldownHandler;
};

export function SentimentDistributionChart({ data, onDrilldown }: Props) {
  const rows = [
    {
      key: "positive",
      label: "Positive",
      count: data.positive.count,
      conversations: data.positive.conversations ?? [],
    },
    {
      key: "neutral",
      label: "Neutral",
      count: data.neutral.count,
      conversations: data.neutral.conversations ?? [],
    },
    {
      key: "negative",
      label: "Negative",
      count: data.negative.count,
      conversations: data.negative.conversations ?? [],
    },
  ];

  // pick distinct palette slots (you can change these indices anytime)
  const fills = [
    chartColor(2), // positive
    chartColor(3), // neutral
    chartColor(4), // negative
  ];

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip cursor={{ fill: chartCursor }} />
          <Pie
            data={rows}
            dataKey="count"
            nameKey="label"
            outerRadius="80%"
            activeIndex={undefined}
            activeShape={undefined}
            onClick={(_, idx) => {
              const row = rows[idx];
              if (!row) return;
              onDrilldown(`Sentiment: ${row.label}`, row.conversations);
            }}
          >
            {rows.map((_, i) => (
              <Cell
                key={rows[i]!.key}
                fill={fills[i] ?? chartColor(1)}
                stroke={chartActive}
                strokeWidth={0}
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
