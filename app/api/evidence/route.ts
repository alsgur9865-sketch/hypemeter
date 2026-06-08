// File: hypemeter/app/api/evidence/route.ts
// Bright Data 증거 수집 모듈 (단독 호출용).
// POST /api/evidence { query, source } → { items: EvidenceItem[] }
//
// 메인 에이전트(/api/analyze)가 내부적으로 lib/brightdata.ts를 직접 부르지만,
// 디버깅·수동 테스트용으로 라우트도 노출.

import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchEvidence } from "@/lib/brightdata";

export const runtime = "nodejs";
export const maxDuration = 30;

const RequestSchema = z.object({
  query: z.string().min(2).max(500),
  source: z.enum(["linkedin_jobs", "serp_news", "glassdoor_reviews", "reddit"]),
});

export async function POST(req: Request) {
  const parsed = RequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request. Provide query and source." },
      { status: 400 },
    );
  }
  const { query, source } = parsed.data;

  try {
    // Bright Data SERP API / Bright Data Web Scraper API (lib/brightdata.ts에서 분기)
    const items = await fetchEvidence(query, source);
    return NextResponse.json({ query, source, items });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch evidence.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
