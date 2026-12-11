import { SimulationParams, SimulationResult, AIAnalysisResponse } from '../types';

export const analyzeScenario = async (
  params: SimulationParams,
  result: SimulationResult
): Promise<AIAnalysisResponse> => {
  const response = await fetch('/api/gemini/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ params, result }),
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
