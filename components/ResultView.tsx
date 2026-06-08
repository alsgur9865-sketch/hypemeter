// File: hypemeter/components/ResultView.tsx
// 결과 화면 — claude.ai/design "Signal Spectrum" result 포팅.
// 124px 카운트업 점수 + 스펙트럼 마커 + Claim→GAP→Observable 커넥터 +
// 2×2 evidence 그리드. 하단에 공유 액션(Hype Card PNG 다운로드 / 링크 복사)을
// 추가하고, 캡처용 1080×1350 HypeCard를 화면 밖에 숨겨 렌더한다.

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toPng } from "html-to-image";
import HypeCard from "@/components/HypeCard";
import {
  HM,
  rgba,
  scoreBand,
  claimTypeLabel,
  useCountUp,
  useReveal,
  SPLabel,
  SourceBadge,
  Disclaimer,
  Wordmark,
  Arrow,
  HM_SOURCES,
} from "@/components/hype-ui";
import type { AnalysisRecord } from "@/lib/db";

export default function ResultView({ data }: { data: AnalysisRecord }) {
  const router = useRouter();
  const band = scoreBand(data.hype_score);
  const C = band.color;
  const { value, replay } = useCountUp(data.hype_score, { duration: 1600 });
  const shown = useReveal(140);
  // 가독성 — source별로 다양하게 최대 4개(2×2 그리드)만 노출.
  // 같은 source(예: LinkedIn 다수)가 몰리지 않도록 source별 대표 1개를 먼저 채운다.
  const shownEvidence = (() => {
    const bySource = new Map<string, (typeof data.evidence)[number]>();
    for (const e of data.evidence) {
      if (!bySource.has(e.source)) bySource.set(e.source, e);
    }
    const diverse = Array.from(bySource.values());
    const rest = data.evidence.filter((e) => !diverse.includes(e));
    return [...diverse, ...rest].slice(0, 4);
  })();

  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasContrast = Boolean(data.claim_summary && data.evidence_summary);

  // 화면 밖 HypeCard를 PNG로 캡처해 다운로드
  async function handleDownload() {
    if (!cardRef.current) return;
    setBusy(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        width: 1080,
        height: 1350,
        pixelRatio: 1,
        backgroundColor: HM.bg,
      });
      const link = document.createElement("a");
      link.download = `hypemeter-${data.id.slice(0, 8)}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("[ResultView] image export failed:", err);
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
      console.error("[ResultView] copy failed:", err);
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: HM.bg }}>
      <div
        style={{
          maxWidth: 1060,
          margin: "0 auto",
          width: "100%",
          fontFamily: HM.sans,
          color: HM.ink,
          padding: "40px 48px 44px",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          gap: 24,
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
            <SPLabel>Live web data</SPLabel>
          </div>
        </div>

        {/* 뒤로가기 */}
        <a
          onClick={() => router.push("/")}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            color: HM.ink2,
            fontSize: 13,
            textDecoration: "none",
            width: "fit-content",
            cursor: "pointer",
          }}
        >
          <span style={{ fontFamily: HM.mono }}>←</span> Analyze another claim
        </a>

        {/* claim 카드 */}
        <div
          style={{
            border: `1px solid ${HM.hair}`,
            borderRadius: 14,
            padding: "18px 22px",
            background: HM.panel,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <SPLabel>Claim · {claimTypeLabel(data.claim_type)}</SPLabel>
          <p
            style={{
              margin: 0,
              fontSize: 18,
              lineHeight: 1.45,
              color: HM.ink,
              fontWeight: 420,
              textWrap: "pretty",
            }}
          >
            {data.claim}
          </p>
        </div>

        {/* hero: 점수 + 스펙트럼 (클릭 시 카운트업 재생) */}
        <div
          onClick={replay}
          title="Replay"
          style={{
            position: "relative",
            borderRadius: 20,
            padding: "32px 36px 38px",
            cursor: "pointer",
            overflow: "hidden",
            background: `radial-gradient(90% 130% at 75% 0%, ${rgba(C, 0.16)} 0%, transparent 60%), ${HM.panel}`,
            border: `1px solid ${rgba(C, 0.22)}`,
            boxShadow: `inset 0 0 80px ${rgba(C, 0.08)}`,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
              marginBottom: 30,
            }}
          >
            <div>
              <SPLabel>Hype Score</SPLabel>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  color: C,
                  fontFamily: HM.mono,
                  fontVariantNumeric: "tabular-nums",
                  letterSpacing: "-0.04em",
                  lineHeight: 0.85,
                  marginTop: 10,
                }}
              >
                <span
                  style={{
                    fontSize: 124,
                    fontWeight: 600,
                    textShadow: `0 0 46px ${rgba(C, 0.45)}`,
                  }}
                >
                  {value}
                </span>
                <span
                  style={{
                    fontSize: 28,
                    fontWeight: 500,
                    color: HM.ink3,
                    marginLeft: 4,
                  }}
                >
                  /100
                </span>
              </div>
            </div>
            <div style={{ textAlign: "right", paddingBottom: 16 }}>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "7px 14px",
                  borderRadius: 999,
                  border: `1px solid ${rgba(C, 0.4)}`,
                  background: rgba(C, 0.12),
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    background: C,
                    boxShadow: `0 0 10px ${C}`,
                  }}
                />
                <span
                  style={{
                    fontSize: 15,
                    fontWeight: 600,
                    color: C,
                    letterSpacing: "-0.01em",
                  }}
                >
                  {data.verdict}
                </span>
              </div>
            </div>
          </div>

          {/* 스펙트럼 밴드 */}
          <div style={{ position: "relative", paddingTop: 16 }}>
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
            <div
              style={{
                height: 12,
                borderRadius: 6,
                background: `linear-gradient(90deg, ${HM.emerald} 0%, ${HM.emerald} 22%, ${HM.amber} 46%, ${HM.amber} 56%, ${HM.rose} 80%, ${HM.rose} 100%)`,
                opacity: 0.92,
                boxShadow: `inset 0 0 0 1px ${rgba("#000", 0.2)}`,
              }}
            />
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 9,
              }}
            >
              {(
                [
                  ["0", "Low gap"],
                  ["30", ""],
                  ["60", ""],
                  ["100", "High gap"],
                ] as ReadonlyArray<readonly [string, string]>
              ).map(([n, lbl], i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems:
                      i === 0 ? "flex-start" : i === 3 ? "flex-end" : "center",
                  }}
                >
                  <span
                    style={{ fontFamily: HM.mono, fontSize: 10, color: HM.ink4 }}
                  >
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
          </div>
        </div>

        {/* claim → gap → evidence 커넥터 (요약 둘 다 있을 때만) */}
        {hasContrast && (
          <div
            style={{
              border: `1px solid ${HM.hair}`,
              borderRadius: 16,
              padding: "24px 28px",
              background: HM.panel,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ flex: "0 1 auto", maxWidth: "40%", minWidth: 0 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    marginBottom: 8,
                  }}
                >
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 2,
                      background: HM.amber,
                    }}
                  />
                  <span
                    style={{
                      fontFamily: HM.mono,
                      fontSize: 10,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: HM.amber,
                    }}
                  >
                    Claim
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: HM.mono,
                    fontSize: 22,
                    fontWeight: 600,
                    color: HM.ink,
                    letterSpacing: "-0.01em",
                    overflowWrap: "anywhere",
                  }}
                >
                  {data.claim_summary}
                </div>
              </div>

              <div
                style={{
                  flex: "1 1 auto",
                  minWidth: 40,
                  position: "relative",
                  height: 40,
                  display: "flex",
                  alignItems: "center",
                }}
              >
                <div
                  style={{
                    position: "relative",
                    width: "100%",
                    height: 3,
                    borderRadius: 2,
                    background: rgba(HM.ink, 0.1),
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: `${value}%`,
                      borderRadius: 2,
                      background: `linear-gradient(90deg, ${HM.amber}, ${C})`,
                      transition: "width .08s linear",
                      boxShadow: `0 0 12px ${rgba(C, 0.5)}`,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: -22,
                      transform: "translateX(-50%)",
                      fontFamily: HM.mono,
                      fontSize: 11,
                      fontWeight: 600,
                      color: C,
                      whiteSpace: "nowrap",
                    }}
                  >
                    GAP ≫
                  </div>
                </div>
              </div>

              <div
                style={{
                  flex: "0 1 auto",
                  maxWidth: "40%",
                  minWidth: 0,
                  textAlign: "right",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    marginBottom: 8,
                    justifyContent: "flex-end",
                  }}
                >
                  <span
                    style={{
                      fontFamily: HM.mono,
                      fontSize: 10,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                      color: HM.emerald,
                    }}
                  >
                    Observable
                  </span>
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: 2,
                      background: HM.emerald,
                    }}
                  />
                </div>
                <div
                  style={{
                    fontFamily: HM.mono,
                    fontSize: 22,
                    fontWeight: 600,
                    color: HM.ink,
                    letterSpacing: "-0.01em",
                    overflowWrap: "anywhere",
                  }}
                >
                  {data.evidence_summary}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* reasoning */}
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <SPLabel>Reasoning</SPLabel>
          <p
            style={{
              margin: 0,
              fontSize: 15,
              lineHeight: 1.6,
              color: HM.ink2,
              textWrap: "pretty",
            }}
          >
            {data.reasoning}
          </p>
        </div>

        {/* evidence 그리드 */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <SPLabel>Evidence · {shownEvidence.length} sources</SPLabel>
          {shownEvidence.length === 0 ? (
            <p
              style={{
                margin: 0,
                border: `1px dashed ${HM.hair2}`,
                borderRadius: 14,
                padding: "16px 18px",
                background: HM.bg,
                fontSize: 13,
                color: HM.ink3,
              }}
            >
              No evidence items were attached to this analysis.
            </p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 12,
              }}
            >
              {shownEvidence.map((e, i) => {
                const s = HM_SOURCES[e.source] || {
                  label: e.source,
                  tint: HM.ink3,
                  mark: "?",
                };
                return (
                  <div
                    key={`${e.url}-${i}`}
                    style={{
                      border: `1px solid ${HM.hair}`,
                      borderRadius: 14,
                      padding: "16px 18px",
                      background: HM.bg,
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      opacity: shown ? 1 : 0,
                      transform: shown ? "none" : "translateY(10px)",
                      transition: `opacity .5s ease ${0.5 + i * 0.1}s, transform .5s ease ${0.5 + i * 0.1}s`,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 11,
                      }}
                    >
                      <SourceBadge source={e.source} size={30} />
                      <span
                        style={{
                          fontFamily: HM.mono,
                          fontSize: 11,
                          letterSpacing: "0.1em",
                          textTransform: "uppercase",
                          color: s.tint,
                        }}
                      >
                        {s.label}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 540,
                        color: HM.ink,
                        letterSpacing: "-0.01em",
                      }}
                    >
                      {e.title}
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        color: HM.ink3,
                        lineHeight: 1.5,
                        flex: 1,
                      }}
                    >
                      {e.snippet}
                    </div>
                    <a
                      href={e.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        fontFamily: HM.mono,
                        fontSize: 11.5,
                        color: HM.ink2,
                        textDecoration: "none",
                      }}
                    >
                      Source <Arrow />
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 공유 액션 */}
        <div style={{ display: "flex", gap: 12 }}>
          <button
            onClick={handleDownload}
            disabled={busy}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 12,
              border: "none",
              background: HM.ink,
              color: HM.bg,
              fontFamily: HM.sans,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              cursor: busy ? "default" : "pointer",
              opacity: busy ? 0.6 : 1,
            }}
          >
            {busy ? "Generating…" : "Download Hype Card"}
          </button>
          <button
            onClick={handleCopyLink}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 12,
              border: `1px solid ${HM.hair2}`,
              background: "transparent",
              color: HM.ink2,
              fontFamily: HM.sans,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: "-0.01em",
              cursor: "pointer",
            }}
          >
            {copied ? "Copied!" : "Copy link"}
          </button>
        </div>

        {/* 푸터 */}
        <div
          style={{ marginTop: 4, paddingTop: 20, borderTop: `1px solid ${HM.hair}` }}
        >
          <Disclaimer id={data.id} />
        </div>
      </div>

      {/* 캡처용 숨김 Hype Card (화면 밖) */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          left: -99999,
          top: 0,
          pointerEvents: "none",
        }}
      >
        <div ref={cardRef}>
          <HypeCard data={data} />
        </div>
      </div>
    </main>
  );
}
