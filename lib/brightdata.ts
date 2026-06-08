// File: hypemeter/lib/brightdata.ts
// Bright Data SERP API 클라이언트.
// 전략: SERP API 단일 zone(hypemeter_serp)으로 4개 source를 모두 커버한다.
//   source별로 Google 검색 쿼리에 site: 필터를 걸어 출처를 분리:
//     - linkedin_jobs     → site:linkedin.com/jobs
//     - serp_news         → 일반 웹 검색 (뉴스/기사)
//     - glassdoor_reviews → site:glassdoor.com
//     - reddit            → site:reddit.com
// USE_MOCK_EVIDENCE=true 이거나 토큰이 없으면 mock 데이터로 폴백.

export type EvidenceSource =
  | "linkedin_jobs"
  | "serp_news"
  | "glassdoor_reviews"
  | "reddit";

export interface EvidenceItem {
  source: EvidenceSource;
  url: string;
  title: string;
  snippet: string;
  fetchedAt: string;
  // 채용공고/리뷰 등 정량 데이터가 있으면 여기에.
  metrics?: Record<string, number | string>;
}

// Bright Data Direct API 엔드포인트 (SERP API는 이 엔드포인트로 호출)
const BRIGHTDATA_REQUEST_ENDPOINT = "https://api.brightdata.com/request";

// SERP 호출 타임아웃 (ms). 한 번의 분석에서 소스 여러 개를 순차 호출하고
// route의 maxDuration=60 안에 들어와야 하므로 개별 호출은 짧게 끊는다.
const SERP_TIMEOUT_MS = 12000;

// 환경 변수 기반 mock 토글 — 토큰 없거나 명시적으로 mock이면 mock.
function isMockMode(): boolean {
  if (process.env.USE_MOCK_EVIDENCE === "true") return true;
  if (!process.env.BRIGHT_DATA_API_TOKEN) return true;
  return false;
}

// ============================================================
// 실호출 — Bright Data SERP API (5/26 이후 활성화)
// ============================================================

// source별 Google 검색 URL 구성. brd_json=1 로 파싱된 JSON 응답 요청.
function buildSearchUrl(query: string, source: EvidenceSource): string {
  // site: 필터로 출처를 분리 (SERP API 한 zone으로 4개 source 커버)
  const siteFilter: Record<EvidenceSource, string> = {
    linkedin_jobs: "site:linkedin.com/jobs ",
    serp_news: "",
    glassdoor_reviews: "site:glassdoor.com ",
    reddit: "site:reddit.com ",
  };
  const fullQuery = `${siteFilter[source]}${query}`.trim();

  const params = new URLSearchParams({
    q: fullQuery,
    brd_json: "1", // Bright Data가 파싱된 JSON으로 응답
    num: "10",
    hl: "en",
    gl: "us",
  });
  return `https://www.google.com/search?${params.toString()}`;
}

// SERP API JSON 응답 타입 (필요한 필드만)
interface SerpOrganicItem {
  link?: string;
  url?: string;
  title?: string;
  description?: string;
  snippet?: string;
}
interface SerpJsonResponse {
  organic?: SerpOrganicItem[];
  news?: SerpOrganicItem[];
}

