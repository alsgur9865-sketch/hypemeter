// File: hypemeter/components/ShareCard.tsx
// 공유 가능한 결과 카드 (클라이언트 컴포넌트).
// Hype Score + verdict + "주장 vs 증거" 대조를 한 장으로 보여주고,
// html-to-image로 PNG 다운로드 / 현재 링크 복사 기능 제공.

"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";

interface ShareCardProps {
  id: string;
  hypeScore: number;
  verdict: string;
  reasoning: string;
  claimType: string;
  claimSummary: string | null;
  evidenceSummary: string | null;
}

export default function ShareCard({
  id,
  hypeScore,
  verdict,
  reasoning,
  claimType,
  claimSummary,
  evidenceSummary,
}: ShareCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const color = getScoreColor(hypeScore);
  // claim/evidence 요약이 둘 다 있을 때만 대조 블록 노출 (구버전/실패 분석은 숨김)
  const hasContrast = Boolean(claimSummary && evidenceSummary);

  // 카드 영역을 PNG로 캡처해 다운로드 (공유용 이미지)
  async function handleDownload() {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        backgroundColor: "#09090b",
      });
      const link = document.createElement("a");
      link.download = `hypemeter-${id.slice(0, 8)}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("[ShareCard] image export failed:", err);
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("[ShareCard] copy failed:", err);
    }
  }

  return (
    <div className="mb-8">
      {/* 캡처 대상 카드 — 공유 이미지 일관성을 위해 항상 다크 테마 고정 */}
      <div
        ref={cardRef}
        className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-8"
      >
        <div className="mb-6 flex items-center justify-between">
          <span className="text-sm font-semibold tracking-tight text-zinc-100">
            HypeMeter
          </span>
          <span className="rounded-full bg-zinc-800 px-3 py-1 text-xs font-medium uppercase tracking-wider text-zinc-300">
            {formatClaimType(claimType)}
          </span>
        </div>

        {/* Hype Score */}
        <div className={`rounded-xl p-6 ${color.bg}`}>
          <div className="flex items-baseline gap-3">
            <p className="text-xs font-medium uppercase tracking-wider text-white/80">
              Hype Score
            </p>
            <p className="text-sm font-semibold text-white/90">{verdict}</p>
          </div>
          <p className="mt-1 text-6xl font-bold tracking-tight text-white">
            {hypeScore}
            <span className="text-2xl text-white/60">/100</span>
          </p>
        </div>

        {/* 주장 vs 증거 대조 — 차별화 핵심 */}
        {hasContrast && (
          <div className="mt-6 grid gap-px overflow-hidden rounded-xl border border-zinc-800 bg-zinc-800">
            <div className="bg-zinc-900 p-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-amber-400">
                Claim
              </p>
              <p className="text-sm leading-6 text-zinc-100">{claimSummary}</p>
            </div>
            <div className="bg-zinc-900 p-4">
              <p className="mb-1 text-xs font-medium uppercase tracking-wider text-emerald-400">
                Observable evidence
              </p>
              <p className="text-sm leading-6 text-zinc-100">
                {evidenceSummary}
              </p>
            </div>
          </div>
        )}

        {/* reasoning */}
        <p className="mt-6 text-sm leading-6 text-zinc-400">{reasoning}</p>

        <p className="mt-6 border-t border-zinc-800 pt-4 text-[10px] leading-4 text-zinc-600">
          Gap between public claims and publicly observable evidence. Not
          financial advice; no wrongdoing alleged. · hypemeter
        </p>
      </div>

      {/* 액션 버튼 (캡처 영역 밖) */}
      <div className="mt-4 flex gap-3">
        <button
          onClick={handleDownload}
          disabled={busy}
          className="flex h-11 flex-1 items-center justify-center rounded-xl bg-zinc-100 px-4 text-sm font-semibold text-zinc-900 transition hover:bg-white disabled:opacity-60"
        >
          {busy ? "Generating…" : "Download image"}
        </button>
        <button
          onClick={handleCopyLink}
          className="flex h-11 flex-1 items-center justify-center rounded-xl border border-zinc-700 px-4 text-sm font-semibold text-zinc-200 transition hover:bg-zinc-800"
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
      </div>
    </div>
  );
}

// 점수 → 색상 (0~30 녹색, 31~60 황색, 61~100 빨강 계열)
function getScoreColor(score: number) {
  if (score <= 30) return { bg: "bg-emerald-600" };
  if (score <= 60) return { bg: "bg-amber-600" };
  return { bg: "bg-rose-700" };
}

// snake_case claim_type을 UI 라벨로
function formatClaimType(type: string): string {
  switch (type) {
    case "hiring":
      return "Hiring";
    case "partnership":
      return "Partnership";
    case "product_growth":
      return "Product Growth";
    default:
      return type;
  }
}
