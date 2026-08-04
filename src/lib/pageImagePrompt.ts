/**
 * pageImagePrompt.ts — 페이지 삽화를 다시 그릴 때 쓸 **지시문 해석** (순수 로직).
 *
 * ## 왜 필요한가 (2026-08-04 전수 점검 P0)
 *
 * 결제한 책이 `19/20`에서 **영구히** 멈추는 경로가 있었다. 연쇄는 이렇다:
 *
 * 1. 서버 배달이 장면 지시문을 `null`로 저장할 수 있다 —
 *    `generate-story-pages` `imagePrompt: p.sceneDescription ?? null`.
 * 2. 재열람 자동 복구는 **지시문이 있는 페이지만** 다시 그린다(`imagePrompt && !imageUrl`).
 * 3. 수동 "다시 그리기"도 지시문이 없으면 첫 줄에서 종료한다.
 * 4. 그런데 버튼은 항상 렌더돼, 눌러도 아무 반응이 없는 **죽은 버튼**이 됐다.
 *
 * 즉 **결손이 자기 복구 경로를 스스로 지웠다.** 게다가 그 책은 공유 자격(삽화 20장 전부)도
 * 영영 못 채워 바이럴에서 통째로 빠진다.
 *
 * ## 처방: 저장분을 고치지 않고 **읽는 쪽에서** 폴백한다
 *
 * 지시문이 없으면 **그 페이지 본문**을 장면 설명으로 쓴다. 본문은 그 장면을 묘사한 산문이라
 * 그림 지시문으로서 최악의 경우에도 "빈 페이지"보다 낫다. 글자가 그려질 걱정은 없다 —
 * 이미지 프롬프트 조립부가 `NO TEXT IN IMAGE (ABSOLUTE)`를 항상 방출한다
 * (`_shared/prompts/image.ts`).
 *
 * 읽는 쪽을 고른 이유:
 * - **이미 null로 저장된 기존 책들이 마이그레이션 없이 그 자리에서 되살아난다.**
 * - 저장분의 의미가 보존된다(진짜 지시문 vs 본문 폴백이 DB에서 섞이지 않는다).
 * - Edge 변경이 0이라 배포 없이 나간다.
 */

export interface PageImagePromptSource {
  imagePrompt?: string | null;
  content?: string | null;
}

/**
 * 이 페이지를 다시 그릴 때 넘길 장면 지시문. 없으면 `undefined`(= 그릴 수단이 정말 없음).
 *
 * ⚠️ `undefined`를 돌려주는 유일한 경우는 **지시문도 본문도 없는 페이지**다. 그 페이지는
 *    재시도 버튼을 띄우면 안 된다 — 눌러도 되는 게 없는 죽은 버튼이 되기 때문이다.
 */
export function resolvePageImagePrompt(page: PageImagePromptSource | null | undefined): string | undefined {
  const direct = typeof page?.imagePrompt === 'string' ? page.imagePrompt.trim() : '';
  if (direct) return direct;
  const body = typeof page?.content === 'string' ? page.content.trim() : '';
  return body.length > 0 ? body : undefined;
}
