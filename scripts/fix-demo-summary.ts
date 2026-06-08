// File: hypemeter/scripts/fix-demo-summary.ts
// 데모용 라이브 분석(a6d57503)의 claim/evidence_summary를 짧은 칩으로 보정.
// 구버전 분석은 summary가 문장이라 결과 화면의 GAP 커넥터를 넘쳤음.
// 실행: npx tsx --env-file=.env.local scripts/fix-demo-summary.ts

import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(url);

async function main(): Promise<void> {
  const rows = (await sql`
    update analyses
    set claim_summary = '3,000 AI engineers',
        evidence_summary = '~412 open AI/ML roles'
    where id = 'a6d57503-4624-4264-a99a-4c1e3702c4df'::uuid
    returning id, hype_score, claim_summary, evidence_summary
  `) as Array<Record<string, unknown>>;
  console.log("Updated:", rows);
}

main().catch((err) => {
  console.error("Update failed:", err);
  process.exit(1);
});
