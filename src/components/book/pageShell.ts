/**
 * 책 "종이 한 장"의 셸 클래스 — 본문·부록·랜딩 시연이 **같은 마감** 위에 서게 하는 단일소스.
 *
 * ⚠️ 왜 `BookPages.tsx`에서 뺐나(2026-08-06): 랜딩 시연(`AppendixDemo`)이 실제 책과 같은
 *    종이를 쓰려면 이 문자열이 필요한데, `BookPages`는 결제 게이트·로더·조각 극장까지 끌고
 *    오는 무거운 모듈이라 첫 화면(LCP) 번들에 얹을 수 없다. 스타일 문자열만 여기로 옮기고
 *    `BookPages`가 재수출하므로 기존 소비자(`AppendixStage`·`AppendixSlotPage` 등)는 그대로다.
 *
 * ⚠️ 리프 **루트**가 아니라 이 셸에 건다. 루트는 react-pageflip이 style을 덮어쓰고
 *    `ref`도 그쪽이 쓴다(DEV-LESSONS "리프 루트의 style").
 */

/** 종이의 마감 — 색을 뺀 전부(모서리·테두리·글꼴). 크림 종이와 흰 종이가 이 값을 공유한다. */
const SHELL_FINISH =
  "h-full relative overflow-hidden rounded-lg border border-black/[0.06] font-sans ";

/** 종이가 지면 위에 떠 있는 그림자 — 세 겹(윗변 하이라이트 · 책등 쪽 · 아래) */
const SHELL_SHADOW =
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),4px_0_24px_-6px_rgba(0,0,0,0.12),0_12px_32px_-8px_rgba(0,0,0,0.18)]";

/** 펼침 왼쪽 종이의 책등 그늘 — 안쪽(오른쪽 변)이 어둡다. */
const SPINE_SHADE_LEFT = " shadow-[inset_-18px_0_24px_-14px_rgba(0,0,0,0.4)]";

/** 펼침 오른쪽 종이의 책등 그늘 — 반대편이다. */
const SPINE_SHADE_RIGHT = " shadow-[inset_18px_0_24px_-14px_rgba(0,0,0,0.4)]";

/**
 * 책 본문·부록의 종이 = **크림 단색**.
 *
 * ⚠️ **단색이다** [편집장 결정 2026-09-03]. 종전 `bg-gradient-to-br from-paper via-white to-paper`
 *    는 가운데가 순백인 그라데이션이었다 — 즉 글 뒤에 밝기 변화가 깔려 있었다.
 *    BDA Dyslexia Style Guide: "Always use single colour backgrounds. Patterned
 *    backgrounds of any style will distract from the text." 색을 크림으로 내리는 것과
 *    그라데이션을 걷는 것이 한 쌍이다(`--book-paper` 주석 참조).
 *    부수 효과 하나: 대비 계산의 «최악값»이 사라졌다. 판면이 단색이므로 이제 종이 대비는
 *    한 값이다(본문 8.47:1 · 대사 4.99:1).
 */
export const PAGE_SHELL = SHELL_FINISH + "bg-book-paper " + SHELL_SHADOW;

/**
 * 랜딩 시연(`AppendixDemo`)의 종이 = **흰 종이**. 마감·그림자는 위와 같고 색만 갈린다.
 *
 * 🔴 **일부러 갈랐다** [편집장 지시 2026-09-04 — "데모책은 하얀색 유지하자, 오늘 책 색톤을
 *    오렌지로 바꿨던데"]. 2026-09-03 크림 전환(`--book-paper` #FAF3E5)이 랜딩까지 따라와
 *    시연 종이가 웜톤으로 돌았는데, 그 시연은 하늘색 섹션(`bg-sky/20`) 위에 놓인 **표지 없는
 *    종이 두 장**이라 크림이 종이가 아니라 «누렇게 변한 것»으로 읽힌다.
 *    근거는 이 파일 밖에도 있다 — `AppendixDemo` 헤더의 편집장 지시(2026-08-06 2차)가
 *    "표면은 제품보다 앞서간다"(구조는 제품을 따르되 마감은 랜딩이 먼저 세운다)이다.
 *
 * ⚠️ 그래서 **구조·잉크는 갈리지 않는다** — 시연은 실제 부록의 펼침·레일·활동과 같은 구조,
 *    같은 잉크(`--book-caption`·`--book-dialogue`)를 계속 쓴다. 갈리는 것은 종이 색 하나뿐이다.
 *    흰 종이는 크림보다 밝으므로 시연 안의 대비는 전부 **올라간다**(실측: `bg-primary/20` 위
 *    `--book-caption` 5.38 → 5.67:1 · `bg-muted/60` 위 본문 11.13 → 11.41:1). 미달 0건.
 */
export const PAGE_SHELL_DEMO = SHELL_FINISH + "bg-paper " + SHELL_SHADOW;

/** 펼침의 왼쪽 종이 — 책등(가운데) 쪽에 그늘이 진다. */
export const PAGE_SHELL_LEFT = PAGE_SHELL + SPINE_SHADE_LEFT;

/** 펼침의 오른쪽 종이 — 책등 쪽 그늘이 반대편이다. */
export const PAGE_SHELL_RIGHT = PAGE_SHELL + SPINE_SHADE_RIGHT;

/** 랜딩 시연 펼침의 왼쪽 종이. */
export const PAGE_SHELL_DEMO_LEFT = PAGE_SHELL_DEMO + SPINE_SHADE_LEFT;

/** 랜딩 시연 펼침의 오른쪽 종이. */
export const PAGE_SHELL_DEMO_RIGHT = PAGE_SHELL_DEMO + SPINE_SHADE_RIGHT;
