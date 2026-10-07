/**
 * bubbleScheduler — 순수 로직 (node:test 가능, React 의존 없음)
 *
 * 각 버블의 "다음 진행 여부"를 결정하는 상태 머신.
 * - audioEnded: 오디오 정상 재생 후 onended 이벤트
 * - timerFired: 버블별 폴백 타이머 (isAudioUnlocked=false / 429 / 오류 시 보장)
 * - audioErrored: fetch 실패·play() 예외 — 타이머 폴백으로 진행
 *
 * 불변: 체인은 반드시 완주한다 (어느 신호가 먼저 와도 advance).
 */

/**
 * - userTapped: 아이가 화면을 탭해 "다음"을 요청 (감사 P1 A-1)
 *   그림책 앱의 보편 문법이 "탭=다음"인데 이 시퀀서엔 입력 경로가 아예 없어서,
 *   text-only 모드에선 한 턴 최대 ~19.5초를 앞당길 방법이 없었다(그 전엔 선택지도 안 뜬다).
 *   기존 3신호와 **완전히 동등**하게 취급한다 — 게이트가 이미 idempotent라 경합도 안전하다.
 */
export type BubbleSignal = "audioEnded" | "timerFired" | "audioErrored" | "userTapped";

/**
 * 버블 하나의 완료 여부 판단 (순수).
 * 네 신호 중 하나라도 수신 → true (어느 것이 먼저 와도 체인은 완주한다).
 */
export function shouldAdvance(signals: Set<BubbleSignal>): boolean {
  return (
    signals.has("audioEnded") ||
    signals.has("timerFired") ||
    signals.has("audioErrored") ||
    signals.has("userTapped")
  );
}

/**
 * 각 버블에 대한 독립적인 신호 수집기.
 * 첫 번째 advance-triggering 신호에 콜백 `onAdvance`를 1회만 호출.
 * 이후 추가 신호는 무시 (idempotent).
 */
export function createBubbleGate(onAdvance: () => void): {
  receive: (signal: BubbleSignal) => void;
} {
  let advanced = false;
  const received = new Set<BubbleSignal>();

  function receive(signal: BubbleSignal): void {
    if (advanced) return; // 이미 진행했으면 무시
    received.add(signal);
    if (shouldAdvance(received)) {
      advanced = true;
      onAdvance();
    }
  }

  return { receive };
}

/**
 * 버블의 **비동기 연속**(TTS 준비 완료 콜백)이 지금도 유효한가.
 *
 * 탭-스킵 도입 전에는 이 연속만이 gate를 열 수 있어 "이미 진행했는데 뒤늦게 실행"이
 * 구조적으로 불가능했다. 이제 탭이 TTS 페치를 앞지를 수 있으므로, 연속 진입점에서
 * **이미 진행했는지**를 반드시 확인해야 한다. 안 하면 지나간 버블의 오디오가 뒤늦게
 * 재생돼 현재 음성과 겹치고(두 목소리), reveal count가 되감겨 떴던 버블이 사라진다.
 */
export function isContinuationValid(opts: { seqMatches: boolean; alreadyAdvanced: boolean }): boolean {
  return opts.seqMatches && !opts.alreadyAdvanced;
}

// ── 동기화 v2 (2026-07-10 스펙): reveal = 오디오 재생 시작과 동시. 타이머는 진짜 폴백으로 강등. ──

/** 오디오 준비(합성+URL) 대기 상한 — 초과 시 텍스트 우선(체인은 절대 안 멈춤).
 * 6500ms 근거(2026-07-11 실측): 콜드 캐시 Typecast 합성 4.5~5.5s — 구 4000은 첫 버블이
 * 수백 ms 차이로 텍스트 모드로 빠짐. 대기 중엔 마스코트 인디케이터가 보임. */
