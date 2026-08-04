/**
 * 부록 단어 사전 타입.
 *
 * ⚠️ 이 계층은 **본문 페이지 수를 모른다**(스펙 불변식 6 · S11).
 *    본문이 20장이든 15장이든 부록은 같다.
 *
 * 설계 원본: `docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md`
 */

/** 고유어 = 그 책의 색이 있는 낱말 / 범용 = 여러 책에 걸친 교육용 Tier 2 */
export type WordRole = "distinctive" | "universal";

export interface WordEntry {
  /**
   * 안정 키. TTS 클립 파일명도 이 값을 쓴다.
   * (스펙 §3.6의 `audioId`는 두지 않는다 — 항상 `id`와 같은 값이라 중복이다.)
   */
  id: string;
  word: string;
  role: WordRole;
  /** "의태어" | "명사" | "동사" | "형용사" | "부사" */
  pos: string;
  /** 정답 순간에 읽어주는 확장 발화(PEER-E). **불변식 1 — 비면 테스트가 실패한다.** */
  gloss: string;
  /** 슬롯 3 조각 게임용. 이으면 word가 되어야 한다. */
  syllables: string[];
  /** 첫소리 찾기(활동 ⑥)용. word의 첫 글자. */
  onsetKey: string;
  /** 짝꿍말 찾기(활동 ④)용. 같은 사전 안의 id만. */
  partnerIds: string[];
  /**
   * **분기 전용 표제어.** 없으면 그 배경의 두 분기가 공유한다.
   *
   * 왜 필요한가: 사전이 (theme, background) 단위인데 **아이는 한 분기의 책만 받는다.**
   * 배경의 10낱말 안에 두 목표의 어휘가 섞여 있으면, 안 고른 목표의 낱말이 부록에 나온다
   * — "○○이의 책에서 나온 낱말"이 거짓이 된다(2026-08-04 실측: 48경로 중 29경로).
   * 그래서 목표에 매달린 낱말만 분기 꼬리표를 단다(예: 네잎클로버=A · 둥지=B).
   */
  branch?: 0 | 1;
}

/** 한 책의 목표 낱말 5개 — 고유 3 + 범용 2(스펙 D11) */
export interface AppendixWordSet {
  distinctive: WordEntry[];
  universal: WordEntry[];
  all: WordEntry[];
}
