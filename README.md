# HypeMeter

**Score the hype, show the evidence.**

HypeMeter is an AI-assisted research prototype for assessing corporate claims.
Paste a public claim — an IR statement, an earnings line, or a press-release
quote — and the agent compares it with publicly observable web evidence.
When live mode is configured, evidence is retrieved through **Bright Data**;
the app then computes a **Hype Score (0–100)** and links the result to its
sources.

**Important:** the checked-in `.env.example` defaults to
`USE_MOCK_EVIDENCE=true`. In that mode the evidence connector returns mock
records, not live search results. See [Evidence modes](#evidence-modes) before
presenting a run as a live-source demonstration.

> Built solo in five days for the **Web Data UNLOCKED Hackathon**
> (Bright Data × NativelyAI × lablab.ai) — Track 2: Finance & Market Intelligence.

---

## Why

Every week, companies announce bold claims — hiring sprees, partnerships,
explosive user growth. For investors and journalists, verifying a single claim
against reality can take hours or days of manual digging. There is no fast way
to separate substance from hype.

HypeMeter turns an analyst's week of digging into a 30-second triage — and never
returns a black-box number. Every result shows its sources and its scoring
method.

## How it works

```
Claim ─▶ Gemini agent ──(Function Calling)──▶ Bright Data SERP API
                │                                   │
                │   LinkedIn Jobs · Glassdoor · Reddit · News
                ▼                                   │
        cross-reference  ◀──────────────────────────┘
                │
                ▼
        Hype Score (0–100) + linked evidence
```

1. A **Gemini 2.5 Flash** agent reads the claim and, via Function Calling,
   autonomously decides what to look up.
2. It queries multiple live sources through the **Bright Data SERP API**
   (LinkedIn Jobs, Glassdoor, Reddit, news), enforcing source diversity.
3. It cross-references the gathered numbers against the claim and computes a
   transparent Hype Score with a visible formula.

**Illustrative output.** A sample Tesla hiring-claim analysis demonstrates how
the UI contrasts a claim with the evidence items returned by the configured
provider. Treat saved examples as demonstration data, not as current hiring
counts or a verified finding about a company; results change with the query,
source coverage and retrieval time.

## Tech stack

| Layer        | Tool                                              |
| ------------ | ------------------------------------------------- |
| Web data     | **Bright Data SERP API** — the evidence engine    |
| AI agent     | Google **Gemini 2.5 Flash** (Function Calling)    |
| Frontend     | Next.js (App Router) · React · TypeScript         |
| Styling      | Tailwind CSS · Framer Motion                      |
| Database     | Neon (serverless PostgreSQL)                       |
| Deployment   | Vercel                                            |

## Getting started

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | When it is needed |
| --- | --- |
| `GEMINI_API_KEY` | Required for Gemini claim analysis in both modes |
| `DATABASE_URL` | Required to persist and load analysis records in Neon |
| `USE_MOCK_EVIDENCE` | Set to `true` for local mock evidence; the checked-in example defaults to `true` |
| `BRIGHT_DATA_API_TOKEN` | Required only for live evidence retrieval |
| `BRIGHT_DATA_SERP_ZONE` | Required only for live evidence retrieval |


## Evidence modes

### Mock mode (default for local setup)

`USE_MOCK_EVIDENCE=true` makes `lib/brightdata.ts` return mock evidence
without contacting Bright Data. The connector also falls back to mock evidence
when the Bright Data token is absent. This mode is useful for demonstrating the
claim-analysis flow without consuming scraping credits, but its evidence must
not be described as live or independently verified.

### Live evidence mode

Set `USE_MOCK_EVIDENCE=false` and provide both
`BRIGHT_DATA_API_TOKEN` and `BRIGHT_DATA_SERP_ZONE`. Requests then reach the
Bright Data SERP API and may incur provider usage charges. Confirm that the
zone is enabled and authorized before a live demo.

### Demo availability

This repository does not currently document a public hosted demo URL. The
reproducible review path is the local mock mode; a live-source demo requires
valid external credentials and should be labeled accordingly.

## Automated checks

GitHub Actions runs `npm ci`, `npm run lint` and `npm run build` for pushes
and pull requests. The build job uses mock mode and placeholder build-time
values; it does not validate real Gemini, Neon or Bright Data credentials.

## Project structure

```
app/
  page.tsx                # claim input
  result/[id]/page.tsx    # Hype Score result
  api/
    analyze/route.ts      # main agent endpoint
    evidence/route.ts     # Bright Data evidence module
lib/
  brightdata.ts           # Bright Data SERP client
  gemini.ts               # Gemini client + function definitions
  db.ts                   # Neon database client
components/               # UI
scripts/                  # demo seeding & utilities
```

## Disclaimer

> HypeMeter is a research tool. Results reflect a gap between public claims and
> publicly observable evidence. They are not financial advice and do not allege
> wrongdoing by any company.
