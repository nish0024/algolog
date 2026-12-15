# AlgoLog

A full-stack **SM-2 spaced-repetition DSA tracker** with **Google Gemini AI complexity & edge-case analysis**, built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **MongoDB/Mongoose**, **Zod**, and **Vitest**.

---

## Features

- **SM-2 Spaced-Repetition Scheduler**: Schedules problem reviews (`1d` → `6d` → `round(interval * easeFactor)`), resets on recall quality `< 3`, and enforces a `1.3` minimum ease factor.
- **Problem Log & Due Queue**: Track problems across LeetCode, Codeforces, GeeksforGeeks, or custom sources with difficulty, topics, notes, and solution code (`GET/POST /api/problems`, `POST /api/problems/[id]/review`).
- **AI Complexity & Edge-Case Review**: Analyzes submitted solution code via `POST /api/analyze` using `@google/genai` structured JSON output (`timeComplexity`, `spaceComplexity`, `summary`, `edgeCases`, `improvements`).
- **Automated Verification**: Vitest unit tests for the SM-2 engine, Zod schemas, and Gemini error/config helpers, plus GitHub Actions CI (`lint`, `typecheck`, `test`, `build`).

---

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling**: Tailwind CSS v4
- **Database & Validation**: MongoDB, Mongoose, Zod
- **AI**: Google Gemini API (`@google/genai`)
- **Testing & CI**: Vitest, ESLint, GitHub Actions

---

## Setup & Running Locally

### Prerequisites
- Node.js (v20+) and npm
- MongoDB running locally or a MongoDB Atlas URI
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Set:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/algolog
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```

### 3. Run & Verify

```bash
npm run dev       # http://localhost:3000
npm test          # Vitest unit tests
npm run lint      # ESLint
npm run typecheck # next typegen + tsc --noEmit
npm run build     # Production build
```

---

## License

This project is licensed under the [MIT License](./LICENSE).
