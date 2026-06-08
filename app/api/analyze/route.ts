// File: hypemeter/app/api/analyze/route.ts
// 메인 에이전트 엔드포인트.
// POST /api/analyze { claim: string } → { id }
//
// 흐름:
// 1. claim 검증 (zod)
// 2. Gemini 2.5 Flash Function Calling multi-turn 루프
//    - 모델이 fetch_evidence 호출 → lib/brightdata.ts 위임 (mock or 실호출)
//    - 모델이 compute_hype_score 호출 → 최종 결과
// 3. Neon Postgres analyses 테이블에 INSERT
// 4. { id } 반환 → 프론트가 /result/[id] 로 이동

import { NextResponse } from "next/server";
import { z } from "zod";
import { FunctionCallingConfigMode } from "@google/genai";
import type {
  Content,
  FunctionCall,
  GenerateContentResponse,
  Part,
} from "@google/genai";
import {
  getGemini,
  MODEL_CANDIDATES,
  HYPEMETER_TOOLS,
  SYSTEM_INSTRUCTION,
} from "@/lib/gemini";
import {
  fetchEvidence,
  type EvidenceSource,
  type EvidenceItem,
} from "@/lib/brightdata";
import { insertAnalysis, type ClaimType, type EvidenceRecord } from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 60;

const RequestSchema = z.object({
  claim: z.string().min(10).max(2000),
});

// Function call 인자 검증용 zod 스키마들
const FetchEvidenceArgsSchema = z.object({
  query: z.string().min(1).max(500),
  source: z.enum(["linkedin_jobs", "serp_news", "glassdoor_reviews", "reddit"]),
});

const ComputeHypeScoreArgsSchema = z.object({
  score: z.number().min(0).max(100),
  verdict: z.enum([
    "Well Supported",
    "Partially Supported",
    "Insufficient Evidence",
    "Overstated",
    "Significantly Overstated",
  ]),
  reasoning: z.string().min(1),
  claim_type: z.enum(["hiring", "partnership", "product_growth"]),
  evidenceUrls: z.array(z.string()),
  claim_summary: z.string().nullable(),
  evidence_summary: z.string().nullable(),
});

// Function calling 루프 안전장치 — 무한루프 방지.
// 진짜 SERP 데이터는 source당 결과가 많아 6턴으론 compute 도달 전 소진되는 일이
// 있었음 → 8턴으로 여유 (SYSTEM_INSTRUCTION이 조기 compute를 강제).
const MAX_TURNS = 8;

// Gemini 503 (UNAVAILABLE) / 429 (RATE_LIMIT) 대비 자동 재시도.
// 무료 티어에서 일시 과부하 빈번 → exponential backoff 3회.
async function callGeminiWithRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err) || attempt === maxAttempts - 1) throw err;
      // 0.6s → 1.2s → 2.4s
      const delay = 600 * 2 ** attempt;
      await new Promise((r) => setTimeout(r, delay));
    }
  }
  throw lastErr;
}

// 모델 후보를 순서대로 시도. 첫 호출에서 성공한 모델을 이후 턴에도 고정.
// preferredModel 이 있으면 그 모델만 시도 (이미 결정된 분석 진행 중).
async function callWithModelFallback<T>(
  attempt: (model: string) => Promise<T>,
  preferredModel: string | null,
): Promise<{ result: T; usedModel: string }> {
  const models = preferredModel ? [preferredModel] : [...MODEL_CANDIDATES];
  let lastErr: unknown;
  for (const model of models) {
    try {
      const result = await callGeminiWithRetry(() => attempt(model));
      return { result, usedModel: model };
    } catch (err) {
      lastErr = err;
      if (!isTransientError(err)) throw err;
      // 다음 후보 모델로 — 503/overloaded인 경우만
      console.warn(
        `[analyze] model ${model} unavailable, falling back to next candidate.`,
      );
    }
  }
  throw lastErr;
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|UNAVAILABLE|429|RATE_LIMIT|overloaded|deadline|exhausted/i.test(
    msg,
  );
}

