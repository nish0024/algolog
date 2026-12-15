import { afterEach, describe, expect, it } from "vitest";
import { ApiError } from "@google/genai";
import {
  createGeminiClient,
  DEFAULT_GEMINI_MODEL,
  mapGeminiError,
  resolveGeminiModel,
} from "./gemini";

describe("resolveGeminiModel & createGeminiClient", () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;

    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;
  });

  it("uses DEFAULT_GEMINI_MODEL when GEMINI_MODEL is unset", () => {
    delete process.env.GEMINI_MODEL;
    expect(resolveGeminiModel()).toBe(DEFAULT_GEMINI_MODEL);
  });

  it("uses trimmed GEMINI_MODEL when set", () => {
    process.env.GEMINI_MODEL = "  gemini-2.5-pro  ";
    expect(resolveGeminiModel()).toBe("gemini-2.5-pro");
  });

  it("throws MISSING_GEMINI_API_KEY when GEMINI_API_KEY is missing or blank", () => {
    delete process.env.GEMINI_API_KEY;
    expect(() => createGeminiClient()).toThrow("MISSING_GEMINI_API_KEY");

    process.env.GEMINI_API_KEY = "   ";
    expect(() => createGeminiClient()).toThrow("MISSING_GEMINI_API_KEY");
  });
});

describe("mapGeminiError", () => {
  it("maps MISSING_GEMINI_API_KEY to 500", () => {
    const mapped = mapGeminiError(new Error("MISSING_GEMINI_API_KEY"));
    expect(mapped.status).toBe(500);
    expect(mapped.message).toContain("GEMINI_API_KEY");
  });

  it("maps 429 / quota errors to 429", () => {
    expect(mapGeminiError({ status: 429, message: "Rate limit" }).status).toBe(429);
    expect(mapGeminiError(new Error("RESOURCE_EXHAUSTED")).status).toBe(429);
  });

  it("maps 401/403 and invalid key messages to 401", () => {
    expect(mapGeminiError({ status: 403, message: "Forbidden" }).status).toBe(401);
    expect(mapGeminiError(new Error("Invalid API key")).status).toBe(401);
  });

  it("maps 503 / overloaded errors to 503", () => {
    expect(mapGeminiError({ status: 503, message: "Unavailable" }).status).toBe(503);
    expect(mapGeminiError(new Error("Model overloaded")).status).toBe(503);
  });

  it("preserves ApiError status codes", () => {
    const err = new ApiError({ message: "Bad request", status: 400 });
    expect(mapGeminiError(err)).toEqual({ status: 400, message: "Bad request" });
  });
});
