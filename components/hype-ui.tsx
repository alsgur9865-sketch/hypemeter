// File: hypemeter/components/hype-ui.tsx
// HypeMeter 공유 UI 모듈 — claude.ai/design "Signal Spectrum" 핸드오프를
// 프로덕션(Next.js + React)으로 포팅한 단일 소스.
// 토큰(HM), scoreBand/rgba 헬퍼, 모션 훅(useCountUp/useReveal),
// 아톰(SPLabel/SourceBadge/Disclaimer/Wordmark/Arrow/SpectrumBand)을 제공한다.
// 폰트는 app/layout.tsx가 next/font로 노출한 CSS 변수를 그대로 사용.

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

// ── 디자인 토큰 ─────────────────────────────────────────────
export const HM = {
  bg: "#09090b", // zinc-950
  panel: "#0e0e11",
  panel2: "#131317",
  hair: "rgba(250,250,249,0.09)", // hairline border
  hair2: "rgba(250,250,249,0.14)",
  ink: "#fafaf9", // off-white (시그니처 액센트 + 기본 텍스트)
  ink2: "rgba(250,250,249,0.62)",
  ink3: "rgba(250,250,249,0.40)",
  ink4: "rgba(250,250,249,0.26)",
  emerald: "#10b981",
  amber: "#f59e0b",
  rose: "#f43f5e",
  // next/font 변수 (app/layout.tsx에서 정의)
  sans: "var(--font-geist-sans), system-ui, -apple-system, sans-serif",
  mono: "var(--font-geist-mono), ui-monospace, 'SF Mono', Menlo, monospace",
} as const;

// 점수 → 의미 색상 + 기본 verdict 밴드 (0–30 녹 / 31–60 황 / 61–100 적)
export function scoreBand(score: number): {
  color: string;
  key: "low" | "mid" | "high";
  band: string;
} {
  if (score <= 30) return { color: HM.emerald, key: "low", band: "Well-Supported" };
  if (score <= 60) return { color: HM.amber, key: "mid", band: "Partially Supported" };
  return { color: HM.rose, key: "high", band: "Significantly Overstated" };
}

// hex → rgba (틴트/글로우용)
export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// 소스별 표기 — lettered 뱃지 + 색 (실제 로고 대신 플레이스홀더)
export interface SourceMeta {
  label: string;
  mark: string;
  tint: string;
}
export const HM_SOURCES: Record<string, SourceMeta> = {
  linkedin_jobs: { label: "LinkedIn Jobs", mark: "in", tint: "#3b82f6" },
  glassdoor: { label: "Glassdoor", mark: "GD", tint: "#10b981" },
  reddit: { label: "Reddit", mark: "r/", tint: "#f97316" },
  news: { label: "News", mark: "N", tint: "#a78bfa" },
};

export const HM_DISCLAIMER =
  "Disclaimer: HypeMeter is a research tool. Results reflect a gap between public claims and publicly observable evidence. They are not financial advice and do not allege wrongdoing by any company.";

// claim_type(snake_case) → UI 라벨
export function claimTypeLabel(type: string): string {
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

// ── 모션 훅 ─────────────────────────────────────────────────
// 0→target 카운트업 (ease-out cubic). 마운트 시 1회 재생 + replay() 노출.
export function useCountUp(
  target: number,
  opts: { duration?: number; delay?: number } = {},
) {
  const { duration = 1500, delay = 220 } = opts;
  const [value, setValue] = useState(0);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const run = useCallback(() => {
    clearTimeout(timer.current);
    setDone(false);
    setValue(0);
    const start = performance.now() + delay;
    const tick = () => {
      const t = Math.max(0, Math.min(1, (performance.now() - start) / duration));
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(eased * target));
      if (t < 1) timer.current = setTimeout(tick, 16);
      else setDone(true);
    };
    tick();
  }, [target, duration, delay]);
  useEffect(() => {
    // Defer the initial state change until the next paint instead of updating
    // React state synchronously while the effect is running.
    const frame = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer.current);
    };
  }, [run]);
  return { value, done, replay: run };
}

// 마운트 후 한 틱 뒤 true로 전환 (enter 트랜지션 트리거용)
export function useReveal(delay = 0): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShown(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return shown;
}

// ── 아톰 ────────────────────────────────────────────────────
export function SPLabel({
  children,
  color,
}: {
  children: ReactNode;
  color?: string;
}) {
  return (
    <span
      style={{
        fontFamily: HM.mono,
        fontSize: 11,
        letterSpacing: "0.18em",
        textTransform: "uppercase",
        color: color || HM.ink3,
      }}
    >
      {children}
    </span>
  );
}