export const REVEAL_AUDIO_WAIT_CAP_MS = 6500;
/** 오디오 없이 진행할 때의 버블 페이스 + 오류 시 최소 노출 시간 */
export const BUBBLE_FALLBACK_TIMER_MS = 1500;
/** 재생 시작 후 onended 미도착 안전망 (브라우저 stall 등) */
export const BUBBLE_SAFETY_CAP_MS = 30000;

export type BubbleMode = "audio" | "textOnly";

/** 이 버블을 오디오와 함께 시작할지, 텍스트만으로 진행할지 (순수). */
export function decideBubbleMode(opts: {
  enabled: boolean;
  unlocked: boolean;
  audioUrlReady: boolean;
}): BubbleMode {
  return opts.enabled && opts.unlocked && opts.audioUrlReady ? "audio" : "textOnly";
}

/** 재생 중 오류 시 남은 최소 노출 시간 — 버블이 0초 만에 스치는 것 방지 (순수). */
export function remainingMinDisplayMs(
  elapsedSinceRevealMs: number,
  minDisplayMs: number = BUBBLE_FALLBACK_TIMER_MS,
): number {
  return Math.max(0, minDisplayMs - elapsedSinceRevealMs);
}

/** 텍스트 전용 모드(읽어주기 OFF) 버블 노출 시간 — 글자수 비례, 어림값(2026-07-13, 2026-07-14 재조정).
 *  ④ 버블 통합(짧게 안 쪼개기)으로 긴 버블이 생기면서 고정 1.5초로는 못 읽고 넘어가는
 *  문제 방지. 짧은 버블은 기존 1.5초 그대로, 긴 버블만 늘어남. 사용자 실사용 피드백으로
 *  90ms/5000ms → 130ms/6500ms 상향(여전히 어림값 — 더 느리게 느껴지면 추가 조정).*/
const TEXT_ONLY_MS_PER_CHAR = 130;
const TEXT_ONLY_MAX_MS = 6500;

export function textOnlyDisplayMs(text: string): number {
  return Math.min(TEXT_ONLY_MAX_MS, Math.max(BUBBLE_FALLBACK_TIMER_MS, text.length * TEXT_ONLY_MS_PER_CHAR));
}

/**
 * [S11 · 감사 A-2] 버블1 "텍스트-먼저" 대상인가 (순수).
 *
 * 턴 시작~첫 버블 표시가 TTS 준비 대기(콜드 합성 4.5~5.5s, 상한 REVEAL_AUDIO_WAIT_CAP_MS)에
 * 직렬로 묶여 매 턴 최대 ~7s 점 3개만 보였다. 첫 버블에 한해 **reveal(표시)만 앞당기고**
 * advance 게이트·프리페치 시점·요청 수는 현행 유지 — 오디오는 도착하면 그때 재생(늦은 합류).
 * 동기화 v2("reveal=재생 시작과 동시")의 예외는 이 표시 시각 하나뿐이다.
 *
 * 단일 버블 턴(피날레 마무리·오류 재시도)은 제외 — 즉시 reveal하면 reveal 대기 인디케이터가
 * 사라진 "무표시·무음 정적"이 되고(설계검토 W3), 피날레 낭독 게이트 전제도 다르다.
 */
export function shouldEagerRevealFirstBubble(opts: { index: number; bubbleCount: number }): boolean {
  return opts.index === 0 && opts.bubbleCount >= 2;
}

/**
 * [B안 · CEO 확정 2026-07-30] 첫 버블 글+음성 동기 그레이스.
 *
 * S11의 즉시 텍스트-먼저는 "글이 먼저 뜨고 음성이 2~3초 뒤에 끼어드는" 어긋남을 만들었다
 * (이름 포함 첫 버블 = 매 세션 콜드 합성 ~3s — CEO 실기기 관측). 오디오를 원할 때(설정 ON+언락)
 * 첫 버블 표시를 이 시간만큼만 미뤄, 그 안에 음성이 준비되면 **글과 음성이 동시에** 시작한다.
 * 못 준비되면 그레이스 만료 시 텍스트-먼저(현행)로 폴백 — S11이 없앤 "7초 점 3개"로는
 * 안 돌아간다(상한이 그 1/3 이하). 시작 탭 프리페치(q1VoicePrefetch)가 있어 대부분 안에 든다.
 * ⚠️ 계약: REVEAL_AUDIO_WAIT_CAP_MS보다 짧아야 한다 — 그레이스 만료(텍스트 폴백) 뒤에도
 * 캡까지의 남은 창에서 오디오 도착 시 늦은 합류(T1)가 이어받는 이중 폴백 구조.
 */
