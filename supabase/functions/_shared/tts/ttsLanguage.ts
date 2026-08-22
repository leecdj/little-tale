/**
 * ttsLanguage.ts — **읽어 줄 문장이 어느 나라 말인지**를 그 문장에서 판정한다.
 *
 * ## 왜 스토리의 `language` 컬럼을 쓰지 않는가 (2026-08-23)
 * 지금 영어로 저작된 책은 가족 8권뿐이고 나머지 40권은 영어를 골라도 **한국어 본문으로 폴백**한다
 * (`companionBook.ts`의 `langFallback`). 스토리 컬럼이 `en`이라고 해서 그 쪽 문장이 영어인 건 아니다.
 * TTS가 읽는 대상은 컬럼이 아니라 **그 문자열**이므로, 문자열에서 직접 판정하는 편이
 * 프록시가 아니라 **계약**이다 — 폴백된 한국어 쪽은 자동으로 한국어 목소리가 읽는다.
 * 부록(아직 한국어)·챗 질문(언제나 한국어)도 호출부를 하나도 안 고치고 함께 옳아진다.
 *
 * ## 판정 규칙 (fail-safe = 오늘의 동작)
 * 한글이 한 글자라도 있으면 한국어다 — 한국어 본문에 영어 낱말이 섞이는 경우는 있어도
 * 그 반대(영어 책에 한글)는 없다. 주인공 이름조차 비-한국어 책에서는 로마자로 옮겨진다
 * (`romanizeKorean.ts` — 바로 이 TTS 때문에 음역한다).
 * 한글도 라틴 문자도 없으면(숫자·기호뿐) 한국어로 둔다. **모호하면 오늘의 동작**이 기본값이다.
 *
 * ## 실측 근거 (2026-08-23, 라이브 generate-tts + Whisper 전사)
 * `language: "kor"` 고정인 채로 영어 문장을 넣었더니 문장은 알아들을 만했으나
 * **이름이 깨졌다**: "Dangdang" → "Zhang Dang", "Byeoli" → "Violi".
 * 아이가 지은 이름이 제 책에서 다른 이름으로 불린다 — 이게 이 파일이 생긴 이유다.
 */

/** Typecast `language` 필드 값(ISO 639-3). 저작이 열린 언어만 넣는다. */
export type TtsLanguage = "kor" | "eng";

const HANGUL = /[가-힣ㄱ-ㅎㅏ-ㅣ]/;
const LATIN = /[A-Za-z]/;

/** 읽어 줄 문장 → Typecast 언어. 판정 불가면 "kor"(오늘의 동작). */
export function ttsLanguageForText(text: string): TtsLanguage {
  if (HANGUL.test(text)) return "kor";
  if (LATIN.test(text)) return "eng";
  return "kor";
}