export async function POST(req: Request) {
  // 1. 요청 검증
  const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request. Provide a claim between 10 and 2000 chars." },
      { status: 400 },
    );
  }
  const { claim } = parsed.data;

  try {
    const ai = getGemini();

    // 대화 히스토리 — multi-turn function calling 위해 누적 관리
    const contents: Content[] = [{ role: "user", parts: [{ text: claim }] }];

    // 누적 수집한 evidence (UI에 노출할 출처 목록)
    const collectedEvidence: EvidenceRecord[] = [];

    // 최종 결과 (compute_hype_score가 호출되면 채워짐)
    let finalScore: z.infer<typeof ComputeHypeScoreArgsSchema> | null = null;

    // 첫 턴에 후보 모델 fallback → 성공한 모델을 이후 턴에도 고정.
    let activeModel: string | null = null;

    for (let turn = 0; turn < MAX_TURNS; turn++) {
      // distinct source 3개 이상 모았으면 다음 턴에 compute_hype_score 호출을
      // API 레벨에서 강제 (mode ANY). 진짜 SERP 데이터가 풍부하면 모델이 텍스트로
      // 결론내거나 계속 fetch하다 fallback되는 문제를 막는다.
      const distinctSources = new Set(
        collectedEvidence.map((e) => e.source),
      ).size;
      const forceCompute = distinctSources >= 3;

      const {
        result: response,
        usedModel,
      }: { result: GenerateContentResponse; usedModel: string } =
        await callWithModelFallback<GenerateContentResponse>(
          (model) =>
            ai.models.generateContent({
              model,
              contents,
              config: {
                systemInstruction: SYSTEM_INSTRUCTION,
                tools: HYPEMETER_TOOLS,
                ...(forceCompute && {
                  toolConfig: {
                    functionCallingConfig: {
                      mode: FunctionCallingConfigMode.ANY,
                      allowedFunctionNames: ["compute_hype_score"],
                    },
                  },
                }),
              },
            }),
          activeModel,
        );
      activeModel = usedModel;

      const functionCalls: FunctionCall[] = response.functionCalls ?? [];

      // 모델 응답을 히스토리에 추가 (multi-turn 컨텍스트 유지)
      const modelParts = response.candidates?.[0]?.content?.parts ?? [];
      if (modelParts.length > 0) {
        contents.push({ role: "model", parts: modelParts });
      }

      if (functionCalls.length === 0) {
        // 모델이 함수 호출 없이 텍스트로만 응답 — 비정상 종료, fallback 처리
        break;
      }

      // 이번 턴에 호출된 모든 function call 처리
      const toolResponseParts: Part[] = [];

      for (const call of functionCalls) {
        if (call.name === "fetch_evidence") {
          const parsedArgs = FetchEvidenceArgsSchema.safeParse(call.args ?? {});
          if (!parsedArgs.success) {
            toolResponseParts.push({
              functionResponse: {
                name: "fetch_evidence",
                response: {
                  error: "Invalid arguments. Provide query and source.",
                },
              },
            });
            continue;
          }
          const { query, source } = parsedArgs.data;
          // Bright Data SERP API (mock 단계는 lib/brightdata.ts에서 분기)
          // 한 소스가 실패해도 전체 분석은 계속 — graceful degradation.
          let items: EvidenceItem[] = [];
          try {
            items = await fetchEvidence(query, source as EvidenceSource);
          } catch (evidenceErr) {
            console.error(
              `[analyze] fetch_evidence failed for source=${source}:`,
              evidenceErr,
            );
          }
          // 누적 evidence 갱신 (UI에 보여줄 출처)
          collectedEvidence.push(...items.map(toEvidenceRecord));
          toolResponseParts.push({
            functionResponse: {
              name: "fetch_evidence",
              response:
                items.length > 0
                  ? { items }
                  : {
                      items: [],
                      note: `No evidence retrieved from ${source}. Consider trying a different source.`,
                    },
            },
          });
        } else if (call.name === "compute_hype_score") {
          const parsedArgs = ComputeHypeScoreArgsSchema.safeParse(
            call.args ?? {},
          );
          if (!parsedArgs.success) {
            // 모델이 잘못된 형태로 호출 → 에러 응답으로 재시도 유도
            toolResponseParts.push({
              functionResponse: {
                name: "compute_hype_score",
                response: {
                  error:
                    "Invalid arguments. Required: score (0-100), verdict, reasoning, claim_type, evidenceUrls.",
                },
              },
            });
            continue;
          }
          finalScore = parsedArgs.data;
          toolResponseParts.push({
            functionResponse: {
              name: "compute_hype_score",
              response: { accepted: true },
            },
          });
        } else {
          // 알 수 없는 도구 호출 → 무시
          toolResponseParts.push({
            functionResponse: {
              name: call.name ?? "unknown",
              response: { error: "Unknown tool." },
            },
          });
        }
      }

      // 도구 응답을 히스토리에 추가 (다음 턴의 컨텍스트)
      contents.push({ role: "user", parts: toolResponseParts });

      if (finalScore) break;
    }

    // 2. 최종 결과 정리 — fallback 포함
    if (!finalScore) {
      // 모델이 compute_hype_score를 호출하지 않고 종료 → Insufficient Evidence로 저장
      finalScore = {
        score: 50,
        verdict: "Insufficient Evidence",
        reasoning:
          "We couldn't gather enough publicly observable evidence to score this claim. This usually means the input wasn't a specific, verifiable corporate claim — try pasting a concrete announcement about hiring, a partnership, or product growth.",
        claim_type: "hiring",
        evidenceUrls: collectedEvidence.map((e) => e.url),
        claim_summary: null,
        evidence_summary: null,
      };
    }

    // evidenceUrls 기준으로 collectedEvidence 정렬·중복제거 → DB에 저장할 최종 evidence 배열
    const finalEvidence = dedupeEvidence(
      collectedEvidence,
      finalScore.evidenceUrls,
    );

    // 3. DB insert
    const id = await insertAnalysis({
      claim,
      claim_type: finalScore.claim_type as ClaimType,
      hype_score: Math.round(finalScore.score),
      verdict: finalScore.verdict,
      reasoning: finalScore.reasoning,
      claim_summary: finalScore.claim_summary,
      evidence_summary: finalScore.evidence_summary,
      evidence: finalEvidence,
    });

    return NextResponse.json({ id });
  } catch (err) {
    // 내부 에러 상세는 서버 로그에만 남기고, 사용자에겐 일반 메시지만 반환
    // (인프라 키 이름·외부 API 내부 정보 노출 방지)
    console.error("[analyze] error:", err);
    return NextResponse.json(
      { error: "Failed to analyze the claim. Please try again." },
      { status: 500 },
    );
  }
}

