import { ApiError, GoogleGenAI, Type, type Schema } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export interface ComplexityAnalysis {
  timeComplexity: string;
  spaceComplexity: string;
  summary: string;
  edgeCases: string[];
  improvements: string[];
  model: string;
}

export const analysisResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    timeComplexity: {
      type: Type.STRING,
      description: "Big-O time complexity (e.g., O(n), O(n log n)).",
    },
    spaceComplexity: {
      type: Type.STRING,
      description: "Big-O auxiliary space complexity (e.g., O(1), O(n)).",
    },
    summary: {
      type: Type.STRING,
      description: "Concise 2-3 sentence explanation of the algorithm's approach.",
    },
    edgeCases: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Important edge cases to verify or handle.",
    },
    improvements: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Concrete suggestions to improve readability or efficiency.",
    },
  },
  required: [
    "timeComplexity",
    "spaceComplexity",
    "summary",
    "edgeCases",
    "improvements",
  ],
};

export function resolveGeminiModel(): string {
  const model = process.env.GEMINI_MODEL?.trim();
  return model && model.length > 0 ? model : DEFAULT_GEMINI_MODEL;
}

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("MISSING_GEMINI_API_KEY");
  }
  return new GoogleGenAI({ apiKey });
}

export function mapGeminiError(error: unknown): { status: number; message: string } {
  if (error instanceof Error && error.message === "MISSING_GEMINI_API_KEY") {
    return {
      status: 500,
      message: "GEMINI_API_KEY is not configured on the server.",
    };
  }

  const status =
    error instanceof ApiError
      ? error.status
      : typeof (error as { status?: unknown })?.status === "number"
        ? (error as { status: number }).status
        : 500;

  const rawMessage = error instanceof Error ? error.message : String(error ?? "");
  const lower = rawMessage.toLowerCase();

  if (
    status === 429 ||
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      status: 429,
      message: "Gemini API rate limit reached (429). Please retry shortly.",
    };
  }

  if (status === 401 || status === 403 || lower.includes("api key")) {
    return {
      status: 401,
      message: "Gemini API authentication failed. Verify GEMINI_API_KEY.",
    };
  }

  if (status === 503 || lower.includes("overloaded") || lower.includes("unavailable")) {
    return {
      status: 503,
      message: "Gemini is temporarily unavailable (503). Please try again.",
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage || "Failed to analyze solution.",
  };
}
