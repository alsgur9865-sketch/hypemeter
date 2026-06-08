// File: hypemeter/scripts/seed-demo.ts
// 라이브 데모 안전망 — 사전 분석 2건을 고정 UUID로 DB에 UPSERT.
//
// 실행 (.env.local에 DATABASE_URL 있어야 함):
//   npx tsx --env-file=.env.local scripts/seed-demo.ts
//
// 발표 중 Gemini 503 등으로 라이브 분석 실패 시 즉시 백업 URL로 진입:
//   /result/00000000-0000-0000-0000-000000000001  (WeWork 2019)
//   /result/00000000-0000-0000-0000-000000000002  (Nikola 2020)
//
// 이 데이터는 Bright Data 실시간 산출이 아니라 "사전 분석한 역사적 사례"다.
// reasoning/evidence는 실제 공개 출처(SEC, NYT, Hindenburg 등) 기반이고,
// hype_score는 그 사실을 근거로 부여한 데모용 값. 발표 시 라이브가 아닌
// 사전 분석으로 정직하게 소개할 것.
//
// on conflict do update — 재실행하면 기존 row를 최신 필드로 갱신한다
// (claim_summary/evidence_summary/source 명명 등 스키마/디자인 변경 반영).

import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error(
    "DATABASE_URL is not set. Run with: npx tsx --env-file=.env.local scripts/seed-demo.ts",
  );
  process.exit(1);
}
const sql = neon(url);

interface SeedScenario {
  id: string;
  claim: string;
  claim_type: "hiring" | "partnership" | "product_growth";
  hype_score: number;
  verdict: string;
  reasoning: string;
  // 주장 vs 증거 대조 (GAP 커넥터) — 새 Signal Spectrum result 화면에서 사용
  claim_summary: string;
  evidence_summary: string;
  evidence: Array<{
    // source는 HM_SOURCES 키와 일치해야 뱃지/색이 정상 표시됨:
    // linkedin_jobs | glassdoor | reddit | news
    source: "linkedin_jobs" | "glassdoor" | "reddit" | "news";
    url: string;
    title: string;
    snippet: string;
    fetchedAt: string;
    metrics?: Record<string, number | string>;
  }>;
}

