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

/**
 * **책 문장** 재생용 바디(슬롯 1 "듣고 찾기"가 문장을 읽어준다 · 2026-08-06, 스펙 D16 반전 기록 참조).
 *
 * ⚠️ 이름 위험의 정확한 경계(검수 정정 2026-08-06): **작가(아이)는 본문에 등장하지 않지만**
 * (ADR-0027 · `companionBook.ts:31` childName 미사용 · `:357` 잔존 토큰도 주인공명으로 치환),
 * **주인공 이름은 아이가 자유 입력**한다(`CharacterPreviewPanel` "이름을 지어줄까요?").
 * 아이가 주인공에 제 이름을 붙이면 책 문장에 실명이 그대로 실린다 — 그 경우를 위한 방어다:
 *  - `childName` 동봉 — generate-tts의 `isNameBearingText`가 이름 실린 문장을 전역 `q9/`가
 *    아니라 `{storyId}/q-` 스코프로 보낸다(P0-4: membership oracle·삭제권 준수).
 *  - `storyId` = 진짜 스토리 id — 그 스코프 캐시가 책 삶과 함께 산다(스토리 삭제로 회수).
 *
 * 알려진 한계: **이름이 안 실린 문장은 전역 `q9/`로 간다**(스토리 무관 해시 키). 책마다 다른
 * 문장이라 교차 유저 재사용은 0인데 q9/는 삭제 보호 대상이라 회수가 안 된다 — 개인정보는
 * 없지만(추측 불가 산문) 고아 mp3가 남는 비용. 전면 스토리 스코프는 Edge 파라미터가 필요해
 * 별도 건(BACKLOG)이다.
 *
 * 비용: 문장은 씨딩돼 있지 않아 책당 최대 5문장이 첫 재생에 합성된다(짧은 문장 5개 ≈
 * 수 원 단위, 이후 캐시). "유저당 TTS 0원"(불변식 3)의 **의도적 예외**이고, 예외의 조건은
 * 편집장 결정(문장 듣기)이다 — 낱말·뜻풀이 경로는 종전 그대로 0원이다.
 */
export function appendixStoryTtsBody(
  text: string,
  storyId: string,
  childName?: string | null,
): Record<string, unknown> {
  const name = (childName ?? "").trim();
  return {
    storyId,
    kind: "question",
    persona: "child",
    text,
    ...(name ? { childName: name } : {}),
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
