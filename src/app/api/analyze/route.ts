import { NextRequest, NextResponse } from "next/server";
import {
  analysisResponseSchema,
  createGeminiClient,
  mapGeminiError,
  resolveGeminiModel,
  type ComplexityAnalysis,
} from "@/lib/gemini";
import { analyzeCodeSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = analyzeCodeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request payload." },
        { status: 400 }
      );
    }

    const { title, language, code } = parsed.data;
    const ai = createGeminiClient();
    const model = resolveGeminiModel();

    const response = await ai.models.generateContent({
      model,
      config: {
        systemInstruction:
          "You are an expert DSA interviewer. Analyze the user's solution for time complexity, space complexity, missed edge cases, and concrete improvements. Be concise and accurate.",
        responseMimeType: "application/json",
        responseSchema: analysisResponseSchema,
        temperature: 0.2,
      },
      contents: `Problem: ${title}\nLanguage: ${language}\n\n\`\`\`${language}\n${code}\n\`\`\``,
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("Empty analysis returned from Gemini.");
    }

    const parsedJson = JSON.parse(text) as Omit<ComplexityAnalysis, "model">;
    const result: ComplexityAnalysis = {
      ...parsedJson,
      model,
    };

    return NextResponse.json(result);
  } catch (error) {
    const mapped = mapGeminiError(error);
    return NextResponse.json({ error: mapped.message }, { status: mapped.status });
  }
}
