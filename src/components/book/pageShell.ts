/**
 * 책 "종이 한 장"의 셸 클래스 — 본문·부록·랜딩 시연이 **같은 종이** 위에 서게 하는 단일소스.
 *
 * ⚠️ 왜 `BookPages.tsx`에서 뺐나(2026-08-06): 랜딩 시연(`AppendixDemo`)이 실제 책과 같은
 *    종이를 쓰려면 이 문자열이 필요한데, `BookPages`는 결제 게이트·로더·조각 극장까지 끌고
 *    오는 무거운 모듈이라 첫 화면(LCP) 번들에 얹을 수 없다. 스타일 문자열만 여기로 옮기고
 *    `BookPages`가 재수출하므로 기존 소비자(`AppendixStage`·`AppendixSlotPage` 등)는 그대로다.
 *
 * ⚠️ 리프 **루트**가 아니라 이 셸에 건다. 루트는 react-pageflip이 style을 덮어쓰고
 *    `ref`도 그쪽이 쓴다(DEV-LESSONS "리프 루트의 style").
 */
/**
 * ⚠️ **단색이다** [편집장 결정 2026-09-03]. 종전 `bg-gradient-to-br from-paper via-white to-paper`
 *    는 가운데가 순백인 그라데이션이었다 — 즉 글 뒤에 밝기 변화가 깔려 있었다.
 *    BDA Dyslexia Style Guide: "Always use single colour backgrounds. Patterned
 *    backgrounds of any style will distract from the text." 색을 크림으로 내리는 것과
 *    그라데이션을 걷는 것이 한 쌍이다(`--book-paper` 주석 참조).
 *    부수 효과 하나: 대비 계산의 «최악값»이 사라졌다. 판면이 단색이므로 이제 종이 대비는
 *    한 값이다(본문 8.47:1 · 대사 4.99:1).
 */
export const PAGE_SHELL =
  "h-full relative overflow-hidden rounded-lg border border-black/[0.06] font-sans " +
  "bg-book-paper " +
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),4px_0_24px_-6px_rgba(0,0,0,0.12),0_12px_32px_-8px_rgba(0,0,0,0.18)]";

/** 펼침의 왼쪽 종이 — 책등(가운데) 쪽에 그늘이 진다. */
export const PAGE_SHELL_LEFT =
  PAGE_SHELL + " shadow-[inset_-18px_0_24px_-14px_rgba(0,0,0,0.4)]";

/** 펼침의 오른쪽 종이 — 책등 쪽 그늘이 반대편이다. */
export const PAGE_SHELL_RIGHT =
  PAGE_SHELL + " shadow-[inset_18px_0_24px_-14px_rgba(0,0,0,0.4)]";
