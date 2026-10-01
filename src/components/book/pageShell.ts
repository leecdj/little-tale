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

/**
 * 리프 한 장의 **기하**(모서리·테두리·글꼴) — 색도 그림자도 없다. 크림 종이와 흰 종이가 이 값을
 * 공유하고, 「종이가 아닌 리프」(속마음 질문 분리안 §13.2)도 같은 기하 위에 선다.
 *
 * 🔴 `export`한 이유(2026-10-02, 스펙 §13.2): 속마음 질문 분리안 A·B는 **바탕색·그림자를 갈면서도
 *    리프의 기하는 그대로여야 한다** — react-pageflip이 넘기는 물건이 쪽마다 다른 모서리를 가지면
 *    펼침이 어긋난다. 이 문자열을 저쪽에 베껴 쓰면 radius 토큰이 바뀌는 날 두 벌이 갈린다.
 *    색·그림자는 아래 네 상수(`PAGE_SHELL*`)가, 기하는 이 하나가 쥔다.
 */
export const PAGE_SHELL_FINISH =
  "h-full relative overflow-hidden rounded-lg border border-black/[0.06] font-sans ";
const SHELL_FINISH = PAGE_SHELL_FINISH;

/**
 * 종이가 지면 위에 떠 있는 그림자 — 세 겹(윗변 하이라이트 · 옆 · 아래). **낱장 전용.**
 *
 * 🔴 **한 요소에 `shadow-*`를 두 번 걸면 안 된다**(실측 2026-09-05). 종전엔 펼침 종이가
 *    `PAGE_SHELL + SPINE_SHADE_LEFT`처럼 이 값과 책등 그늘을 **문자열로 이어 붙였는데**,
 *    둘 다 `box-shadow`를 쓰는 유틸리티라 뒤에 온 하나만 살고 **앞의 세 겹이 통째로 죽었다.**
 *    브라우저 실측(랜딩 시연 왼쪽 종이)에서 계산값이 책등 inset 하나뿐이었다:
 *      `rgba(0,0,0,0.4) -18px 0 24px -14px inset` — 하이라이트도 낙하 그림자도 없다.
 *    typecheck·test·빌드가 전부 통과하므로 **육안으로만 잡히는 조용한 실패**다(DESIGN.md
 *    §4의 «불투명도 수식어» 사고와 같은 부류).
 *    → 그래서 겹이 여럿인 자리는 **완성된 `shadow-[...]` 리터럴 하나**로 쓴다. 아래 셋이
 *      각각 그 리터럴이고, 이어 붙이는 형태는 이 파일에서 사라졌다.
 *
 * ⚠️ **템플릿 문자열로 조립하지 말 것.** Tailwind는 소스에 **그대로 적힌** 클래스만 만든다 —
 *    `shadow-[${A},${B}]`로 조립하면 스캐너가 못 보고 클래스 자체가 생성되지 않는다.
 *    중복이 눈에 거슬려도 세 리터럴을 각각 적어 두는 이유다.
 */
const SHELL_SHADOW =
  "shadow-[inset_0_1px_0_rgba(255,255,255,0.6),4px_0_24px_-6px_rgba(0,0,0,0.12),0_12px_32px_-8px_rgba(0,0,0,0.18)]";

/**
 * 펼침 **왼쪽** 종이 — 책등 그늘(안쪽 = 오른쪽 변)까지 **한 리터럴에** 담는다.
 * 옆 낙하 그림자는 낱장과 달리 **바깥(왼쪽)으로** 진다(`-4px`) — 펼친 책에서 빛이 바깥으로
 * 떨어지는 방향이고, 안쪽으로 지면 어차피 오른쪽 종이 밑에 깔려 보이지 않는다.
 */
const SPREAD_SHADOW_LEFT =
  " shadow-[inset_0_1px_0_rgba(255,255,255,0.6),inset_-18px_0_24px_-14px_rgba(0,0,0,0.4),-4px_0_24px_-6px_rgba(0,0,0,0.12),0_12px_32px_-8px_rgba(0,0,0,0.18)]";

/** 펼침 **오른쪽** 종이 — 그늘도 낙하도 왼쪽 종이의 거울이다. */
const SPREAD_SHADOW_RIGHT =
  " shadow-[inset_0_1px_0_rgba(255,255,255,0.6),inset_18px_0_24px_-14px_rgba(0,0,0,0.4),4px_0_24px_-6px_rgba(0,0,0,0.12),0_12px_32px_-8px_rgba(0,0,0,0.18)]";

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

/*
 * ── 펼침 두 장 ───────────────────────────────────────────────────────────────
 * 🔴 아래 넷은 `PAGE_SHELL`/`PAGE_SHELL_DEMO`에서 **파생하지 않는다.** 그 둘은 이미
 *    `SHELL_SHADOW`를 달고 있어서, 거기에 책등 그늘을 더하면 `shadow-*`가 둘이 되고
 *    앞의 것이 죽는다(위 `SHELL_SHADOW` 주석의 실측). 그래서 마감·색만 공유하고
 *    그림자는 **펼침 전용 리터럴**을 통째로 쓴다.
 */

/** 펼침의 왼쪽 종이 — 책등(가운데) 쪽에 그늘이 지고, 낙하는 바깥으로. */
export const PAGE_SHELL_LEFT = SHELL_FINISH + "bg-book-paper" + SPREAD_SHADOW_LEFT;

/** 펼침의 오른쪽 종이 — 그늘도 낙하도 반대편이다. */
export const PAGE_SHELL_RIGHT = SHELL_FINISH + "bg-book-paper" + SPREAD_SHADOW_RIGHT;

/** 랜딩 시연 펼침의 왼쪽 종이. */
export const PAGE_SHELL_DEMO_LEFT = SHELL_FINISH + "bg-paper" + SPREAD_SHADOW_LEFT;

/** 랜딩 시연 펼침의 오른쪽 종이. */
export const PAGE_SHELL_DEMO_RIGHT = SHELL_FINISH + "bg-paper" + SPREAD_SHADOW_RIGHT;
