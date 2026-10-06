/**
 * geminiTurnTts — 챗 한 턴을 **한 번의 호출로** 굽는다 (원테이크).
 *
 * ## 왜 Typecast가 아니라 Gemini인가
 * 편집장 청음 판정. 마케팅 파이프라인이 2026-08-20에 이미 «현행 vs 원테이크 vs Typecast»
 * 3-way 청음으로 Typecast를 떨어뜨렸고(ADR-0039, little-tale-marketing), 챗도 같은 귀로
 * 같은 결론이 나왔다. 음향 지표(HNR·jitter·유성끊김)는 **네 번 다 편집장 판정과 어긋났다** —
 * 목소리 선택을 지표로 하지 않는다. 근거는 ADR-0041.
 *
 * ## 왜 버블별이 아니라 턴 통짜인가 — 제공사가 강제한다
 * Gemini TTS는 **호출마다 낭독을 리롤한다**(마케팅 실측: 한 편 6줄이 208~390Hz, 거의
 * 한 옥타브). 버블마다 따로 구우면 «버블마다 다른 아이»가 된다. 일관성은 장치가 아니라
 * 구조에서 나온다 — 그래서 턴이 합성의 최소 단위다. 버블 경계는 합성이 아니라
 * **무음 탐지로 나중에** 찾는다(씨딩 단계, ffmpeg silencedetect).
 *
 * ## 되돌리기
 * Typecast 경로(`typecastAdapter`)는 **책 낭독에서 그대로 살아 있다**. 챗을 되돌리려면
 * generate-tts의 `kind:"turn"` 분기만 끄면 되고, 버블별 q9 캐시도 지우지 않는다.
 */

import { pcmToWav } from "./pcmWav.ts";
import { hashTextForCache, normalizeTextForTts, turnCacheKeyBase } from "./ttsHelpers.ts";
import { ttsLanguageForText } from "./ttsLanguage.ts";

