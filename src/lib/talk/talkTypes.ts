/** 책에서 나온 말은 {q}로 — 화면에선 “ ” + --book-dialogue 색, 한 줄 독립. */
export type TalkLine = ReadonlyArray<string | { q: string }>;

/**
 * 속마음 질문 지면의 **분리안** — 스펙 §13.2 「두 장이 각각 다른 시스템이야」.
 *
 * 왜 축이 여기 하나뿐인가: 낱말놀이의 현재 모양은 **플래그 OFF의 라이브 제품**이라 한 픽셀도
 * 못 건드린다(§13.2 금지). 그래서 「완전 다른 것처럼」은 전부 속마음 질문 쪽에서 만들어야 한다.
 *
 * - `current` — 지금 ON 경로가 그리는 모양(책 종이 + 액자 삽화). 캡처의 「전」이다.
 * - `ground`  — 안 A 「대화하는 자리」: **바탕을 바꾼다**(책 크림 종이 → 무대 그라데이션
 *               `--stage-top`→`--stage-bottom`) + 삽화가 리프를 꽉 채운다 + 절 이름이 머리글로 선다.
 * - `card`    — 안 B 「장면을 뽑아낸 카드」: **물성을 바꾼다**(바탕은 책 쪽에 가깝게 가라앉히고,
 *               삽화+대화가 그 위에 **한 장의 카드**로 떠 있다).
 *
 * 🔴 **제품 플래그가 아니다.** 고르는 곳은 QA 하네스(`/_design`)의 알약 하나이고, 기본값은
 *    `current`다 — 즉 `PreviewStory`·공유 뷰어·랜딩은 이 인자를 넘기지 않으므로 ON/OFF 두
 *    라이브 경로의 렌더가 이 타입 때문에 바뀌는 일은 없다. 편집장이 고르면 그 하나를 박고
 *    나머지와 이 타입을 **지운다**(후속 과제).
 */
export type TalkTreatment = "current" | "ground" | "card";
export type TalkFollowWhen = "바로 대답하면" | "모른다고 하면" | "다른 얘기를 하면";
export interface TalkFollow { when: TalkFollowWhen; say: string }
export interface TalkItem {
  /**
   * 자리 번호 — `items` 안에서 1·2다(리프 key가 `talk-${n}`이라 겹치면 그 쪽이 빈다,
   * 게이트가 막는다). `spare` 안에서는 **예비 풀 안의 번호**라 1·2로 다시 매긴다 —
   * 실제로 쓰일 때 꽂히는 자리에 맞춰 바뀐다.
   */
  n: 1 | 2;
  /**
   * 문항의 종류 — **네 가지를 전부 유지한다**(스펙 §12). 라이브 두 문항은 `wish`(소원 · 도입
   * 마법 장면)와 `self`(내 마음 · 위기 장면)이고, 나머지 둘은 **예비 풀**(`TalkBook.spare`)이
   * 쓴다: `other` = 남의 마음(공감 장면 — 그 권의 위기 그림이 약하면 `self` 대신 쓴다, §3.4) ·
   * `together` = 함께(마무리 장면 — 마무리 그림이 강한 권에서 쓸 수 있다).
   *
   * ⚠️ 종류는 **저작·게이트의 내부 구분**이다. 화면에 뜨는 이름이 아니다 — 책 안 두 쪽은
   *    종류와 무관하게 둘 다 「속마음 질문」이다(§12, 종류별 배지는 UI에서 은퇴했다).
   *    그래서 종류 → 라벨 함수(`talkKindLabel`)는 지웠다. 호출부가 0이 된 뒤 남겨 두면
   *    다음 사람이 "이게 화면 이름이구나" 하고 다시 쓴다.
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
   * 🔴 **2-튜플이다**(스펙 §12 — 뒤 4장 = 낱말놀이 2 + 속마음 질문 2). 뒤장 리프 수가 이
   * 길이에 비례하므로(낱말놀이 2슬롯 + 문항 2 × 2리프 = 데스크탑 8 / 폰 4 = 종전 부록
   * 4슬롯) 길이가 달라지면 플립 인덱스·쪽 번호·`TOTAL_BOOK_PAGES`가 전부 밀린다.
   * 실행 가능한 가드는 `backMatterLeafCount.test.tsx`(두 빌더의 리프 수 합 대조)다.
   */
  items: readonly [TalkItem, TalkItem];
  /**
   * 예비 문항 풀 — **코드가 렌더하지 않는다.** 저작·검수만 읽는다.
   *
   * 왜 남기나(스펙 §12 「§11에서 살아남는 것」): 그 권의 **위기 그림이 약하면 ②를 「내 마음」
   * 대신 「남의 마음」으로 쓴다**는 것이 §3.4의 원래 선정 규칙이고, 마무리 그림이 강한 권은
   * 「함께」를 쓸 수 있다. 권마다 그림이 다르니 저작자가 고를 재료가 필요한데, 그 문구를
   * 지워 버리면 다음 권에서 처음부터 다시 쓰게 된다. 게이트(`check_talk_content.ts`)는 이
   * 항목들도 문항과 **같은 문장 규칙**(어절·자·칩·금칙·인용문)으로 검사한다 — 쓸 때 바로
   * 꽂을 수 있어야 보관하는 의미가 있다. 쪽 순서·종류 순서만 예비엔 적용하지 않는다.
   */
  spare?: readonly TalkItem[];
}
