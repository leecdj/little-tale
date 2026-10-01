/** 책에서 나온 말은 {q}로 — 화면에선 “ ” + --book-dialogue 색, 한 줄 독립. */
export type TalkLine = ReadonlyArray<string | { q: string }>;
export type TalkFollowWhen = "바로 대답하면" | "모른다고 하면" | "다른 얘기를 하면";
export interface TalkFollow { when: TalkFollowWhen; say: string }
export interface TalkItem {
  n: 1 | 2;
  /** wish = 소원(도입 마법 장면) · self = 내 마음(위기 장면) · other = 예비(공감 장면, self 대신) */
  kind: "wish" | "self" | "other";
  scene: { page: number };
  /** 밀리 ① 서술 — 그 쪽 그림에 보이는 것만. 1~3줄, 줄 = 한 호흡 ≤ 8어절(연결어미로 이은 두 절은 한 호흡으로 센다) */
  say: readonly TalkLine[];
  /** 밀리 ② 질문 — 정확히 2줄: [경험 확인(예/아니오), 행동·장면] */
  ask: readonly [TalkLine, TalkLine];
  help: { learn: string; why: string };
  follow: readonly [TalkFollow, TalkFollow, TalkFollow];
}
export interface TalkBook {
  theme: string;
  /** 팔레트 배경 이름(= `appendixBackgroundsFor(theme)`의 원소) — 시드를 대신한다 */
  background: string;
  branch: "A" | "B";
  items: readonly [TalkItem, TalkItem];
}

/**
 * 토론 리프 상단에 뜨는 분류 라벨 — wish(소원)는 「우리 책」, self/other(내 마음)는 「속마음」.
 * `TalkPage`(데스크 변형)와 `talkPages.tsx`(폰 그림 띠) 두 곳이 같은 문구를 보여야 하는데,
 * 각자 적으면 편집장이 워딩을 바꿀 때 한쪽만 고치고 drift가 생긴다 — 한 곳에서만 정한다.
 */
export function talkKindLabel(kind: TalkItem["kind"]): string {
  return kind === "wish" ? "우리 책" : "속마음";
}
