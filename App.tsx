import React, { useState, useEffect } from 'react';
import { Controls } from './components/Controls';
import { SimulationChart } from './components/SimulationChart';
import { AIAdvisor } from './components/AIAdvisor';
import { SimulationParams, SimulationResult, ChartDataPoint } from './types';
import { Calculator, Hourglass, Calendar, TrendingUp } from 'lucide-react';

const App: React.FC = () => {
  const [params, setParams] = useState<SimulationParams>({
    initialCapital: 500000,
    monthlySavings: 5000,
    savingsYears: 10,
    monthlyWithdrawal: 25000,
    yearlyReturn: 7.0,
    yearlyInflation: 2.0,
  });

  const [simulationResult, setSimulationResult] = useState<SimulationResult>({
    data: [],
    peakCapital: 0,
    monthsLasted: 0,
    totalYears: 0,
    isInfinite: false,
    finalCapital: 0,
  });

  // Simulation Logic
  useEffect(() => {
    const calculateProjection = () => {
      let currentCapital = params.initialCapital;
      const monthlyReturnRate = params.yearlyReturn / 100 / 12;
      const monthlyInflationRate = params.yearlyInflation / 100 / 12;
      
      const data: ChartDataPoint[] = [];
      let totalMonths = 0;
      const maxTotalMonths = 960; // Cap at 80 years total for chart readability
      
      // Initialize first point
      data.push({
        month: 0,
        year: 0,
        capital: currentCapital,
        flow: params.monthlySavings,
        interest: 0,
        phase: 'saving'
      });

      // --- Phase 1: Accumulation (Saving) ---
      const savingMonths = params.savingsYears * 12;
      
      for (let i = 0; i < savingMonths; i++) {
        totalMonths++;
        
        // Interest is added before savings in this simplistic monthly model
        const interest = currentCapital * monthlyReturnRate;
        
        // Add savings
        currentCapital += interest + params.monthlySavings;

        data.push({
          month: totalMonths,
          year: Math.floor(totalMonths / 12),
          capital: currentCapital,
          flow: params.monthlySavings,
          interest: Math.round(interest),
          phase: 'saving'
        });
      }

      const peakCapital = currentCapital;

      // --- Phase 2: Decumulation (Withdrawal) ---
      let isInfinite = false;
      // The withdrawal amount target (in today's money) has been inflating since Month 0
      // We calculate the nominal withdrawal amount needed at the start of Phase 2
      let currentNominalWithdrawal = params.monthlyWithdrawal * Math.pow(1 + monthlyInflationRate, totalMonths);

      while (currentCapital > 0 && totalMonths < maxTotalMonths) {
        totalMonths++;
        
        const interest = currentCapital * monthlyReturnRate;
        
        // Inflate the withdrawal requirement for this month
        currentNominalWithdrawal = currentNominalWithdrawal * (1 + monthlyInflationRate);
        
        const capitalAfterWithdrawal = currentCapital + interest - currentNominalWithdrawal;
        
        currentCapital = Math.max(0, capitalAfterWithdrawal);
        
        data.push({
          month: totalMonths,
          year: Math.floor(totalMonths / 12),
          capital: currentCapital,
          flow: -Math.round(currentNominalWithdrawal),
          interest: Math.round(interest),
          phase: 'withdrawing'
        });
      }

      // Check for infinite: If we are deep into the future and capital is still higher than peak (or significantly high)
      if (currentCapital > peakCapital && totalMonths === maxTotalMonths) {
        isInfinite = true;
      }

      setSimulationResult({
        data,
        peakCapital,
        monthsLasted: currentCapital > 0 ? maxTotalMonths : totalMonths,
        totalYears: Math.floor(totalMonths / 12),
        isInfinite,
        finalCapital: currentCapital
      });
    };

    calculateProjection();
  }, [params]);

  const savingsEndYear = new Date().getFullYear() + params.savingsYears;
  const withdrawalMonths = Math.max(0, simulationResult.monthsLasted - (params.savingsYears * 12));
  const withdrawalYears = Math.floor(withdrawalMonths / 12);
  const withdrawalMonthsRem = withdrawalMonths % 12;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-20 font-inter">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-emerald-200">
              <Calculator size={24} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">Kapital<span className="text-emerald-600">Kollen</span></h1>
          </div>
          <div className="hidden md:flex items-center gap-4 text-sm font-medium text-slate-500">
            <span>Simulera sparande & uttag</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Controls (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            <Controls params={params} onChange={setParams} />
          </div>

          {/* Right Column: Results & AI (8 cols) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              
              <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
                <div className="relative z-10">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Kapital vid start av uttag</p>
                  <h3 className="text-2xl font-bold text-slate-800">
                    {new Intl.NumberFormat('sv-SE', { notation: "compact", compactDisplay: "short" }).format(simulationResult.peakCapital)}
                  </h3>
                  <p className="text-sm text-emerald-600 font-medium mt-1">
                    År {savingsEndYear}
                  </p>
                </div>
                <TrendingUp className="absolute right-4 bottom-4 text-emerald-50 opacity-50" size={64} />
              </div>

              <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
                <div className="relative z-10">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Pengarna räcker</p>
                  <h3 className={`text-2xl font-bold ${simulationResult.isInfinite ? 'text-indigo-600' : 'text-slate-800'}`}>
                    {simulationResult.isInfinite ? (
                      <span className="flex items-center gap-1">För alltid <span className="text-xl">∞</span></span>
                    ) : (
                      <span>{withdrawalYears} år <span className="text-base text-slate-400 font-normal">{withdrawalMonthsRem} mån</span></span>
                    )}
                  </h3>
                  <p className="text-sm text-slate-500 font-medium mt-1">
                    Efter uttagsstart
                  </p>
                </div>
                <Hourglass className="absolute right-4 bottom-4 text-indigo-50 opacity-50" size={64} />
              </div>

              <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-100 relative overflow-hidden">
                <div className="relative z-10">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Kapitalet slut</p>
                  <h3 className="text-2xl font-bold text-slate-800">
                    {simulationResult.isInfinite ? 'Aldrig' : (
                      savingsEndYear + withdrawalYears
                    )}
                  </h3>
                  <p className="text-sm text-slate-500 font-medium mt-1">
                    Slutdatum
                  </p>
                </div>
                <Calendar className="absolute right-4 bottom-4 text-purple-50 opacity-50" size={64} />
              </div>
            </div>

            {/* Chart */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 gap-4">
                <h2 className="text-xl font-bold text-slate-800">Kapitalutveckling</h2>
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-emerald-400 rounded-full opacity-50"></span>
                    <span className="text-slate-600">Sparfas</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-indigo-400 rounded-full opacity-50"></span>
                    <span className="text-slate-600">Uttagsfas</span>
                  </div>
                </div>
              </div>
              <SimulationChart 
                data={simulationResult.data} 
                monthsLasted={simulationResult.monthsLasted}
                isInfinite={simulationResult.isInfinite}
                savingsYears={params.savingsYears}
              />
            </div>

            {/* AI Advisor */}
            <AIAdvisor params={params} result={simulationResult} />
            
          </div>
        </div>

      </main>
    </div>
  );
};

export default App;