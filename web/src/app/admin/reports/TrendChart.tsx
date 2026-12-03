'use client';

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatRupiah } from '@/lib/format/money';

const compact = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

// Series colours are theme tokens (CSS variables), never raw hex (C1, C7).
const COLORS = {
  revenue: 'var(--color-navy)',
  tutorCost: 'var(--color-gold)',
  overhead: 'var(--color-muted)',
  margin: 'var(--color-success)',
};

export function TrendChart({
  data,
  labels,
}: {
  data: { month: string; revenue: number; tutorCost: number; overhead: number; margin: number }[];
  labels: Record<keyof typeof COLORS, string>;
}) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--color-cloud)" vertical={false} />
          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
          />
          <YAxis
            tickFormatter={(v: number) => compact.format(v)}
            tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
            width={48}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(v) => formatRupiah(Number(v))}
            cursor={{ fill: 'var(--color-canvas)' }}
            contentStyle={{
              borderRadius: 6,
              borderColor: 'var(--color-cloud)',
              boxShadow: 'var(--shadow-pop)',
              fontSize: 12,
            }}
          />
          <Legend
            iconType="square"
            iconSize={8}
            wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
            formatter={(value: string) => <span className="text-navy">{value}</span>}
          />
          <Bar
            dataKey="revenue"
            name={labels.revenue}
            fill={COLORS.revenue}
            barSize={22}
            radius={[3, 3, 0, 0]}
          />
          <Bar
            dataKey="tutorCost"
            name={labels.tutorCost}
            fill={COLORS.tutorCost}
            barSize={22}
            radius={[3, 3, 0, 0]}
          />
          <Bar
            dataKey="overhead"
            name={labels.overhead}
            fill={COLORS.overhead}
            barSize={22}
            radius={[3, 3, 0, 0]}
          />
          <Line
            type="monotone"
            dataKey="margin"
            name={labels.margin}
            stroke={COLORS.margin}
            strokeWidth={2}
            dot
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
