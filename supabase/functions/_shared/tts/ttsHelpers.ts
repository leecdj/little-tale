import type { TtsLanguage } from "./ttsLanguage.ts";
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

/** 한국어가 아닌 언어의 음성 정체성 버전. 그 언어 배우를 바꾸면 여기만 범프한다 —
 * 페르소나별로 나누지 않은 이유: 언어 하나가 통째로 교체되지, 한 페르소나만 바뀌지 않는다.
 * 한국어 키는 이 다이얼과 무관하므로 기존 캐시는 byte-동일하게 유지된다. */
const LANG_VOICE_VER: Record<Exclude<TtsLanguage, "kor">, string> = {
  eng: "3", // 2026-10-13 엄마·아빠 tempo 1.0→0.9 · 2: 원어민 배우(Hailey·Dean) · 1: 한국어 배우가 language:"eng"로 읽던 상태
};

/** 캐시 경로 — story-tts/{storyId}/{page|preview}-{persona}{ver}-{textHash}.mp3
 *
 * 🔴 **textHash가 키에 들어가는 이유** (2026-07-31 설계검토 — 내용 주소화):
 * 이전 키는 `(storyId, page, persona)`만으로 정해져 **키가 텍스트와 무관**했다.
 * generate-tts는 `verify_jwt=false`에 service role 업로드라, storyId를 아는 사람이
 * 임의 `text`를 보내면 그 키에 **다른 문장의 음성**이 들어앉았다(키≠내용).
 * 이미 합성된 페이지는 캐시 히트로 막히지만, **아직 아무도 안 들은 페이지는 선점**할 수 있다 —
 * 갓 결제된 책은 20p × 5페르소나 = 100칸이 전부 비어 있다. 버킷은 public read라
 * 그 음성을 **아이가 그대로 듣는다**(아동 안전).
 * storyId는 추측 불가하지만 비밀도 아니다 — `/preview/:id` URL과 페이지 이미지 URL
 * (`{userId}/{storyId}/page-N-*.webp`)에 박혀 있어 공유 링크 수신자면 얻는다.
 *
 * 해시를 키에 넣으면 **키와 내용이 같은 입력에서 나온다** — 질문 경로(`questionCacheKey`)가
 * 이미 쓰던 원리다. 공격자가 넣은 음성은 그 문장의 해시 자리에만 있고, 주인의 클라이언트는
 * 진짜 본문의 해시를 요청하므로 **영원히 만나지 않는다.** 인증이 아니라 구조로 막으므로
 * 무료 구간·`preview` 센티넬까지 같은 규칙 하나로 덮이고, 절대룰 #6(무료 퍼널 무검증)과
 * 충돌하지 않는다.
 *
 * 부수 효과 2가지:
 * ① `storyId="preview"` 센티넬(dbStoryId 이전 폴백)이 **전 유저 공유 네임스페이스**였다 —
 *    먼저 누른 사람의 문장을 다음 사람 아이가 자기 페이지에서 듣는 결함이 켜져 있었다.
 *    텍스트가 다르면 키가 달라져 함께 해소된다.
 * ② 결제 후 본문 재배달로 페이지 텍스트가 바뀌어도 키가 그대로라 **옛 문장을 영구히 듣던**
 *    문제가 사라진다(텍스트가 바뀌면 키가 바뀐다).
 *
 * 대가: 기존 페이지 mp3는 전부 orphan이 되고(다시 듣는 페이지만 1회씩 재합성),
 * story-tts GC 엣지가 아직 없어 회수는 스토리 삭제 시점까지 미뤄진다.
 * 페이지 오디오는 storyId 스코프라 유저 간 재사용이 애초에 0이므로 손실은 1회성이다
 * (전역 공유 코퍼스인 `q9/`는 이 변경과 무관 — 절대 건드리지 않는다).
 *
 * ⚠️ `textHash`는 **합성에 넘기는 문자열과 같은 입력**이어야 한다(= `normalizeTextForTts(text)`).
 * 둘이 갈라지는 순간 키≠내용이 되어 위 보장이 통째로 사라진다 —
 * `securitySurface.test.ts`가 호출부에서 이 동일성을 강제한다.
 */
