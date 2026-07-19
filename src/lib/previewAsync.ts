/**
 * previewAsync.ts — 미리보기 async split(무료 N장 + 나머지) 순수 헬퍼.
 *
 * 흐름(spec 2026-07-03-preview-async-2page-flow):
 *   제목 선택 → PreviewStory에서 첫 N장(무료 미리보기) 포그라운드 생성 → 나머지 텍스트 백그라운드 생성
 *   → 결제 시 텍스트 즉시 해제 + 이미지 생성.
 *
 * 이 흐름은 유일 경로다 — 구 flag(VITE_PREVIEW_ASYNC_FLOW)와 OFF 분기는 제거됐다.
 * 런칭 전이라 롤백 대상 유저가 없어 flag의 목적이 없었고, OFF 분기가 죽은 채로
 * 알려진 버그를 품고 있어 QA 신뢰도만 떨어뜨렸다.
 */

export interface PageRange {
  start: number;
  end: number;
}

/** 포그라운드(무료 미리보기) 범위 = 1..freePreviewPages. */
export function foregroundRange(freePreviewPages: number): PageRange {
  return { start: 1, end: freePreviewPages };
}

/** 백그라운드(결제 후 공개) 범위 = (freePreviewPages+1)..total. */
export function backgroundRange(freePreviewPages: number, total: number): PageRange {
  return { start: freePreviewPages + 1, end: total };
}

/** 텍스트 잠금 여부: 무료 미리보기 범위 밖 페이지는 결제 전까지 잠금. */
export function isTextLocked(pageNumber: number, freePreviewPages: number, hasPaid: boolean): boolean {
  return pageNumber > freePreviewPages && !hasPaid;
}

/** 프론트 페이지 행({number, content})을 edge fn의 priorPages({pageNumber, storyText})로 변환. */
export function toPriorPages(
  pages: Array<{ number: number; content: string }>,
): Array<{ pageNumber: number; storyText: string }> {
  return (pages ?? []).map((p) => ({ pageNumber: p.number, storyText: p.content }));
}

/**
 * freeze 방어: 백그라운드 텍스트가 미완/실패로 일부만 있어도 **결제 후크(잠금 페이지)가 항상 렌더**되도록,
 * 빠진 페이지 번호를 빈 잠금 플레이스홀더로 채워 total 길이 배열을 만든다.
 * 실제 페이지는 그대로 두고 빠진 번호만 `{number, content:""}`. 잠금 UI는 content를 쓰지 않으므로 안전.
 * ⚠️ 미결제(잠금) 렌더 전용 — 결제 후엔 실제 페이지만 렌더한다(플레이스홀더 노출 방지).
 */
export function padWithLockedPlaceholders<T extends { number: number; content: string }>(
  pages: T[],
  total: number,
): T[] {
  const byNumber = new Map((pages ?? []).map((p) => [p.number, p]));
  const out: T[] = [];
  for (let n = 1; n <= total; n++) {
    out.push(byNumber.get(n) ?? ({ number: n, content: "" } as T));
  }
  return out;
}

/** fg+bg 페이지를 번호 기준 dedup·오름차순 병합 (중복 번호는 뒤(bg) 우선). */
export function mergePagesByNumber<T extends { number: number }>(...groups: T[][]): T[] {
  const byNumber = new Map<number, T>();
  for (const g of groups) for (const p of g ?? []) byNumber.set(p.number, p);
  return Array.from(byNumber.values()).sort((a, b) => a.number - b.number);
}

/** 결정론 페이지의 이미지 씬 — beat에서 괄호 연출지시·"…위기:" 메타라벨을 벗겨 깨끗한 씬만 남긴다. */
export function sceneFromBeat(beat: string): string {
  return (beat ?? "")
    .replace(/\([^)]*\)/g, "")            // (연출지시) 제거
    .replace(/(첫 번째|두 번째)\s*위기:.*$/g, "") // 메타라벨 이하 제거
    .replace(/\s+/g, " ")
    .trim();
}

/** _shared/prompts/companionSceneSpec.ts SceneSpec의 프론트 미러(구조 동일 — 소스는 _shared가 진실) */
export type SceneSpecLite = {
  version: 1;
  cast: Array<{ ref: "hero" | "helper" | "helpee"; name: string; expression: string; action?: string }>;
  action: string;
  place?: string;
  crowd: "none" | "distant-few";
  emotion: string;
};

interface OutlineRow { page: number; beat?: string; storyText?: string; sceneSpec?: SceneSpecLite }

/** 범위 전 페이지가 storyText를 가지면 결정론 StoryPageRow[] 반환, 아니면 null(LLM 폴백). */
export function authoredPagesInRange(
  outline20: OutlineRow[],
  range: PageRange,
): Array<{ number: number; content: string; imagePrompt?: string; sceneSpec?: SceneSpecLite; imageUrl: undefined; isGeneratingImage: false }> | null {
  const byPage = new Map((outline20 ?? []).map((r) => [r.page, r]));
  const out = [];
  for (let n = range.start; n <= range.end; n++) {
    const r = byPage.get(n);
    const text = (r?.storyText ?? "").trim();
    if (!text) return null; // 하나라도 미저작 → 폴백
    out.push({
      number: n,
      content: text,
      imagePrompt: sceneFromBeat(r?.beat ?? "") || undefined,
      sceneSpec: r?.sceneSpec,
      imageUrl: undefined as undefined,
      isGeneratingImage: false as const,
    });
  }
  return out;
}
