/** 책에서 나온 말은 {q}로 — 화면에선 “ ” + --book-dialogue 색, 한 줄 독립. */
export type TalkLine = ReadonlyArray<string | { q: string }>;
export type TalkFollowWhen = "바로 대답하면" | "모른다고 하면" | "다른 얘기를 하면";
export interface TalkFollow { when: TalkFollowWhen; say: string }
export interface TalkItem {
  n: 1 | 2 | 3 | 4;
  /**
   * 뒤 4장이 **전부 토론**이다(스펙 §11 개정 — 낱말놀이는 ON 경로에서 0장). 시간 순으로 고정:
   * wish = 소원(도입 마법 장면) · other = 남의 마음(공감 장면) · self = 내 마음(위기 장면) ·
   * together = 함께(마무리 장면 — 앞의 무거운 둘을 밝게 닫는다).
   */
  kind: "wish" | "other" | "self" | "together";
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
  /**
   * 🔴 **4-튜플이다**(스펙 §11). 뒤장 리프 수가 이 길이에 비례하므로(문항 × 2리프 = 데스크탑 8 /
   * 폰 4 = 종전 부록 4슬롯) 길이가 달라지면 플립 인덱스·쪽 번호·`TOTAL_BOOK_PAGES`가 전부
   * 밀린다. 실행 가능한 가드는 `backMatterLeafCount.test.tsx`(두 빌더의 리프 수 대조)다.
   */
  items: readonly [TalkItem, TalkItem, TalkItem, TalkItem];
}

/**
 * 토론 리프 상단에 뜨는 분류 라벨 — wish(소원)는 「우리 책」, together(함께)는 「함께」,
 * other/self(남의 마음·내 마음)는 「속마음」.
 * `TalkPage`(데스크 변형)와 `talkPages.tsx`(폰 그림 띠) 두 곳이 같은 문구를 보여야 하는데,
 * 각자 적으면 편집장이 워딩을 바꿀 때 한쪽만 고치고 drift가 생긴다 — 한 곳에서만 정한다.
 */
export function talkKindLabel(kind: TalkItem["kind"]): string {
  if (kind === "wish") return "우리 책";
  if (kind === "together") return "함께";
  return "속마음";
}
