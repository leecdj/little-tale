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
  /**
   * 같은 배경에서 함께 나온 낱말. 같은 사전 안의 id만.
   *
   * ⚠️ **지금 이 필드를 읽는 코드는 없다**(2026-08-04). 이걸 쓰던 활동 ④(짝꿍 찾기)는
   *    슬롯 3이 **글자 쌓기**로 정해지면서 지웠다 — 슬롯이 하나뿐인데 활동이 둘일 수 없다.
   *
   *    그래도 **데이터는 남긴다**: 250개 표제어에 사람이 저작해 넣은 관계이고, 지우면
   *    사전 전체를 건드려야 하며, 되살릴 때 다시 저작해야 한다. `wordDictionary.test.ts`의
   *    무결성 검사(실재하는 id만 가리킨다)가 계속 지킨다.
   *
   *    🔴 **소비처를 새로 만들려면 먼저 재실측하라** — "세트 안에 짝꿍이 없다"는 이유로 한 번
   *    폐기됐다가, 6테마 저작 뒤 48경로 중 31경로(65%)에서 성립하는 것으로 뒤집힌 이력이 있다.
   *    데이터가 바뀌면 판정도 바뀐다.
   */
  partnerIds: string[];
}

/** 한 책의 목표 낱말 5개 — 고유 3 + 범용 2(스펙 D11) */
export interface AppendixWordSet {
  distinctive: WordEntry[];
  universal: WordEntry[];
  all: WordEntry[];
}
