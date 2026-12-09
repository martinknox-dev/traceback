# TraceBack — AI-Powered Campus Lost & Found Detective

TraceBack is a production-grade Campus & Event Lost & Found platform that connects lost-item reports with found-item submissions using multimodal Gemini intelligence, spatiotemporal matching, anti-fraud ownership verification, real-time alerts, and QR-verified recovery handoff.

---

## Problem Statement Alignment
Traditional campus lost-and-found boards rely on manual text logs and publicly post item photos that make false ownership claims trivial. TraceBack solves both bottlenecks:
1. **Zero-Friction Multimodal Intake:** Extracts structured attributes in a single Gemini call while isolating private distinguishing details (`hiddenAttributes`) strictly on the server.
2. **Spatiotemporal Detective Matching:** Combines visual/semantic similarity (`50%`), Haversine campus-zone proximity (`25%`), and chronological plausibility (`25%`).
3. **Anti-Fraud Ownership Gate:** Generates 2–3 non-leading challenge questions from protected server clues and scores claimant answers before issuing a one-time Recovery Handoff Pass + SVG QR code.

---

## Multi-Agent Architecture

```mermaid
flowchart LR
  User["Reporter / Claimant UI"] --> API["Thin Next.js Route Handlers"]
  API --> Orch["Orchestrator (src/server/agents/orchestrator.ts)"]
  Orch --> A1["1. IntakeVisionAgent (@google/genai)"]
  A1 -->|Public DTO + Server Hidden Clues| Repo["DataRepository (Firestore / Memory)"]
  Orch --> A2["2. MatchingDetectiveAgent"]
  A2 -->|Visual 50% + Haversine 25% + Time 25%| Repo
  Orch --> A3["3. VerificationAgent"]
  A3 -->|Non-leading Q&A + <user_input> Guard| Repo
  Orch --> A4["4. RecoveryCoordinatorAgent"]
  A4 -->|Notifications + Hashed One-Time Pass| Repo
```

---

## Google Services Integration
- **Google Gemini (`@google/genai`):** Multimodal image + text attribute extraction, match rationale generation, and calibrated ownership evaluation (`GEMINI_MODEL=gemini-2.5-flash`) with per-request timeouts, transient 429/503 retries, and runtime health tracking. Automatically degrades to a deterministic fallback engine when `GEMINI_API_KEY` is absent or unavailable so local tests and demos never fail.
- **Google Cloud Firestore (`@google-cloud/firestore`):** Clean `DataRepository` abstraction (`FirestoreRepository` with `ignoreUndefinedProperties: true` and transactional match transitions when `FIRESTORE_PROJECT_ID` is configured, pre-seeded `MemoryRepository` fallback otherwise). Client-side adaptive WebP/JPEG compression keeps persisted item photos `<= 550 KB` binary for Firestore's 1 MiB document limit.
- **Google Cloud Run & Cloud Logging:** Stateless `output: 'standalone'` container listening on `0.0.0.0:${PORT:-8080}`, `/api/health` readiness endpoint (pinging Firestore when configured), and structured JSON logs (`severity`, `message`, `component`, `timestamp`). Secret Manager (`--set-secrets=GEMINI_API_KEY=gemini-api-key:latest`) is wired in `cloudbuild.yaml` and `deploy-cloudrun.ps1`.

---

## Local Setup & Testing

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Run verification gates (all tests run 100% offline with zero external network calls):

```bash
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
```

---

### Judge Walkthrough (Seeded Flagship Demo Case)
To test the end-to-end anti-fraud verification and one-time QR handoff flow without inspecting server data:
1. Click **Run Guided Demo** on the Overview screen (or open `CASE-01` — *Matte Black Wireless Earbuds Case* in **Recovery Desk**).
2. Click **Start Ownership Check** and provide the owner's private distinguishing clues:
   - *Red dot sticker inside the top lid*
   - *Diagonal scratch/scuff near the USB-C port*
   - *Medium-blue silicone tip on the right earbud*
3. Once verified (`>= 75%`), copy/save the **one-time handoff code** (`TB-XXXX-XX`) displayed on the Recovery Pass, schedule a campus pickup desk/window, and enter the code in **Claimant Handoff Code** to close the case.

---

## Deploying Credit-Card-Free on Vercel + Firebase Spark Firestore

Vercel Hobby and Firebase Spark Cloud Firestore require zero credit card or billing account:

1. Push `main` to GitHub: `git push origin main`
2. In Firebase Console (`traceback-promptwar`), ensure **Cloud Firestore** is created in **Native mode** (Spark free tier: 1 GiB storage, 50K reads/day, 20K writes/day).
3. In **Project Settings → Service Accounts**, click **Generate new private key** to download the service-account JSON.
4. Import the repository at [vercel.com/new](https://vercel.com/new) and add these **Environment Variables**:
   - `GEMINI_API_KEY` — your Google AI Studio Gemini API key
   - `GEMINI_MODEL` — `gemini-2.5-flash`
   - `FIRESTORE_PROJECT_ID` — `traceback-promptwar`
   - `GOOGLE_SERVICE_ACCOUNT_JSON` — the raw (or base64-encoded) service-account JSON
5. Deploy. All `/api/*` routes will use Gemini Live and persist across serverless invocations in Cloud Firestore.

---

## Deploying to Google Cloud Run (Optional, Billing Required)

Using PowerShell (`deploy-cloudrun.ps1`):

```powershell
./deploy-cloudrun.ps1 -ProjectId "your-gcp-project-id" -Region "us-central1" -GeminiApiKey "your-gemini-key"
```

Or via Cloud Build (`cloudbuild.yaml`):

```bash
gcloud builds submit --config cloudbuild.yaml
```

### Firebase Hosting Proxy (`traceback-promptwar`)
This repository is linked in `.firebaserc` to Firebase project **`traceback-promptwar`** (`https://traceback-promptwar.web.app`). Classic Firebase Hosting cannot execute Next.js server API routes on its own (and Firebase App Hosting requires Blaze billing), so `firebase.json` rewrites `/**` to the `traceback` Cloud Run service in `us-central1`. After deploying Cloud Run, optionally publish the Hosting rewrite with:

```bash
npx -y firebase-tools@latest deploy --only hosting
```
