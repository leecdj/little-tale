/**
 * beatEnricher.ts — STORY_GEN_V2 "beat 장면화" enricher (pure logic).
 *
 * 진단 근거 (docs/superpowers/plans/2026-07-03-book-gen-craft-experiment-results.md):
 *   병목 = Planner의 beat 산문-craft(요약 → "장면 지시서"). enricher를 강/최신 모델로 돌리면
 *   A 3.25 → ~6.0 (B 손-outline 6.03 ≈). 실측 사다리:
 *     gpt-4o(은퇴) 3.6 · gpt-5.4-mini 3.1 · **gpt-5.5-low 5.88** · Claude 5.63 · 사람 6.03.
 *   → enricher = gpt-5.5 (reasoning_effort=low; ~27s 레이턴시라 프론트 타임아웃 상향과 함께 배선).
 *
 * 이 모듈은 순수 로직만 담당: (a) 요청 바디, (b) 프롬프트 messages(범위 지정 가능), (c) beat-only
 * range-clamp merge(drift=0), (d) sanity 게이트. 실제 fetch·fail-open은 generate-story-pages/index.ts에서
 * (렌더 직전 per-range enrich, 2026-07-03 미리보기 async split에서 chat-summary→page-gen 이관).
 *
 * ⚠️ 프롬프트 = 스크래치패드 검증본(E1a_v3fast) craft 규칙 그대로. 단 검증본이 **하드코딩**했던
 *   별이 소재("과일 가게·노래하는 포도·요정…")·주인공명은 **factPack에서 파생**으로 일반화했다
 *   (안 그러면 모든 책에 별이 소재가 주입되는 버그). craft(장면지시·darkest·감정금지·발명금지·few-shot)는 불변.
 * ⚠️ gpt-5.5는 custom temperature를 거부 → temperature 파라미터 생략(필수).
 */

import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
export const ENRICHER_MODEL = "gpt-5.5";

export interface EnrichItem {
  page: number;
  beat?: string;
  [k: string]: unknown;
}
interface FactPackLike {
  mustInclude?: string[];
  childElements?: string[];
  [k: string]: unknown;
}
interface ChatMessage { role: string; content: string }

/** enrich할 페이지 범위(pageNumber, 양끝 포함). 미리보기 async 2+18 split에서 씀. */
export interface EnrichRange { start: number; end: number }

/** 이미 확정된 앞부분(포그라운드) 원고. 백그라운드 enrich가 seam beat를 재탕 안 하게 문맥으로 준다. */
export interface EnrichPriorPage { pageNumber: number; storyText: string }

/**
 * enrich fetch 타임아웃(ms)을 범위 크기에 비례해 정한다 — fail-open 근본원인 수정.
 *
 * 근본원인(2026-07-04): 고정 30s(인라인 시절 잔재)에 배포 gpt-5.5-low(~40-50s, 로컬 27s보다 느림)가 걸려
 * 백그라운드 배치 enrich가 fail-open → 뒷쪽 전체가 raw 요약 beat로 회귀 = judge 3.3~4.0(복불복). page-gen
 * 내부(async 백그라운드)라 프론트 타임아웃 압박이 없으므로 대범위엔 넉넉히 준다.
 *   - 포그라운드 소범위(≤4장, 보통 2장): ~15-20s → 30s cap 충분.
 *   - 백그라운드 대범위(5장+): ~40-50s → 120s cap(2배 여유, fail-open 제거).
 * ⚠️ 총 wall-clock = 120s(enrich) + 110s(gen) + 30s(repair) = 260s. Supabase Free 150s 초과 → **Pro(400s) 필요**.
 * cap이지 고정대기가 아님(응답 오면 즉시 반환) — 너무 낮은 게(=fail-open) 위험, 높은 건 안전 쪽.
 */
export function enrichTimeoutForRange(range?: EnrichRange): number {
  const pageCount = range ? range.end - range.start + 1 : STORYBOOK_PAGE_COUNT;
  return pageCount <= 4 ? 30_000 : 120_000;
}

/** gpt-5.5 fast 설정. temperature 생략(모델이 custom temp 거부). */
export function buildEnricherRequestBody(messages: ChatMessage[]): Record<string, unknown> {
  return {
    model: ENRICHER_MODEL,
    reasoning_effort: "low",       // latency lever: hidden reasoning 최소화
    max_completion_tokens: 3000,
    response_format: { type: "json_object" },
    messages,
    // temperature: (의도적으로 없음 — gpt-5.5가 non-default temperature를 400으로 거부)
  };
}

