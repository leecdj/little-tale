/**
 * 완성 동화책 본문 페이지 수 — **서버측** 단일 진실.
 *
 * 공유 링크 발급(create-share-link)이 "책이 온전한가"를 판정할 때 쓴다. 이 값이 없으면
 * 결제 직후 복구 전 레이스에서 **부분 페이지 책이 영구 공개**된다(설계 §9-9).
 *
 * ⚠️ 프런트 상수(src/lib/storyConstants.ts STORYBOOK_PAGE_COUNT)와 반드시 일치해야 한다 —
 * storyPageCountSync.test.ts가 두 파일을 읽어 CI에서 강제한다(pricing.ts와 같은 패턴).
 * 변경 시 두 곳을 같은 커밋에서 바꿀 것.
 */
export const STORYBOOK_PAGE_COUNT = 20;
