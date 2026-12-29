"use client";

import React, { useEffect, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { formatCurrency } from "@/lib/date";

interface CashflowPoint {
  month: string;
  recurring: number;
  annual: number;
  total: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    name?: string;
    value?: number;
    dataKey?: string;
  }>;
  label?: string;
}

function CashflowTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const recurring = payload.find((p) => p.dataKey === "recurring")?.value ?? 0;
  const annual = payload.find((p) => p.dataKey === "annual")?.value ?? 0;
  const total = recurring + annual;

  return (
    <div className="bg-surface border border-border-strong rounded-control shadow-overlay px-3 py-2.5 text-[12px] min-w-[168px]">
      <p className="tabular-mono font-semibold text-ink-primary pb-1.5 mb-1.5 border-b border-hairline">
        {label}
      </p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <span className="w-2 h-2 rounded-[2px] bg-[#94A3B8]" />
            Monthly
          </span>
          <span className="tabular-mono text-ink-primary">{formatCurrency(recurring)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-ink-secondary">
            <span className="w-2 h-2 rounded-[2px] bg-brand" />
            Annual/Trial
          </span>
          <span className="tabular-mono text-ink-primary">{formatCurrency(annual)}</span>
        </div>
        <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-hairline font-semibold">
          <span className="text-ink-primary">Projected</span>
          <span className="tabular-mono text-brand">{formatCurrency(total)}</span>
        </div>
      </div>
    </div>
  );
}

export function CashflowChart({ data }: { data: CashflowPoint[] }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-[260px] w-full bg-canvas border border-hairline rounded-control animate-pulse" />
    );
  }

  return (
    <div className="w-full h-[260px] min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="#E2E8F0" strokeDasharray="0" />
          <XAxis
            dataKey="month"
            tick={{ fontSize: 11, fill: "#64748B", fontFamily: "var(--font-jetbrains-mono)" }}
            axisLine={{ stroke: "#E2E8F0" }}
            tickLine={false}
            dy={6}
          />
          <YAxis
            tickFormatter={(v: number) => `$${v}`}
            tick={{ fontSize: 11, fill: "#64748B", fontFamily: "var(--font-jetbrains-mono)" }}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <Tooltip
            cursor={{ fill: "#F1F5F9" }}
            content={<CashflowTooltip />}
          />
          <Bar
            dataKey="recurring"
            stackId="spend"
            fill="#94A3B8"
            radius={[0, 0, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
          <Bar
            dataKey="annual"
            stackId="spend"
            fill="#0F4C5C"
            radius={[3, 3, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
