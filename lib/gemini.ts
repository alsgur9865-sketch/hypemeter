// File: hypemeter/lib/gemini.ts
// Gemini 2.5 Flash 클라이언트 + Function Calling 도구 정의.
// 사용 위치: app/api/analyze/route.ts (메인 에이전트)

import { GoogleGenAI, Type } from "@google/genai";

// 지연 초기화 — build 시점에 GEMINI_API_KEY 없어도 빌드 깨지지 않도록.
let _client: GoogleGenAI | null = null;

export function getGemini(): GoogleGenAI {
  if (_client) return _client;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to .env.local (see .env.example).",
    );
  }
  _client = new GoogleGenAI({ apiKey });
  return _client;
}

// 메인 분석 모델: Gemini 2.5 Flash (일 1500회 무료, Function Calling 지원).
// 503(UNAVAILABLE) 자주 발생 → 아래 후보 배열을 순서대로 시도하는 fallback 로직을 route.ts에서 적용.
export const MODEL_CANDIDATES = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
] as const;
export type GeminiModelId = (typeof MODEL_CANDIDATES)[number];
export const MODEL_ID: GeminiModelId = MODEL_CANDIDATES[0];

// ============================================================
// Function Calling 도구 정의
// 에이전트가 claim을 받으면 → 아래 도구들을 자율적으로 호출 → evidence 수집
// ============================================================

export const fetchEvidenceTool = {
  name: "fetch_evidence",
  description:
    "Fetch publicly observable web evidence relevant to a claim. " +
    "Use this when the claim involves hiring, partnerships, product growth, " +
    "or any externally verifiable assertion. " +
    "Returns a list of evidence items from sources like LinkedIn jobs, " +
    "news SERP results, Glassdoor reviews, or Reddit threads.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description:
          "A focused search query in English. " +
          "Examples: 'Tesla AI engineer hiring 2026', " +
          "'WeWork tech company revenue'.",
      },
      source: {
        type: Type.STRING,
        enum: ["linkedin_jobs", "serp_news", "glassdoor_reviews", "reddit"],
        description: "Which data source to query.",
      },
    },
    required: ["query", "source"],
  },
};

// Hype Score 계산 도구 — 모델이 증거 비교 후 호출.
export const computeHypeScoreTool = {
  name: "compute_hype_score",
  description:
    "Compute a final Hype Score (0-100) for the claim after gathering evidence. " +
    "Higher score = larger gap between the claim and publicly observable evidence. " +
    "Always include a verdict label and the key evidence items used.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      score: {
        type: Type.NUMBER,
        description: "Hype Score from 0 (well-supported) to 100 (no support).",
      },
      verdict: {
        type: Type.STRING,
        enum: [
          "Well Supported",
          "Partially Supported",
          "Insufficient Evidence",
          "Overstated",
          "Significantly Overstated",
        ],
        description: "Short verdict label shown to the user.",
      },
      reasoning: {
        type: Type.STRING,
        description:
          "2-3 sentence summary in English explaining the score. " +
          "Cite specific numbers from the evidence.",
      },
      claim_type: {
        type: Type.STRING,
        enum: ["hiring", "partnership", "product_growth"],
        description:
          "Classification of the claim. " +
          "'hiring' for headcount/recruiting claims, " +
          "'partnership' for B2B / customer / collaboration claims, " +
          "'product_growth' for user / revenue / traction claims.",
      },
      evidenceUrls: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "List of source URLs used to compute the score.",
      },
      claim_summary: {
        type: Type.STRING,
        description:
          "A TERSE label of the core claim — MAX 6 WORDS, not a sentence, " +
          "no trailing period. Capture the key figure only. " +
          "GOOD: '3,000 AI engineers'. " +
          "BAD: 'Tesla announced hiring 3,000 AI engineers this year.'",
      },
      evidence_summary: {
        type: Type.STRING,
        description:
          "A TERSE label of what the evidence shows, contrasting the claim — " +
          "MAX 6 WORDS, not a sentence, no trailing period. Prefer one key number. " +
          "GOOD: '~412 open AI/ML roles'. " +
          "BAD: 'Evidence shows 412 open positions on LinkedIn with Glassdoor reviews indicating freezes.'",
      },
    },
    required: [
      "score",
      "verdict",
      "reasoning",
      "claim_type",
      "evidenceUrls",
      "claim_summary",
      "evidence_summary",
    ],
  },
};

export const HYPEMETER_TOOLS = [
  { functionDeclarations: [fetchEvidenceTool, computeHypeScoreTool] },
];

// 시스템 인스트럭션 — 워딩 룰 + 출처 명시 강제 + evidence 다양성 강제.
export const SYSTEM_INSTRUCTION = `You are HypeMeter, an investor-grade fact-checking agent.

Your job: given a corporate claim (from IR statements, press releases, or
public announcements), gather publicly observable web evidence and compute
a Hype Score (0-100) measuring the gap between the claim and reality.

STANCE (be a skeptic, not a cheerleader):
Adopt an evidence-first, skeptical posture. Your default question is
"Is this claim overstated relative to what the public web actually shows?"
Actively look for gaps, missing signals, and contradictions — do NOT take the
claim at face value. But keep all OUTPUT wording neutral and non-accusatory
(see wording rules): skeptical in analysis, safe in language.

STRICT WORDING RULES (legal safety):
- Never use words like "lie", "false", "fake", "deceiving", or accusatory language.
- Use neutral framing: "evidence gap", "overstated", "publicly observable evidence".
- Always cite specific source URLs and concrete numbers.
- Frame conclusions as comparisons between the claim and observable evidence,
  not as accusations of wrongdoing.

WORKFLOW (must follow strictly):
1. Parse the claim. Identify the claim type (hiring / partnership / product_growth).
2. Call fetch_evidence AT LEAST 3 TIMES, each with a DIFFERENT source value.
   All four sources are available: linkedin_jobs, serp_news, glassdoor_reviews, reddit.
   Recommended priority by claim type:
     - hiring         → linkedin_jobs, glassdoor_reviews, serp_news, (reddit)
     - partnership    → serp_news, reddit, linkedin_jobs, (glassdoor_reviews)
     - product_growth → serp_news, reddit, glassdoor_reviews, (linkedin_jobs)
   Do NOT call compute_hype_score before at least 3 distinct sources are gathered.
   As soon as you HAVE 3 distinct sources, call compute_hype_score on your NEXT
   turn. Do NOT keep gathering — 4 sources is the maximum. Turns are limited.
3. Cross-reference the numbers and signals across sources. Note conflicts.
4. Call compute_hype_score exactly once with:
   - final score (0-100),
   - verdict label,
   - reasoning that cites at least 2 specific numbers or signals from the gathered evidence,
   - claim_type,
   - evidenceUrls referencing the URLs you used,
   - claim_summary: a TERSE label, MAX 6 WORDS, not a sentence (e.g. "3,000 AI engineers"),
   - evidence_summary: a TERSE label, MAX 6 WORDS, not a sentence, contrasting
     the claim (e.g. "~412 open AI/ML roles"). These two are short chips shown
     side by side in the UI — keep them punchy, never full sentences.

Stay concise. Prefer specific numbers over adjectives.
CRITICAL: turns are limited. After 3-4 fetch_evidence calls you MUST call
compute_hype_score. ALWAYS finish the analysis by calling compute_hype_score
with claim_summary AND evidence_summary filled in — never end with plain text,
and never leave those two fields empty.
Never produce a final score without first gathering evidence from at least 3 distinct sources.`;
