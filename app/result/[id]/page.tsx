// File: hypemeter/app/result/[id]/page.tsx
// HypeMeter 결과 화면 (서버 컴포넌트) — Neon Postgres에서 id로 조회 후
// ResultView(클라이언트)에 넘겨 "Signal Spectrum" UI를 렌더.

import { notFound } from "next/navigation";
import { getAnalysis } from "@/lib/db";
import ResultView from "@/components/ResultView";

// Next.js 16: dynamic route의 params는 Promise로 전달됨.
export default async function ResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const result = await getAnalysis(id);
  if (!result) notFound();

  return <ResultView data={result} />;
}