export const FIRST_BUBBLE_SYNC_GRACE_MS = 2500;

/**
 * [T1 · RC2 2026-07-30] 대기 상한(REVEAL_AUDIO_WAIT_CAP_MS) 초과로 텍스트-먼저 진행한 버블에
 * 늦게 도착한 오디오를 합류시킬지 (순수).
 *
 * 왜: 이름이 든 첫 버블은 스토리 스코프 캐시라 **세션마다 콜드 합성**(전역 q9/ 공유 불가 —
 * 보안 P0-4)이고, 모바일 RTT에선 6.5s 상한을 넘긴다. 종전엔 그 오디오가 통째로 버려져
 * "첫말이 무음"이 됐다. 오디오를 원했는데(설정 ON + 언락) 준비만 늦은 경우에 한해 합류한다 —
 * 읽어주기 OFF·미언락의 텍스트 모드는 대상이 아니다(소리를 원치 않은 것).
 */
export function wantsLateAudioCatchUp(opts: {
  enabled: boolean;
  unlocked: boolean;
  audioUrlReady: boolean;
}): boolean {
  return opts.enabled && opts.unlocked && !opts.audioUrlReady;
}

/**
 * [숨 · 2026-08-19] 버블과 버블 사이의 쉼.
 *
 * 왜: 40개월 사용자 피드백 "재밌는데 채팅에서 말이 너무 빨라서 따라가기 힘들다".
 * 원인은 낭독 속도(tempo 1.0)가 아니라 **쉼이 0ms**라는 구조였다 — `onended`가 곧바로
 * 다음 버블의 `startBubble`을 불러, 3버블 턴이 끊김 없는 연속 발화 15~18초가 된다.
 * 아이가 방금 들은 문장을 소화할 창이 구조적으로 존재하지 않았다. 부모의 육성 낭독과
 * 가장 다른 지점이 여기다.
 *
 * ⚠️ tempo를 먼저 건드리지 않은 이유(되돌리기 비용): 챗 음성 캐시 키가
 *    `q9/{텍스트해시}.mp3`라 **음성 파라미터가 해시에 안 들어간다**(`ttsHelpers.ts`
 *    questionCacheKey). tempo를 바꾸면 q10 버전 범프 + 전 코퍼스 재씨딩이 따라오고,
 *    안 범프하면 옛 목소리가 캐시로 계속 나온다. 게다가 1.0은 6후보 청음으로 확정된
 *    값이다(q7→q8). 이 상수는 클라이언트 전용이라 배포·캐시·재씨딩이 전부 0이다.
 */
export const BUBBLE_GAP_MS = 700;

/**
 * 이 버블이 끝난 뒤 다음 버블까지 비울 시간 (순수).
 *
 * 0을 돌려주는 두 경우:
 * - `tapped` — 탭은 "빨리 가자"는 요청이다. 여기에 쉼을 얹으면 먹통으로 느껴진다.
 * - `isLast` — 마지막 버블(질문) 뒤는 선택지 카드가 뜨는 자리다. 여기까지 늦추면
 *   "말이 빠르다"와 "고를 시간이 없다"가 한 변수로 섞여, 실기기 판정에서 어느 쪽이
 *   원인이었는지 갈라낼 수 없다. 카드 타이밍은 별도 축으로 남긴다.
 */
export function advanceGapMs(opts: { tapped: boolean; isLast: boolean }): number {
  return opts.tapped || opts.isLast ? 0 : BUBBLE_GAP_MS;
}

