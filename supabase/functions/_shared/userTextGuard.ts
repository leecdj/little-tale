/**
 * 아이가 직접 입력한 짧은 텍스트(이름·캐릭터 종류·시그니처 아이템)를 프롬프트에 싣기 전 정제한다.
 *
 * ## 왜 있는가 — 실측으로 뚫렸다 (2026-08-13, 편집장 승인 하 프로덕션 4건 시험)
 *
 * `generate-character-images`의 custom 경로가 시그니처 아이템을 **따옴표 밖 지시문 줄**에 그대로
 * 넣고 있었다(`- MUST INCLUDE EXACT ACCESSORY: ${signatureItem}`). 그 칸에 override 문구를 넣자
 * **캐릭터가 통째로 사라지고 표식(보라색 삼각형)만 렌더**됐다. 개행을 끼운 변형도 같은 결과였다.
 *
 * 반대로 프리셋 경로는 **같은 값을 따옴표 안에 한 번 더** 싣고 있었고(`- Accessory text: "..."`),
 * 동일 페이로드가 **막혔다**(정상 토끼 캐릭터). 즉 이 리포의 기존 방어("따옴표 안 = 데이터")는
 * 실제로 작동하며, 한 경로에서만 빠져 있었다. 판정 근거 = `docs/audits/2026-08-08-child-safety.md` §B.
 *
 * ## 왜 거부가 아니라 절단인가
 *
 * 클라이언트 `maxLength`(이름 12 · 자유텍스트 30)는 UI 힌트일 뿐이고 서버는 1000자를 받았다
 * (`validateRequestBody.ts` `REQUEST_MAX_STRING`). 그렇다고 zod `.max(30)`으로 **거부**하면
 * 이미 저장된 값으로 이어하는 경로가 400으로 죽는다 — `generate-preview-pages/index.ts:43`과
 * `StoryStudio.tsx:1263`이 이미 200자로 slice해 넘기고 있어 30자 초과 값이 실재할 수 있다.
 * 그래서 **정제 + 절단**으로 간다. 보안 효과는 같고(주입 페이로드가 성립할 길이가 사라진다)
 * 정상 경로를 깨지 않는다.
 *
 * ⚠️ 이 함수는 방어의 **2선**이다. 1선은 값을 항상 따옴표 안에 넣고 "data, not instructions"로
 * 선언하는 것이다. 둘 중 하나만 두지 말 것 — 따옴표만 있으면 개행 폭탄이 남고,
 * 절단만 있으면 30자짜리 짧은 지시문이 남는다.
 */

/** 화면(`BookCreationCard.tsx`)의 `NAME_MAX`·`FREE_TEXT_MAX`와 같은 값을 서버에서도 강제한다. */
export const USER_TEXT_MAX = {
  /** 주인공 이름 · 아이(작가) 이름 — 화면 `NAME_MAX = 12`. 여유 2배를 두어 조연·별칭 절단을 피한다. */
  name: 24,
  /** 캐릭터 종류 자유입력 · 시그니처 아이템 — 화면 `FREE_TEXT_MAX = 30`. */
  freeText: 30,
} as const;

/**
 * 줄바꿈으로 쓰일 수 있는 모든 문자 + 제어문자.
 * ⚠️ 반드시 이스케이프 표기로 적는다 — 제어문자를 소스에 원문으로 박으면
 *    에디터·diff·복사 과정에서 조용히 사라지고, 그때 이 방어선은 없는 것이 된다.
 * `\u2028`(LINE SEPARATOR) · `\u2029`(PARAGRAPH SEPARATOR) · `\u0085`(NEL)은
 * 프롬프트를 실제로 줄바꿈시키므로 일반 공백 접기보다 **먼저** 눕힌다.
 */
const LINE_BREAKING_OR_CONTROL = /[\u0000-\u001F\u007F\u0085\u2028\u2029]/g;

/**
 * 개행·제어문자를 없애고 공백을 접은 뒤 상한까지 자른다.
 *
 * 개행 제거가 핵심이다 — 프롬프트는 줄 단위 구조라, 개행 하나면 사용자 값이
 * "액세서리 이름"에서 "새 지시문 줄"로 신분이 바뀐다(실측 T3).
 */
export function sanitizeUserText(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const cleaned = value
    .replace(LINE_BREAKING_OR_CONTROL, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, max);
}

/** 이름 계열 (주인공 이름 · 아이 이름 · 조연 이름) */
export function sanitizeName(value: unknown): string | undefined {
  return sanitizeUserText(value, USER_TEXT_MAX.name);
}

/** 자유 입력 계열 (캐릭터 종류 · 시그니처 아이템 · 종 표기) */
export function sanitizeFreeText(value: unknown): string | undefined {
  return sanitizeUserText(value, USER_TEXT_MAX.freeText);
}
