# AGENTS.md — Universal Engineering & Competition Standards
> Authoritative, tool-agnostic rulebook for **TraceBack** (AI-Powered Lost & Found Detective).
> Every rule here optimizes for production reliability, strict DRY, server-side security, WCAG AA accessibility, Cloud Run readiness, and the 7 automated evaluation criteria (Code Quality, Security, Efficiency, Testing, Accessibility, Alignment, Google Services).

---

## 1. Tech Stack & Feature-First Architecture
- **Framework:** Next.js 15 (App Router) with TypeScript in `strict` mode (`noUncheckedIndexedAccess: true`), configured with `output: 'standalone'` for minimal Google Cloud Run container builds.
- **Styling & UI:** Tailwind CSS, `cn` (`src/lib/utils.ts`), shadcn/ui primitives, `lucide-react` icons, and `sonner` for global toasts. Sleek dark-mode, subtle glassmorphic UI with strict WCAG AA contrast compliance.
- **Google Services Stack:**
  - **Google Gemini (`@google/genai`):** Multimodal image analysis, structured JSON extraction, semantic matching, and autonomous ownership verification using `process.env.GEMINI_MODEL || 'gemini-2.5-flash'`.
  - **Google Cloud Firestore (`@google-cloud/firestore`):** Production persistence via a clean Repository interface (`src/server/repositories/`), with an automatic, pre-seeded in-memory repository fallback when GCP credentials are absent (ensuring zero-crash local dev, offline tests, and instant Cloud Run demo readiness).
  - **Google Cloud Run & Cloud Logging:** Stateless container listening on `process.env.PORT || 8080`, `/api/health` readiness endpoint, and structured JSON logging (`severity`, `message`, `component`, `timestamp`).
- **Directory Structure (Feature-First):**
  - `src/features/<domain>/` (`items`, `matching`, `verification`, `recovery`, `notifications`) containing `types.ts`, `schemas.ts`, `hooks/`, and `components/`.
  - `src/server/agents/` for isolated, composable AI agents (`intakeVisionAgent.ts`, `matchingDetectiveAgent.ts`, `verificationAgent.ts`, `recoveryCoordinatorAgent.ts`, `orchestrator.ts`).
  - `src/server/repositories/` for storage interfaces and adapters (`itemRepository.ts`, `firestoreAdapter.ts`, `memoryAdapter.ts`).
  - `src/server/services/` for shared backend services (`geminiClient.ts`, `matchingEngine.ts`, `logger.ts`, `rateLimiter.ts`, `imageValidator.ts`).
  - `src/components/shared/` for cross-domain reusable UI primitives.
  - `src/app/api/` for thin Route Handlers that delegate validation, business logic, and persistence to `src/server/*`.
- We will only use free of cost tools.
- Don't make it look like AI Slop, it should be like how a real, experienced developer will make. 

---

## 2. Strict DRY Policy — Check Before Creating
- **Single Source of Truth for Validation:** Define all request, response, and LLM structured-output schemas once with Zod in `src/features/*/schemas.ts` and derive TypeScript types via `z.infer<typeof ...>`. Never duplicate interfaces manually.
- **Toasts:** ALWAYS use `toast.success()` / `toast.error()` / `toast.info()` from `sonner`. NEVER build custom toast DOM or notification banners.
- **Confirmations:** ALWAYS reuse `ConfirmActionDialog` (`@/components/shared/ConfirmActionDialog`). NEVER call `window.confirm()` or create one-off confirmation modals.
- **Shared Domain Primitives:** ALWAYS check and reuse `src/components/shared/*` (`PageHeader`, `EmptyState`, `StatusBadge`, `ConfidenceMeter`, `FormErrorAlert`, `AgentTraceTimeline`, `CampusZoneBadge`) before writing new cards, badges, or banners.
- **UI Controls:** NEVER hand-code dialogs, dropdowns, tabs, raw `<select>` elements, or custom checkboxes—use shadcn/ui primitives (`Dialog`, `Select`, `Tabs`, `Badge`, `Button`, `Input`, `Textarea`).
- **Date & Time Utilities:** ALWAYS import from `@/lib/dateUtils` (`formatRelativeTime`, `formatDateTime`, `toLocalDateTimeInput`, `hoursBetween`). NEVER use `.toISOString().split('T')[0]` for local date inputs (causes off-by-one-day bugs in UTC+5:30).
- **Shared Utilities:** ALWAYS import `cn`, `safeExternalUrl`, `getErrorMessage`, `clampScore`, `haversineMeters`, and `generateHandoffCode` from `@/lib/utils`.
- **Thin Components & Route Handlers:** Keep React components focused on presentation and state hooks; keep Route Handlers under ~60 lines by delegating to `src/server/agents/` and `src/server/services/`.