/**
 * [속도 · 2026-08-19] 챗 버블 낭독 배속. 1.0 = TTS 원본, 0.9 = 10% 느리게.
 *
 * 왜 필요한가 (실측 + 문헌):
 * 라이브 mp3 6개(103음절/22.10초)를 재 보니 조음속도 **5.48음절/초**였다. 한국인 엄마의
 * 어른 대상 발화가 5.66, 아기 대상 발화가 4.64다(Narayan & McDermott 2016, JASA 139(3)
 * Table I — 한국인 엄마 6명 포함). 즉 우리 챗은 "아이에게 말 걸기"가 아니라 **거의 어른끼리
 * 말하는 속도**였다. 0.9를 곱하면 4.93으로 아기말 쪽으로 내려온다.
 *
 * 왜 서버 tempo가 아니라 클라이언트인가: 챗 음성 캐시 키가 `q9/{텍스트해시}.mp3`라
 * 음성 파라미터가 해시에 없다(ttsHelpers.questionCacheKey). 서버 tempo를 바꾸면 q10 범프 +
 * 전 코퍼스 재씨딩(1,545건·45,691자)이 딸려오고, `child` 페르소나는 **책 낭독에서도 고를 수
 * 있어** 챗만 바꾸는 변경이 아니게 된다. 배속은 챗에만·즉시·되돌리기 무료다.
 *
 * ⚠️ 0.8 미만으로 내리지 말 것 — 과속만큼 과감속도 청취 노력을 늘리고 이해를 떨어뜨린다
 *    (Jeong et al. 2026, JASA 160(2) — 단 성인 청자 대상이라 절대선은 아니다).
 * ⚠️ 이 값은 쉼(BUBBLE_GAP_MS)과 짝이다. 쉼 없이 배속만 늦추면 효과가 잘 안 난다 —
 *    시간 확장의 촉진 효과는 문장 사이 쉼이 300~400ms 이상일 때만 유의했다
 *    (Tanaka et al. 2011, Acoust. Sci. & Tech. 32(6)).
 */
export const CHAT_PLAYBACK_RATE = 0.9;

// ── 턴 원테이크 재생 (ADR-0041) ─────────────────────────────────────────────
/**
 * 오프셋이 없을 때의 **추정** 버블 경계 (순수).
 *
 * 씨딩된 턴은 Whisper 정렬로 만든 실측 오프셋을 갖지만, Edge 콜드 경로(아이 이름이 든 턴)는
 * 정렬을 안 돌리므로 오프셋이 없다. 그때 글자수 비례로 나눈다 — 낭독 속도가 대체로
 * 글자수에 비례한다는 어림이고, **정확하지 않다**. 정확한 값이 오면 항상 그쪽을 쓴다.
 *
 * ⚠️ 어림이라 버블이 조금 이르거나 늦게 뜬다. 그래도 «전부 한꺼번에 뜨는 것»보다는 낫고,
 *    «틀린 실측 오프셋»보다도 낫다(그건 자막-음성 어긋남으로 보인다 — parseTurnOffsets 주석).
 */
export function estimateTurnOffsets(bubbles: readonly string[], totalSec: number): number[] {
  const lens = bubbles.map((b) => Math.max(1, b.trim().length));
  const total = lens.reduce((a, b) => a + b, 0);
  const out: number[] = [];
  let acc = 0;
  for (let i = 0; i < lens.length; i++) {
    out.push(i === 0 ? 0 : (acc / total) * totalSec);
    acc += lens[i];
  }
  return out;
}

/**
 * 재생 위치 t(초)에서 **드러나 있어야 할 버블 개수** (순수).
 * reveal은 누적 count 계약이므로(onReveal), 되감기지 않도록 호출부가 최대값만 올린다.
 */
export function revealedCountAt(offsets: readonly number[], t: number): number {
  let n = 1; // 재생이 시작되면 첫 버블은 항상 보인다
  for (let i = 1; i < offsets.length; i++) {
    if (t >= offsets[i]) n = i + 1;
    else break;
  }
  return n;
}