// Bright Data SERP API 실호출 (Direct API: POST /request)
async function fetchFromSerp(
  query: string,
  source: EvidenceSource,
): Promise<EvidenceItem[]> {
  const token = process.env.BRIGHT_DATA_API_TOKEN;
  const zone = process.env.BRIGHT_DATA_SERP_ZONE;
  if (!token || !zone) {
    throw new Error(
      "BRIGHT_DATA_API_TOKEN or BRIGHT_DATA_SERP_ZONE is not set in .env.local.",
    );
  }

  const searchUrl = buildSearchUrl(query, source);

  // Bright Data SERP API — Direct API 호출 (Bearer 토큰 인증)
  // AbortSignal.timeout으로 느린 응답을 강제로 끊어 route 전체 타임아웃을 방지.
  let res: Response;
  try {
    res = await fetch(BRIGHTDATA_REQUEST_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        zone,
        url: searchUrl,
        format: "raw", // 응답 body는 brd_json=1 덕분에 파싱된 JSON 문자열로 옴
      }),
      signal: AbortSignal.timeout(SERP_TIMEOUT_MS),
    });
  } catch (err) {
    // 타임아웃/네트워크 오류 — 호출자(route)에서 잡아 graceful degradation 처리
    // 환경에 따라 타임아웃이 TimeoutError 또는 AbortError로 올라올 수 있음.
    if (
      err instanceof Error &&
      (err.name === "TimeoutError" || err.name === "AbortError")
    ) {
      throw new Error(
        `Bright Data SERP API timed out after ${SERP_TIMEOUT_MS}ms (source=${source}).`,
      );
    }
    throw err;
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Bright Data SERP API error ${res.status}: ${detail.slice(0, 300)}`,
    );
  }

  const rawBody = await res.text();
  return parseSerpResponse(rawBody, source);
}

// brd_json=1 응답(JSON 문자열)을 EvidenceItem[]로 변환.
function parseSerpResponse(
  rawBody: string,
  source: EvidenceSource,
): EvidenceItem[] {
  let data: SerpJsonResponse;
  try {
    data = JSON.parse(rawBody) as SerpJsonResponse;
  } catch {
    // brd_json 미적용 등으로 HTML이 온 경우 — 빈 결과 반환 (상위에서 처리)
    return [];
  }

  const results = data.organic ?? data.news ?? [];
  if (results.length === 0) {
    // 파싱은 됐지만 결과가 비었음 — 디버그를 위해 경고 (조용히 넘기지 않음)
    console.warn(
      `[brightdata] No organic/news results parsed for source=${source}.`,
    );
  }
  const now = new Date().toISOString();

  return results
    .map(
      (r): EvidenceItem => ({
        source,
        url: r.link ?? r.url ?? "",
        title: r.title ?? "(untitled result)",
        snippet: r.description ?? r.snippet ?? "",
        fetchedAt: now,
      }),
    )
    .filter((item) => item.url.length > 0)
    .slice(0, 5); // evidence 카드는 source당 최대 5개면 충분
}

// ============================================================
// Mock 데이터 (USE_MOCK_EVIDENCE=true 또는 토큰 없을 때)
// 데모 시나리오에 맞춰 가짜 evidence 반환.
// ============================================================

const MOCK_EVIDENCE: Record<EvidenceSource, EvidenceItem[]> = {
  linkedin_jobs: [
    {
      source: "linkedin_jobs",
      url: "https://www.linkedin.com/jobs/example/tesla-ai-engineer",
      title: "AI Engineer — Tesla (Palo Alto, CA)",
      snippet:
        "Tesla currently lists 412 open positions tagged AI/ML across all locations.",
      fetchedAt: new Date().toISOString(),
      metrics: { open_positions: 412, monthly_velocity: 18 },
    },
  ],
  serp_news: [
    {
      source: "serp_news",
      url: "https://example.com/news/tesla-hiring",
      title: "Tesla announces ambitious AI hiring plan",
      snippet:
        "CEO stated the company will hire 3,000 AI engineers within the year.",
      fetchedAt: new Date().toISOString(),
    },
  ],
  glassdoor_reviews: [
    {
      source: "glassdoor_reviews",
      url: "https://www.glassdoor.com/Reviews/Tesla-Reviews-E43129.htm",
      title: "Tesla — interview pace slowing per recent reviews",
      snippet:
        "Several recent interview reports mention extended hiring freezes in AI/ML teams.",
      fetchedAt: new Date().toISOString(),
    },
  ],
  reddit: [
    {
      source: "reddit",
      url: "https://www.reddit.com/r/teslamotors/example",
      title: "Reddit discussion — Tesla AI hiring claims",
      snippet:
        "Community thread comparing the announcement to actual job listings.",
      fetchedAt: new Date().toISOString(),
    },
  ],
};

// ============================================================
// Public API — 라우트에서 호출하는 진입점
// ============================================================

export async function fetchEvidence(
  query: string,
  source: EvidenceSource,
): Promise<EvidenceItem[]> {
  if (isMockMode()) {
    // Bright Data SERP API (mock 단계)
    return MOCK_EVIDENCE[source];
  }
  // Bright Data SERP API (실호출) — 모든 source를 SERP로 라우팅
  return fetchFromSerp(query, source);
}
