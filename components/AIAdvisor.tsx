import React, { useState } from 'react';
import { Bot, RefreshCw, AlertTriangle, CheckCircle, AlertOctagon, KeyRound } from 'lucide-react';
import { SimulationParams, SimulationResult, AIAnalysisResponse } from '../types';
import { analyzeScenario, getStoredApiKey, setStoredApiKey } from '../services/geminiService';

interface AIAdvisorProps {
  params: SimulationParams;
  result: SimulationResult;
}

export const AIAdvisor: React.FC<AIAdvisorProps> = ({ params, result }) => {
  const [analysis, setAnalysis] = useState<AIAnalysisResponse | null>(null);
  const [analyzedKey, setAnalyzedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [apiKeyInput, setApiKeyInput] = useState(() => getStoredApiKey());
  const [keySaved, setKeySaved] = useState(false);

  const currentParamsKey = JSON.stringify(params);
  const isStale = analysis !== null && analyzedKey !== null && analyzedKey !== currentParamsKey;

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredApiKey(apiKeyInput);
    setKeySaved(true);
    setError(null);
    setTimeout(() => setKeySaved(false), 2000);
  };

  const handleAnalyze = async () => {
    const requestKey = currentParamsKey;
    setLoading(true);
    setError(null);
    try {
      const response = await analyzeScenario(params, result);
      setAnalysis(response);
      setAnalyzedKey(requestKey);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Kunde inte generera en analys just nu. Vänligen försök igen senare.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const getRiskIcon = (risk: string) => {
    switch (risk) {
      case 'Låg': return <CheckCircle className="text-emerald-500" />;
      case 'Medel': return <AlertTriangle className="text-amber-500" />;
      case 'Hög': return <AlertOctagon className="text-red-500" />;
      default: return <Bot className="text-indigo-500" />;
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'Låg': return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Medel': return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Hög': return 'bg-red-50 text-red-800 border-red-200';
      default: return 'bg-slate-50 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 mt-6 lg:mt-0 h-full flex flex-col">
      <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
        <span className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center text-indigo-600">
          <Bot size={20} />
        </span>
        AI Rådgivare
      </h2>

      <form onSubmit={handleSaveApiKey} className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
        <label className="block text-xs font-medium text-slate-600 mb-1.5 flex items-center gap-1.5">
          <KeyRound size={14} />
          Gemini API-nyckel (sparas lokalt i din webbläsare)
        </label>
        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="AIza..."
            className="flex-1 min-w-[180px] bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
          />
          <button
            type="submit"
            className="bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors"
          >
            Spara nyckel
          </button>
          {keySaved && <span className="text-xs font-medium text-emerald-700">Sparad</span>}
        </div>
      </form>

      {error && !loading && (
        <div className="mb-4 p-4 rounded-xl border border-red-200 bg-red-50 text-red-800 flex items-start gap-3">
          <AlertOctagon className="text-red-500 flex-shrink-0 mt-0.5" size={18} />
          <div className="flex-1 text-sm">
            <p className="font-semibold mb-1">Kunde inte genomföra AI-analys</p>
            <p className="text-red-700">{error}</p>
            {!analysis && (
              <button
                onClick={handleAnalyze}
                className="mt-3 inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-xs font-medium transition-colors"
              >
                <RefreshCw size={14} />
                Försök igen
              </button>
            )}
          </div>
        </div>
      )}

      {!analysis && !loading && !error && (
        <div className="flex flex-col items-center justify-center flex-1 py-10 text-center">
          <p className="text-slate-500 mb-6 max-w-md">
            Låt vår AI analysera din finansiella plan. Du får en riskbedömning och konkreta tips på hur du kan optimera din framtid.
          </p>
          <button
            onClick={handleAnalyze}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-medium transition-colors shadow-md shadow-indigo-100"
          >
            <Bot size={18} />
            Analysera min plan
          </button>
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center flex-1 py-12">
          <RefreshCw className="animate-spin text-indigo-600 mb-4" size={32} />
          <p className="text-slate-600 font-medium">Analyserar marknadsläget...</p>
          <p className="text-slate-400 text-sm mt-1">Beräknar risker och möjligheter</p>
        </div>
      )}

      {analysis && !loading && (
        <div className="space-y-6">
          {isStale && (
            <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 text-xs flex items-center justify-between gap-3">
              <span>Du har ändrat dina förutsättningar sedan den senaste analysen.</span>
              <button
                onClick={handleAnalyze}
                className="font-semibold underline whitespace-nowrap hover:text-amber-900"
              >
                Uppdatera
              </button>
            </div>
          )}

          <div className={`p-4 rounded-xl border flex items-start gap-4 ${getRiskColor(analysis.riskLevel)}`}>
            <div className="mt-1">{getRiskIcon(analysis.riskLevel)}</div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider opacity-70 mb-1">Risknivå</p>
              <h3 className="text-lg font-bold">{analysis.riskLevel} Risk</h3>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-slate-800 mb-2">Analys</h4>
            <p className="text-slate-600 text-sm leading-relaxed">{analysis.analysis}</p>
          </div>

          <div>
            <h4 className="font-semibold text-slate-800 mb-3">Rekommendationer</h4>
            <ul className="space-y-3">
              {analysis.recommendations.map((rec, i) => (
                <li key={i} className="flex gap-3 text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-bold">
                    {i + 1}
                  </span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>

          <button
            onClick={handleAnalyze}
            className="w-full mt-4 py-2 text-indigo-600 text-sm font-medium hover:bg-indigo-50 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <RefreshCw size={14} />
            Uppdatera analys
          </button>
        </div>
      )}
    </div>
  );
};
