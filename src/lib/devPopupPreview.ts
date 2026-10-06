import type { FactPack } from "@/lib/bookTypes";

/**
 * devPopupPreview — dev 전용 팝업 시각 검수 훅. `?_popup=<key>`로 **실제 팝업을 그대로** 연다.
 *
 * ## 왜 필요한가
 * 팝업 7종은 전부 늦은 단계에서만 열린다 — 챗 10문항 완주(제목), 책 생성(편집),
 * 미리보기 도달(결제 2단계), 저장된 책 1권(삭제). 그래서 지금까지 **문구만 리뷰되고
 * 화면은 한 번도 검수되지 않았다.** 전부 보려면 매번 실플로우를 완주해야 하는데
 * LLM·이미지 생성 실비용과 20분이 든다.
 *
 * ## 왜 하네스가 아니라 이 방식인가
 * `/_design`에 팝업 마크업을 복제하면 실물과 어긋난다 — 페이지가 바뀌어도 하네스는
 * 안 따라오므로 "검수했다"가 거짓이 된다(결제 티저 가짜 타일과 같은 함정). 그래서
 * 복제 대신 **진짜 컴포넌트를 진짜 페이지 안에서** 연다.
 *
 * ## 프로덕션 영향
 * `import.meta.env.DEV` 가드로 프로덕션 번들에서는 항상 null → 죽은 코드.
 * 쿼리 파라미터는 dev 서버에서만 해석된다.
 *
 * ## 사용
 *   /my-library?_popup=delete
 *   /story-studio?_popup=title | exit | save | reveal-offer | reveal-wait | reveal-done
 *   /story-studio/preview?_popup=edit | pay-gate | pay-checkout
 *
 * 🔴 `chat-checkout` 은 **챗 경로의 결제 시트**다(`/story-studio?_popup=chat-checkout`).
 *    `pay-checkout` 과 **다른 화면**이다 — 그쪽은 `variant="legacy"`(미리보기 즉시인도)라
 *    값 목록·제목·제공기간 문구가 전부 옛 판으로 뜬다. 라이브에서 묶음이 실제로 뜨는 자리는
 *    챗 결제 벽이므로, 묶음 화면을 검수하려면 **이 키**를 써야 한다.
 *    (2026-10-06 실측 사고: `pay-checkout` 으로 찍어 편집장께 옛 목록을 보여 드렸다.)
 *
 * ⚠️ [③-B 2026-08-14] `pay-account`·`pay-claim` 키를 제거했다 — 그 두 화면(계정 생성 폼·
 *    인라인 승계)이 익명 폐기와 함께 사라졌다. 키만 남기면 열어도 아무것도 안 뜨는
 *    "고장난 검수 링크"가 된다.
 *
 * 티저 3종은 **한 사물의 세 단계**다(봉투 도착 → 밝아짐 → 그림 공개). 셋을 나란히 볼 수 있어야
 * "말풍선이 아니라 하나의 사물로 읽히는가"를 판정할 수 있어서 done 하나로는 부족하다.
 */
export type DevPopupKey =
  | "delete"
  | "title"
  | "exit"
  | "save"
  | "reveal-offer"
  | "reveal-wait"
  | "reveal-done"
  | "edit"
  | "pay-gate"
  | "pay-checkout"
  /**
   * [ADR-0053] Q3 챗 페이월. **다른 키들과 이유가 하나 더 있다** — 이 화면은 문항이
   * 늦어서가 아니라 **Edge 시크릿(`CHAT_PAYWALL_Q3`)이 꺼져 있어서** 안 열린다.
   * 즉 프런트만으로는 어떤 방법으로도 도달할 수 없고, 켜기 전에는 검수 자체가 불가능하다.
   */
  | "chat-paywall"
  | "chat-checkout"
  ;

const KEYS: readonly DevPopupKey[] = [
  "delete",
  "title",
  "exit",
  "save",
  "reveal-offer",
  "reveal-wait",
  "reveal-done",
  "edit",
  "pay-gate",
  "pay-checkout",
  "chat-paywall",
  "chat-checkout",
];

/** 현재 URL이 요청한 팝업 키. dev가 아니거나 미지정/오타면 null. */
export function devPopup(): DevPopupKey | null {
  if (!import.meta.env.DEV) return null;
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("_popup");
  return raw && (KEYS as readonly string[]).includes(raw) ? (raw as DevPopupKey) : null;
}

