"use client";

import {
  RadarChart as RechartsRadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

interface DimensionScores {
  gpa: number;
  language: number;
  awards: number;
  activities: number;
  certificates: number;
}

interface RadarChartProps {
  scores: DimensionScores;
  contestAverage?: DimensionScores;
}

const DIMENSION_LABELS: Record<string, string> = {
  gpa: "학점",
  language: "어학",
  awards: "수상",
  activities: "대외활동",
  certificates: "자격증",
};

export function PredictionRadarChart({ scores, contestAverage }: RadarChartProps) {
  const data = Object.entries(scores).map(([key, value]) => ({
    subject: DIMENSION_LABELS[key] || key,
    user: value,
    average: contestAverage ? (contestAverage as any)[key] : 50,
    fullMark: 100,
  }));

  return (
    <ResponsiveContainer width="100%" height={280}>
      <RechartsRadarChart data={data}>
        <PolarGrid stroke="#e2e8f0" />
        <PolarAngleAxis
          dataKey="subject"
          tick={{ fontSize: 12, fill: "#64748b" }}
        />
        <Radar
          name="평균"
          dataKey="average"
          stroke="#94a3b8"
          fill="#94a3b8"
          fillOpacity={0.15}
          strokeDasharray="4 2"
        />
        <Radar
          name="내 스펙"
          dataKey="user"
          stroke="#3b82f6"
          fill="#3b82f6"
          fillOpacity={0.3}
          strokeWidth={2}
        />
        <Tooltip
          formatter={(value: number, name: string) => [`${value}점`, name]}
        />
      </RechartsRadarChart>
    </ResponsiveContainer>
  );
}
