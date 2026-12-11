import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/cn';

const axisStyle = { fontSize: 10, fill: 'var(--muted)' } as const;

const tooltipStyle = {
  background: 'var(--surface)',
  border: '1px solid var(--border)',
  borderRadius: 12,
  color: 'var(--text)',
  fontSize: 12,
  boxShadow: 'var(--shadow)',
} as const;

export interface ChartPoint {
  label: string;
  value: number;
  deload?: boolean;
}

export function TrendChart({
  points,
  height = 200,
  color = 'var(--accent)',
  unit = '',
  formatValue,
  ariaLabel,
}: {
  points: ChartPoint[];
  height?: number;
  color?: string;
  unit?: string;
  formatValue?: (value: number) => string;
  ariaLabel: string;
}) {
  const deloads = points.filter((point) => point.deload).map((point) => point.label);
  return (
    <div style={{ height }} className="w-full" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" tick={axisStyle} stroke="var(--border)" tickLine={false} />
          <YAxis tick={axisStyle} stroke="var(--border)" tickLine={false} width={44} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: 'var(--muted)' }}
            formatter={(value) => [
              `${formatValue ? formatValue(Number(value)) : Number(value).toLocaleString('es-CL')}${unit}`,
              'Valor',
            ]}
          />
          {deloads.map((label) => (
            <ReferenceLine
              key={label}
              x={label}
              stroke="var(--muted)"
              strokeDasharray="4 4"
              strokeOpacity={0.6}
            />
          ))}
          <Line
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.5}
            dot={{ r: 3, strokeWidth: 2, fill: 'var(--surface)' }}
            activeDot={{ r: 5 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BarsChart({
  points,
  height = 200,
  unit = '',
  formatValue,
  ariaLabel,
  color = 'var(--accent)',
}: {
  points: ChartPoint[];
  height?: number;
  unit?: string;
  formatValue?: (value: number) => string;
  ariaLabel: string;
  color?: string;
}) {
  return (
    <div style={{ height }} className="w-full" role="img" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 4" vertical={false} />
          <XAxis dataKey="label" tick={axisStyle} stroke="var(--border)" tickLine={false} />
          <YAxis tick={axisStyle} stroke="var(--border)" tickLine={false} width={44} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: 'var(--muted)' }}
            formatter={(value) => [
              `${formatValue ? formatValue(Number(value)) : Number(value).toLocaleString('es-CL')}${unit}`,
              'Valor',
            ]}
          />
          <Bar dataKey="value" radius={[5, 5, 0, 0]}>
            {points.map((point) => (
              <Cell key={point.label} fill={point.deload ? 'var(--surface-3)' : color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  children,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rounded-2xl border border-border bg-surface p-4', className)}>
      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">{title}</h3>
          {subtitle && <p className="text-[11px] text-muted">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
