/**
 * previewSamplePrefetch.ts — 티저 미리보기 선생성(Q3 답 직후 착수, 오퍼는 Q4 답변 후)의
 * **재사용 판정** 순수 로직.
 *
 * 컴포넌트(StoryStudio) 안의 `ensurePreviewSample`이 이 판정을 쓴다. 판정만 분리한 이유:
 * "같은 입력이면 중복 생성하지 않는다"(비용 0 불변식)를 supabase 없이 테스트하기 위함.
 * 설계: `docs/superpowers/specs/2026-07-20-preview-latency-design.md` §2-B(Q3 티저 지연).
 */

export type PreviewQa = Array<{ question: string; answer: string }>;

/** 착수 지문 — 앞 3개 답변이 미리보기 장면을 결정하므로 그걸로 동일성을 판정한다. */
export function previewSampleKey(qa: PreviewQa): string {
  return JSON.stringify(qa.slice(0, 3).map((x) => ({ q: x.question, a: x.answer })));
}

/**
 * 이미 착수한 것(cachedKey)을 재사용할 수 있는가 = 지문이 같은가.
 * 같으면 재사용(중복 생성 방지), 다르면 새로 착수해야 한다.
 */
export function canReusePreviewSample(cachedKey: string | null, qa: PreviewQa): boolean {
  return cachedKey !== null && cachedKey === previewSampleKey(qa);
}
