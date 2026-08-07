/**
 * teaserNarration.ts — 티저 산문 낭독 (편집장 결정 2-B, 2026-08-04)
 *
 * [2026-08-07 재확정] **오퍼 카피도 이제 낭독한다** — 단, 담당은 이 모듈이 아니라
 * questionAudio 폴백이다(발화 판정 = `ttsFallbackGate.ts`, 이력도 그 머리 주석에). 겹침은
 * 시간표가 막는다: 그림 공개가 오퍼 낭독의 끝을 기다리고(`waitForIdle`), stall 꼬리는
 * `finishPreviewCard`의 `questionAudio.stop()`이 자른 뒤에야 이 모듈의 낭독이 시작된다.
 * 이 모듈이 읽는 것은 여전히 **티저 산문 한 문장**뿐이다(그림을 보는 동안 얹히므로 겹칠
 * 것이 없다).
 *
 * ## 왜 별도 모듈인가 — "그림과 동시에"를 지키려면 합성 시점이 재생 시점보다 앞서야 한다
 * 콜드 Typecast 합성은 4.5~5.5s다(`useBubbleSequencer` 주석). 그림이 뜬 뒤에 합성을 시작하면
 * 낭독은 항상 5초 늦게 붙는다 — 편집장이 "이미지 생성하기를 눌러야 그제서야 나오더라"고 관찰한
 * 바로 그 지연이다. 그래서 재생 경로가 아니라 **파이프라인 중간**에서 합성을 착수한다:
 *
 *   generate-preview-pages 응답(= 산문 확정, PREVIEW_STAGE.IMAGE 직전)
 *     └→ prefetchTeaserNarration()          ← 여기서 합성 시작
 *   generate-images (수 초~수십 초)
 *     └→ finishPreviewCard() → playTeaserNarration()   ← 이미 준비돼 있다
 *
 * 이미지 생성이 합성보다 길기 때문에 정상 경로에서는 **대기 0**이다. 합성이 늦으면 그림이 먼저
 * 뜨고 낭독이 뒤늦게 합류한다 — 버블 시퀀서의 늦은 합류(T1)와 같은 계약이고, 그림이 이미
 * 화면에 있으므로 "그림 보며 듣기"는 그대로 성립한다.
 *
 * 실패는 전부 무음 통과다. 텍스트는 화면에 그대로 있으므로 낭독 실패가 이야기를 막지 않는다.
 */
import { acquireBlessedAudio, isAudioUnlocked } from "@/lib/audioUnlock";
import { acquireTtsAttempt, recordTtsFailure, recordTtsSuccess } from "@/lib/ttsCircuit";

interface TeaserNarrationArgs {
  storyId: string;
  /** 티저 산문. 빈 문자열이면 아무것도 하지 않는다(rawScene 폴백은 영어 프롬프트라 읽으면 안 된다). */
  text: string;
  /** [보안 8단계 P0-4] 서버가 캐시 네임스페이스를 고르는 데만 쓴다 — 이름 든 문장은 전역 q9/ 금지. */
  childName?: string;
}

/** 합성 슬롯 — 티저는 세션당 사실상 1건이라 단일 슬롯으로 충분하다(텍스트가 키). */
let slot: { text: string; promise: Promise<string | null> } | null = null;
let currentAudio: HTMLAudioElement | null = null;
/** 재생 토큰 — stop() 이후 도착한 늦은 합성이 뒤늦게 재생되는 것을 막는다. */
let playSeq = 0;

