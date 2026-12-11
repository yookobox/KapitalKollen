import React, { useId } from 'react';
import { SimulationParams } from '../types';
import { Coins, TrendingUp, Wallet, ArrowDownCircle, PiggyBank, CalendarClock } from 'lucide-react';

interface ControlsProps {
  params: SimulationParams;
  onChange: (newParams: SimulationParams) => void;
}

const SliderInput = ({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  icon: Icon,
  colorClass = "text-emerald-600",
  bgClass = "bg-emerald-50",
  accentClass = "accent-emerald-600 hover:accent-emerald-500"
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
  icon: React.ElementType;
  colorClass?: string;
  bgClass?: string;
  accentClass?: string;
}) => {
  const inputId = useId();
  return (
    <div className="mb-5">
      <div className="flex justify-between items-center mb-2">
        <div className="flex items-center gap-2 text-slate-700 font-medium text-sm">
          <Icon size={16} className={colorClass} />
          <label htmlFor={inputId}>{label}</label>
        </div>
        <span className={`${colorClass} font-bold ${bgClass} px-2 py-0.5 rounded-md text-xs`}>
          {value.toLocaleString('sv-SE')} {unit}
        </span>
      </div>
      <input
        id={inputId}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer ${accentClass} transition-all`}
      />
    </div>
  );
};

export const Controls: React.FC<ControlsProps> = ({ params, onChange }) => {
  const handleChange = (key: keyof SimulationParams, value: number) => {
    onChange({ ...params, [key]: value });
  };

  return (
    <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 h-full overflow-y-auto max-h-[calc(100vh-8rem)]">
      <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span className="w-7 h-7 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 text-sm">
          1
        </span>
        Dina Förutsättningar
      </h2>

      <div className="space-y-6">
        {/* Fas 1: Bygga upp */}
        <div>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Fas 1: Bygga Kapital</h3>
          <SliderInput
            label="Startkapital idag"
            value={params.initialCapital}
            min={0}
            max={10000000}
            step={10000}
            unit="kr"
            icon={Wallet}
            onChange={(v) => handleChange('initialCapital', v)}
          />

          <SliderInput
            label="Månadssparande"
            value={params.monthlySavings}
            min={0}
            max={50000}
            step={500}
            unit="kr/mån"
            icon={PiggyBank}
            onChange={(v) => handleChange('monthlySavings', v)}
          />

          <SliderInput
            label="Spara i antal år"
            value={params.savingsYears}
            min={0}
            max={50}
            step={1}
            unit="år"
            icon={CalendarClock}
            onChange={(v) => handleChange('savingsYears', v)}
          />
        </div>

        <div className="border-t border-slate-100 my-4"></div>

        {/* Fas 2: Leva på kapital */}
        <div>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Fas 2: Leva på Kapital</h3>
          <SliderInput
            label="Önskat uttag (dagens värde)"
            value={params.monthlyWithdrawal}
            min={1000}
            max={100000}
            step={1000}
            unit="kr/mån"
            icon={ArrowDownCircle}
            colorClass="text-indigo-600"
            bgClass="bg-indigo-50"
            accentClass="accent-indigo-600 hover:accent-indigo-500"
            onChange={(v) => handleChange('monthlyWithdrawal', v)}
          />
        </div>

        <div className="border-t border-slate-100 my-4"></div>

        {/* Marknad */}
        <div>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Marknad</h3>
          <SliderInput
            label="Årlig avkastning"
            value={params.yearlyReturn}
            min={0}
            max={20}
            step={0.5}
            unit="%"
            icon={TrendingUp}
            colorClass="text-slate-600"
            bgClass="bg-slate-100"
            accentClass="accent-slate-600 hover:accent-slate-500"
            onChange={(v) => handleChange('yearlyReturn', v)}
          />

          <SliderInput
            label="Årlig inflation"
            value={params.yearlyInflation}
            min={0}
            max={15}
            step={0.5}
            unit="%"
            icon={Coins}
            colorClass="text-slate-600"
            bgClass="bg-slate-100"
            accentClass="accent-slate-600 hover:accent-slate-500"
            onChange={(v) => handleChange('yearlyInflation', v)}
          />
        </div>
      </div>
    </div>
  );
};