import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import { ChartDataPoint } from '../types';

interface SimulationChartProps {
  data: ChartDataPoint[];
  monthsLasted: number;
  isInfinite: boolean;
  savingsYears: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload as ChartDataPoint;
    const isSaving = data.phase === 'saving';
    
    return (
      <div className="bg-white p-3 border border-slate-200 shadow-lg rounded-lg text-sm">
        <p className="font-bold text-slate-800 mb-1">År {label}</p>
        <p className="text-emerald-600 font-semibold">
          Kapital: {payload[0].value.toLocaleString('sv-SE')} kr
        </p>
        
        <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-500">
          <p className="flex justify-between gap-4">
            <span>{isSaving ? 'Sparande:' : 'Uttag (inflationsjusterat):'}</span>
            <span className={isSaving ? 'text-emerald-600' : 'text-indigo-600'}>
              {Math.abs(data.flow).toLocaleString('sv-SE')} kr/mån
            </span>
          </p>
          <p className="flex justify-between gap-4 mt-1">
            <span>Avkastning:</span>
            <span>{data.interest.toLocaleString('sv-SE')} kr</span>
          </p>
        </div>
      </div>
    );
  }
  return null;
};

export const SimulationChart: React.FC<SimulationChartProps> = ({ data, monthsLasted, isInfinite, savingsYears }) => {
  // Filter data to reduce points for better performance (one point per year)
  const chartData = data.filter((_, index) => index % 12 === 0).map(d => ({
    ...d,
    yearLabel: d.year
  }));

  // Create gradient offset based on savings phase
  const savingsEndIndex = chartData.findIndex(d => d.year > savingsYears);
  const gradientOffset = savingsEndIndex !== -1 ? savingsEndIndex / chartData.length : 0;

  return (
    <div className="h-[400px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{
            top: 10,
            right: 10,
            left: 0,
            bottom: 0,
          }}
        >
          <defs>
            <linearGradient id="colorCapital" x1="0" y1="0" x2="1" y2="0">
              <stop offset={gradientOffset} stopColor="#10b981" stopOpacity={0.2} /> {/* Savings color */}
              <stop offset={gradientOffset} stopColor="#6366f1" stopOpacity={0.2} /> {/* Withdrawal color */}
            </linearGradient>
            <linearGradient id="strokeCapital" x1="0" y1="0" x2="1" y2="0">
              <stop offset={gradientOffset} stopColor="#10b981" />
              <stop offset={gradientOffset} stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis 
            dataKey="yearLabel" 
            stroke="#94a3b8" 
            tick={{fontSize: 12}}
            tickLine={false}
            axisLine={false}
          />
          <YAxis 
            stroke="#94a3b8"
            tickFormatter={(value) => 
              new Intl.NumberFormat('sv-SE', { notation: "compact", compactDisplay: "short" }).format(value)
            }
            tick={{fontSize: 12}}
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
          
          {/* Line indicating where retirement/withdrawal starts */}
          {savingsYears > 0 && (
             <ReferenceLine x={savingsYears} stroke="#64748b" strokeDasharray="3 3" label={{ position: 'insideTopLeft', value: 'Uttag startar', fill: '#64748b', fontSize: 12 }} />
          )}

          {/* Line indicating where money runs out */}
          {!isInfinite && monthsLasted < (chartData.length * 12) && (
             <ReferenceLine x={Math.floor(monthsLasted/12)} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'top', value: 'Kapital slut', fill: '#ef4444', fontSize: 12 }} />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};