export function ttsCacheKey(
  storyId: string,
  pageNumber: number | "preview",
  persona: Persona,
  textHash: string,
  language: TtsLanguage = "kor",
): string {
  const seg = pageNumber === "preview" ? "preview" : String(pageNumber);
  // 언어는 텍스트에서 유도되고 textHash도 텍스트에서 나오므로, 언어가 다르면 해시부터 이미 다르다.
  // 그럼에도 세그먼트를 남기는 이유는 **배우 교체 다이얼**이 필요해서다(LANG_VOICE_VER 주석).
  const ver = language === "kor"
    ? PAGE_VOICE_VER[persona]
    : `-${language}${LANG_VOICE_VER[language]}`;
  return `${storyId}/${seg}-${persona}${ver}-${textHash}.mp3`;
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

/**
 * [Q1 무음] 턴을 «이름 든 앞머리 / 이름 없는 꼬리»로 가르는 지점을 돌려준다(0 = 가르지 않는다).
 *
 * 왜 필요한가: 이름이 든 턴은 전역 씨딩이 불가라 **매 세션 콜드**로 구워진다(스토리 스코프).
 * Q1이 그 유일한 턴인데, 인사를 접두부(이름·테마무관)와 장소(테마종속·이름없음)로 가르면
 * **꼬리가 씨딩 대상이 되고 앞머리는 테마를 고르기 전에 미리 구울 수 있다**
 * (분할의 근거 = companionPalette의 GREETING_CHAT_PREFIX 주석).
 *
 * 판정 규칙은 `isNameBearingText`와 **같은 함수**를 쓴다 — 갈라지면 씨더가 씨딩한 꼬리를
 * 런타임이 다른 경계로 조회해 캐시가 통째로 빗나간다(ADR-0041에서 실제로 터진 결함 클래스).
 *
 * 0을 돌려주는 경우(=가르지 않는다):
 *  · 이름이 2자 미만이거나 버블이 1개 — 가를 것이 없다
 *  · 앞머리가 0이거나 전부다 — 나눠도 한쪽이 빈다
 *  · **꼬리에 이름이 남아 있다** — 꼬리가 씨딩 불가라 나눌 이득이 없고 이음매만 는다
 */
export function nameHeadCount(bubbles: readonly string[], childName?: string | null): number {
  if (bubbles.length < 2) return 0;
  let head = 0;
  while (head < bubbles.length && isNameBearingText(bubbles[head], childName)) head++;
  if (head === 0 || head === bubbles.length) return 0;
  if (bubbles.slice(head).some((b) => isNameBearingText(b, childName))) return 0;
  return head;
}

// ── 턴 원테이크 음성 (ADR-0041 · Gemini) ────────────────────────────────────
/**
 * 챗 턴 음성의 캐시 버전. **q9와 별개 네임스페이스**다 — q9는 지우지 않는다(롤백 경로).
 *
 * t1 = 최초(2026-08-27, ADR-0041): Gemini `gemini-2.5-flash-preview-tts` · 목소리 `Leda`
 *      · `CHAT_TURN_VOICE.persona` v1(「일곱 살」) · 버블을 개행 하나로 이은 스크립트.
 * t2 = 2026-09-01: 연기 지시 교체(「여섯 살 + 톤을 조금 더 높여」) + **영어 턴은 영어 지시**
 *      (`chatTurnVoiceFor` — 목소리 `Leda`는 두 언어가 공유). 모델·이어붙이는 방식은 그대로.
 *      🔴 t1 코퍼스(mp3 1,464건)는 **이 버전에서 통째로 미스**가 된다 — 배포 전에 t2를
 *         씨딩해 두지 않으면 전 사용자가 콜드 8~10초를 맞고 그 비용이 Gemini 지갑을 긁는다.
 *
 * ⚠️ **목소리·페르소나·이어붙이는 방식 중 무엇이든 바꾸면 여기를 범프할 것.** 합성 파라미터는
 *    해시 입력에 안 들어가므로(해시 입력 = 스크립트 문자열뿐), 범프를 빠뜨리면 옛 목소리가
 *    캐시로 영구히 서빙된다. 한국어 child 교체 때 실제로 겪은 일이다.
 */
const TURN_VER = "t2";

/**
 * 턴 음성 캐시 경로의 **확장자 없는 base**.
 *
 * 확장자를 왜 안 박나: 씨딩은 로컬 ffmpeg로 mp3를, Edge 콜드 경로는 WAV를 쓴다(ADR-0041 §4).
 * 읽는 쪽은 base로 list 해서 **먼저 발견된 확장자**를 그대로 서빙한다.
 */
export function turnCacheKeyBase(scriptHash: string): string {
  return `${TURN_VER}/${scriptHash}`;
}

/**
 * 🔴 **지금 이 함수를 부르는 프로덕션 코드는 0곳이다 — 보관용이다** (2026-10-07 개정).
 *
 * 챗 턴 낭독에서 **이름 판정을 통째로 걷었다**(ADR-0041 개정 절). 챗 턴 문장에는 아이 이름도
 * 주인공 이름도 안 들어가므로(전수 실측 ko·en 각 1,608턴 전건 비종속) 캐시 칸을 가를 이유가
 * 없고, 가르려 들면 `script.includes(name)` 이 **챗이 말한 보통 낱말을 이름으로 오인**해
 * 씨딩분을 통째로 버리고 그 턴을 무음으로 만들었다(라이브 A/B: 「토토」 3.8초 히트 ↔
 * 「하늘」 11.4초 미스 — 그 「하늘」은 sky 였다). 그래서 `turnCacheIdentity` 는 이제
 * `turnCacheKeyBase(hash)` 하나만 쓴다.
 *
 * ⚠️ **그래도 지우지 말 것** — 이름 판정을 되살려야 할 날의 복구 키트다(ADR-0041 개정 절
 *    「되살리려면 셋을 함께」: 런타임 판정 · 씨더 · `chatTurnTtsWiring.test.ts` ⑨ 가드).
 *    지금 유일한 참조는 키 «모양»만 보는 `ttsHelpers.test.ts` 다.
 *    (검수 지적 2026-10-07: 종전 주석이 「직접 부르지 말 것」이라 적혀 있어, 읽는 사람이
 *     ⑴아직 쓰인다고 오독하거나 ⑵죽은 코드로 보고 지울 위험이 둘 다 있었다.)
 *
 * 되살릴 때의 규율은 그대로다: 이름 판정은 **해시 입력과 같은 문자열**에서 해야 한다.
 * 버블 단위로 하면 옆 버블에 이름이 있는 턴이 전역 `t{n}/`로 새어 q9 membership oracle
 * 사고가 재발한다(2026-07-30 적발). 이름이 든 턴은 전역이 아니라 **스토리 스코프**로 간다 —
 * 근거는 `questionAudioKey` 주석(공개 버킷 + 계산 가능한 키 = oracle, 게다가 전역은 삭제권
 * 이행이 불가능). `{storyId}/` 접두사라 storyDeletionPlan의 스토리 삭제에 딸려 지워진다.
 */
export function turnAudioKeyBase(
  scriptHash: string,
  opts: { nameBearing: boolean; storyId: string },
): string {
  return opts.nameBearing ? `${opts.storyId}/t-${scriptHash}` : turnCacheKeyBase(scriptHash);
}
