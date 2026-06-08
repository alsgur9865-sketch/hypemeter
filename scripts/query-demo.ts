// File: hypemeter/scripts/query-demo.ts
// 분석 결과 조회 (디버깅용) — id를 인자로 받아 점수/요약/evidence 개수 출력.
// npx tsx --env-file=.env.local scripts/query-demo.ts <id>

import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(url);
const id = process.argv[2];
if (!id) {
  console.error("usage: query-demo.ts <id>");
  process.exit(1);
}

sql`
  select hype_score, verdict, claim_summary, evidence_summary,
         jsonb_array_length(evidence) as evidence_count
  from analyses where id = ${id}::uuid
`
  .then((r) => console.log(JSON.stringify(r, null, 2)))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