const MODEL = "gemini-2.5-flash-preview-tts";
const ENDPOINT = (model: string, key: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;

/**
 * 🔴 연기 지시는 **짧게** 유지한다. 마케팅 실측에서 301자짜리 페르소나는 Gemini TTS가
 *    0/7로 오디오를 아예 못 냈다. 그리고 **장면을 넣지 않는다** — 「무서운 걸」 같은 말을
 *    박으면 다른 감정의 대사에도 그 톤이 그대로 실린다.
 */
export const MAX_PERSONA_CHARS = 200;

export interface GeminiTurnVoice {
  /** Gemini prebuilt voice 이름 */
  readonly voiceName: string;
  /** 연기 지시 — 본문 앞에 붙는다. MAX_PERSONA_CHARS 이하 */
  readonly persona: string;
}

/**
 * 챗 아이 목소리(한국어) — 편집장 청음 확정 2026-09-01.
 *
 * 목소리는 `Leda` 그대로고 **바뀐 것은 연기 지시뿐**이다: 「일곱 살」→「여섯 살 + 톤을 조금 더
 * 높여」. 청음판 11종(목소리 4종 교체 · 피치 후처리 2종 포함)에서 편집장이 ②를 골랐다 —
 * 목소리를 바꾸는 것보다 **지시를 바꾸는 쪽**이 더 아이답게 들렸다. 후처리 피치는 채택하지
 * 않았다(Edge 콜드 경로엔 ffmpeg가 없어 씨딩본과 소리가 갈라진다).
 *
 * ⚠️ 이 값을 바꾸면 `ttsHelpers.ts`의 `TURN_VER`를 **함께 범프**할 것.
 *    안 하면 그 사이 캐시된 오디오가 옛 목소리를 영구히 서빙한다.
 */
export const CHAT_TURN_VOICE_KO: GeminiTurnVoice = {
  voiceName: "Leda",
  persona: "여섯 살 아이가 옆에 앉은 친구에게 신나서 말을 거는 목소리로. 목소리를 조금 더 높이고, 낭독하지 말고, 또랑또랑하게",
};

/**
 * 챗 아이 목소리(영어) — 편집장 청음 확정 2026-09-01 (청음판 ⑧).
 *
 * 같은 배우(`Leda`)에 **지시만 영어**다. 한국어 지시로도 영어 문장은 정확히 읽혔지만
 * (Whisper 전사 원문 일치, 지시문 낭독 누수 0), 청음에서 영어 지시 쪽이 더 아이답게 들렸다.
 * 배우를 같게 두는 것은 `personas.ts`의 `VOICE_BY_LANG` 결정과 같은 이유다 —
 * **언어가 달라도 같은 사람**이어야 브랜드가 한 목소리다.
 */
export const CHAT_TURN_VOICE_EN: GeminiTurnVoice = {
  voiceName: "Leda",
  persona: "Speak like a bright six-year-old talking to a friend sitting right next to them. Not reading aloud — light, clear, excited.",
};

/**
 * 읽어 줄 스크립트 → 그 말의 목소리.
 *
 * ## 왜 인자가 아니라 **문장**에서 언어를 유도하나
 * `personas.ts`·`ttsLanguage.ts`가 이미 같은 규율을 쓴다 — 읽는 대상은 스토리의 language
 * 컬럼이 아니라 **그 문자열**이다. 호출부(Edge·씨더)를 하나도 안 고쳐도 함께 옳아지고,
 * 영어를 골랐지만 한국어로 폴백된 턴은 자동으로 한국어 목소리가 읽는다.
 *
 * ## 🔴 캐시 키에 언어를 안 넣는 이유 — 깨지면 여기부터 고친다
 * 턴 캐시 키는 **스크립트 해시 하나**다(`turnCacheKeyBase`). 언어가 그 스크립트에서 유도되므로
 * «같은 스크립트 → 같은 언어 → 같은 목소리»가 성립해 키가 갈라질 일이 없다.
 * **이 함수가 스크립트 밖의 무언가(요청 인자·env·스토리 컬럼)를 보게 되는 순간 그 불변식이
 * 깨진다** — 그때는 키에 언어를 넣어야 하고, 안 넣으면 한 해시에 두 목소리가 얹혀
 * 먼저 구워진 쪽이 영구히 서빙된다.
 *
 * 판정은 `ttsLanguageForText`가 한다(한글 한 글자라도 있으면 한국어 — 모호하면 오늘의 동작).
 *
 * ## 한글이 섞이면 어떻게 되나 — 두 경로가 있고 **둘 다 fail-safe다**
 * ⑴ **아이 이름**: 챗 턴은 현재 **이름 종속 0턴**이라(밀리 승격 ADR-0048) 아이가 한글로 지은
 *    이름이 영어 턴에 섞일 경로가 없다. 이름을 다시 턴 텍스트에 넣으면 이 전제를 재확인할 것.
 * ⑵ **부분 번역 폴백**(검수 지적 2026-09-01): 영어 챗은 키 단위 폴백이라 번역이 없는 키는
 *    한국어로 남는다(`companionChatLocalize.ts`). 그 턴은 한국어로 판정돼 **한국어 지시**로 읽힌다.
 *
 * 두 경우 모두 «섞인 문장에는 한국어 목소리»가 **옳은 동작**이다 — 영어 지시로 한글을 읽히면
 * 발음이 깨진다. 다만 조용하다: 영어로 진행한다고 해 놓고 목소리만 한국어가 되며 에러가 없다.
 * 그래서 소리가 아니라 **저작 단계에서** 잡는다 — `prompts/chatEnTtsLanguage.test.ts`가
 * 영어 턴 전수(1,453건)에 한글 0건을 강제한다. 깨지면 고칠 자리는 TTS가 아니라 `en.json`이다.
 */
export function chatTurnVoiceFor(script: string): GeminiTurnVoice {
  return ttsLanguageForText(script) === "eng" ? CHAT_TURN_VOICE_EN : CHAT_TURN_VOICE_KO;
}

/**
 * 재시도 간격 — 0.5s → 1.5s (지수).
 *
 * 🔴 지연 없는 연타를 금지하는 이유: 이 TTS는 **이미지 생성과 같은 Gemini 선불 지갑**을 쓴다
 *    (ADR-0041). `generate-images`가 같은 계열의 사고를 이미 겪었다 — 외부 장애 중 재시도가
 *    예산을 태워 영구 429가 됐다(`rateLimit.ts` 주석). 아픈 서비스를 3연타하면 회복을 늦추고
 *    지갑 고갈을 앞당긴다. 우리 쪽 레이트리밋은 시도당 1회만 세므로 여기서 막아야 한다.
 */
export function defaultBackoffMs(attemptIndex: number): number {
  return 500 * Math.pow(3, attemptIndex);
}

const sleep = (ms: number) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());

