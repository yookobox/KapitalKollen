import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { ChartDataPoint } from '../types';

interface SimulationChartProps {
  data: ChartDataPoint[];
  isInfinite: boolean;
  reachedHorizon: boolean;
  finalCapital: number;
  savingsYears: number;
}

interface ChartPoint extends ChartDataPoint {
  yearExact: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    value: number;
    payload: ChartPoint;
  }>;
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const point = payload[0].payload;
    const isSaving = point.phase === 'saving';
    const wholeYears = Math.floor(point.month / 12);
    const remMonths = point.month % 12;
    const timeLabel = remMonths > 0 ? `År ${wholeYears}, mån ${remMonths}` : `År ${wholeYears}`;

    return (
      <div className="bg-white p-3 border border-slate-200 shadow-lg rounded-lg text-sm">
        <p className="font-bold text-slate-800 mb-1">{timeLabel}</p>
        <p className="text-emerald-600 font-semibold">
          Kapital: {Math.round(payload[0].value).toLocaleString('sv-SE')} kr
        </p>

        <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
          <p className="flex justify-between gap-4">
            <span>{isSaving ? 'Sparande:' : 'Uttag (inflationsjusterat):'}</span>
            <span className={isSaving ? 'text-emerald-600' : 'text-indigo-600'}>
              {Math.abs(point.flow).toLocaleString('sv-SE')} kr/mån
            </span>
          </p>
          <p className="flex justify-between gap-4 mt-1">
            <span>Avkastning:</span>
            <span>{point.interest.toLocaleString('sv-SE')} kr/mån</span>
          </p>
        </div>
      </div>
    );
  }
  return null;
};

export const SimulationChart: React.FC<SimulationChartProps> = ({
  data,
  isInfinite,
  reachedHorizon,
  finalCapital,
  savingsYears,
}) => {
  // Keep yearly points plus the final point so mid-year depletion reaches 0 kr
  const chartData: ChartPoint[] = data
    .filter((_, index) => index % 12 === 0 || index === data.length - 1)
    .map((d) => ({
      ...d,
      yearExact: d.month / 12,
    }));

  const maxYear = chartData.length > 0 ? chartData[chartData.length - 1].yearExact : 0;
  const gradientOffset =
    maxYear > 0 ? Math.min(1, Math.max(0, savingsYears / maxYear)) : 1;

  const isDepleted = !isInfinite && !reachedHorizon && finalCapital <= 0 && chartData.length > 0;

  return (
    <div className="h-[400px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{
            top: 20,
            right: 16,
            left: 0,
            bottom: 0,
          }}
        >
          <defs>
            <linearGradient id="colorCapital" x1="0" y1="0" x2="1" y2="0">
              <stop offset={gradientOffset} stopColor="#10b981" stopOpacity={0.2} />
              <stop offset={gradientOffset} stopColor="#6366f1" stopOpacity={0.2} />
            </linearGradient>
            <linearGradient id="strokeCapital" x1="0" y1="0" x2="1" y2="0">
              <stop offset={gradientOffset} stopColor="#10b981" />
              <stop offset={gradientOffset} stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis
            dataKey="yearExact"
            type="number"
            domain={[0, maxYear]}
            allowDecimals={false}
            stroke="#94a3b8"
            tick={{ fontSize: 12 }}
            tickFormatter={(value: number) => `${Math.round(value)}`}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#94a3b8"
            tickFormatter={(value: number) =>
              new Intl.NumberFormat('sv-SE', {
                notation: 'compact',
                compactDisplay: 'short',
              }).format(value)
            }
            tick={{ fontSize: 12 }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="capital"
            stroke="url(#strokeCapital)"
            fillOpacity={1}
            fill="url(#colorCapital)"
            strokeWidth={3}
            animationDuration={500}
          />

          {savingsYears > 0 && (
            <ReferenceLine
              x={savingsYears}
              stroke="#64748b"
              strokeDasharray="3 3"
              label={{
                position: 'insideTopLeft',
                value: 'Uttag startar',
                fill: '#64748b',
                fontSize: 12,
              }}
            />
          )}

          {isDepleted && (
            <ReferenceLine
              x={maxYear}
              stroke="#ef4444"
              strokeDasharray="3 3"
              label={{
                position: 'top',
                value: 'Kapital slut',
                fill: '#ef4444',
                fontSize: 12,
              }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};