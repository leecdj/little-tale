import type { WordEntry } from "./appendixTypes.ts";

/**
 * 부록 오디오 — **새 엔드포인트를 만들지 않는다.**
 *
 * `kind:"question"` + 이름 미포함 텍스트는 `q9/{hash}.mp3` **전역 캐시**로 들어간다
 * (`ttsHelpers.ts:92` `questionCacheKey` · `:126` `questionAudioKey`).
 * 부록 낱말·뜻풀이엔 아이 이름이 없으므로(사전이 저작물이라 구조적으로 보장) 그대로 성립한다
 * → **유저당 TTS 0원**(스펙 불변식 3).
 *
 * ⚠️ `childName`을 넣지 말 것. 넣으면 `isNameBearingText` 판정이 바뀌어 `{storyId}/` 폴더로
 *    떨어지고, 전역 캐시가 통째로 무너진다.
 */
export function appendixTtsBody(text: string, seedRunId?: string): Record<string, unknown> {
  return {
    storyId: seedRunId ?? "appendix",
    kind: "question",
    persona: "child",
    text,
  };
}

/** 씨딩·프리페치 대상 텍스트 — 낱말과 뜻풀이 두 벌. 중복은 접는다(1글자 = 1크레딧). */
export function appendixAudioTexts(words: WordEntry[]): string[] {
  const out = new Set<string>();
  for (const w of words) {
    out.add(w.word);
    out.add(w.gloss);
  }
  return [...out];
}