export class GeminiTtsNotConfiguredError extends Error {
  constructor() {
    super("GEMINI_API_KEY not configured");
    this.name = "GeminiTtsNotConfiguredError";
  }
}
/** 재시도까지 했는데 오디오 파트가 안 온 경우 — 안전필터·모델 이상 등. 호출부는 텍스트로 폴백한다. */
export class GeminiTtsNoAudioError extends Error {
  // ⚠️ 파라미터 프로퍼티(constructor(readonly x))를 쓰지 말 것 — node의 타입 스트리핑이
  //    «지울 수 없는 구문»으로 거부해 테스트가 통째로 실행조차 안 된다.
  readonly finishReason: string;
  constructor(finishReason: string) {
    super(`Gemini TTS returned no audio (finishReason=${finishReason})`);
    this.name = "GeminiTtsNoAudioError";
    this.finishReason = finishReason;
  }
}

/**
 * 합성에 실제로 넘어가는 문자열 (순수).
 * 🔴 이 함수가 **캐시 정체성의 원본**이다 — 씨더와 서버가 같은 문자열을 만들어야 같은 캐시다.
 *    버블 사이는 개행 하나. 개행을 바꾸면 문장 경계 무음의 길이가 달라져 분할까지 흔들린다.
 *
 * 🔴 **정규화를 여기서 한다** — 호출부에 맡기지 않는다(검수 지적 2026-08-27).
 *    "해시 입력 = 합성에 넘기는 문자열"은 이 파이프라인의 불가침 계약인데(ttsCacheKey 주석),
 *    정규화 시점을 호출부에 맡기면 씨더와 Edge가 서로 다르게 해서 **캐시가 영구 미스**되거나
 *    마크다운·물결표가 그대로 낭독된다. 한 곳에서 하면 갈라질 수가 없다.
 *    (`normalizeTextForTts`는 멱등이라 이미 정규화된 입력이 와도 무해하다.)
 *    버블 **하나씩** 정규화한 뒤 잇는다 — 이어붙인 뒤 정규화하면 개행 주변이 뭉개진다.
 *
 * ⚠️ **이 함수의 출력을 다시 이 함수나 `normalizeTextForTts`에 넣지 말 것.** 이어붙인 뒤에는
 *    개행이 `\s+([,.!?])` 규칙에 노출돼 버블 경계가 **조용히 사라진다**:
 *    `turnScript(["안녕", "?너야?"])` → `"안녕\n?너야?"` → 재통과하면 `"안녕?너야?"`.
 *    (검수 재현 2026-08-27. 현재 그런 경로는 없지만, 씨딩 후처리에서 밟기 쉬운 함정이다.)
 */
export function turnScript(bubbles: readonly string[]): string {
  return bubbles.map((b) => normalizeTextForTts(b)).filter(Boolean).join("\n");
}

