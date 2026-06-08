// File: hypemeter/scripts/check-schema.ts
// 일회성 진단 스크립트 — analyses 테이블의 모든 CHECK constraint 정의 출력.
//
// 실행:
//   cd hypemeter && npx tsx --env-file=.env.local scripts/check-schema.ts
//
// 출력으로 claim_type CHECK가 어떤 값을 허용하는지 확인.

import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(url);

async function main(): Promise<void> {
  const constraints = (await sql`
    SELECT conname, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE conrelid = 'analyses'::regclass
    ORDER BY conname
  `) as Array<{ conname: string; def: string }>;

  console.log("Constraints on analyses table:");
  for (const c of constraints) {
    console.log(`  ${c.conname}`);
    console.log(`    ${c.def}`);
  }

  const columns = (await sql`
    SELECT column_name, data_type, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_name = 'analyses'
    ORDER BY ordinal_position
  `) as Array<{
    column_name: string;
    data_type: string;
    is_nullable: string;
    column_default: string | null;
  }>;

  console.log("");
  console.log("Columns:");
  for (const col of columns) {
    console.log(
      `  ${col.column_name}  ${col.data_type}  nullable=${col.is_nullable}  default=${col.column_default ?? "(none)"}`,
    );
  }

  // ============================================================
  // Probe INSERT — product_growth 가 정말 거부되는지 결판.
  // ============================================================
  console.log("");
  console.log("Probe INSERT with claim_type='product_growth' ...");
  try {
    const probeRows = (await sql`
      INSERT INTO analyses (claim, claim_type, hype_score, verdict, reasoning)
      VALUES ('__seed_probe__', 'product_growth', 50, 'probe', 'probe')
      RETURNING id
    `) as Array<{ id: string }>;
    console.log(`  PROBE OK — id=${probeRows[0].id}`);
    // 즉시 cleanup
    await sql`DELETE FROM analyses WHERE claim = '__seed_probe__'`;
    console.log("  Probe row cleaned up.");
  } catch (err) {
    console.log("  PROBE FAILED:", err instanceof Error ? err.message : err);
  }

  // ============================================================
  // 추가 진단 — constraint definition 의 실제 길이/raw 형태
  // ============================================================
  const raw = (await sql`
    SELECT pg_get_constraintdef(oid) AS def, length(pg_get_constraintdef(oid)) AS len
    FROM pg_constraint
    WHERE conname = 'analyses_claim_type_check'
  `) as Array<{ def: string; len: number }>;
  console.log("");
  console.log("claim_type CHECK raw definition (length / content):");
  console.log(`  length=${raw[0]?.len}`);
  console.log(`  def=<<<${raw[0]?.def}>>>`);
}

main().catch((err) => {
  console.error("Schema check failed:", err);
  process.exit(1);
});