function synthesize({ storyId, text, childName }: TeaserNarrationArgs): Promise<string | null> {
  const base = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return Promise.resolve(null);
  // 허가 시 즉시 fetch로 이어져야 한다(프로브 슬롯 점유 — ttsCircuit 헤더 주석).
  // 토큰은 이 요청의 신원 — 결과 기록에 되돌려줘야 half-open 프로브가 오귀속 없이 판정된다.
  const attempt = acquireTtsAttempt();
  if (!attempt.allowed) return Promise.resolve(null);
  return fetch(`${base}/functions/v1/generate-tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    // kind/persona는 질문 낭독과 같은 목소리 — 티저도 "이야기 친구"가 읽는다.
    body: JSON.stringify({ storyId, childName, kind: "question", persona: "child", text }),
  })
    .then((res) => {
      if (!res.ok) {
        recordTtsFailure(res.status, Date.now(), attempt.token);
        return null;
      }
      recordTtsSuccess(attempt.token);
      return res.json() as Promise<{ audioUrl?: unknown }>;
    })
    .then((data) => (data && typeof data.audioUrl === "string" ? data.audioUrl : null))
    .catch(() => {
      recordTtsFailure(0, Date.now(), attempt.token);
      return null;
    });
}

/**
 * 티저 산문 합성 착수 — 그림이 그려지는 동안 미리 만들어 둔다. 멱등(같은 텍스트면 재사용).
 * `enabled`(=readAloud)가 꺼져 있으면 요청 자체를 하지 않는다 — 안 들을 소리에 원가를 쓰지 않는다.
 */
export function prefetchTeaserNarration(
  args: TeaserNarrationArgs & { enabled: boolean },
): void {
  const text = args.text.trim();
  if (!args.enabled || !text) return;
  if (slot?.text === text) return;
  slot = { text, promise: synthesize({ ...args, text }) };
}

/**
 * 티저 산문 재생 — 그림이 카드에 확정된 순간 호출한다.
 *
 * **프리페치된 텍스트만 읽는다.** 여기서 합성을 새로 착수하지 않는 것이 의도다:
 *  1. 지금 합성을 시작하면 낭독이 5초 늦게 붙어 "동시에"라는 이 기능의 목적이 사라진다.
 *  2. 파이프라인은 산문이 비면 `rawScene`(영어 프롬프트 문자열)을 폴백으로 돌려준다 —
 *     그건 프리페치 대상이 아니므로, 이 규칙이 **영어 프롬프트를 아이에게 읽어주는 사고를
 *     구조적으로 막는다**(호출부가 따로 판별할 필요가 없다).
 *
 * ## 반환값이 계약이다 (ADR-0037)
 * "계속 이야기하기" 버튼이 사라진 뒤로, **낭독의 끝이 곧 다음 질문의 시작**이다. 그래서 이
 * 함수는 재생을 시작했는지(`true`)를 호출부에 돌려준다 — `false`면 이 카드에는 끝을 알릴
 * 소리가 없다는 뜻이고, 호출부가 읽기 시간 폴백으로 갈아탄다. 돌려주지 않으면 소리가 안 나는
 * 아이(읽어주기 OFF·TTS 실패·오디오 잠김)는 **버튼도 없는 카드 앞에서 이야기가 끝난다.**
 */
export async function playTeaserNarration(
  text: string,
  enabled: boolean,
  onEnded?: () => void,
): Promise<boolean> {
  const t = text.trim();
  if (!enabled || !t) return false;
  // 언락 전이면 자동재생이 거부된다 — 조용히 포기한다(텍스트는 화면에 있다).
  // 봉투 탭이 제스처라 이 경로에서는 대개 이미 언락돼 있다.
  if (!isAudioUnlocked()) return false;
  const pending = slot;
  if (!pending || pending.text !== t) return false;
  const seq = ++playSeq;
  const url = await pending.promise;
  if (!url || seq !== playSeq) return false;
  const el = acquireBlessedAudio(); // 제스처 안에서 축복된 엘리먼트 — iOS 재생 거부 방지(T2)
  currentAudio = el;
  el.src = url;
  // `seq !== playSeq`면 그 사이 stop()이나 다음 재생이 있었다는 뜻 — 지나간 낭독의 끝으로
  // 다음 질문을 열지 않는다(버블 시퀀서의 `isContinuationValid`와 같은 이유).
  // 풀 엘리먼트는 다음 대여 때 `onended`가 지워지므로 여기서 걷어낼 것이 남지 않는다.
  el.onended = () => {
    if (seq === playSeq) onEnded?.();
  };
  try {
    await el.play();
  } catch {
    /* 재생 거부 — 텍스트가 본질이므로 조용히 지나간다 */
    el.onended = null;
    return false;
  }
  return true;
}

/** 재생 중단 + 늦은 합성 무효화. 다음 질문으로 넘어가거나 화면을 떠날 때 호출한다. */
export function stopTeaserNarration(): void {
  playSeq++;
  try {
    currentAudio?.pause();
  } catch {
    /* 이미 정리됨 */
  }
  currentAudio = null;
}

/** 테스트 전용 — 모듈 전역 슬롯 초기화. */
export function resetTeaserNarrationForTest(): void {
  slot = null;
  currentAudio = null;
  playSeq = 0;
}