/**
 * 턴 하나의 **캐시 정체성 일괄 계산** — 스크립트·해시·키를 한 곳에서 낸다.
 *
 * 🔴 왜 따로 두나: 둘이 **같은 문자열에서** 나와야 한다. q9에서 실제로 터진 사고가 이것이다 —
 *    해시는 (prev,text,next) 3-튜플로 뜨는데 이름 검사는 현재 버블만 해서, 이웃 버블에 이름이
 *    있는 문장들이 전역 캐시로 새어 membership oracle이 되살아났다(2026-07-30 검수 적발).
 *
 * ## 🔴 이름을 받지 않는다 (편집장 지시 2026-10-07 · 「이름이 절대로 챗 안에 안 들어가게 하면
 *    이런 문제가 사라지잖아」)
 *
 * **챗 턴 문장에는 아이 이름도 주인공 이름도 들어가지 않는다.** 그래서 이름을 알 필요가 없고,
 * 알면 **해롭다.** 종전엔 `isNameBearingText(script, childName)` 로 네임스페이스를 갈랐는데
 * 그 판정은 `script.includes(name)` 이라, 챗이 말한 **보통 낱말**이 어느 아이의 이름과 같기만
 * 하면 참이 됐다. 그 순간 키가 전역 `t{n}/` 에서 `{storyId}/t-…` 로 옮겨 가 씨딩해 둔 6,084개를
 * **한 개도 못 쓰고** 매 세션 콜드로 굽고, 콜드는 대기 상한 8,000ms 를 늘 넘으므로
 * **그 턴이 확정 무음**이 됐다(「Q4에서 갑자기 음성이 안 된다」의 원인).
 *
 *     라이브 A/B — 같은 문장 `"파랑새가 포르르! 하늘에서 길을 알려 줬어! …"`:
 *       childName "토토"  →  3,825ms · cached=true  · 전역 t2/      → 들린다
 *       childName "하늘"  → 11,448ms · cached=false · 스토리 스코프 → 🔴 무음
 *     그 「하늘」은 **아이 이름이 아니라 sky** 다. 거짓 양성이었다.
 *
 * 전수 실측(2026-10-07): 전 테마·전 시드·Q1~Q10 을 두 이름 쌍으로 렌더해 비교 —
 * **ko 1,608턴 · en 1,608턴 모두 childName 종속 0 · heroName 종속 0.**
 * 그래서 「이름이 들었는가」를 **런타임에 추측하지 않고**, 「이름이 들 수 없다」를
 * **CI 에서 못박는다** — `src/lib/chatTurnTtsWiring.test.ts` ⑨.
 *
 * 🔴 **그 가드가 이 함수의 안전 근거 전부다.** 챗 저작에 이름 토큰을 다시 넣으면 이름에서
 *    유도된 문장이 공개 전역 버킷에 생겨 q9 membership oracle 이 되살아난다. 가드는
 *    **두 이름 쌍의 렌더를 비교**하므로(씨더가 전역에 올릴 것을 고르는 바로 그 방법) 그 순간
 *    빨개진다. 넣어야 할 일이 생기면 ADR-0041 개정 절과 ADR-0046 을 먼저 읽을 것 —
 *    런타임·씨더·가드 **셋을 함께** 되살려야 한다.
 *
 * ⚠️ 책 낭독(`kind:"page"`)은 사정이 다르다 — ADR-0062 로 아이 이름이 **책 본문에 선다.**
 *    그 분기는 `ttsCacheKey(storyId, …)` 로 **언제나 스토리 스코프**라 영향이 없다.
 *    질문 낭독(`kind:"question"`, 롤백 경로)도 종전 이름 판정을 그대로 쓴다 — 건드리지 않았다.
 */