/**
 * `?_lang=en` — **영어 화면을 눈으로 보는 유일한 길**(편집장 지시 2026-09-02).
 *
 * 화면의 언어는 서버가 정해서 응답으로 내려준다(`chatLanguage`). 그래서 dev에서 팝업만
 * 열면 그 값이 없어 **언제나 한국어**로 뜬다 — 영어 화면은 실플로우를 영어로 완주해야만
 * 볼 수 있고, 그건 LLM·이미지 실비용과 20분이 든다. 위 `devPopup`이 팝업에 대해 푼
 * 문제와 **같은 문제**이므로 같은 방식으로 푼다: 하네스를 만들지 않고 진짜 화면을 연다.
 *
 * 🔴 이건 **판정을 대신하지 않는다.** 이 값은 서버 판정을 흉내 낼 뿐이라, 「영어를 골랐을 때
 *    서버가 정말 영어를 주는가」는 여전히 라이브 curl이 답한다. 여기서 보는 것은 그 다음
 *    물음 — 「영어가 왔을 때 화면이 영어로 그려지는가」다.
 *
 * 프로덕션 번들에서는 `import.meta.env.DEV` 가드로 항상 null이다.
 */
export function devLang(): string | null {
  if (!import.meta.env.DEV) return null;
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("_lang");
  return raw === "en" || raw === "ko" ? raw : null;
}

/**
 * `?_state=` — **결제 이후** 미리보기 화면 상태 검수용. 팝업과 같은 이유로 존재한다:
 * 완독 화면은 챗 10문항 완주 + 실결제 + 삽화 20장 생성(실비용·수 분)을 거쳐야만 도달해서
 * 지금까지 문구만 리뷰되고 화면은 사실상 검수 불가였다. 여기서도 하네스에 마크업을
 * 복제하지 않고 **진짜 페이지·진짜 컴포넌트**를 그 상태로 열어 본다.
 *
 * ⚠️ 픽스처가 결함을 가리지 않도록 **최소한만** 주입한다 — 결제 플래그·페이지·배치 종료 표식.
 *    게이트 판정(computeCompletionCard)·레이아웃·색은 전부 실코드가 그대로 계산한다.
 *
 * - `paid-complete` : 삽화 20장 전부 완성 → 완성 카드
 * - `paid-partial`  : 배치가 재시도까지 소진하고 18장에서 멈춤 → 정직한 폴백 카드
 * - `free-drawing`  : **미결제** · 무료 구간을 굽는 중 — 잠금·생성 표현이 동시에 보이는 상태
 * - `free-done`     : **미결제** · 무료 구간 다 그림 — 결제 결정이 서는 그 화면
 *
 * 🔴 `free-*`가 이번에 추가됐다(2026-08-04). 그전엔 키가 paid 둘뿐이라 **미결제 화면을
 *    브라우저로 띄울 경로가 0**이었다 — 잠금 표현이 단위 테스트로만 잠겨 있고 육안 미확인으로
 *    남았다(읽기 위치 바 배치의 "미검증으로 남긴 것"). 미결제는 무료 구간 품질이 걸린 전환
 *    구간이라(절대룰 #6) 검수 불가 상태로 두면 안 된다.
 */
export type DevPreviewStateKey = "paid-complete" | "paid-partial" | "free-drawing" | "free-done";

const STATE_KEYS: readonly DevPreviewStateKey[] = [
  "paid-complete", "paid-partial", "free-drawing", "free-done",
];

/** 이 키가 결제자를 흉내내는가. `free-*`는 결제 플래그를 세우지 않는다. */
export function isPaidDevState(key: DevPreviewStateKey | null): boolean {
  return key === "paid-complete" || key === "paid-partial";
}

export function devPreviewState(): DevPreviewStateKey | null {
  if (!import.meta.env.DEV) return null;
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("_state");
  return raw && (STATE_KEYS as readonly string[]).includes(raw) ? (raw as DevPreviewStateKey) : null;
}

