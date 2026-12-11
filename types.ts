export interface SimulationParams {
  initialCapital: number;
  monthlySavings: number;
  savingsYears: number;
  monthlyWithdrawal: number;
  yearlyReturn: number;
  yearlyInflation: number;
}

export interface ChartDataPoint {
  month: number;
  year: number;
  capital: number;
  flow: number; // Positive for savings, negative for withdrawal
  interest: number;
  phase: 'saving' | 'withdrawing';
}

export interface SimulationResult {
  data: ChartDataPoint[];
  peakCapital: number;
  monthsLasted: number;
  totalYears: number;
  isInfinite: boolean;
  reachedHorizon: boolean;
  finalCapital: number;
}

export type SimulationSummary = Omit<SimulationResult, 'data'>;

export interface AIAnalysisResponse {
  analysis: string;
  recommendations: string[];
  riskLevel: 'Låg' | 'Medel' | 'Hög';
}