import { GoogleGenAI, Type } from '@google/genai';
import { SimulationParams, SimulationResult, SimulationSummary, AIAnalysisResponse } from '../types';

const STORAGE_KEY = 'kapitalkollen_gemini_api_key';

export const getStoredApiKey = (): string => {
  return localStorage.getItem(STORAGE_KEY)?.trim() || '';
};

export const setStoredApiKey = (key: string): void => {
  if (key.trim()) {
    localStorage.setItem(STORAGE_KEY, key.trim());
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
};

export const analyzeScenario = async (
  params: SimulationParams,
  result: SimulationResult
): Promise<AIAnalysisResponse> => {
  const apiKey = getStoredApiKey();
  if (!apiKey) {
    throw new Error('Lägg in din Gemini API-nyckel ovanför för att köra AI-analysen.');
  }

  const summary: SimulationSummary = {
    peakCapital: result.peakCapital,
    monthsLasted: result.monthsLasted,
    totalYears: result.totalYears,
    isInfinite: result.isInfinite,
    reachedHorizon: result.reachedHorizon,
    finalCapital: result.finalCapital,
  };

  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: `Analysera detta kapitalscenario på svenska, bedöm risknivån (Låg, Medel eller Hög) och ge konkreta rekommendationer.
Parametrar: ${JSON.stringify(params)}
Sammanfattning av resultat: ${JSON.stringify(summary)}`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskLevel: {
            type: Type.STRING,
            enum: ['Låg', 'Medel', 'Hög'],
            description: 'Risknivå: Låg, Medel eller Hög.',
          },
          analysis: {
            type: Type.STRING,
            description: 'Tydlig analys av kapitalscenariot på svenska.',
          },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Korta, konkreta rekommendationer på svenska.',
          },
        },
        required: ['riskLevel', 'analysis', 'recommendations'],
      },
    },
  });

  const text = response.text;
  if (!text) {
    throw new Error('Fick inget svar från AI-tjänsten.');
  }

  const payload = JSON.parse(text) as AIAnalysisResponse;

  if (
    !payload ||
    typeof payload.riskLevel !== 'string' ||
    typeof payload.analysis !== 'string' ||
    !Array.isArray(payload.recommendations)
  ) {
    throw new Error('Ogiltigt svar från AI-tjänsten.');
  }

  return payload;
};
