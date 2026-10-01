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