/**
 * 탭("빨리 가자")했을 때 건너뛸 지점 (순수).
 * 다음 버블 경계로 seek한다. 마지막 버블이면 null — 호출부가 턴을 끝낸다.
 */
/**
 * 지금 열리려는 줄이 **시작하는 시각** — 경계에서 멈출 때 되감을 지점 (순수).
 *
 * 🔴 왜 함수로 빼나: `ontimeupdate` 는 ~250ms 마다 와서 경계를 **넘고 나서** 안다. 그 자리에서
 *    그냥 멈추면 다음 줄의 앞머리가 글 없이 울린 뒤 끊기고, 탭하면 **중간부터** 이어진다
 *    (편집장 2026-10-05 「두 번째 버블에서 끊긴다」). 되감으려면 그 줄의 시작을 알아야 한다.
 *
 * ⚠️ 이 산술은 훅 안에 인라인돼 있었고 소스 정규식으로만 지켜졌다 — 「사라짐」은 막아도
 *    **「틀린 숫자」는 못 잡는다**(검수 지적 2026-10-05). DOM·오디오가 전혀 필요 없는
 *    순수 배열 인덱싱이라 여기서 구체 숫자로 잰다.
 *
 * @param offsets 구간 안 오프셋. `offsets[i]` = i번째 줄의 시작 시각, `offsets[0] === 0`.
 * @param want    **전체** 기준으로 드러나려는 줄 수(개수, 1-based).
 * @param from    이 구간이 전체에서 시작하는 줄 번호(0-based).
 * @returns 되감을 시각. 범위 밖이거나 값이 수상하면 `null` — 호출부는 그 자리에서 그냥 기다린다.
 */
export function boundaryStartOffset(
  offsets: readonly number[] | null | undefined,
  want: number,
  from: number,
): number | null {
  if (!offsets || offsets.length === 0) return null;
  if (!Number.isFinite(want) || !Number.isFinite(from)) return null;
  const local = want - from - 1; // 구간 안 0-based 번호
  if (local < 0 || local >= offsets.length) return null;
  const at = offsets[local];
  return typeof at === "number" && Number.isFinite(at) ? at : null;
}

export function nextBoundaryAfter(offsets: readonly number[], t: number): number | null {
  for (let i = 1; i < offsets.length; i++) {
    if (offsets[i] > t + 0.05) return offsets[i];
  }
  return null;
}

/**
 * 턴 원테이크의 오디오 대기 상한 (순수 · ADR-0041).
 *
 * 🔴 버블 모델의 `REVEAL_AUDIO_WAIT_CAP_MS`(6500)를 그대로 쓰면 안 된다 — 그 값은 Typecast
 *    버블 합성(4.5~5.5s) 기준이고, 턴 통짜 콜드는 **7.3초**(라이브 실측)다. 검수 지적대로
 *    새 지연 프로파일로 다시 유도한다.
 *
 * 유도:
 * - **요청이 날아가는 중이면 8000ms**: 오디오가 «올지 안 올지»가 아니라 «언제 오는지»의
 *   문제다. 합성 7.3초를 덮어야 그 굽기가 헛수고가 안 된다. 중간에 끊으면 돈은 쓰고
 *   소리는 못 듣는다.
 * - **아니면 3000ms** — 단, 이 갈래는 사실상 묶이지 않는다(아래 호출 계약).
 *
 * 🔴 호출 계약 (2026-09-15, Q1 무음 근본원인): 판정은 **그 구간의 요청을 등록한 뒤**에 한다
 *    (`useBubbleSequencer.playSegment` — askSegment가 먼저). 그래야 재생이 스스로 낸 첫
 *    요청도 «진행 중»으로 잡힌다. 종전엔 판정이 요청보다 앞이라 8000ms가 «선굽기
 *    story-questions가 본 요청을 이겼는가»라는 레이스에 달려 있었고, 지면 상한이 3000ms로
 *    떨어졌다. 그런데 3000의 전제였던 «캐시 히트 왕복 0.50초»는 curl 기준이고, 브라우저
 *    실왕복은 **히트여도 1.9~3.9초**(유선 데스크탑 실측 — CORS 프리플라이트+레이트리밋
 *    RPC+뭄바이 RTT)라 상한을 넘나들며 Q1이 간헐 무음이 됐다. 재정렬 후 false 갈래는
 *    «요청이 즉시 끝났거나 낼 수 없음»(peek 히트·서킷 차단 — 어느 쪽도 상한이 안 묶는다)뿐이다.
 */