export async function turnCacheIdentity(
  bubbles: readonly string[],
  opts: { storyId: string },
): Promise<{
  script: string;
  hash: string;
  /** **읽는 자리** — 씨더가 구워 둔 전역 코퍼스. 이름을 안 보므로 늘 여기를 먼저 본다. */
  readKeyBase: string;
  /**
   * 🔴 **쓰는 자리 — 언제나 스토리 스코프다.** Edge 는 전역에 **쓰지 않는다.**
   *
   * 2026-10-07 오후에 이 분리가 없어서 사고가 났다. 이름 판정을 걷으면서 쓰기까지 전역으로
   * 보냈는데, 챗에 **이름이 든 줄이 하나 남아 있었다** — 피날레 마무리 멘트
   * (`src/lib/companionWrapUp.ts`, 「{아이이름}, 너와 함께한 모험 최고였어!」). 그 줄은
   * 버블 경로로 승격돼 턴 TTS 를 타므로, 아이 **실명이 든 문장의 해시**가 공개 버킷에
   * 생겼다 — q9 membership oracle 이 그대로 되살아난 것이다.
   *
   * 내 측정이 「전 턴 이름 종속 0」이라고 말한 것은 `renderAuthoredTurn`(Q1~Q10)**만** 센
   * 것이었고 이 줄은 그 밖이었다. 주장으로 지키던 불변식이 주장의 범위 밖에서 깨졌다.
   *
   * 그래서 이제 **코드가 지킨다**: 전역에 쓰는 코드는 씨더(`scripts/seed_turn_tts.ts`) 하나뿐이고,
   * 씨더는 두 이름 쌍의 렌더가 **같은** 턴만 올린다. 어떤 문장이 흘러들어도 Edge 의 합성분은
   * `{storyId}/` 로 가므로 **전역이 이름에서 유도될 수 없다** — 그게 이 분리가 사는 이유다.
   *
   * 🔴 **「스토리 삭제로 회수된다」고 쓰지 말 것 — 거짓이다**(검수 적발 2026-10-07, 2차).
   *    여기 들어오는 `storyId` 는 DB `stories.id` 가 **아니다.** 턴 경로가 넘기는 값은
   *    `ttsSessionIdRef.current`(= `q1pre-<uuid>`, `src/lib/ttsSessionId.ts`)인데,
   *    `storyDeletionPlan` 이 지우는 프리픽스는 **`{dbStoryId}/`** 뿐이다. 즉 챗 TTS 는
   *    이 작업 훨씬 전부터 **회수 불가**이고 이 변경이 그 상태를 바꾸지 않는다 —
   *    ADR-0041 의 기존 절(86~99행)이 **이미 그렇게 적어 뒀는데 내가 또 틀렸다.**
   *    「이름이 비슷한 두 변수를 같은 것으로 보는」 그 사고의 재발이다.
   *    회수는 별도 축이 담당한다(BACKLOG 「스토리지 고아를 한 배치로 회수한다」).
   *    ⚠️ 그래서 이 분리의 가치는 **오직 「전역 오염 방지」 하나**다. 거기에 삭제권을
   *       얹어 읽으면, 다음에 이름이 섞였을 때 **없는 안전망을 있다고 믿는다.**
   *
   * 대가: 씨딩 안 된 턴은 **스토리마다 다시 굽는다**(전역 공유를 못 받는다). 코퍼스가 꽉 찬
   * 한국어에선 0건이고, 비어 있던 영어 46턴은 씨딩으로 메운다 — 공유로 아끼려다 공개 버킷에
   * 이름을 남기는 것보다 다시 굽는 편이 싸다.
   */
  writeKeyBase: string;
}> {
  const script = turnScript(bubbles);
  const hash = await hashTextForCache(script);
  return {
    script,
    hash,
    readKeyBase: turnCacheKeyBase(hash),
    writeKeyBase: `${opts.storyId}/t-${hash}`,
  };
}

/** 요청 본문 (순수 — 테스트가 모양을 고정한다). */
export function geminiTurnRequestBody(script: string, voice: GeminiTurnVoice): string {
  return JSON.stringify({
    contents: [{ parts: [{ text: `${voice.persona}\n\n${script}` }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice.voiceName } } },
    },
  });
}

/** 응답에서 base64 오디오를 꺼낸다. 없으면 finishReason을 돌려준다 (순수). */
export function audioFromResponse(
  resp: unknown,
): { ok: true; base64: string; mimeType: string } | { ok: false; finishReason: string } {
  const cand = (resp as { candidates?: Array<Record<string, unknown>> })?.candidates?.[0];
  const parts = (cand?.content as { parts?: Array<Record<string, unknown>> } | undefined)?.parts ?? [];
  for (const p of parts) {
    const inline = (p as { inlineData?: { data?: unknown; mimeType?: unknown } }).inlineData;
    const data = inline?.data;
    if (typeof data === "string" && data.length > 0) {
      return { ok: true, base64: data, mimeType: typeof inline?.mimeType === "string" ? inline.mimeType : "" };
    }
  }
  return { ok: false, finishReason: String(cand?.finishReason ?? "unknown") };
}

/**
 * `audio/L16;codec=pcm;rate=24000` 에서 표본율을 읽는다 (순수).
 * 없으면 0 — 호출부가 기본값을 쓴다. 하드코딩만 두면 모델이 표본율을 바꾸는 날
 * **조용히 음높이·속도가 틀어진다**(검수 지적 2026-08-27).
 */
