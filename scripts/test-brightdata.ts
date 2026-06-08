// File: hypemeter/scripts/test-brightdata.ts
// Bright Data SERP API 토큰/zone 유효성 검증 스크립트.
//
// 실행:
//   npx tsx --env-file=.env.local scripts/test-brightdata.ts
//
// USE_MOCK_EVIDENCE 값과 무관하게 강제로 실호출을 테스트한다.
// 토큰/zone이 유효하면 각 source별 실제 Google 검색 결과가 출력된다.

import { fetchEvidence, type EvidenceSource } from "../lib/brightdata";

async function main() {
  // mock 우회 — 실호출 강제 (이 스크립트는 항상 진짜 API를 친다)
  process.env.USE_MOCK_EVIDENCE = "false";

  const token = process.env.BRIGHT_DATA_API_TOKEN;
  const zone = process.env.BRIGHT_DATA_SERP_ZONE;

  console.log("=== Bright Data SERP API 연결 테스트 ===\n");
  console.log(
    "BRIGHT_DATA_API_TOKEN:",
    token ? `set (len=${token.length})` : "❌ MISSING",
  );
  console.log("BRIGHT_DATA_SERP_ZONE:", zone ?? "❌ MISSING");

  if (!token || !zone) {
    console.error(
      "\n❌ .env.local에 아래 두 줄이 필요합니다:\n" +
        "   BRIGHT_DATA_API_TOKEN=<발급받은 토큰>\n" +
        "   BRIGHT_DATA_SERP_ZONE=hypemeter_serp",
    );
    process.exit(1);
  }

  const testQuery = "Tesla AI engineer hiring 2026";
  const sources: EvidenceSource[] = [
    "serp_news",
    "linkedin_jobs",
    "glassdoor_reviews",
    "reddit",
  ];

  let okCount = 0;
  for (const source of sources) {
    try {
      const start = Date.now();
      const items = await fetchEvidence(testQuery, source);
      const ms = Date.now() - start;
      if (items.length > 0) okCount++;
      console.log(`\n[${source}] ${items.length} results (${ms}ms)`);
      items.slice(0, 2).forEach((it, i) => {
        console.log(`  ${i + 1}. ${it.title}`);
        console.log(`     ${it.url}`);
        if (it.snippet) console.log(`     "${it.snippet.slice(0, 80)}…"`);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`\n[${source}] ❌ ERROR: ${msg}`);
    }
  }

  console.log(`\n=== 결과: ${okCount}/${sources.length} source 성공 ===`);
  if (okCount === 0) {
    console.error(
      "모든 source 실패. 토큰/zone 이름을 확인하거나, Bright Data 대시보드에서 zone이 active 상태인지 확인하세요.",
    );
    process.exit(1);
  }
  console.log("✅ Bright Data SERP API 연결 정상!");
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