---

## 3. Security, Privacy & Anti-Fraud Standards
- **Zero Hardcoded Secrets:** NEVER commit API keys, service account JSONs, or `.env` files. Read `GEMINI_API_KEY`, `FIRESTORE_PROJECT_ID`, and `GOOGLE_CLOUD_PROJECT` strictly on the server—NEVER prefix secrets with `NEXT_PUBLIC_`. Provide a complete `.env.example`.
- **Anti-Fraud Hidden Clues Isolation (CRITICAL):**
  - Found-item private distinguishing details (extracted by the Vision Agent or noted by the finder, e.g. sticker under lid, scratch location, serial suffix, cardholder name) MUST live in `hiddenAttributes` on the server record.
  - Public read endpoints (`GET /api/items`, `GET /api/matches`) MUST pass every record through `toPublicItemDTO()` (`src/server/services/dtoMappers.ts`), stripping `hiddenAttributes`, finder contact info, and raw verification answers so claimants cannot inspect Network/DevTools payloads to cheat ownership checks.
- **Input & Upload Hardening:**
  - Validate every API request body, query param, and path param with Zod before touching storage or Gemini.
  - Validate uploaded images server-side for MIME type (`image/jpeg`, `image/png`, `image/webp`), max size (`<= 4 MB`), and actual binary **magic bytes** (`src/server/services/imageValidator.ts`) before processing.
- **Prompt-Injection & LLM Output Safety:**
  - Wrap all untrusted user text (descriptions, claimant answers) inside explicit `<user_input>` delimiters in Gemini prompts with system instructions to treat them strictly as untrusted data.
  - Enforce structured JSON schemas on Gemini responses and validate every LLM output through Zod before persisting or returning it.
- **Web Security:**
  - Configure HTTP security headers in `next.config.ts` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).
  - Sanitize any external links via `safeExternalUrl()` to block `javascript:` / `data:` XSS. NEVER use `dangerouslySetInnerHTML`.
  - Apply in-memory sliding-window rate limiting (`src/server/services/rateLimiter.ts`) on AI-invoking and mutating endpoints (`POST /api/items`, `POST /api/verification/*`).
  - Enforce immutable state transitions on recovery lifecycles (`OPEN` → `MATCHED` → `VERIFYING` → `VERIFIED` → `HANDOFF_SCHEDULED` → `RECOVERED`)—reject invalid transitions with `409 Conflict`.

---

## 4. Multi-Agent Coordination & Efficiency
- **Explicit 4-Agent Pipeline (`src/server/agents/`):**
  1. `IntakeVisionAgent`: Analyzes uploaded image + text in a **single consolidated Gemini multimodal call** (never multiple sequential calls per field) to output structured category, colors, brand, public summary, semantic tags, and server-only `hiddenAttributes`.
  2. `MatchingDetectiveAgent`: Scores candidate lost↔found pairs using deterministic multi-signal fusion (Visual/Semantic Attribute Overlap + Spatiotemporal Proximity using campus coordinates and chronological plausibility `foundAt >= lostAt - tolerance`) augmented by Gemini reasoning for top candidates.
  3. `VerificationAgent`: Generates 2–3 targeted, non-leading ownership questions exclusively from server-side `hiddenAttributes` and found-item context, then evaluates claimant responses to emit a calibrated `verdict` (`VERIFIED` | `NEEDS_REVIEW` | `REJECTED`), `confidence` (0–100), and rationale without leaking hidden answers.
  4. `RecoveryCoordinatorAgent`: Dispatches notifications, transitions match/item states, generates a cryptographic-random one-time Recovery Handoff Code + SVG QR pass, and coordinates pickup scheduling and closure.
