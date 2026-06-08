// File: hypemeter/app/page.tsx
// HypeMeter 입력 화면 — claude.ai/design "Signal Spectrum" Input/Loading 포팅.
// claim 붙여넣기 → /api/analyze 호출 → 응답 id로 /result/[id] 이동.
// 분석 중에는 단계별 체크리스트로 Bright Data 소스 활용을 시각화.

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  HM,
  rgba,
  Wordmark,
  Disclaimer,
  SourceBadge,
  SpectrumBand,
  HM_SOURCES,
} from "@/components/hype-ui";

const MAX = 2000;
const PLACEHOLDER =
  "Tesla announced: “We’re hiring 3,000 AI engineers this year to lead the robotaxi revolution.”";

// 분석 단계 — Bright Data 소스 활용을 단계마다 드러냄 (차별점)
const STEPS: { label: string; sources: string[] }[] = [
  { label: "Parsing the claim", sources: [] },
  { label: "Querying LinkedIn Jobs via Bright Data", sources: ["linkedin_jobs"] },
  { label: "Checking Glassdoor employee reviews", sources: ["glassdoor"] },
  {
    label: "Scanning Reddit & news (Bright Data SERP)",
    sources: ["reddit", "news"],
  },
  { label: "Cross-referencing evidence across sources", sources: [] },
  { label: "Computing Hype Score", sources: [] },
];

