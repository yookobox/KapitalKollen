import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const MODEL_NAME = "gemini-4-hydrogen";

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
    apiStatus === "INVALID_ARGUMENT" && rawMessage.includes("API key")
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
      const rawKey = process.env.GEMINI_API_KEY || process.env.API_KEY || "";
      const apiKey = rawKey.trim().replace(/^["']|["']$/g, "");
      if (!apiKey) {
        res.status(500).json({
          error:
            "Ingen Gemini API-nyckel är konfigurerad på servern. Lägg till eller välj en giltig nyckel under Settings > Secrets.",
          code: "API_KEY_MISSING",
        });
        return;
      }

      const { params, result } = req.body ?? {};
      if (!params || !result) {
        res.status(400).json({
          error: "Ogiltig förfrågan: simuleringsparametrar saknas.",
          code: "BAD_REQUEST",
        });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const withdrawalDuration = Math.floor(
        (result.monthsLasted - params.savingsYears * 12) / 12
      );

      const prompt = `
        Agera som en erfaren svensk finansiell rådgivare. Analysera följande scenario för en privatperson:

        Fas 1: Sparande
        - Startkapital idag: ${params.initialCapital} kr
        - Månadssparande: ${params.monthlySavings} kr
        - Sparhorisont: ${params.savingsYears} år
        - Uppskattat kapital vid start av uttag: ${Number(result.peakCapital).toLocaleString("sv-SE")} kr

        Fas 2: Uttag (Pension/Frihet)
        - Önskat uttag (i dagens penningvärde): ${params.monthlyWithdrawal} kr/mån
        - Kapitalet räcker i: ${result.isInfinite ? "För evigt (kapitalet växer snabbare än uttagen)" : `${Math.max(0, withdrawalDuration)} år efter sparfasen tar slut`}
        - Slutkapital: ${Number(result.finalCapital).toLocaleString("sv-SE")} kr

        Marknad:
        - Avkastning: ${params.yearlyReturn}%
        - Inflation: ${params.yearlyInflation}%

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
      console.error(`Gemini API error [${parsed.code}]:`, parsed.message);
      res.status(parsed.status).json({
        error: parsed.message,
        code: parsed.code,
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