/**
 * 검수용 이야기 메타 — **부록(낱말놀이)을 켜는 데 필요한 최소 입력**.
 *
 * `PreviewStory`의 `hasAppendix`는 `selectAppendixWords({theme, background})`가 낱말을
 * 뽑아 주는지로 갈린다. 그 입력이 `storyData.theme` + `factPack.keyLocations[0]`이라,
 * 이게 없으면 dev 검수 화면엔 **부록 칸이 아예 안 뜬다** — 스트립의 낱말놀이·잠긴 부록
 * 표현을 브라우저로 볼 수 없었다(페이지 스트립 배치의 "미검증으로 남긴 것", 2026-08-04).
 *
 * ⚠️ 값은 **사전에 실재하는 키**여야 한다(`wordDictionary.ts`의 `<theme>/<background>`).
 *    없는 조합을 넣으면 `selectAppendixWords`가 null을 반환해 조용히 부록이 꺼진다 —
 *    픽스처가 "부록 없음"을 정상처럼 보이게 만드는 함정. `appendixThemes()` /
 *    `appendixBackgroundsFor()`가 실재 목록의 진실이다.
 *    샘플 책(《루비와 숲속 친구들》)·샘플 삽화(adventure.advance.*)와 결이 맞는 조합을 쓴다.
 *
 * ⚠️ `FactPack`은 필수 필드가 여럿이라 타입상 다 채운다. **부록 판정이 읽는 건
 *    `keyLocations[0]` 하나뿐**이고 나머지는 형태를 맞추는 값이다 — 여기 값을 늘려
 *    다른 화면까지 픽스처로 굴리지 말 것(픽스처가 결함을 가린다).
 */
export const DEV_PREVIEW_STORY_META: { theme: string; factPack: FactPack } = {
  theme: "adventure",
  factPack: {
    keyLocations: ["숲속 산책길"], // ← 부록 판정이 읽는 유일한 값
    protagonistGoal: "길 잃은 아기 여우를 집에 데려다주기",
    dream: "숲의 모든 친구와 인사하기",
    keyCharacters: [{ name: "아기 여우", role: "helpee", trait: "겁이 많다" }],
    conflictSeed: "해가 지는데 길을 모른다",
    childPreferences: { likes: ["여우"], dislikes: [] },
    mustInclude: [],
  },
};

/** 검수용 삽화 4종 — 쪽마다 다른 URL이어야 한다(바로 아래 `devPreviewPages` 주석 참조). */
const DEV_SAMPLE_SHOTS = [
  "/assets/choice-cards/adventure.advance.0.webp",
  "/assets/choice-cards/adventure.advance.1.webp",
  "/assets/choice-cards/adventure.advance.2.webp",
  "/assets/choice-cards/adventure.advance.3.webp",
] as const;

/**
 * 검수용 본문 — 실제와 같은 길이대여야 페이지 넘김·줄바꿈을 제대로 본다.
 * `?_lang=en`이면 영어 본문으로 연다 — 틀만 영어이고 본문이 한국어면 캡처로 판정이 안 된다.
 */
/**
 * 🔴 **저작된 줄바꿈이 있어야 한다** [2026-09-03]. 종전 픽스처는 개행이 **0개**인 한 문단이었다 —
 *    실제 480쪽은 전부 «한 줄 = 한 호흡»으로 끊겨 있고 렌더러도 그 줄을 블록으로 세운다
 *    (`bookProse.ts`). 개행이 없으면 줄 사이 여백(`mt-[0.28em]`)·왼끝 앵커·접힘선이
 *    전부 화면에 나타나지 않아, **조판 결함을 픽스처가 가린다.**
 *    줄 수(6~8)와 대사 비율(1/3)도 실측 분포에 맞춘다 — 쪽당 중앙 6줄, 대사 줄 33.1%.
 */
