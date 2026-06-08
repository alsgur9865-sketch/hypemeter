// File: hypemeter/components/HypeCard.tsx
// 공유용 Hype Card — 1080×1350 세로형 소셜 이미지 (항상 다크 테마).
// 브랜드 마크 + claim-type pill + Hype Score/verdict(스펙트럼 밴드) +
// 주장 vs 증거 대조 + 한 줄 reasoning + 푸터. 최종값으로 렌더 →
// html-to-image로 캡처해 PNG로 내보낸다 (ResultView가 캡처).

"use client";

import {
  HM,
  rgba,
  scoreBand,
  claimTypeLabel,
  SpectrumBand,
  Wordmark,
} from "@/components/hype-ui";
import type { AnalysisRecord } from "@/lib/db";

export default function HypeCard({ data }: { data: AnalysisRecord }) {
  const band = scoreBand(data.hype_score);
  const C = band.color;
  const hasContrast = Boolean(data.claim_summary && data.evidence_summary);

  return (
    <div
      style={{
        width: 1080,
        height: 1350,
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
        background: `radial-gradient(80% 60% at 78% 8%, ${rgba(C, 0.18)} 0%, transparent 58%), ${HM.bg}`,
        fontFamily: HM.sans,
        color: HM.ink,
        padding: "72px 76px",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* 옅은 프레임 */}
      <div
        style={{
          position: "absolute",
          inset: 28,
          border: `1px solid ${HM.hair}`,
          borderRadius: 36,
          pointerEvents: "none",
        }}
      />

      {/* 헤더 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Wordmark scale={1.7} />
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 12,
            padding: "12px 22px",
            borderRadius: 999,
            border: `1px solid ${HM.hair2}`,
            background: HM.panel,
          }}
        >
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 17,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: HM.ink2,
            }}
          >
            {claimTypeLabel(data.claim_type)}
          </span>
        </span>
      </div>

      {/* claim */}
      <div style={{ marginTop: 64 }}>
        <span
          style={{
            fontFamily: HM.mono,
            fontSize: 17,
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            color: HM.ink3,
          }}
        >
          The Claim
        </span>
        <p
          style={{
            margin: "18px 0 0",
            fontSize: 33,
            lineHeight: 1.34,
            fontWeight: 460,
            color: HM.ink,
            letterSpacing: "-0.015em",
            textWrap: "pretty",
          }}
        >
          {data.claim}
        </p>
      </div>

      {/* score */}
      <div style={{ marginTop: 56 }}>
        <span
          style={{
            fontFamily: HM.mono,
            fontSize: 17,
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            color: HM.ink3,
          }}
        >
          Hype Score
        </span>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            marginTop: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              color: C,
              fontFamily: HM.mono,
              fontVariantNumeric: "tabular-nums",
              letterSpacing: "-0.045em",
              lineHeight: 0.82,
            }}
          >
            <span
              style={{
                fontSize: 232,
                fontWeight: 600,
                textShadow: `0 0 70px ${rgba(C, 0.5)}`,
              }}
            >
              {data.hype_score}
            </span>
            <span
              style={{ fontSize: 52, fontWeight: 500, color: HM.ink3, marginLeft: 8 }}
            >
              /100
            </span>
          </div>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 12,
              padding: "13px 24px",
              borderRadius: 999,
              border: `1px solid ${rgba(C, 0.45)}`,
              background: rgba(C, 0.13),
              marginBottom: 30,
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: 6,
                background: C,
                boxShadow: `0 0 14px ${C}`,
              }}
            />
            <span
              style={{
                fontSize: 25,
                fontWeight: 600,
                color: C,
                letterSpacing: "-0.01em",
              }}
            >
              {data.verdict}
            </span>
          </div>
        </div>
        <div style={{ marginTop: 30 }}>
          <SpectrumBand value={data.hype_score} height={16} />
        </div>
      </div>

      {/* 주장 vs 증거 대조 */}
      {hasContrast && (
        <div
          style={{
            marginTop: 52,
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: 28,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 11,
                marginBottom: 14,
              }}
            >
              <span
                style={{ width: 11, height: 11, borderRadius: 3, background: HM.amber }}
              />
              <span
                style={{
                  fontFamily: HM.mono,
                  fontSize: 16,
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
                fontSize: 34,
                fontWeight: 600,
                color: HM.ink,
                letterSpacing: "-0.01em",
                overflowWrap: "anywhere",
              }}
            >
              {data.claim_summary}
            </div>
          </div>
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 44,
              fontWeight: 600,
              color: C,
              letterSpacing: "-0.03em",
            }}
          >
            ≫
          </span>
          <div style={{ textAlign: "right", minWidth: 0 }}>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 11,
                marginBottom: 14,
                justifyContent: "flex-end",
              }}
            >
              <span
                style={{
                  fontFamily: HM.mono,
                  fontSize: 16,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: HM.emerald,
                }}
              >
                Observable
              </span>
              <span
                style={{
                  width: 11,
                  height: 11,
                  borderRadius: 3,
                  background: HM.emerald,
                }}
              />
            </div>
            <div
              style={{
                fontFamily: HM.mono,
                fontSize: 34,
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
      )}

      {/* reasoning + 푸터 */}
      <div style={{ marginTop: "auto" }}>
        <p
          style={{
            margin: 0,
            fontSize: 22,
            lineHeight: 1.5,
            color: HM.ink2,
            textWrap: "pretty",
          }}
        >
          {data.reasoning}
        </p>
        <div
          style={{
            marginTop: 30,
            paddingTop: 26,
            borderTop: `1px solid ${HM.hair}`,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontSize: 15,
              color: HM.ink4,
              maxWidth: 720,
              lineHeight: 1.45,
            }}
          >
            Reflects a gap between a public claim and publicly observable
            evidence. Not financial advice; no wrongdoing alleged.
          </span>
          <span
            style={{
              fontFamily: HM.mono,
              fontSize: 15,
              color: HM.ink3,
              whiteSpace: "nowrap",
              marginLeft: 24,
            }}
          >
            hypemeter · {data.id.slice(0, 8)}
          </span>
        </div>
      </div>
    </div>
  );
}
