import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { compactMoney, money, monthLabel } from "../format";
import type { AccountTrend, Trends } from "../types";

/** One stroke per card, matching the kind accents used elsewhere (emerald/sky first). */
const SERIES_COLORS = ["#34d399", "#38bdf8", "#fbbf24", "#a78bfa", "#fb7185"];
const AXIS = "#94a3b8";
const GRID = "rgba(148,163,184,0.15)";
const TOOLTIP = {
  contentStyle: {
    background: "rgba(15,23,42,0.92)",
    border: "none",
    borderRadius: 12,
    color: "#e2e8f0",
  },
  labelStyle: { color: "#94a3b8" },
};

/** Pivot per-account trend points into one row per period, a column per card. */
function pivot(accounts: AccountTrend[], field: "total_debt" | "utilization") {
  const periods = [...new Set(accounts.flatMap((a) => a.points.map((p) => p.period)))].sort();
  return periods.map((period) => {
    const row: Record<string, number | string | null> = { period };
    for (const a of accounts) {
      const raw = a.points.find((p) => p.period === period)?.[field] ?? null;
      row[a.name] = raw === null ? null : field === "utilization" ? Number(raw) * 100 : Number(raw);
    }
    return row;
  });
}

/** Total interest charged per period, summed across cards. */
function interestByPeriod(accounts: AccountTrend[]) {
  const totals = new Map<string, number>();
  for (const a of accounts) {
    for (const p of a.points) {
      if (p.interest_total !== null) {
        totals.set(p.period, (totals.get(p.period) ?? 0) + Number(p.interest_total));
      }
    }
  }
  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, interest]) => ({ period, interest }));
}

/** A glass panel wrapping one chart. */
function ChartCard({
  title,
  testId,
  children,
}: {
  title: string;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <div data-testid={testId} className="glass rounded-2xl p-5">
      <h3 className="mb-4 text-sm font-bold uppercase tracking-wide text-base-content/70">
        {title}
      </h3>
      <ResponsiveContainer width="100%" height={220}>
        {children}
      </ResponsiveContainer>
    </div>
  );
}

/** The dashboard's trajectory charts: debt, utilization, interest, and monthly spend. */
export function TrendCharts({ trends }: { trends: Trends }) {
  const hasTrajectory = trends.accounts.length > 0;
  const debt = pivot(trends.accounts, "total_debt");
  const util = pivot(trends.accounts, "utilization");
  const interest = interestByPeriod(trends.accounts);
  const spend = trends.monthly_spend.map((m) => ({
    month: m.month,
    purchased: Number(m.purchased),
    installment: Number(m.installment),
  }));

  if (!hasTrajectory && spend.length === 0) return null;

  return (
    <div data-testid="trend-charts" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {hasTrajectory && (
        <ChartCard title="Debt trajectory" testId="chart-debt">
          <LineChart data={debt}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="period" stroke={AXIS} fontSize={12} />
            <YAxis stroke={AXIS} fontSize={12} tickFormatter={compactMoney} width={56} />
            <Tooltip {...TOOLTIP} formatter={(v) => money(String(v))} />
            <Legend />
            {trends.accounts.map((a, i) => (
              <Line
                key={a.account_id}
                type="monotone"
                dataKey={a.name}
                stroke={SERIES_COLORS[i % SERIES_COLORS.length]}
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ChartCard>
      )}

      {hasTrajectory && (
        <ChartCard title="Credit utilization" testId="chart-utilization">
          <AreaChart data={util}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="period" stroke={AXIS} fontSize={12} />
            <YAxis
              stroke={AXIS}
              fontSize={12}
              width={40}
              domain={[0, 100]}
              tickFormatter={(v: number) => `${v}%`}
            />
            <Tooltip {...TOOLTIP} formatter={(v) => `${Math.round(Number(v))}%`} />
            <Legend />
            {trends.accounts.map((a, i) => {
              const color = SERIES_COLORS[i % SERIES_COLORS.length];
              return (
                <Area
                  key={a.account_id}
                  type="monotone"
                  dataKey={a.name}
                  stroke={color}
                  fill={color}
                  fillOpacity={0.15}
                  strokeWidth={2}
                  connectNulls
                />
              );
            })}
          </AreaChart>
        </ChartCard>
      )}

      {spend.length > 0 && (
        <ChartCard title="Monthly spend" testId="chart-spend">
          <BarChart data={spend}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="month" stroke={AXIS} fontSize={12} tickFormatter={monthLabel} />
            <YAxis stroke={AXIS} fontSize={12} tickFormatter={compactMoney} width={56} />
            <Tooltip
              {...TOOLTIP}
              labelFormatter={(label) => monthLabel(String(label))}
              formatter={(v) => money(String(v))}
            />
            <Legend />
            <Bar dataKey="purchased" name="Purchased" fill="#34d399" radius={[4, 4, 0, 0]} />
            <Bar dataKey="installment" name="Hits the bill" fill="#38bdf8" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
      )}

      {interest.length > 0 && (
        <ChartCard title="Interest paid over time" testId="chart-interest">
          <BarChart data={interest}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="period" stroke={AXIS} fontSize={12} />
            <YAxis stroke={AXIS} fontSize={12} tickFormatter={compactMoney} width={56} />
            <Tooltip {...TOOLTIP} formatter={(v) => money(String(v))} />
            <Bar dataKey="interest" name="Interest" fill="#fb7185" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ChartCard>
      )}
    </div>
  );
}
