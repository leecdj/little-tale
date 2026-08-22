/**
 * paywallText.ts — 텍스트 페이월(ADR-0019 C안) 순수 로직.
 * IO 없음 → node --test 단위 검증(paymentGate.ts와 같은 모델).
 *
 * 설계(스펙 docs/superpowers/specs/2026-07-30-text-paywall-c-implementation.md):
 * 유료 본문은 "보관"이 아니라 **재계산**이다 — 저작 경로는 {theme, variationSeed,
 * allAnswers, heroName}의 순수 함수(buildAuthoredBookOutputs)이므로, 응답에서
 * storyText를 제거해도 결제 시점에 서버가 같은 함수로 즉시(0 LLM 콜) 재유도한다.
 */
import { FREE_PREVIEW_PAGES } from "./paymentGate.ts";
import { buildAuthoredBookOutputs } from "./prompts/companionBook.ts";
import type { QaPair } from "./prompts/companionGameState.ts";

/**
 * 응답 outline20에서 유료 범위(page > freePages)의 storyText를 제거한다.
 * beat·sceneSpec·pageRole 등 나머지 필드는 유지 — 본문이 아니고(연출·이미지 지시),
 * 무료 fg 조립과 이미지 경로가 소비한다.
 * 원본 배열은 변경하지 않는다(호출부가 응답 직전에 치환).
 */
export function stripPaidStoryText<T extends Record<string, unknown>>(
  outline: T[] | null | undefined,
  freePages: number = FREE_PREVIEW_PAGES,
): { outline: T[]; strippedCount: number } {
  let strippedCount = 0;
  const out = (outline ?? []).map((row) => {
    const page = typeof row.page === "number" ? row.page : Number(row.page);
    if (Number.isInteger(page) && page > freePages && typeof row.storyText === "string") {
      strippedCount++;
      const { storyText: _omit, ...rest } = row;
      return rest as unknown as T;
    }
    return row;
  });
  return { outline: out, strippedCount };
}

/**
 * 이 텍스트 생성 요청이 서버측 결제 확인을 필요로 하는가.
 * - 범위 없음 = 전체 15장 요청 → 게이트(fail-closed — requiresPaidGate의 판정 불가 규칙과 동일 철학).
 * - 범위 끝이 무료 구간 안(end <= freePages) → 무료(절대룰 #6 — 이 경로는 절대 막지 않는다).
 */
export function requiresTextPaidGate(
  pageRange: { start: number; end: number } | undefined | null,
  freePages: number = FREE_PREVIEW_PAGES,
): boolean {
  if (!pageRange) return true;
  return pageRange.end > freePages;
}

/** stories.pages 행 형태(클라 serializePagesForDb·syncPagesToDb와 같은 계약). */
export interface DbPageRow {
  pageNumber: number;
  content: string;
  imagePrompt: string | null;
  imageUrl: string | null;
  sceneSpec?: unknown;
}

/**
 * 재유도 무결성 체크섬(설계검토 v2 위험 3-D) — 재유도한 무료 구간(p1~N)이 DB에 이미 있는
 * 같은 페이지 본문과 일치하는가. 무료 구간은 요약 시점 outline에서 클라가 그대로 저장했으므로
 * (backupPagesBeforeCheckout), 재유도가 올바른 입력이면 **문자 단위로 같아야 한다**.
 * 불일치 = answers/seed가 요약 시점과 어긋났다는 신호 → 조용히 다른 책을 배달하지 말고
 * LLM 폴백(fg 문체와 연속)으로 내려가라.
 * 대조 기반이 0페이지면 true(판정 불가 — 재유도 진행) — 로그로 남긴다.
 */
