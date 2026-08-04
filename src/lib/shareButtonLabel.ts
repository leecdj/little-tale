/**
 * shareButtonLabel.ts — 공유 버튼이 **실제로 하는 일**을 말하게 한다 (순수 로직).
 *
 * ## 왜 (2026-08-04 편집장 지적)
 *
 * "공유하기 눌러서 바로 카톡으로 안 되나?" — **이미 된다.** `shareOrCopy`는 `navigator.share`를
 * 먼저 부르고, 폰에서는 그게 OS 공유 시트(카톡·메시지 포함)를 연다. 데스크톱엔 그 API가 없어
 * 클립보드로 떨어진다.
 *
 * 문제는 문구였다. 옛 라벨은 `activeShareUrl ? "링크 복사" : "책 공유"` —
 * **링크가 한 번 만들어졌다는 이유만으로** 라벨이 "링크 복사"로 굳었다. 폰에서도 그렇게 보이니
 * 눌러도 복사만 될 것처럼 읽혔고, 그래서 편집장이 "카톡 공유가 없다"고 본 것이다.
 * 동작은 맞는데 **버튼이 자기 일을 잘못 말하고 있었다.**
 *
 * ## 규칙: 기기가 무엇을 할 수 있는지로만 정한다
 * - 공유 시트가 있으면(폰) → 언제나 **"책 공유"**
 * - 없으면(데스크톱) → 언제나 **"링크 복사"** (그게 실제로 일어나는 일이다)
 * - 만드는 중 → **"만드는 중…"**
 *
 * `activeShareUrl`은 라벨에서 뺐다 — 그 값은 "링크가 존재한다"일 뿐 **버튼이 무엇을 하는지와
 * 무관**하다(두 번째 탭도 똑같이 공유 시트를 연다).
 */

/** 이 기기에 OS 공유 시트가 있는가. SSR·테스트 환경에서도 안전하게 false. */
export function canNativeShare(nav?: { share?: unknown } | null): boolean {
  const n = nav ?? (typeof navigator !== 'undefined' ? navigator : null);
  return typeof (n as { share?: unknown } | null)?.share === 'function';
}

export function shareButtonLabel(opts: { nativeShare: boolean; isSharing: boolean }): string {
  if (opts.isSharing) return '만드는 중…';
  return opts.nativeShare ? '책 공유' : '링크 복사';
}
