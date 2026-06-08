// File: hypemeter/scripts/promote-demo.ts
// 진짜 분석 결과를 데모 고정 id(a6d57503)로 복사(promote)한다.
// 라이브 분석은 매번 id가 새로 생기므로, 좋은 결과 하나를 데모용 고정 id에 박아둔다.
// npx tsx --env-file=.env.local scripts/promote-demo.ts <source-id>

import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(url);

const SRC = process.argv[2];
const DST = "a6d57503-4624-4264-a99a-4c1e3702c4df";
if (!SRC) {
  console.error("usage: promote-demo.ts <source-id>");
  process.exit(1);
}

sql`
  update analyses a set
    claim = b.claim,
    claim_type = b.claim_type,
    hype_score = b.hype_score,
    verdict = b.verdict,
    reasoning = b.reasoning,
    claim_summary = b.claim_summary,
    evidence_summary = b.evidence_summary,
    evidence = b.evidence
  from analyses b
  where a.id = ${DST}::uuid and b.id = ${SRC}::uuid
  returning a.id, a.hype_score, a.verdict, a.claim_summary, a.evidence_summary,
            jsonb_array_length(a.evidence) as evidence_count
`
  .then((r) => console.log(JSON.stringify(r, null, 2)))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
