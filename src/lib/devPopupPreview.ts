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
 *   /story-studio?_popup=title | exit | save | teaser-done
 *   /story-studio/preview?_popup=edit | pay-account | pay-gate | pay-checkout
 */
export type DevPopupKey =
  | "delete"
  | "title"
  | "exit"
  | "save"
  | "teaser-done"
  | "recall"
  | "edit"
  | "pay-account"
  | "pay-gate"
  | "pay-checkout";

const KEYS: readonly DevPopupKey[] = [
  "delete",
  "title",
  "exit",
  "save",
  "teaser-done",
  "recall",
  "edit",
  "pay-account",
  "pay-gate",
  "pay-checkout",
];

/** 현재 URL이 요청한 팝업 키. dev가 아니거나 미지정/오타면 null. */
export function devPopup(): DevPopupKey | null {
  if (!import.meta.env.DEV) return null;
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("_popup");
  return raw && (KEYS as readonly string[]).includes(raw) ? (raw as DevPopupKey) : null;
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
  /** teaser-done: 티저 그림 공개(done) 카드 검수용 — 실제 생성 없이 팝인·빛 스윕만 본다 */
  teaserImageUrl: "/assets/choice-cards/adventure.advance.2.webp",
  teaserStoryText: "루비는 숲길 끝에서 반짝이는 무언가를 보았어요. 가까이 가 보니, 작은 여우가 웅크리고 있었죠.",
  /** recall(S9): Q10 요약 대기 조각 회상 검수용 — 실플로우 완주 없이 슬라이드쇼만 본다.
   *  id는 실존 webp(위 teaser와 같은 원칙), 라벨은 실제 카드 문구 길이대. */
  recallCards: [
    { id: "adventure.goal.0", label: "반짝이는 보물 찾기" },
    { id: "adventure.helper.1", label: "아기 여우" },
    { id: "adventure.explore.2.a", label: "동굴 속으로" },
    { id: "adventure.rest.3", label: "달빛 아래 쉬기" },
    { id: "adventure.celebrate.0", label: "다 같이 폴짝!" },
  ],
} as const;