- **Observable Execution Trace:** Every agent step records `{ agentName, action, status, durationMs, summary, timestamp }` into the match/item's `agentTrace` so users and evaluators can inspect the coordinated workflow transparently.
- **Graceful Degradation:** When `GEMINI_API_KEY` is configured, execute live `@google/genai` calls. If the key is absent (e.g. offline test or unconfigured local preview), fall back cleanly to deterministic rule-based extraction/evaluation and surface a clear status badge (`AI Engine: Gemini Live` vs `AI Engine: Deterministic Fallback`).
- **Performance & Bundle Discipline:**
  - Resize/compress uploaded images client-side (`max 1024px`, WebP/JPEG) before upload to minimize payload size and Gemini token cost.
  - Debounce search/filter inputs (`250ms`). Never mutate React state directly.
  - Keep dependencies lean—no bloated charting/UI libraries when clean native SVG or Tailwind primitives suffice.

---

## 5. Accessibility (WCAG 2.1 AA) — Non-Negotiable
- **Landmarks & Navigation:** Include a keyboard-accessible "Skip to main content" link, semantic `<header>`, `<nav aria-label="...">`, `<main id="main-content">`, and `<footer>`, plus strict heading hierarchy (`h1` → `h2` → `h3`).
- **ARIA & Screen Readers:**
  - Use `aria-live="polite"` regions for real-time agent pipeline updates, match discoveries, and verification verdicts.
  - Associate every form input with a visible `<label htmlFor>`, `aria-invalid`, and `aria-describedby` linking to inline Zod error messages.
  - Provide descriptive `alt` text for all item images and `aria-hidden="true"` on decorative icons.
- **Keyboard & Focus:** Every interactive element (tabs, campus zone pins, match cards, verification dialogs) MUST be operable via keyboard with clear `:focus-visible` outlines.
- **Contrast & Motion:** Maintain ≥ 4.5:1 contrast for body text and ≥ 3:1 for large text/UI controls across dark surfaces (avoid low-contrast `text-zinc-500` on dark cards—use `text-slate-300` / `text-slate-200`). Respect `prefers-reduced-motion`.

---

## 6. Testing & Verification Standards
- **Test Stack:** Vitest + `@testing-library/react` + `@testing-library/jest-dom` + `jsdom`.
- **Mandatory Coverage Areas:**
  1. **Matching Engine Unit Tests:** Spatiotemporal scoring, chronological edge cases, category/attribute weighting, tie-breaking.
  2. **Security & Anti-Fraud Tests:** `toPublicItemDTO()` never leaks `hiddenAttributes` or finder contact details; `imageValidator` rejects invalid MIME/magic bytes/oversized payloads; `safeExternalUrl` blocks `javascript:` URLs; invalid state transitions return `409`.
  3. **Agent Workflow Tests:** All 4 agents + orchestrator tested end-to-end with mocked Gemini client (zero network calls required in tests).
  4. **API Route Integration Tests:** `POST /api/items`, `GET /api/matches`, `POST /api/verification/start`, `POST /api/verification/submit`, `POST /api/recovery/complete`, `GET /api/health`.
  5. **UI & Accessibility Tests:** Verify landmarks, labels, ARIA live regions, keyboard controls, and zero missing `alt` attributes on core views.
- **Offline Determinism:** `pnpm test` MUST pass 100% cleanly without requiring `GEMINI_API_KEY` or live Firestore access.

---

## 7. Git Hygiene, Repo Size & Windows Terminal Directives
- **Single Branch Only (Hard Rule):** Work strictly on `main`. NEVER create or leave additional branches.
- **Repo Size Cap (< 10 MB Hard Rule):** Keep total repository size well under 2 MB. `.gitignore` MUST exclude `node_modules/`, `.next/`, `coverage/`, `.env*` (except `.env.example`), `*.log`, build artifacts, binaries, and editor/agent directories (`.cursor/`, `.opencode/`, `.agents/`, `.vscode/`). Use lightweight inline SVG / data-URI illustrations for seeded demo items—never commit heavy PNG/JPG/video assets.
- **Atomic Commits, No Auto-Push:** Make clean, conventional commits (`feat:`, `fix:`, `test:`, `chore:`) grouped logically on `main`. NEVER run `git push` automatically.
- **Windows Terminal Execution:** Run all installs, builds, lints, typechecks, and tests (`pnpm install`, `pnpm add`, `pnpm run build`, `pnpm run lint`, `pnpm test`, `npx tsc --noEmit`) with **`BypassSandbox: true`** to avoid Windows `.next/cache` and `tsconfig.tsbuildinfo` sandbox locks.