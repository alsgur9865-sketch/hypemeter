// File: hypemeter/lib/db.ts
// Neon Postgres (Vercel Marketplace) 클라이언트.
// analyses 테이블 1개만 사용 — 라이브 데모 백업용 사전 분석 + 신규 분석 결과 저장.
//
// 환경변수 DATABASE_URL은 Vercel Marketplace에서 Neon Postgres 연결 시 자동 주입됨.
// 로컬에서는 `vercel env pull .env.local` 로 동기화.

import { neon } from "@neondatabase/serverless";

// 빌드 타임 안전성 — top-level neon() 호출은 DATABASE_URL 없을 때 build 깨짐.
// 함수 안에서 lazy 초기화.
let _sql: ReturnType<typeof neon> | null = null;

function getSql(): ReturnType<typeof neon> {
  if (_sql) return _sql;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. " +
        "Provision Neon Postgres on Vercel Marketplace and run `vercel env pull .env.local`.",
    );
  }
  _sql = neon(url);
  return _sql;
}

// ============================================================
// analyses 테이블 스키마 (Neon SQL Editor 또는 psql에서 1회 실행)
// ============================================================
//
// create extension if not exists "pgcrypto";  -- gen_random_uuid() 용
//
// create table if not exists analyses (
//   id uuid primary key default gen_random_uuid(),
//   claim text not null,
//   claim_type text not null check (claim_type in ('hiring','partnership','product_growth')),
//   hype_score smallint not null check (hype_score between 0 and 100),
//   verdict text not null,
//   reasoning text not null,
//   claim_summary text,       -- 주장 vs 증거 대조용: 주장 한 줄 요약
//   evidence_summary text,    -- 주장 vs 증거 대조용: 관찰된 증거 한 줄 요약
//   evidence jsonb not null default '[]'::jsonb,
//   created_at timestamptz not null default now()
// );
//
// -- 기존 테이블에 컬럼 추가 (마이그레이션):
// alter table analyses add column if not exists claim_summary text;
// alter table analyses add column if not exists evidence_summary text;
//
// create index if not exists analyses_created_at_idx on analyses (created_at desc);

export type ClaimType = "hiring" | "partnership" | "product_growth";

export interface EvidenceRecord {
  source: string;
  url: string;
  title: string;
  snippet: string;
  fetchedAt?: string;
  metrics?: Record<string, number | string>;
}

export interface AnalysisRecord {
  id: string;
  claim: string;
  claim_type: ClaimType;
  hype_score: number;
  verdict: string;
  reasoning: string;
  // 주장 vs 증거 대조용 — 구버전 row는 null일 수 있음
  claim_summary: string | null;
  evidence_summary: string | null;
  evidence: EvidenceRecord[];
  created_at: string;
}

// ============================================================
// CRUD helpers
// ============================================================

export async function insertAnalysis(args: {
  claim: string;
  claim_type: ClaimType;
  hype_score: number;
  verdict: string;
  reasoning: string;
  claim_summary?: string | null;
  evidence_summary?: string | null;
  evidence: EvidenceRecord[];
}): Promise<string> {
  const sql = getSql();
  const rows = (await sql`
    insert into analyses (claim, claim_type, hype_score, verdict, reasoning, claim_summary, evidence_summary, evidence)
    values (
      ${args.claim},
      ${args.claim_type},
      ${args.hype_score},
      ${args.verdict},
      ${args.reasoning},
      ${args.claim_summary ?? null},
      ${args.evidence_summary ?? null},
      ${JSON.stringify(args.evidence)}::jsonb
    )
    returning id
  `) as Array<{ id: string }>;
  return rows[0].id;
}

export async function getAnalysis(id: string): Promise<AnalysisRecord | null> {
  const sql = getSql();
  // UUID 형식 아닌 입력은 Neon에서 22P02 에러 → 미리 정규식으로 차단해 notFound 흐름 유지.
  const uuidRe =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRe.test(id)) return null;

  const rows = (await sql`
    select id, claim, claim_type, hype_score, verdict, reasoning, claim_summary, evidence_summary, evidence, created_at
    from analyses
    where id = ${id}
    limit 1
  `) as AnalysisRecord[];
  if (rows.length === 0) return null;
  return rows[0];
}