const SYSTEM = `너는 4-6세(sprout) 그림책 편집자다. ${STORYBOOK_PAGE_COUNT}페이지 outline의 각 페이지 'beat'(줄거리 한 줄)를 '장면 지시서'로 다시 쓴다.

목표: 각 beat를 [구체적 동작 + 감각 묘사(소리·냄새·촉감·빛) + 짧은 대사 또는 신체 반응] 형태의 현재형 장면 한 컷으로 바꾼다.

규칙:
1. 감정 단어(행복·슬픔·기쁨·사랑·설렘·감동 등) 절대 쓰지 마라 — 감정은 동작·표정·몸짓·감각으로만 보여준다.
2. 대사는 짧고 4-6세 아이 말투. 매 페이지 대사 1개 권장(따옴표).
3. pageRole을 존중한다:
   - darkest = 조용하고 가라앉은 어두운 장면(춤·파티·즐거움 금지). 갈등이 몸으로 느껴지게.
   - climax = 아이 고유 요소가 해결의 열쇠로 작동하는 장면.
   - coda = 여운 있는 장면, 교훈 직접 서술 금지.
4. ★새 약속·새 소품·새 인물을 발명하지 마라 — 입력 beat와 factPack에 이미 있는 소재만 장면화한다.
5. 원래 beat의 사건과 순서를 바꾸지 마라 — 표현만 장면으로. (단 darkest/climax의 '톤'이 pageRole과 어긋나면 그 톤만 교정 허용.)

기법 예시 (중립 소재 — 내용을 절대 베끼지 말고 '기법'만 배울 것):
- 요약: "토끼가 언덕에 올라 기뻐했어요"
  → 장면: "토끼가 언덕 꼭대기에 폴짝 뛰어올랐다. 발밑에서 풀잎이 사그락거렸다. \\"와, 다 보여!\\" 토끼가 두 귀를 쫑긋 세웠다."
- 요약: "아이가 열쇠를 잃어버려 걱정했어요"
  → 장면: "아이가 텅 빈 주머니를 탁탁 두드렸다. 손끝이 차갑게 식었다. \\"열쇠가… 없어.\\" 아이가 발끝만 내려다봤다."

출력: {"pages":[{"page":N,"beat":"장면 지시서 한 컷"}, ...]} 형태의 JSON만 — 요청받은 페이지 번호만 포함. 설명·머리말 없이 JSON만.`;

/** 아이가 만든 소재를 factPack에서 파생(하드코딩 X). mustInclude ∪ childElements dedup. */
function deriveMaterials(factPack: FactPackLike): string[] {
  const set = new Set<string>();
  for (const arr of [factPack?.mustInclude, factPack?.childElements]) {
    for (const e of arr ?? []) { const t = String(e ?? "").trim(); if (t.length >= 2) set.add(t); }
  }
  return [...set];
}

/**
 * ⚠️ sprout(4-6세) 전용. SYSTEM이 "4-6세 아이 말투" 규칙을 담고 있어 Strong(6-8세)에 쓰면 대사가 퇴행한다.
 *   호출부(generate-story-pages/index.ts, 2026-07-03 미리보기 async split에서 chat-summary→page-gen 이관)가
 *   storyLevel==='sprout'에서만 호출한다(절대룰 #5). Strong 확장 시 레벨별 분기 필요.
 */
export function buildBeatEnricherMessages(
  outline20: EnrichItem[],
  factPack: FactPackLike,
  range?: EnrichRange,
  priorPages?: EnrichPriorPage[],
): { system: string; user: string } {
  const materials = deriveMaterials(factPack);
  const materialsLine = materials.length ? materials.join(", ") : "(factPack에 명시된 소재 없음 — 입력 beat의 소재만 사용)";
  const total = (outline20 ?? []).length;
  const beats = (outline20 ?? []).map((o) =>
    `p${o.page} [pageRole=${o.pageRole ?? "-"}, tension=${o.tensionLevel ?? "-"}, emotion=${o.emotion ?? "-"}]: ${o.beat ?? ""}`
  ).join("\n");
  const factExcerpt = factPack ? JSON.stringify(factPack).slice(0, 1200) : "";
  // range가 있으면 전체 outline은 문맥(플롯·문체 연속성)으로만 주고, 출력은 범위 페이지만 요청.
  const count = range ? range.end - range.start + 1 : total;
  const closing = range
    ? `위 ${total}개 beat는 문맥 참고용이야. 그중 p${range.start}~p${range.end}(총 ${count}개)만 규칙대로 '장면 지시서'로 다시 써서, 그 페이지들만 JSON으로 출력해. 나머지 페이지는 출력하지 마.`
    : `위 beat 각각을 규칙대로 '장면 지시서'로 다시 써서 JSON으로 출력해.`;
  // 미리보기 async split: 백그라운드 range enrich가 이미 확정된 앞부분(priorPages)을 재탕하지 않도록
  // 문맥으로 제시 + seam(범위 첫 페이지) beat가 겹치면 진전시키라고 지시. (재탕 근본원인=enricher가
  // 앞부분 흡수 사실을 모른 채 겹치는 beat를 또 장면화. writer-레벨 seam 규칙만으론 1/2 잔존, N=2 근거.)
  // priorPages+range 있을 때만 주입 → full-book/미주입 경로는 byte-동일(검증된 SYSTEM few-shot 불변).
  const foreground =
    range && Array.isArray(priorPages) && priorPages.length > 0
      ? (() => {
          const sorted = [...priorPages].sort((a, b) => a.pageNumber - b.pageNumber);
          const text = sorted.map((p) => `[p${p.pageNumber}]\n${p.storyText}`).join("\n\n");
          const firstP = sorted[0].pageNumber, lastP = sorted[sorted.length - 1].pageNumber;
          return (
            `\n\n[이미 확정된 앞부분 원고 — p${firstP}~p${lastP}]\n${text}\n\n` +
            `⚠️ 위 앞부분은 이미 독자에게 보여준 원고다. 이 범위의 **첫 페이지(p${range.start})** beat가 ` +
            `앞부분이 이미 보여준 사건(첫 발견·첫 만남·첫 위로 등)과 **겹치면**, 겹치는 부분은 이미 끝난 것으로 치고 ` +
            `그 **다음에 벌어지는 새 사건**으로 장면 지시서를 써라 — 앞부분에 나온 장면·대사를 **다시 장면화하지 마라(재탕 금지)**.`
          );
        })()
      : "";
  const user =
    `아이가 만든 소재(이것만 사용): ${materialsLine}.\n\n` +
    `[factPack 발췌]\n${factExcerpt}\n\n` +
    `[전체 outline ${total}개 beat (문맥)]\n${beats}` +
    foreground +
    `\n\n${closing}`;
  return { system: SYSTEM, user };
}