export function freePagesMatch(
  existing: unknown,
  rederivedFree: DbPageRow[],
): { ok: boolean; comparedCount: number } {
  const rows: Array<{ pageNumber?: unknown; content?: unknown }> = Array.isArray(existing)
    ? (existing as Array<{ pageNumber?: unknown; content?: unknown }>)
    : [];
  const byPage = new Map(
    rows
      .filter((r) => typeof r?.pageNumber === "number" && typeof r?.content === "string" && (r.content as string).trim())
      .map((r) => [r.pageNumber as number, (r.content as string).trim()]),
  );
  let compared = 0;
  for (const r of rederivedFree) {
    const dbText = byPage.get(r.pageNumber);
    if (dbText === undefined) continue;
    compared++;
    if (dbText !== r.content.trim()) return { ok: false, comparedCount: compared };
  }
  return { ok: true, comparedCount: compared };
}

/**
 * beat → 이미지 씬 텍스트. ⚠️ src/lib/previewAsync.ts sceneFromBeat의 서버 포트 —
 * 두 구현의 드리프트는 paywallText.test.ts의 동일 케이스 스냅샷이 잡는다(설계검토 v1 위험 7).
 */
export function sceneFromBeat(beat: string): string {
  return (beat ?? "")
    .replace(/\([^)]*\)/g, "")
    .replace(/(첫 번째|두 번째)\s*위기:.*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 재유도에 필요한 stories 컬럼 묶음. */
export interface RederiveSource {
  theme?: unknown;
  variation_seed?: unknown;
  answers?: unknown;
  character_data?: unknown;
  /**
   * [번역 2026-08-22] 아이가 고른 책 언어(`stories.language`). **결정론 계약이 여기 걸린다** —
   * 미리보기는 chat-summary-titles가 이 언어로 만들었는데 재유도가 안 넘기면 **결제한 사람만
   * 한국어 본문**을 받는다. 같은 입력 = 같은 본문이 성립하려면 언어도 같은 입력이다.
   */
  language?: unknown;
}

/**
 * 결제된 스토리의 유료 본문을 저작 경로로 재유도한다.
 * 반환 null = 재유도 불가(레거시 시드 없음·답변 없음·범위에 미저작 페이지) → 호출부는 LLM 폴백.
 *
 * ⚠️ 결정론 계약: 같은 입력이면 chat-summary-titles가 strip 전에 만든 outline20과
 * 같은 storyText가 나온다(둘 다 buildAuthoredBookOutputs — R10 계약 테스트가 고정).
 */
export function rederiveAuthoredPages(
  src: RederiveSource,
  range: { start: number; end: number },
): DbPageRow[] | null {
  const seed = typeof src.variation_seed === "number" ? src.variation_seed : null;
  const answers = Array.isArray(src.answers) ? (src.answers as QaPair[]) : null;
  if (seed === null || !answers || answers.length === 0) return null;

  const heroName =
    src.character_data && typeof (src.character_data as { name?: unknown }).name === "string"
      ? ((src.character_data as { name: string }).name)
      : undefined;

  let outline20: Array<Record<string, unknown>>;
  try {
    outline20 = buildAuthoredBookOutputs({
      theme: typeof src.theme === "string" && src.theme ? src.theme : "adventure",
      variationSeed: seed,
      allAnswers: answers,
      heroName,
      language: typeof src.language === "string" ? src.language : undefined,
    }).outline20;
  } catch (e) {
    console.warn("[paywallText] 재유도 실패 — LLM 폴백:", e instanceof Error ? e.message : String(e));
    return null;
  }

  const byPage = new Map(outline20.map((r) => [r.page as number, r]));
  const out: DbPageRow[] = [];
  for (let n = range.start; n <= range.end; n++) {
    const row = byPage.get(n);
    const text = typeof row?.storyText === "string" ? row.storyText.trim() : "";
    if (!text) return null; // 하나라도 미저작 → 전체 LLM 폴백(부분 혼합은 문체가 갈라진다)
    out.push({
      pageNumber: n,
      content: text,
      imagePrompt: sceneFromBeat(typeof row?.beat === "string" ? row.beat : "") || null,
      imageUrl: null,
      ...(row?.sceneSpec ? { sceneSpec: row.sceneSpec } : {}),
    });
  }
  return out;
}
