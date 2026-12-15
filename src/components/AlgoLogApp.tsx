"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ComplexityAnalysis } from "@/lib/gemini";

export interface ProblemItem {
  _id: string;
  title: string;
  platform: "leetcode" | "codeforces" | "gfg" | "other";
  url: string;
  difficulty: "easy" | "medium" | "hard";
  topics: string[];
  notes: string;
  solutionCode: string;
  language: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  nextReviewAt: string;
  lastReviewedAt: string | null;
  reviewCount: number;
}

const QUALITY_OPTIONS = [
  { value: 0, label: "0 · Blank", tone: "border-rose-500/40 text-rose-300 hover:bg-rose-500/10" },
  { value: 2, label: "2 · Hard", tone: "border-amber-500/40 text-amber-300 hover:bg-amber-500/10" },
  { value: 3, label: "3 · Okay", tone: "border-sky-500/40 text-sky-300 hover:bg-sky-500/10" },
  { value: 4, label: "4 · Good", tone: "border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10" },
  { value: 5, label: "5 · Easy", tone: "border-teal-500/40 text-teal-300 hover:bg-teal-500/10" },
] as const;

export function AlgoLogApp() {
  const [problems, setProblems] = useState<ProblemItem[]>([]);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<"due" | "all">("due");
  const [search, setSearch] = useState("");

  // Add problem form state
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<ProblemItem["platform"]>("leetcode");
  const [difficulty, setDifficulty] = useState<ProblemItem["difficulty"]>("medium");
  const [url, setUrl] = useState("");
  const [topicsRaw, setTopicsRaw] = useState("");
  const [language, setLanguage] = useState("typescript");
  const [notes, setNotes] = useState("");
  const [solutionCode, setSolutionCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Review & AI analysis state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [selectedProblem, setSelectedProblem] = useState<ProblemItem | null>(null);
  const [analysis, setAnalysis] = useState<ComplexityAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const analyzeAbortRef = useRef<AbortController | null>(null);

  const loadProblems = useCallback(async () => {
    try {
      const res = await fetch("/api/problems");
      const data = (await res.json()) as { problems?: ProblemItem[]; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to load problems.");
      }
      setProblems(data.problems ?? []);
      setNowMs(Date.now());
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load problems.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProblems();
    return () => {
      analyzeAbortRef.current?.abort();
    };
  }, [loadProblems]);

  const dueCount = useMemo(() => {
    if (nowMs === null) return 0;
    return problems.filter((p) => new Date(p.nextReviewAt).getTime() <= nowMs).length;
  }, [problems, nowMs]);
  const totalReviews = useMemo(
    () => problems.reduce((acc, p) => acc + p.reviewCount, 0),
    [problems]
  );

  const visibleProblems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return problems.filter((p) => {
      if (tab === "due" && nowMs !== null && new Date(p.nextReviewAt).getTime() > nowMs) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.topics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [problems, tab, search, nowMs]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const topics = topicsRaw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch("/api/problems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          platform,
          difficulty,
          url,
          topics,
          language,
          notes,
          solutionCode,
        }),
      });
      const data = (await res.json()) as { problem?: ProblemItem; error?: string };
      if (!res.ok || !data.problem) {
        throw new Error(data.error || "Failed to add problem.");
      }
      setProblems((prev) => [data.problem!, ...prev]);
      setNowMs(Date.now());
      setTitle("");
      setUrl("");
      setTopicsRaw("");
      setNotes("");
      setSolutionCode("");
      setShowForm(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add problem.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id: string, quality: number) => {
    setReviewingId(id);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/problems/${encodeURIComponent(id)}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quality }),
      });
      const data = (await res.json()) as { problem?: ProblemItem; error?: string };
      if (!res.ok || !data.problem) {
        throw new Error(data.error || "Failed to record review.");
      }
      setProblems((prev) =>
        prev.map((item) => (item._id === id ? data.problem! : item))
      );
      setNowMs(Date.now());
      if (selectedProblem?._id === id) {
        setSelectedProblem(data.problem);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to record review.");
    } finally {
      setReviewingId(null);
    }
  };

  const handleAnalyze = async (problem: ProblemItem) => {
    if (!problem.solutionCode.trim()) {
      setErrorMsg("Add solution code to this problem before running AI analysis.");
      return;
    }
    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;

    setSelectedProblem(problem);
    setAnalysis(null);
    setAnalyzing(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          title: problem.title,
          language: problem.language || "typescript",
          code: problem.solutionCode,
        }),
      });
      const data = (await res.json()) as ComplexityAnalysis & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "AI analysis failed.");
      }
      if (!controller.signal.aborted) {
        setAnalysis(data);
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setErrorMsg(err instanceof Error ? err.message : "AI analysis failed.");
    } finally {
      if (analyzeAbortRef.current === controller) {
        analyzeAbortRef.current = null;
        setAnalyzing(false);
      }
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white">
              AlgoLog
            </h1>
            <p className="text-xs text-zinc-400">
              SM-2 Spaced-Repetition DSA Tracker &amp; AI Complexity Reviewer
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            {showForm ? "Close Form" : "+ Log Problem"}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {errorMsg && (
          <div
            role="alert"
            className="flex items-center justify-between rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200"
          >
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label="Dismiss error"
              className="ml-4 text-rose-300 hover:text-white"
            >
              ✕
            </button>
          </div>
        )}

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <p className="text-xs text-zinc-400">Due Today</p>
            <p className="mt-1 text-2xl font-semibold text-amber-400">{dueCount}</p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <p className="text-xs text-zinc-400">Total Problems</p>
            <p className="mt-1 text-2xl font-semibold text-white">{problems.length}</p>
          </div>
          <div className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <p className="text-xs text-zinc-400">Completed Reviews</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-400">{totalReviews}</p>
          </div>
        </section>

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-lg border border-zinc-800 bg-zinc-900/60 p-5"
          >
            <h2 className="text-sm font-semibold text-white">Log a Solved Problem</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Problem title (e.g., Two Sum)"
                className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Problem URL (optional)"
                className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value as ProblemItem["platform"])}
                className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="leetcode">LeetCode</option>
                <option value="codeforces">Codeforces</option>
                <option value="gfg">GeeksforGeeks</option>
                <option value="other">Other</option>
              </select>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as ProblemItem["difficulty"])}
                className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
              <input
                value={topicsRaw}
                onChange={(e) => setTopicsRaw(e.target.value)}
                placeholder="Topics (comma-separated, e.g., arrays, hash-map)"
                className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
              <input
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="Language (e.g., typescript, python, cpp)"
                className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
              />
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key insight / approach notes..."
              className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
            />
            <textarea
              rows={5}
              value={solutionCode}
              onChange={(e) => setSolutionCode(e.target.value)}
              placeholder="Paste your solution code (optional, used for AI complexity analysis)..."
              className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-indigo-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {submitting ? "Saving..." : "Save Problem"}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="space-y-3 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTab("due")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    tab === "due"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Due Today ({dueCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("all")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    tab === "all"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  All Problems ({problems.length})
                </button>
              </div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by title or topic..."
                className="rounded-md border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            {loading ? (
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-400">
                Loading problems...
              </div>
            ) : visibleProblems.length === 0 ? (
              <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-8 text-center text-xs text-zinc-400">
                {tab === "due"
                  ? "No problems due right now. Log a new problem or switch to All Problems."
                  : "No matching problems found."}
              </div>
            ) : (
              <div className="space-y-3">
                {visibleProblems.map((p) => (
                  <article
                    key={p._id}
                    className="space-y-3 rounded-lg border border-zinc-800 bg-zinc-900/50 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-white">
                            {p.url ? (
                              <a
                                href={p.url}
                                target="_blank"
                                rel="noreferrer"
                                className="hover:underline"
                              >
                                {p.title}
                              </a>
                            ) : (
                              p.title
                            )}
                          </h3>
                          <span className="rounded border border-zinc-700 px-1.5 py-0.5 text-[10px] uppercase text-zinc-300">
                            {p.difficulty}
                          </span>
                          <span className="text-[10px] uppercase text-zinc-500">
                            {p.platform}
                          </span>
                        </div>
                        {p.topics.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {p.topics.map((t) => (
                              <span
                                key={t}
                                className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-zinc-400">
                          Interval: {p.intervalDays}d · EF {p.easeFactor.toFixed(2)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAnalyze(p)}
                          className="rounded border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/20"
                        >
                          AI Review
                        </button>
                      </div>
                    </div>

                    {p.notes && (
                      <p className="text-xs leading-relaxed text-zinc-300">{p.notes}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="mr-1 text-[11px] text-zinc-400">Rate recall:</span>
                      {QUALITY_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={reviewingId === p._id}
                          onClick={() => handleReview(p._id, opt.value)}
                          className={`rounded border px-2 py-1 text-[11px] transition-colors disabled:opacity-50 ${opt.tone}`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <aside className="rounded-lg border border-zinc-800 bg-zinc-900/50 p-4">
            <h2 className="text-sm font-semibold text-white">AI Complexity Review</h2>
            {!selectedProblem ? (
              <p className="mt-2 text-xs text-zinc-400">
                Select &ldquo;AI Review&rdquo; on any problem with solution code to analyze
                time/space complexity, edge cases, and improvements.
              </p>
            ) : analyzing ? (
              <p className="mt-3 text-xs text-indigo-300">
                Analyzing {selectedProblem.title}...
              </p>
            ) : analysis ? (
              <div className="mt-3 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded border border-zinc-800 bg-zinc-950 p-2.5">
                    <p className="text-[10px] uppercase text-zinc-500">Time</p>
                    <p className="mt-0.5 font-mono font-semibold text-emerald-400">
                      {analysis.timeComplexity}
                    </p>
                  </div>
                  <div className="rounded border border-zinc-800 bg-zinc-950 p-2.5">
                    <p className="text-[10px] uppercase text-zinc-500">Space</p>
                    <p className="mt-0.5 font-mono font-semibold text-sky-400">
                      {analysis.spaceComplexity}
                    </p>
                  </div>
                </div>
                <p className="leading-relaxed text-zinc-300">{analysis.summary}</p>
                {analysis.edgeCases.length > 0 && (
                  <div>
                    <p className="font-medium text-zinc-200">Edge Cases</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-zinc-400">
                      {analysis.edgeCases.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {analysis.improvements.length > 0 && (
                  <div>
                    <p className="font-medium text-zinc-200">Improvements</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-zinc-400">
                      {analysis.improvements.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-[10px] text-zinc-500">Model: {analysis.model}</p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-zinc-400">
                No analysis available for {selectedProblem.title}.
              </p>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