export function sampleRateFromMimeType(mimeType: string): number {
  const m = /(?:^|;)\s*rate=(\d+)/i.exec(mimeType ?? "");
  const rate = m ? Number(m[1]) : 0;
  return Number.isFinite(rate) && rate > 0 ? rate : 0;
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * 턴 한 개를 굽는다 → WAV 바이트.
 *
 * 재시도는 **오디오가 안 온 경우와 5xx에만**. 4xx는 요청이 잘못됐다는 뜻이라 다시 보내도
 * 같은 답이 오고, 아픈 서비스를 더 때리기만 한다(typecastAdapter가 같은 이유로 같은 규율).
 */
export async function synthesizeTurn(
  apiKey: string | undefined,
  script: string,
  /** 미지정이면 **스크립트의 언어**가 고른다 — 호출부가 언어를 몰라도 옳아진다(chatTurnVoiceFor). */
  voice: GeminiTurnVoice = chatTurnVoiceFor(script),
  opts: {
    attempts?: number;
    model?: string;
    fetchImpl?: typeof fetch;
    /** 재시도 사이 대기(ms). 테스트가 0으로 덮어 빠르게 돈다. */
    backoffMs?: (attemptIndex: number) => number;
  } = {},
): Promise<Uint8Array> {
  if (!apiKey) throw new GeminiTtsNotConfiguredError();
  const attempts = opts.attempts ?? 3;
  const doFetch = opts.fetchImpl ?? fetch;
  const backoff = opts.backoffMs ?? defaultBackoffMs;
  const body = geminiTurnRequestBody(script, voice);
  const url = ENDPOINT(opts.model ?? MODEL, apiKey);
  let lastReason = "unknown";
  for (let i = 0; i < attempts; i++) {
    const res = await doFetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) {
      if (res.status < 500 && res.status !== 429) {
        throw new Error(`Gemini TTS ${res.status}: ${(await res.text()).slice(0, 300)}`);
      }
      lastReason = `http_${res.status}`;
      // 429·5xx만 재시도 — 지연 없이 연타하면 지갑을 더 태운다.
      // ⚠️ **마지막 시도 뒤에는 자지 않는다.** 뒤따를 재시도가 없는데 자면 호출부의
      //    "음성 실패 → 텍스트 폴백"만 그만큼 늦어진다(검수 실측: 헛대기 4.5초).
      if (i < attempts - 1) await sleep(backoff(i));
      continue;
    }
    const got = audioFromResponse(await res.json());
    if (got.ok) {
      // 모델이 선언한 표본율을 쓴다. 없을 때만 규격 기본값(24kHz).
      return pcmToWav(base64ToBytes(got.base64), sampleRateFromMimeType(got.mimeType) || undefined);
    }
    lastReason = got.finishReason;
    if (i < attempts - 1) await sleep(backoff(i)); // 위와 같은 이유
  }
  throw new GeminiTtsNoAudioError(lastReason);
}

/**
 * 씨딩이 남긴 버블 경계 오프셋(초)을 검증한다 (순수).
 *
 * 오프셋이 하나라도 어긋나면 **자막과 음성이 어긋난 채** 아이에게 나간다. 그래서
 * 의심스러우면 고치지 말고 **버린다**(null) — 프런트는 글자수 비례 추정으로 폴백한다.
 * 조용히 어긋나는 것보다 덜 정확해도 어긋나지 않는 쪽이 낫다.
 *
 * 계약: 길이 = 버블 수 · 첫 값 = 0(첫 버블은 항상 처음부터) · 단조 증가 · 유한한 음 아닌 수.
 */
export function parseTurnOffsets(raw: unknown, bubbleCount: number): number[] | null {
  if (!Array.isArray(raw) || raw.length !== bubbleCount || bubbleCount < 1) return null;
  const out: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
    if (i === 0 && v !== 0) return null;              // 첫 버블은 0에서 시작한다
    if (i > 0 && v <= out[i - 1]) return null;        // 단조 증가 — 같거나 뒤로 가면 경계가 아니다
    out.push(v);
  }
  return out;
}