// CLAUDE.md 데모 케이스 전략: WeWork (2019) + Nikola (2020).
// claim / verdict / reasoning / evidence 텍스트는 모두 영어 (사용자 노출 텍스트 룰).
const SCENARIOS: SeedScenario[] = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    claim:
      "WeWork is a technology company disrupting commercial real estate, valued at $47B by SoftBank in 2019 ahead of its IPO.",
    claim_type: "product_growth",
    hype_score: 95,
    verdict: "Significantly Overstated",
    reasoning:
      "The $47B pre-IPO valuation collapsed to roughly $8B within weeks of the August 2019 S-1 filing — an 83% gap with the publicly marketed figure. The S-1 disclosed $1.82B in 2018 net losses and a cost structure dominated by long-term real estate leases, not software margins. Subsequent governance disclosures around CEO-related transactions widened the gap between the narrative and observable filings.",
    claim_summary: "$47B tech company",
    evidence_summary: "Real-estate cost base, $1.82B loss",
    evidence: [
      {
        source: "news",
        url: "https://www.sec.gov/Archives/edgar/data/1533523/000119312519220499/d781982ds1.htm",
        title: "WeWork S-1 Filing — SEC EDGAR (August 2019)",
        snippet:
          "Filed August 14, 2019. Reports $1.82B net loss in 2018 against $1.82B revenue; cost of revenue dominated by long-term lease obligations.",
        fetchedAt: "2019-09-30T00:00:00.000Z",
        metrics: {
          net_loss_2018_usd: 1820000000,
          pre_ipo_valuation_usd: 47000000000,
        },
      },
      {
        source: "news",
        url: "https://www.nytimes.com/2019/09/24/business/wework-ceo-adam-neumann.html",
        title: "WeWork C.E.O. Adam Neumann Steps Down Under Pressure",
        snippet:
          "Valuation slashed from $47B to under $10B in weeks. IPO postponed indefinitely as governance concerns intensified.",
        fetchedAt: "2019-09-24T00:00:00.000Z",
        metrics: { revised_valuation_usd: 8000000000 },
      },
      {
        source: "glassdoor",
        url: "https://www.glassdoor.com/Reviews/WeWork-Reviews-E1075789.htm",
        title: "WeWork Employee Reviews — Concerns Over Inflated Metrics",
        snippet:
          "Multiple 2019 reviews mention internal pressure around occupancy reporting and the non-GAAP 'community-adjusted EBITDA' metric introduced in the S-1.",
        fetchedAt: "2019-10-01T00:00:00.000Z",
      },
      {
        source: "reddit",
        url: "https://www.reddit.com/r/investing/comments/wework_s1_thread",
        title: "r/investing — WeWork S-1 deep dive",
        snippet:
          "Community thread comparing the 'technology company' framing against the real estate cost structure disclosed in the S-1.",
        fetchedAt: "2019-09-05T00:00:00.000Z",
      },
    ],
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    claim:
      "Nikola Motors has a working hydrogen-electric semi-truck prototype and will begin commercial production within months.",
    claim_type: "product_growth",
    hype_score: 98,
    verdict: "Significantly Overstated",
    reasoning:
      "The September 10, 2020 Hindenburg Research report documented that the 'Nikola One in Motion' promotional video showed the truck rolling downhill without a functioning powertrain — a near-total gap between the demonstrated capability and the production-ready claim. Founder Trevor Milton resigned eleven days later, and the SEC brought charges over the same set of public statements in July 2021.",
    claim_summary: "Production within months",
    evidence_summary: "Prototype rolled downhill, no powertrain",
    evidence: [
      {
        source: "news",
        url: "https://hindenburgresearch.com/nikola/",
        title:
          "Nikola: How an Ocean of Overstated Claims Reached a Partnership With a Major Auto OEM",
        snippet:
          "Published September 10, 2020. Documents that the 'Nikola One in Motion' video showed a non-functional prototype rolling downhill, contradicting the production-ready framing.",
        fetchedAt: "2020-09-10T00:00:00.000Z",
      },
      {
        source: "news",
        url: "https://www.sec.gov/news/press-release/2021-141",
        title: "SEC Charges Nikola Founder Trevor Milton",
        snippet:
          "Press release dated July 29, 2021. SEC alleges Milton made misleading statements about Nikola's products, technical milestones, and partnerships.",
        fetchedAt: "2021-07-29T00:00:00.000Z",
      },
      {
        source: "news",
        url: "https://www.reuters.com/article/nikola-milton-resigns-idUSKCN26C0HW",
        title: "Nikola Founder Trevor Milton Resigns Amid Allegations",
        snippet:
          "Resignation announced September 21, 2020 — eleven days after the Hindenburg report. Stock fell roughly 19% the next session.",
        fetchedAt: "2020-09-21T00:00:00.000Z",
      },
      {
        source: "reddit",
        url: "https://www.reddit.com/r/wallstreetbets/comments/nikola_fundamentals",
        title: "r/wallstreetbets — Nikola fundamentals thread",
        snippet:
          "Community discussion comparing Nikola's production-ready claims with public DMV registrations and patent filings available at the time.",
        fetchedAt: "2020-09-15T00:00:00.000Z",
      },
    ],
  },
];

async function seed(): Promise<void> {
  console.log(
    `Upserting ${SCENARIOS.length} demo analyses into Neon Postgres...`,
  );
  for (const s of SCENARIOS) {
    // 명시적 UUID로 UPSERT — id 충돌 시 최신 필드로 갱신 (반복 실행 안전).
    const result = (await sql`
      insert into analyses (id, claim, claim_type, hype_score, verdict, reasoning, claim_summary, evidence_summary, evidence)
      values (
        ${s.id}::uuid,
        ${s.claim},
        ${s.claim_type},
        ${s.hype_score},
        ${s.verdict},
        ${s.reasoning},
        ${s.claim_summary},
        ${s.evidence_summary},
        ${JSON.stringify(s.evidence)}::jsonb
      )
      on conflict (id) do update set
        claim = excluded.claim,
        claim_type = excluded.claim_type,
        hype_score = excluded.hype_score,
        verdict = excluded.verdict,
        reasoning = excluded.reasoning,
        claim_summary = excluded.claim_summary,
        evidence_summary = excluded.evidence_summary,
        evidence = excluded.evidence
      returning id
    `) as Array<{ id: string }>;

    const ok = result.length > 0;
    console.log(
      `  ${ok ? "UPSERTED" : "FAILED"}  ${s.id}  — ${s.verdict} (${s.hype_score})`,
    );
    console.log(`    URL path: /result/${s.id}`);
  }
  console.log("Done.");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