// EvidenceItem (lib/brightdata) → EvidenceRecord (lib/db, jsonb 저장형) 변환
function toEvidenceRecord(item: EvidenceItem): EvidenceRecord {
  return {
    source: item.source,
    url: item.url,
    title: item.title,
    snippet: item.snippet,
    fetchedAt: item.fetchedAt,
    metrics: item.metrics,
  };
}

// 모델이 evidenceUrls로 지목한 항목을 우선 정렬 + URL 중복 제거.
// 모델이 빠뜨린 항목도 뒤에 붙여 UI에 모든 수집 출처 노출.
function dedupeEvidence(
  all: EvidenceRecord[],
  preferredUrls: string[],
): EvidenceRecord[] {
  const byUrl = new Map<string, EvidenceRecord>();
  for (const item of all) {
    if (!byUrl.has(item.url)) byUrl.set(item.url, item);
  }
  const ordered: EvidenceRecord[] = [];
  const seen = new Set<string>();
  for (const url of preferredUrls) {
    const hit = byUrl.get(url);
    if (hit && !seen.has(url)) {
      ordered.push(hit);
      seen.add(url);
    }
  }
  for (const [url, item] of byUrl) {
    if (!seen.has(url)) {
      ordered.push(item);
      seen.add(url);
    }
  }
  return ordered;
}