export default function Home() {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const router = useRouter();

  async function analyze() {
    if (text.trim().length < 10) {
      setError("Please paste a claim with at least 10 characters.");
      return;
    }
    setError("");
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claim: text.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        // 504/408 = 분석이 maxDuration(60s) 초과로 끊긴 경우
        const msg =
          res.status === 504 || res.status === 408
            ? "Analysis is taking longer than expected. Please try again."
            : (data.error ?? "Failed to analyze the claim.");
        throw new Error(msg);
      }
      const data = await res.json();
      router.push(`/result/${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error.");
      setIsAnalyzing(false);
    }
  }

  if (isAnalyzing) return <ScreenLoading claim={text.trim()} />;
  return (
    <ScreenInput
      value={text}
      error={error}
      onChange={(v) => {
        setText(v);
        if (error) setError("");
      }}
      onSubmit={analyze}
    />
  );
}

// ── 입력 화면 ───────────────────────────────────────────────
function ScreenInput({
  value,
  error,
  onChange,
  onSubmit,
}: {
  value: string;
  error: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
}) {
  const [focus, setFocus] = useState(false);
  const count = value.length;
  const near = count > 1800;

  return (
    <div
      style={{
        width: "100%",
        minHeight: "100vh",
        background: HM.bg,
        fontFamily: HM.sans,
        color: HM.ink,
        padding: "40px 48px 40px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 28,
      }}
    >
      {/* 탑바 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Wordmark />
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              background: HM.emerald,
              boxShadow: `0 0 8px ${rgba(HM.emerald, 0.9)}`,
            }}
          />
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 11,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: HM.ink3,
            }}
          >
            Live web data
          </span>
        </div>
      </div>

      {/* hero */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          maxWidth: 760,
          width: "100%",
          margin: "0 auto",
          gap: 26,
          paddingTop: 8,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 11.5,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: HM.ink3,
            }}
          >
            Evidence Analysis
          </span>
          <h1
            style={{
              margin: 0,
              fontSize: 40,
              lineHeight: 1.12,
              fontWeight: 600,
              letterSpacing: "-0.025em",
              color: HM.ink,
              textWrap: "balance",
            }}
          >
            Reality-check corporate claims against
            <br />
            publicly observable web evidence.
          </h1>
          <div style={{ maxWidth: 440 }}>
            <SpectrumBand value={0} showMarker={false} showTicks={false} height={6} />
          </div>
        </div>

        {/* claim 필드 */}
        <div>
          <div
            style={{
              position: "relative",
              borderRadius: 18,
              background: HM.panel,
              border: `1px solid ${focus ? rgba(HM.ink, 0.55) : error ? rgba(HM.amber, 0.5) : HM.hair}`,
              boxShadow: focus ? `0 0 0 4px ${rgba(HM.ink, 0.08)}` : "none",
              transition: "border-color .15s, box-shadow .15s",
            }}
          >
            <textarea
              value={value}
              maxLength={MAX}
              onChange={(e) => onChange(e.target.value)}
              onFocus={() => setFocus(true)}
              onBlur={() => setFocus(false)}
              placeholder={PLACEHOLDER}
              style={{
                width: "100%",
                minHeight: 168,
                resize: "none",
                boxSizing: "border-box",
                background: "transparent",
                border: "none",
                outline: "none",
                padding: "22px 24px 48px",
                color: HM.ink,
                fontFamily: HM.sans,
                fontSize: 19,
                lineHeight: 1.5,
                letterSpacing: "-0.01em",
              }}
            />
            <div
              style={{
                position: "absolute",
                right: 18,
                bottom: 14,
                fontFamily: HM.mono,
                fontSize: 12,
                color: near ? HM.amber : HM.ink4,
              }}
            >
              {count} / {MAX}
            </div>
          </div>

          {/* 검증 메시지 */}
          <div
            style={{
              minHeight: 20,
              marginTop: 10,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            {error && (
              <>
                <span
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    background: HM.amber,
                  }}
                />
                <span style={{ fontSize: 13, color: HM.amber }}>{error}</span>
              </>
            )}
          </div>
        </div>

        {/* 액션 */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 20,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span
              style={{
                fontFamily: HM.mono,
                fontSize: 11,
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                color: HM.ink3,
              }}
            >
              Powered by live web data
            </span>
            <span style={{ display: "flex", gap: 6 }}>
              {Object.keys(HM_SOURCES).map((k) => (
                <SourceBadge key={k} source={k} size={26} />
              ))}
            </span>
          </div>

          <button
            onClick={onSubmit}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 10,
              cursor: "pointer",
              border: "none",
              borderRadius: 12,
              padding: "14px 26px",
              background: HM.ink,
              color: HM.bg,
              fontFamily: HM.sans,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              transition: "opacity .15s",
            }}
          >
            Analyze claim
            <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
              <path
                d="M3 7.5h8M8 4l4 3.5L8 11"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div
        style={{
          maxWidth: 760,
          width: "100%",
          margin: "0 auto",
          paddingTop: 22,
          borderTop: `1px solid ${HM.hair}`,
        }}
      >
        <Disclaimer />
      </div>
    </div>
  );
}

// ── 로딩 화면 ───────────────────────────────────────────────
function StepIcon({ state }: { state: "done" | "active" | "pending" }) {
  if (state === "done") {
    return (
      <span
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          background: rgba(HM.emerald, 0.16),
          border: `1px solid ${rgba(HM.emerald, 0.5)}`,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path
            d="M2.5 6.2l2.2 2.3L9.5 3.5"
            stroke={HM.emerald}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }
  if (state === "active") {
    return (
      <span
        style={{
          width: 24,
          height: 24,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          style={{ animation: "hm-spin .8s linear infinite" }}
        >
          <circle
            cx="10"
            cy="10"
            r="8"
            fill="none"
            stroke={rgba(HM.ink, 0.15)}
            strokeWidth="2"
          />
          <path
            d="M10 2a8 8 0 0 1 8 8"
            fill="none"
            stroke={HM.ink}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }
  return (
    <span
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        border: `1px solid ${HM.hair2}`,
        display: "inline-block",
        boxSizing: "border-box",
      }}
    />
  );
}

function ScreenLoading({ claim }: { claim: string }) {
  // 단계는 시간에 따라 진행하되 마지막("Computing Hype Score")에서 멈춰 완료를 대기.
  // 실제 라우팅은 부모의 fetch 완료 시점에 일어난다.
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (current >= STEPS.length - 1) return;
    const t = setTimeout(() => setCurrent((c) => c + 1), 1500);
    return () => clearTimeout(t);
  }, [current]);

  const pct = Math.round((current / STEPS.length) * 100);

  return (
    <div
      style={{
        width: "100%",
        minHeight: "100vh",
        background: HM.bg,
        fontFamily: HM.sans,
        color: HM.ink,
        padding: "40px 48px 40px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        gap: 28,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Wordmark />
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              background: HM.emerald,
              boxShadow: `0 0 8px ${rgba(HM.emerald, 0.9)}`,
            }}
          />
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 11,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: HM.ink3,
            }}
          >
            Gathering evidence
          </span>
        </div>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          maxWidth: 720,
          width: "100%",
          margin: "0 auto",
          gap: 30,
        }}
      >
        {/* 분석 중인 claim */}
        <div
          style={{
            border: `1px solid ${HM.hair}`,
            borderRadius: 14,
            padding: "16px 20px",
            background: HM.panel,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 10.5,
              letterSpacing: "0.16em",
              textTransform: "uppercase",
              color: HM.ink3,
            }}
          >
            Analyzing claim
          </span>
          <p
            style={{
              margin: 0,
              fontSize: 15.5,
              lineHeight: 1.45,
              color: HM.ink2,
              textWrap: "pretty",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {claim}
          </p>
        </div>

        {/* 진행 */}
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              marginBottom: 12,
            }}
          >
            <span
              style={{
                fontSize: 21,
                fontWeight: 600,
                letterSpacing: "-0.02em",
                whiteSpace: "nowrap",
              }}
            >
              Gathering live evidence…
            </span>
            <span
              style={{
                fontFamily: HM.mono,
                fontSize: 14,
                color: HM.ink3,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {pct}%
            </span>
          </div>
          <div
            style={{
              height: 4,
              borderRadius: 2,
              background: rgba(HM.ink, 0.1),
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${pct}%`,
                background: HM.ink,
                borderRadius: 2,
                transition: "width .5s cubic-bezier(.2,.7,.3,1)",
              }}
            />
          </div>
        </div>

        {/* 체크리스트 */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          {STEPS.map((s, i) => {
            const state: "done" | "active" | "pending" =
              i < current ? "done" : i === current ? "active" : "pending";
            return (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 16,
                  padding: "15px 4px",
                  borderTop: i === 0 ? "none" : `1px solid ${HM.hair}`,
                  opacity: state === "pending" ? 0.45 : 1,
                  transition: "opacity .3s",
                }}
              >
                <StepIcon state={state} />
                <span
                  style={{
                    flex: 1,
                    fontSize: 16,
                    color:
                      state === "active"
                        ? HM.ink
                        : state === "done"
                          ? HM.ink2
                          : HM.ink3,
                    fontWeight: state === "active" ? 500 : 400,
                    letterSpacing: "-0.01em",
                  }}
                >
                  {s.label}
                  {state === "active" ? "…" : ""}
                </span>
                {state !== "pending" && s.sources.length > 0 && (
                  <span style={{ display: "flex", gap: 6 }}>
                    {s.sources.map((src) => (
                      <SourceBadge key={src} source={src} size={24} />
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          maxWidth: 720,
          width: "100%",
          margin: "0 auto",
          paddingTop: 22,
          borderTop: `1px solid ${HM.hair}`,
        }}
      >
        <Disclaimer />
      </div>
    </div>
  );
}
