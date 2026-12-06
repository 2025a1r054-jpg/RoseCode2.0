# Rosécode — Cosmetic Ingredient Intelligence Platform

Rosécode is a **Next.js (App Router) + TypeScript** cosmetic formulation intelligence platform combining a **deterministic ingredient rule engine** with a **server-side Gemini Vision label scanner** and curated **Indian-market INR product catalog**.

## Key Architecture & Principles

- **Educational Ingredient Intelligence Only:** Rosécode never diagnoses medical or dermatological conditions, never prescribes treatments, never claims universal product safety, never infers ingredient percentages solely from INCI order, and never marks unlisted ingredients as harmful.
- **Deterministic Analysis Engine (`src/lib/analyzer.ts`):** All INCI normalization (British/American spelling variants, parenthetical synonyms, composite blends), profile compatibility verdicts (`Good match`, `Mixed match`, `Needs review`), and two-product comparisons are computed purely in TypeScript. AI never overrides compatibility verdicts.
- **Server-Side Gemini Vision OCR (`src/app/api/scan-label/route.ts`):** Uses `@google/genai` with `process.env.GEMINI_API_KEY` and defaults `GEMINI_MODEL` to `"gemini-4-hydrogen"`. Returns strict JSON separating `ingredients`, `uncertain_items`, `unreadable_segments`, and `warnings` so blurry tokens are never guessed.
- **Human-in-the-Loop Verification:** Extracted INCI lists pass through an editable verification workflow in `/scanner` before handoff to Skin Studio (`/skin`) or Hair Studio (`/hair`).
- **Vercel Serverless Safe:** Uses static curated JSON datasets (`src/data/ingredients.json` with 225 ingredients, `src/data/products.json` with 53 INR retail products) plus browser `localStorage` for active user profiles—zero local SQLite writes.

## Seven Platform Modules

1. **Home Dashboard (`/`)** — Overview, curated dataset counts, active Skin/Hair profile status, and quick links.
2. **Skin Intelligence Studio (`/skin`)** — Skin baseline, concerns, avoidance preferences, known sensitivities, deterministic verdict, and cited evidence breakdown.
3. **Hair Intelligence Studio (`/hair`)** — Curl pattern, scalp baseline, fiber traits, and conditioning/surfactant/scalp evaluation.
4. **Smart AI Label Scanner (`/scanner`)** — In-browser canvas image normalization, content-hash caching, Gemini Vision extraction, and editable verification before studio analysis.
5. **Product Assistant (`/assistant`)** — Strict INR budget and profile filtering strictly against verified local catalog items (never invents products, prices, or URLs).
6. **Compare Products (`/compare`)** — Side-by-side comparison showing shared compounds, unique ingredients, function overlap, and profile cautions without declaring a universal winner.
7. **Ingredient Library (`/library`)** — Instant search across all 225 ingredients with aliases, skin/hair notes, limitations, and CIR/PubMed source links.

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` (see `.env.local.example`):
   ```env
   GEMINI_API_KEY=your_actual_gemini_api_key
   GEMINI_MODEL=gemini-4-hydrogen
   ```
   > **Note:** Never commit `.env.local`. When `GEMINI_API_KEY` is omitted, manual INCI entry, Skin/Hair Studios, Product Assistant, Compare Products, and Ingredient Library remain 100% functional, while `/scanner` returns a graceful configuration notice.

3. Run automated deterministic engine tests:
   ```bash
   npm test
   ```

4. Run development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. Production verification:
   ```bash
   npm run lint
   npm run typecheck
   npm run build
   ```

## Deploying to Vercel

1. Connect the repository in Vercel (Framework Preset: **Next.js**).
2. Add Environment Variables in **Project Settings → Environment Variables**:
   - `GEMINI_API_KEY` = your Google Gemini API key
   - `GEMINI_MODEL` = `gemini-4-hydrogen` (optional override)
3. Deploy — Next.js App Router handles SSR/static pages and the `/api/scan-label` Node serverless route automatically without database provisioning.
