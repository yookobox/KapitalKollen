import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";

const MODEL_NAME = "gemini-4-hydrogen";
const PLACEHOLDER_KEYS = new Set(["undefined", "null", "placeholder_api_key", "your_api_key"]);

interface ValidatedPayload {
  params: {
    initialCapital: number;
    monthlySavings: number;
    savingsYears: number;
    monthlyWithdrawal: number;
    yearlyReturn: number;
    yearlyInflation: number;
  };
  result: {
    peakCapital: number;
    monthsLasted: number;
    totalYears: number;
    isInfinite: boolean;
    reachedHorizon: boolean;
    finalCapital: number;
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validatePayload(body: unknown): ValidatedPayload | null {
  if (!body || typeof body !== "object") return null;
  const { params, result } = body as Record<string, unknown>;
  if (!params || typeof params !== "object" || !result || typeof result !== "object") {
    return null;
  }
  const p = params as Record<string, unknown>;
  const r = result as Record<string, unknown>;

  if (
    !isFiniteNumber(p.initialCapital) ||
    !isFiniteNumber(p.monthlySavings) ||
    !isFiniteNumber(p.savingsYears) ||
    !isFiniteNumber(p.monthlyWithdrawal) ||
    !isFiniteNumber(p.yearlyReturn) ||
    !isFiniteNumber(p.yearlyInflation) ||
    !isFiniteNumber(r.peakCapital) ||
    !isFiniteNumber(r.monthsLasted) ||
    !isFiniteNumber(r.totalYears) ||
    !isFiniteNumber(r.finalCapital) ||
    typeof r.isInfinite !== "boolean"
  ) {
    return null;
  }

  return {
    params: {
      initialCapital: p.initialCapital,
      monthlySavings: p.monthlySavings,
      savingsYears: p.savingsYears,
      monthlyWithdrawal: p.monthlyWithdrawal,
      yearlyReturn: p.yearlyReturn,
      yearlyInflation: p.yearlyInflation,
    },
    result: {
      peakCapital: r.peakCapital,
      monthsLasted: r.monthsLasted,
      totalYears: r.totalYears,
      isInfinite: r.isInfinite,
      reachedHorizon: Boolean(r.reachedHorizon),
      finalCapital: r.finalCapital,
    },
  };
}

function parseGeminiError(error: unknown): { status: number; code: string; message: string } {
  const errObj = error as { status?: number; message?: string; code?: number };
  const rawMessage = typeof errObj?.message === "string" ? errObj.message : String(error ?? "");

  let status = typeof errObj?.status === "number" ? errObj.status : 500;
  let apiStatus = "";
  let apiMessage = rawMessage;

  try {
    const parsed = JSON.parse(rawMessage);
    const inner = parsed?.error ?? parsed;
    if (typeof inner?.code === "number") status = inner.code;
    if (typeof inner?.status === "string") apiStatus = inner.status;
    if (typeof inner?.message === "string") apiMessage = inner.message;
  } catch {
    // rawMessage is not JSON
  }

  if (
    status === 403 ||
    apiStatus === "PERMISSION_DENIED" ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.includes("API_KEY_INVALID") ||
    (apiStatus === "INVALID_ARGUMENT" && rawMessage.includes("API key"))
  ) {
    return {
      status: status === 400 ? 400 : 403,
      code: "API_KEY_INVALID",
      message:
        "API-nyckeln för Gemini är ogiltig eller saknar behörighet. Kontrollera eller välj en giltig nyckel under Settings > Secrets.",
    };
  }

  if (status === 429 || apiStatus === "RESOURCE_EXHAUSTED") {
    return {
      status: 429,
      code: "RESOURCE_EXHAUSTED",
      message: "Kvoten för Gemini API har överskridits tillfälligt. Vänta en stund och försök igen.",
    };
  }

  if (status === 503 || apiStatus === "UNAVAILABLE") {
    return {
      status: 503,
      code: "UNAVAILABLE",
      message: "AI-modellen har tillfälligt hög belastning. Vänligen försök igen om en liten stund.",
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    code: apiStatus || "GEMINI_ERROR",
    message: apiMessage || "Ett fel uppstod vid kommunikation med AI-tjänsten.",
  };
}

async function generateWithRetry(
  ai: GoogleGenAI,
  prompt: string,
  maxAttempts = 3
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              analysis: {
                type: Type.STRING,
                description: "En sammanfattande analys av situationen (max 500 tecken).",
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Tre konkreta råd.",
              },
              riskLevel: {
                type: Type.STRING,
                enum: ["Låg", "Medel", "Hög"],
                description: "Bedömd risknivå.",
              },
            },
            required: ["analysis", "recommendations", "riskLevel"],
          },
        },
      });
    } catch (error) {
      lastError = error;
      const parsed = parseGeminiError(error);
      const isTransient = parsed.status === 503 || parsed.status === 429;
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      const delayMs = 400 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes FIRST
  app.post("/api/gemini/analyze", async (req, res) => {
    try {
      const apiKey = (process.env.GEMINI_API_KEY ?? "").trim().replace(/^["']|["']$/g, "");
      if (!apiKey || PLACEHOLDER_KEYS.has(apiKey.toLowerCase())) {
        res.status(400).json({
          error:
            "Ingen giltig Gemini API-nyckel är konfigurerad. Kontrollera eller välj en nyckel under Settings > Secrets.",
          code: "API_KEY_MISSING",
        });
        return;
      }

      const payload = validatePayload(req.body);
      if (!payload) {
        res.status(400).json({
          error: "Ogiltig förfrågan: simuleringsparametrar saknas eller har fel format.",
          code: "BAD_REQUEST",
        });
        return;
      }

      const { params, result } = payload;

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const withdrawalDuration = Math.max(
        0,
        Math.floor((result.monthsLasted - params.savingsYears * 12) / 12)
      );

      const durationText = result.isInfinite
        ? "För evigt (real avkastning täcker uttagen)"
        : result.reachedHorizon
          ? `Mer än ${withdrawalDuration} år (kapital finns fortfarande kvar vid 80-årsgränsen)`
          : `${withdrawalDuration} år efter sparfasen tar slut`;

      const prompt = `
        Agera som en erfaren svensk finansiell rådgivare. Analysera följande scenario för en privatperson:

        Fas 1: Sparande
        - Startkapital idag: ${Math.round(params.initialCapital).toLocaleString("sv-SE")} kr
        - Månadssparande: ${Math.round(params.monthlySavings).toLocaleString("sv-SE")} kr
        - Sparhorisont: ${params.savingsYears} år
        - Uppskattat kapital vid start av uttag: ${Math.round(result.peakCapital).toLocaleString("sv-SE")} kr

        Fas 2: Uttag (Pension/Frihet)
        - Önskat uttag (i dagens penningvärde): ${Math.round(params.monthlyWithdrawal).toLocaleString("sv-SE")} kr/mån
        - Kapitalet räcker i: ${durationText}
        - Slutkapital vid simuleringshorisontens slut: ${Math.round(result.finalCapital).toLocaleString("sv-SE")} kr

        Marknad:
        - Effektiv årlig avkastning: ${params.yearlyReturn}%
        - Årlig inflation: ${params.yearlyInflation}%

        Ge en analys på svenska.
        1. Är detta en hållbar plan?
        2. Vilka är de största riskerna (t.ex. sekvensrisk vid uttagsstart)?
        3. Ge 3 konkreta rekommendationer.
        4. Bedöm risknivån (Låg, Medel, Hög).

        Svara strikt i JSON-format enligt schema.
      `;

      const response = await generateWithRetry(ai, prompt);

      if (response.text) {
        res.json(JSON.parse(response.text));
      } else {
        res.status(502).json({
          error: "Tomt svar från Gemini API. Vänligen försök igen.",
          code: "EMPTY_RESPONSE",
        });
      }
    } catch (error) {
      const parsed = parseGeminiError(error);
      if (parsed.status >= 500) {
        console.error(`Gemini API error [${parsed.code}]:`, parsed.message);
      } else {
        console.warn(`Gemini API warning [${parsed.code}]:`, parsed.message);
      }
      res.status(parsed.status).json({
        error: parsed.message,
        code: parsed.code,
      });
    }
  });

  // Vite middleware for development (dynamically imported so production doesn't require devDependencies)
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