export function SourceBadge({
  source,
  size = 34,
}: {
  source: string;
  size?: number;
}) {
  const s = HM_SOURCES[source] || { mark: "?", tint: HM.ink3, label: source };
  return (
    <span
      style={{
        width: size,
        height: size,
        flex: "0 0 auto",
        borderRadius: 9,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        background: rgba(s.tint, 0.13),
        color: s.tint,
        border: `1px solid ${rgba(s.tint, 0.32)}`,
        fontFamily: HM.mono,
        fontSize: size * 0.4,
        fontWeight: 600,
        letterSpacing: "-0.02em",
      }}
    >
      {s.mark}
    </span>
  );
}

export function Disclaimer({
  id,
  color = HM.ink4,
  compact = false,
}: {
  id?: string;
  color?: string;
  compact?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <p
        style={{
          margin: 0,
          fontFamily: HM.sans,
          fontSize: compact ? 11 : 12,
          lineHeight: 1.55,
          color,
          maxWidth: 620,
          textWrap: "pretty",
        }}
      >
        {HM_DISCLAIMER}
      </p>
      {id && (
        <span
          style={{
            fontFamily: HM.mono,
            fontSize: 11,
            color: HM.ink4,
            letterSpacing: "0.02em",
          }}
        >
          Analysis ID: {id}
        </span>
      )}
    </div>
  );
}

// 브랜드 마크 — off-white 사각 브래킷 + 워드마크
export function Wordmark({ scale = 1 }: { scale?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 9 * scale }}>
      <span
        style={{
          width: 22 * scale,
          height: 22 * scale,
          borderRadius: 6 * scale,
          border: `1.5px solid ${HM.ink}`,
          position: "relative",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span
          style={{
            width: 8 * scale,
            height: 8 * scale,
            background: HM.ink,
            borderRadius: 2 * scale,
          }}
        />
      </span>
      <span
        style={{
          fontFamily: HM.sans,
          fontWeight: 600,
          fontSize: 16 * scale,
          letterSpacing: "-0.02em",
          color: HM.ink,
        }}
      >
        Hype<span style={{ color: HM.ink2 }}>Meter</span>
      </span>
    </span>
  );
}

export function Arrow({
  size = 12,
  color = "currentColor",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill="none"
      style={{ flex: "0 0 auto" }}
    >
      <path
        d="M3 9L9 3M9 3H4M9 3V8"
        stroke={color}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// 공유 0–100 스펙트럼 밴드 + 슬라이딩 마커 ("Signal Spectrum" 시그니처 모티프)
export function SpectrumBand({
  value = 0,
  height = 12,
  showMarker = true,
  showTicks = true,
}: {
  value?: number;
  height?: number;
  showMarker?: boolean;
  showTicks?: boolean;
}) {
  const ticks: ReadonlyArray<readonly [string, string]> = [
    ["0", "Low gap"],
    ["30", ""],
    ["60", ""],
    ["100", "High gap"],
  ];
  return (
    <div style={{ position: "relative", paddingTop: showMarker ? 16 : 0 }}>
      {showMarker && (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: `${value}%`,
            transform: "translateX(-50%)",
            transition: "left .08s linear",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 12,
              fontWeight: 600,
              color: HM.ink,
            }}
          >
            {value}
          </span>
          <svg width="12" height="7" viewBox="0 0 12 7" style={{ marginTop: 2 }}>
            <path d="M6 7L0 0h12z" fill={HM.ink} />
          </svg>
        </div>
      )}
      <div
        style={{
          height,
          borderRadius: height / 2,
          background: `linear-gradient(90deg, ${HM.emerald} 0%, ${HM.emerald} 22%, ${HM.amber} 46%, ${HM.amber} 56%, ${HM.rose} 80%, ${HM.rose} 100%)`,
          opacity: 0.92,
          boxShadow: `inset 0 0 0 1px ${rgba("#000", 0.2)}`,
        }}
      />
      {showTicks && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 9,
          }}
        >
          {ticks.map(([n, lbl], i) => (
            <div
              key={i}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems:
                  i === 0 ? "flex-start" : i === 3 ? "flex-end" : "center",
              }}
            >
              <span style={{ fontFamily: HM.mono, fontSize: 10, color: HM.ink4 }}>
                {n}
              </span>
              {lbl && (
                <span
                  style={{
                    fontFamily: HM.mono,
                    fontSize: 9.5,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                    color: HM.ink3,
                    marginTop: 2,
                  }}
                >
                  {lbl}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
