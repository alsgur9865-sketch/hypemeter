// File: hypemeter/scripts/fix-schema.ts
// 일회성 fix — analyses 테이블의 깨진 claim_type CHECK constraint 재설정.
//
// 배경:
//   5/23 DB 생성 시 SQL의 'product_growth' 가 줄바꿈/공백이 끼어
//   'prod\n  uct_growth' 형태로 저장됨. 새 INSERT가 다 fail.
//
// 동작:
//   1. 현재 constraint 정의 확인
//   2. 의도된 형태와 다르면 DROP → ADD 로 재설정
//   3. probe INSERT 로 정상 동작 검증
//
// idempotent — 이미 정상이면 변경 없이 종료.
//
// 실행:
//   cd hypemeter && npx tsx --env-file=.env.local scripts/fix-schema.ts

import { neon } from "@neondatabase/serverless";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = neon(url);

// 의도된 enum 값 (lib/db.ts ClaimType 과 일치해야 함)
const INTENDED_ENUMS = ["hiring", "partnership", "product_growth"] as const;

async function main(): Promise<void> {
  // 1. 현재 constraint 확인
  const before = (await sql`
    SELECT pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE conname = 'analyses_claim_type_check'
  `) as Array<{ def: string }>;

  if (!before[0]) {
    console.error("analyses_claim_type_check constraint not found.");
    process.exit(1);
  }

  console.log("Current claim_type constraint:");
  console.log(`  <<<${before[0].def}>>>`);

  // 2. 깨진 부분 검출 — INTENDED_ENUMS 가 그대로 포함됐는지
  const isClean = INTENDED_ENUMS.every((e) => before[0].def.includes(`'${e}'`));
  if (isClean) {
    console.log("");
    console.log("Constraint already clean. No changes needed.");
    return;
  }

  // 3. DROP → ADD
  console.log("");
  console.log("Constraint is broken. Recreating with clean enum values...");

  await sql`ALTER TABLE analyses DROP CONSTRAINT analyses_claim_type_check`;
  console.log("  DROPPED old constraint.");

  await sql`
    ALTER TABLE analyses
    ADD CONSTRAINT analyses_claim_type_check
    CHECK (claim_type IN ('hiring', 'partnership', 'product_growth'))
  `;
  console.log("  ADDED clean constraint.");

  // 4. 재확인
  const after = (await sql`
    SELECT pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE conname = 'analyses_claim_type_check'
  `) as Array<{ def: string }>;

  console.log("");
  console.log("New constraint:");
  console.log(`  <<<${after[0]?.def}>>>`);

  // 5. Probe INSERT — product_growth 가 통과하는지 검증 후 즉시 cleanup
  console.log("");
  console.log("Probe INSERT with claim_type='product_growth' ...");
  try {
    await sql`
      INSERT INTO analyses (claim, claim_type, hype_score, verdict, reasoning)
      VALUES ('__fix_probe__', 'product_growth', 50, 'probe', 'probe')
    `;
    await sql`DELETE FROM analyses WHERE claim = '__fix_probe__'`;
    console.log("  PROBE OK — constraint is now working as intended.");
  } catch (err) {
    console.log(
      "  PROBE STILL FAILED:",
      err instanceof Error ? err.message : err,
    );
  }
}

main().catch((err) => {
  console.error("Fix failed:", err);
  process.exit(1);
});