const DEV_PAGE_TEXT: Record<string, string> = {
  ko: [
    "빗방울이 하나둘 떨어지기 시작했어요.",
    "톡, 톡.",
    "어느새 소나기가 세차게 쏟아졌지요.",
    "개울물도 금세 불어나 길을 막았어요.",
    "아기 여우가 오돌오돌 떨었어요.",
    "“무서워?”",
    "“조금……”",
    "“괜찮아. 같이 있잖아!”",
  ].join("\n"),
  en: [
    "Raindrops started to fall one by one.",
    "Plop, plop.",
    "Soon, the rain came pouring down.",
    "The stream quickly swelled and blocked the path.",
    "The little fox shivered and shook.",
    "“Are you scared?”",
    "“A little…”",
    "“It’s okay. We’re together!”",
  ].join("\n"),
};
export function devPreviewPages(imagesDone: number, totalPages: number, language?: string) {
  return Array.from({ length: totalPages }, (_, i) => ({
    number: i + 1,
    content: DEV_PAGE_TEXT[language === "en" ? "en" : "ko"],
    imagePrompt: "scene",
    // 실제 에셋을 쓴다 — 빈 사각형이면 카드 주변 여백·대비를 실물로 판정할 수 없다.
    // ⚠️ **쪽마다 다른 URL**이어야 한다. 전 쪽에 같은 URL을 주면 페이월 티저 그리드(URL을 key로
    //    쓴다)가 duplicate key 경고를 뿜어, 있지도 않은 결함처럼 보인다 — 프로덕션은 쪽마다
    //    다른 Storage URL이라 재현되지 않는 **픽스처 아티팩트**다(2026-08-04 실측).
    imageUrl: i < imagesDone ? DEV_SAMPLE_SHOTS[i % DEV_SAMPLE_SHOTS.length] : undefined,
    isGeneratingImage: false,
  }));
}

/**
 * 팝업이 데이터 없이는 빈 껍데기로 보이는 경우에 쓸 검수용 샘플.
 * 실제 값과 같은 **길이대**여야 줄바꿈·잘림을 제대로 검수할 수 있다.
 */
export const DEV_POPUP_SAMPLE = {
  storyTitle: "루비와 숲속 친구들",
  authorName: "지우",
  summary:
    "루비는 숲에서 길을 잃은 아기 여우를 만났어요. 무서웠지만 손을 내밀었고, 둘은 함께 집으로 가는 길을 찾았답니다.",
  titleSuggestions: ["루비와 길 잃은 아기 여우", "숲속에서 만난 작은 친구", "루비의 용감한 하루"],
  /**
   * `?_lang=en`일 때의 짝. 🔴 **지어낸 문장이 아니라 프로덕션이 실제로 내려준 값**이다
   * (2026-09-02 `chat-summary-titles` curl · adventure s0A). 픽스처를 지어내면 화면은 앞뒤가
   * 맞아 보이는데 실물과 다를 수 있고, 이 리포는 인공 픽스처가 결함을 가린 이력이 있다.
   * ⚠️ 여기 제목들이 «직역처럼» 읽히는 것은 픽스처 탓이 아니다 — 실제로 그렇고, 그 재저작이
   *    이 일의 5단계다. 픽스처가 그것까지 정직하게 보여 주는 편이 낫다.
   * ⚠️ 처음엔 family s0A(생일 파티 이야기)를 썼는데, 그 요약의 한 낱말이 **법적 가드**
   *    (`legalDocs.test.ts` L3 — 나이 관련 입력 수단이 없는지 보는 검사)에 걸렸다.
   *    가드를 좁히지 않고 **표본을 바꿨다** — 영어 산문이 늘수록 그 가드가 오탐할 자리이지만,
   *    법적 가드를 내 편의로 좁히는 것이 그 오탐보다 훨씬 나쁘다.
   */
  en: {
    storyTitle: "The Shiny Acorn Crown",
    summary:
      "At the end of the forest path, something bright was at a big tree. Byeoli went to find it. " +
      "Byeoli tiptoed past the leaf piles and a sleeping bear under the tree! " +
      "Finding the acorn crown made today feel like a picture book.",
    titleSuggestions: [
      "What Was That Shiny Thing?",
      "The Acorn Crown in the Tree Hole",
      "The Shiny Acorn Crown",
    ],
  },
  /** reveal-done: 주인공 공개(done) 카드 검수용 — 실제 생성 없이 그려지는 연출·빛 스윕만 본다 */
  portraitUrl: "/assets/choice-cards/adventure.advance.2.webp",
  // [회상 제거 2026-08-02] recall 키·recallMessages 샘플 삭제 — 조각 회상(S9)이 챗에서
  // 빠졌다. 조각 연출 검수는 미리보기 조각 극장(PR-2) 쪽 시임으로 옮긴다.
} as const;
