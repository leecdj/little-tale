import type { Persona } from "./personas.ts";

/** 페르소나별 음성 정체성 버전(페이지 캐시) — 목소리(actorId/tempo/pitch)를 바꾸면 해당 페르소나만 범프.
 * questionCacheKey의 q{N}과 동일 원칙: 범프 없이는 이미 캐시된 페이지가 구 목소리를 영구 서빙한다.
 * 빈 문자열 = 교체 이력 없음(기존 키 유지). */
const PAGE_VOICE_VER: Record<Persona, string> = {
  grandma: "",
  grandpa: "",
  mom: "",
  dad: "",
  child: "-v2", // 2026-07-16 5차 교체(q8과 동일 음성)
};

/** 캐시 경로 — story-tts/{storyId}/{page|preview}-{persona}{ver}.mp3 */
export function ttsCacheKey(
  storyId: string,
  pageNumber: number | "preview",
  persona: Persona,
): string {
  const seg = pageNumber === "preview" ? "preview" : String(pageNumber);
  return `${storyId}/${seg}-${persona}${PAGE_VOICE_VER[persona]}.mp3`;
}

/** TTS 입력 정제 — 마크다운 강조·잉여공백 제거(본문·문장부호·의성어 가운뎃점 보존).
 * 물결표(~/～)는 제거: Typecast가 "괜찮니~?" 류를 500으로 거부(2026-07-11 실측 — 실서비스 무음 원인).
 * 화면 표시는 원문 그대로 — TTS 입력·캐시 해시만 정제본 기준. */
export function normalizeTextForTts(text: string): string {
  return text
    .replace(/[*_`#>]/g, "")          // 마크다운 기호
    .replace(/[~～]+/g, "")            // 물결표 — Typecast 합성 실패 유발
    .replace(/[ \t]+/g, " ")           // 중복 공백
    .replace(/\s+([,.!?])/g, "$1")     // 부호 앞 공백
    .trim();
}

/** 캐시용 결정론 해시 — SHA-256 앞 8바이트(16자 16진 = 64-bit).
 * 구 FNV-1a 32-bit에서 확장(2026-07-16, BACKLOG ⑥): 글로벌 네임스페이스에 유저별 이름 문장이
 * 무한 누적되므로 32-bit는 수십만 항목대에서 충돌(다른 문장이 같은 키 → 엉뚱한 오디오 무음 오작동)이
 * 사실상 확실해진다. 64-bit는 같은 규모에서 확률 ~0. q9 첫 배포 전에 교체해 버전 범프 불필요. */
export async function hashTextForCache(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest).subarray(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** smart 합성은 앞뒤 문맥이 소리를 바꾼다 — (prev, text, next) 튜플 해시.
 * 구분자 \x1f(unit separator)로 문장 경계 모호성 방지. preset 경로는 hashTextForCache(text)만 사용. */
export function hashBubbleWithContext(normText: string, normPrev: string, normNext: string): Promise<string> {
  return hashTextForCache(`${normPrev}\x1f${normText}\x1f${normNext}`);
}

/** 질문 음성 캐시 경로 — story-tts/q9/{hash}.mp3.
 * 글로벌(스토리 무관): Sprout 저작 결정론 텍스트는 유저 간 동일 → 교차 유저 캐시 공유.
 * 버전 접두사 = 음성 정체성: 목소리(actorId/emotion 등)나 합성 정책을 바꾸면 반드시 범프해야
 * 구 목소리 mp3가 캐시로 섞여 나오지 않는다.
 * q-(Google) → q2(Typecast 구 child) → q3(1차 교체) → q4(2차 교체) → q5(감정매핑) → q6(버블 문장분할+tempo 0.9)
 * → q7(2026-07-13 4차 교체+tempo 1.0) → q8(2026-07-16 5차 교체+pitch 0, 6후보 청음 확정)
 * → q9(2026-07-16 합성정책 v2: smart 문맥 하이브리드 — 씨딩은 이 버전에서). */
export function questionCacheKey(textHash: string): string {
  return `q9/${textHash}.mp3`;
}

/**
 * [보안 8단계 P0-4] 이 텍스트에 아이 실명이 들어 있는가.
 *
 * 한국어 조사는 이름 **뒤에** 붙으므로(지우야·지우가·지우는) 부분문자열 검사로 충분하다.
 * 2자 미만 이름은 일반 음절과 충돌해 오탐이 커서 제외한다 — 1음절 이름이 없지는 않지만,
 * 전 문장 오탐(= 전역 캐시 전면 무효화)의 비용이 더 크다고 보고 감수하는 트레이드오프다.
 *
 * ⚠️ **해시 입력 전체를 넘겨야 한다.** smart 모드 캐시 해시는 (prev, text, next) 3-튜플이라
 * (hashBubbleWithContext), 현재 버블에 이름이 없어도 **prev/next에 이름이 있으면 그 해시는
 * 이름에 종속**된다. 현재 버블만 검사하면 인사말 바로 뒤 버블들이 전역 q9/로 새어
 * membership oracle이 그대로 살아난다(2026-07-30 검수 지적).
 */
export function isNameBearingText(text: string, childName?: string | null): boolean {
  const name = (childName ?? "").trim();
  if (name.length < 2) return false;
  return text.includes(name);
}

/**
 * 질문 음성의 캐시 경로를 고른다.
 *
 * [보안 8단계 P0-4] 이름이 들어간 문장은 **전역 q9/에 넣지 않는다.**
 * 전역 네임스페이스는 ⑴ 공개 버킷이고 ⑵ 키가 텍스트 해시라 **계산 가능**해서
 * "이름 OO인 아이가 이 서비스를 썼다"를 무인증으로 확인하는 membership oracle이 됐고,
 * ⑶ storyDeletionPlan이 q9/를 구조적으로 삭제 금지해 **삭제권 이행이 불가능**했다.
 * 스토리 스코프로 옮기면 셋 다 해소된다(추측 불가·스토리 삭제로 회수 가능).
 *
 * 대가: 이름 문장은 스토리마다 재합성된다. 원래 "같은 이름끼리 공유"되던 것인데
 * 그 공유가 곧 프라이버시 결함이었으므로, 잃는 것은 **부당하게 얻던 절감**이다.
 */
export function questionAudioKey(
  textHash: string,
  opts: { nameBearing: boolean; storyId: string },
): string {
  return opts.nameBearing ? `${opts.storyId}/q-${textHash}.mp3` : questionCacheKey(textHash);
}
