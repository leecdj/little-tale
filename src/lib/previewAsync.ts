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

/**
 * 요약 응답이 **쓸 수 있는가** — `outline20`이 실질적으로 채워졌는가.
 *
 * ## 왜 200 응답도 실패로 봐야 하나 (2026-07-30 파이프라인 감사 F7)
 * `chat-summary-titles`가 200을 주더라도 `outline20`이 비면 `authoredPagesInRange()`가
 * **항상 null**을 반환한다 → 저작본 48조합(6테마×4배경×2분기)이 통째로 우회되고
 * `generate-story-pages`의 레거시 LLM 폴백으로 조용히 강등된다.
 * 그 책은 `factPack`도 없어 **아이 답변이 반영되지 않은 일반화된 책**이 된다.
 *
 * 예전 코드는 HTTP 상태만 봐서 이 경우를 성공으로 처리했고, 사용자에게는
 * "제목을 직접 입력해주세요"만 떴다 — 강등 사실이 전달되지 않았다.
 */
export function isSummaryUsable(summary: unknown): boolean {
  const o = (summary as { outline20?: unknown } | null | undefined)?.outline20;
  return Array.isArray(o) && o.length > 0;
}

/**
 * 완성표시(`status='completed'`)를 찍어도 되는가 — **전량이 있을 때만** 참.
 *
 * ## 배경 (2026-07-26 감사 P0-6)
 * 결제 핸들러는 뒷이야기 텍스트 복구를 2회 시도하고 **실패해도 그대로** `dbCompleteStory`를
 * 불렀다. 그래서 결제 순간에 지하철 진입·전화·화면잠금이 겹치면(60초 생성 중 흔하다)
 * **4페이지 + 백지 16페이지가 "완성책"으로 영구 확정**됐다.
 * 복구 배너는 세션 state 의존이라 새로고침하면 사라지고, 재열람 self-heal은 **이미지만**
 * 고쳐서(없는 페이지는 그 필터에 안 걸림) 영영 4페이지였다. 환불 사유 1순위.
 *
 * ## 왜 새 status 값을 안 쓰나
 * `stories.status`에 `CHECK (status IN ('in-progress','completed'))` 제약이 있어 새 값은
 * 마이그레이션이 필요하다. 이 프로젝트에서 마이그레이션은 가장 비싼 경로다
 * (CI가 적용 안 함 · 드리프트 이력 · CLI 인증 차단 → 대시보드 수동 실행).
 * `status`는 그대로 두고 **호출만 게이트**하면 `payment_status`와의 조합으로 이미 식별된다.
 *
 * **수용하는 부작용**: 결제했으나 미완인 책이 책장 "만들던 이야기" 탭에 남는다.
 * "영구히 4페이지인 완성책"보다 낫고, self-heal이 채우면 자동으로 completed로 넘어간다.
 */
export function canMarkCompleted(pageCount: number, expectedTotal: number): boolean {
  return expectedTotal > 0 && pageCount >= expectedTotal;
}

/**
 * 재열람 시 **텍스트** self-heal이 필요한가.
 * 기존 self-heal은 `imagePrompt는 있는데 imageUrl이 없는` 페이지만 고쳤다 —
 * 애초에 존재하지 않는 페이지는 그 필터에 걸리지 않는다.
 */
export function needsTextSelfHeal(
  loadedPageCount: number,
  expectedTotal: number,
  paymentStatus: string | null | undefined,
): boolean {
  return paymentStatus === "paid" && loadedPageCount > 0 && loadedPageCount < expectedTotal;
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
  /** [T7 결정론 컬럼] 배경·소품 고정 디스크립션 — Edge가 넣어주면 그대로 통과 전달 */
  scenery?: string;
  props?: string[];
  /**
   * [사물 샷 사전 생성 2026-09-02] 미리 구운 그림을 고르는 열쇠(`objectShotArt.ts`).
   * 🔴 새로 만든 필드가 아니다 — Edge의 `buildSceneSpecForPage`가 **처음부터 실어 보내던 것**인데
   *    이 타입만 좁게 적혀 있어 화면이 못 읽었다(`companionSceneSpec.ts` 끝의 spread로 확인).
   *    ⚠️ **쪽 번호(`page`)는 여기 없다** — 그건 sceneSpec의 형제 필드로 다닌다. 처음에 확인 없이
   *    넷을 한 문장으로 묶어 적었다가 기능이 통째로 안 도는 상태를 만들었다(검수가 잡았다).
   *    값이 없으면 미리 구운 그림을 안 쓴다(현행).
   */
  shot?: string;
  theme?: string;
  seed?: number;
  branch?: number;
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

/**
 * 결제했는데 책이 **비어 있는가** — 결제 후 복구 화면을 띄울지의 단일 판정.
 *
 * 왜 별도 함수인가: `needsTextSelfHeal`은 `loadedPageCount > 0`을 전제해서 **0페이지를 안 잡는다**.
 * 실결제는 Toss 리다이렉트로 앱이 언마운트되고, 복귀한 `/preview/:id`는 DB의 pages만 읽는데
 * 그 시점 DB가 비어 있으면 페이지가 정확히 0이 된다(2026-07-31 실결제 첫 시도에서 재현).
 * 그때 "완성됐어요"를 띄우면 **돈 낸 사람에게 거짓말**이 되므로 이 판정으로 화면을 가른다.
 */
export function paidBookIsEmpty(loadedPageCount: number, hasPaid: boolean): boolean {
  return hasPaid && loadedPageCount === 0;
}

/**
 * 세션 사본을 이 책의 복구에 써도 되는가 — **같은 책일 때만** true.
 *
 * `generatedStorybook`은 탭 전역 키라 어느 책의 사본인지 표식이 없으면 알 수 없다.
 * 표식 없는 구버전 사본도 거부한다: **틀린 책을 보여주느니 빈 책이 낫다**(검수 지적 2026-07-31).
 */
export function canRestoreFromSession(
  cachedStoryId: string | null | undefined,
  currentStoryId: string | null | undefined,
): boolean {
  if (!cachedStoryId || !currentStoryId) return false;
  return cachedStoryId === currentStoryId;
}

/**
 * 결제 후 뒷이야기 배달에 쓸 생성 바디 — **지금 책의 base일 때만** 그대로 쓴다.
 *
 * `storyGenRequestBase`도 `generatedStorybook`처럼 **탭 전역 키**다. 방금 B책을 만든 탭에서
 * 책장의 A책(결제됨·쪽 모자람)을 열면 배달이 B책 base를 집어 들고, `base.storyId`(B)로 서버에
 * 물어 **B책 본문을 A책에 저장**한다(실사고 2026-10-07 · be81eae5 4~10쪽 = 5c20d2bd).
 * 다른 책이거나 표식이 없으면 base를 버리고 지금 책 id만 보낸다 — 서버가 stories row에서
 * 재료를 채운다(Toss 복귀 새 탭과 같은 경로). 지금 책 id를 모르면 대조할 수 없어 종전대로 쓴다.
 */
export function paidDeliveryBase(
  base: Record<string, unknown>,
  currentStoryId: string | null | undefined,
): Record<string, unknown> {
  if (!currentStoryId) return base;
  if (base.storyId === currentStoryId) return base;
  return { storyId: currentStoryId };
}
