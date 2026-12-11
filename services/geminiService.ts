import { SimulationParams, SimulationResult, SimulationSummary, AIAnalysisResponse } from '../types';

export const analyzeScenario = async (
  params: SimulationParams,
  result: SimulationResult
): Promise<AIAnalysisResponse> => {
  const summary: SimulationSummary = {
    peakCapital: result.peakCapital,
    monthsLasted: result.monthsLasted,
    totalYears: result.totalYears,
    isInfinite: result.isInfinite,
    reachedHorizon: result.reachedHorizon,
    finalCapital: result.finalCapital,
  };

  const response = await fetch('/api/gemini/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ params, result: summary }),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload?.error ||
      `Kunde inte hämta AI-analys (HTTP ${response.status}).`;
    throw new Error(message);
  }

  if (
    !payload ||
    typeof payload.analysis !== 'string' ||
    !Array.isArray(payload.recommendations)
  ) {
    throw new Error('Ogiltigt svar från AI-tjänsten.');
  }

  return payload as AIAnalysisResponse;
};
