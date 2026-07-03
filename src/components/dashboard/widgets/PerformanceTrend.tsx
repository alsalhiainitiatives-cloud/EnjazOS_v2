import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function PerformanceTrend({ data }: { data: Array<{ label: string; value: number }> }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="perfGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="oklch(0.42 0.08 175)" stopOpacity={0.45} />
              <stop offset="95%" stopColor="oklch(0.42 0.08 175)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} domain={[0, 100]} />
          <Tooltip
            contentStyle={{
              background: "hsl(var(--card))",
              border: "1px solid hsl(var(--border))",
              borderRadius: 8,
              fontSize: 12,
            }}
            formatter={(v: number) => `${v}%`}
          />
          <Area type="monotone" dataKey="value" stroke="oklch(0.42 0.08 175)" strokeWidth={2} fill="url(#perfGrad)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}