/**
 * 🔴 **늦게 도착한 소리를 받아도 되는가** (편집장 지시 2026-10-07 — 「안전하게 다 진행하자」).
 *
 * ## 왜 필요한가
 *
 * 상한(`turnAudioWaitCapMs`)을 넘기면 그 턴은 **통째로 글 전용**이 되고 **뒤늦게 온 오디오는
 * 버렸다**. 그 금지의 이유는 어긋남이었다 — 「글은 3번 버블인데 소리는 2번」. 타당했지만
 * 그때 전제가 「콜드는 아이 이름이 든 턴뿐」이었고, 그 전제가 2026-10-07에 깨졌다:
 *
 *   · 캐시 히트도 **브라우저 왕복**이 길면 상한을 넘는다(유선은 중앙 0.6초지만 **폰은 다르다**)
 *   · 편집장 실기기 2회에서 **Q8·Q2** — 서로 **다른 질문**에서 무음이 났다.
 *     코퍼스 구멍이면 같은 자리에서 나야 한다(한국어 790/790 적재 확인) ⇒ **「없어서」가
 *     아니라 「늦어서」**다. 무작위 무음의 정체가 이 상한이다.
 *
 * ## 어긋남을 **구조적으로** 막는 법
 *
 * 합류 지점을 「지금 화면에 안 열린 **첫 버블의 경계**」로 잡는다. 그러면 소리는 **아이가
 * 아직 안 본 줄**부터 울리므로 «글이 앞서고 소리가 뒤따르는» 일이 일어날 수가 없다.
 * 그래서 이 판정은 **실측 오프셋이 있을 때만** 참이다 — 추정 오프셋으로 되감으면 그 경계가
 * 틀려 바로 그 어긋남이 난다(콜드 경로는 오프셋이 없으므로 **자동으로 제외**된다).
 *
 * ## 거짓이어야 하는 자리
 *
 * - `finished` — 턴이 끝났다. 카드가 떠 있는데 소리가 나면 그게 더 이상하다.
 * - 오프셋 없음 — 위 이유. **추정으로 합류하지 않는다.**
 * - 남은 줄 없음 — 글이 이미 다 열렸다. 읽을 것이 없다.
 * - 이미 소리가 붙었다 — 두 목소리가 겹친다.
 */
export function shouldLateJoin(opts: {
  /** 턴이 이미 끝났는가(카드가 떴는가). */
  finished: boolean;
  /** 이 구간에 **실측** 오프셋이 있는가(씨딩분만 참 — 콜드는 거짓). */
  hasRealOffsets: boolean;
  /** 지금 화면에 열린 버블 수(턴 전체 기준). */
  revealedCount: number;
  /** 이 구간의 끝(턴 전체 기준, 배타적). */
  segmentTo: number;
  /** 이 구간에 이미 오디오가 붙어 있는가. */
  audioAlreadyPlaying: boolean;
}): boolean {
  if (opts.finished) return false;
  if (!opts.hasRealOffsets) return false;
  if (opts.audioAlreadyPlaying) return false;
  // 아직 안 열린 줄이 **하나라도** 있어야 합류할 자리가 있다.
  return opts.revealedCount < opts.segmentTo;
}

export function turnAudioWaitCapMs(opts: { prewarmInFlight: boolean }): number {
  return opts.prewarmInFlight ? 8000 : 3000;
}