/**
 * enriched의 beat만 원본에 병합. 비-beat 필드는 원본 유지(drift=0 구조적 보장). 원본 불변.
 * range가 주어지면 그 범위(pageNumber 양끝 포함) 밖의 enriched 페이지는 무시한다 —
 * 18장 배치 enrich가 실수로 첫2장(이미 출고된 불변 페이지) beat를 반환해도 덮어쓰지 못하게 막는다.
 */
export function mergeEnrichedBeats(
  original: EnrichItem[],
  enriched: Array<{ page: number; beat: string }>,
  range?: EnrichRange,
): EnrichItem[] {
  const byPage = new Map<number, string>();
  for (const e of enriched ?? []) {
    const p = Number((e as { page: unknown }).page);
    const b = typeof e?.beat === "string" ? e.beat : "";
    if (!Number.isFinite(p) || !b.trim()) continue;
    if (range && (p < range.start || p > range.end)) continue; // range-clamp: 불변 페이지 보호
    byPage.set(p, b);
  }
  return (original ?? []).map((o) => {
    const nb = byPage.get(Number(o.page));
    return nb ? { ...o, beat: nb } : { ...o };
  });
}

/** 소재 커버리지: mustInclude 각 항목의 토큰-stem 중 하나라도 병합 beat에 남아있으면 covered. */
function coreStems(phrase: string): string[] {
  return String(phrase ?? "")
    .split(/\s+/)
    .map((t) => t.replace(/(이야|야|를|을|과|와|가|이|은|는|에게|에|도|해줘|줘)+$/u, ""))
    .filter((t) => t.length >= 2);
}

/**
 * enricher 출력 sanity 게이트. 하나라도 실패 시 index.ts가 원본 outline 유지(fail-open).
 *  - 정확히 STORYBOOK_PAGE_COUNT 페이지
 *  - 모든 beat 비어있지 않음(장면 지시서는 길다 — 4자 미만 = garbage)
 *  - mustInclude 소재 커버리지 ≥ 0.6 (아이 소재가 대부분 살아있어야)
 */
export function checkEnrichSanity(merged: EnrichItem[], mustInclude: string[]): { ok: boolean; reason?: string } {
  if (!Array.isArray(merged) || merged.length !== STORYBOOK_PAGE_COUNT) {
    return { ok: false, reason: `${STORYBOOK_PAGE_COUNT}페이지 아님(${merged?.length ?? 0})` };
  }
  for (const o of merged) {
    if (!o.beat || o.beat.trim().length < 4) return { ok: false, reason: `beat 비어있음/짧음 p${o.page}` };
  }
  const list = (mustInclude ?? []).filter((m) => String(m ?? "").trim().length >= 2);
  if (list.length) {
    const joined = merged.map((o) => o.beat ?? "").join(" ");
    const covered = list.filter((m) => coreStems(m).some((s) => joined.includes(s))).length;
    const coverage = covered / list.length;
    if (coverage < 0.6) return { ok: false, reason: `mustInclude 소재 커버리지 ${coverage.toFixed(2)} < 0.6` };
  }
  return { ok: true };
}
