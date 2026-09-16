/**
 * [게임화 2단계] 앰비언트 BGM 코어 — 스펙 §4 가드레일
 * "노래" 아님(앰비언트만). 페이드 곡선·덕킹·음소거는 여기(순수), 재생은 useBgm.
 */

const BGM_THEMES = new Set(["adventure", "magic", "friendship", "family", "growth", "nature"]);

export function bgmSrc(theme?: string): string {
  const t = theme && BGM_THEMES.has(theme) ? theme : "adventure";
  return `/bgm/${t}.mp3`;
}

/** 상시 일관 볼륨(사용자 확정 2026-07-12 — 진행 페이드 폐기) */
export const BGM_BASE_VOLUME = 0.3;
/**
 * 모바일 기본 볼륨 — 0.18 → 0.28 상향 (CEO 실기기 확정 2026-07-30 "너무 작다").
 * 구 0.18의 근거였던 "모바일이 더 크게 들린다"(2026-07-14)는 **iOS가 <audio>.volume을
 * 무시하고 최대로 틀던 시절**의 판정이다 — 2026-07-18 GainNode 전환으로 iOS가 볼륨을
 * 실제로 존중하게 되면서 0.18이 과소 보정이 됐다. 어림값, 실기기로 계속 조정 가능.
 */
export const BGM_BASE_VOLUME_MOBILE = 0.28;

/** TTS 내레이션(버블 reveal) 중 추가 감쇠 — 데스크톱 */
export const BGM_DUCK_FACTOR = 0.35;
/**
 * 모바일 전용 덕킹 — 0.35 → 0.55 (CEO 실기기 확정 2026-07-30).
 * 종전엔 0.18×0.35=0.063 게인 = 아이폰 스피커에서 사실상 무음이라, 버블이 나오는
 * 턴 대부분의 시간 동안 "BGM이 끊겼다"로 지각됐다(ducked = 버블 시퀀스 전체 동안).
 * 0.28×0.55=0.154로 목소리 아래에서 계속 들리는 수준을 유지한다.
 */
export const BGM_DUCK_FACTOR_MOBILE = 0.55;

/**
 * 읽는 화면(뷰어) 전용 배율 — 챗보다 낮게 (편집장 확정 2026-08-01 "책에서는 소리를 낮추자").
 *
 * 왜 같은 값을 못 쓰는가: 챗은 한 턴이 짧고 음악이 무대 연출이지만, **책은 20분을 통째로**
 * 그 아래에서 읽는다. 같은 0.3이 챗에서는 배경이고 책에서는 소음이 된다. 낭독까지 얹히면
 * 층이 셋이 되고, 그때부터는 뭘 낮춰도 탁해진다.
 *
 * 0.55 = 약 −5dB. 데스크톱 0.3→0.165 · 모바일 0.28→0.154(모바일 덕킹 0.55와 곱해지면
 * 0.085까지 내려가지만, 그 구간은 낭독이 나오는 중이라 의도한 값이다).
 * ⚠️ 어림값이다 — 실기기로 계속 조정 가능한 상수 하나.
 */
export const BGM_READING_SCALE = 0.55;

export function targetBgmVolume(
  ducked: boolean,
  muted: boolean,
  isMobile = false,
  /** 화면별 배율. 기본 1 = 챗(무대). 뷰어는 BGM_READING_SCALE. */
  scale = 1,
): number {
  if (muted) return 0;
  const base = isMobile ? BGM_BASE_VOLUME_MOBILE : BGM_BASE_VOLUME;
  const duck = isMobile ? BGM_DUCK_FACTOR_MOBILE : BGM_DUCK_FACTOR;
  return base * (ducked ? duck : 1) * scale;
}

/** 페이드 한 틱 — target으로 step만큼 이동, 오버슛 없이 수렴 */
export function stepToward(current: number, target: number, step: number): number {
  if (Math.abs(target - current) <= step) return target;
  // IEEE754 잔차 제거(0.3-0.02=0.2799…) — 200ms 틱 누적 드리프트 방지 + 십진 수렴 보장
  return Math.round((current + Math.sign(target - current) * step) * 1e4) / 1e4;
}

/**
 * 루프 크로스페이드 오버랩(초). 에셋에 구워진 afade in/out 길이(1.5s — `public/bgm/LICENSE.md`
 * 가공 규격)와 정확히 일치시킨다. 끝 1.5s를 다음 재생의 시작 1.5s에 겹쳐, 예전 `audio.loop=true`가
 * 만들던 루프 경계의 볼륨 딥과 mp3 인코더 패딩 갭(~23ms)을 함께 없앤다. 재생 구현은 useBgm.
 *
 * ## 0.3s 선형 → 1.5s 등출력 (2026-09-16)
 * 종전 주석은 "선형 페이드 합이 상수(≈1)"라고 적었지만 **그건 두 신호가 동일할 때만 참이다.**
 * 이음매에서 겹치는 둘은 같은 곡의 «다른 악구»라 서로 무상관에 가깝고, 그때 선형 합의 세기는
 * 겹침 한가운데에서 약 −3dB로 패인다. 실측에서 8곡 중 7곡이 곡선을 등출력(qsin — sin²+cos²=1)으로
 * 바꾸는 것만으로 1.1~2.1dB 개선됐다. 길이 1.5s는 이음매를 **음악적으로** 덮기 위한 것이고,
 * 곡선 qsin은 레벨이 패이지 않게 하기 위한 것이다 — 둘은 서로 다른 문제를 푼다.
 *
 * ⚠️ **이 값은 에셋과 한 쌍이다.** 여기만 바꾸면 겹치는 구간과 구워진 페이드 길이가 어긋나
 * 루프마다 소리가 패이거나 두 겹으로 울린다. 바꾸려면 `public/bgm/*.mp3`를 같은 길이·같은 곡선으로
 * 다시 구워야 한다(재현 절차 = `public/bgm/LICENSE.md` 가공 방법).
 */
export const BGM_LOOP_CROSSFADE_S = 1.5;

/**
 * 다음 재생을 시작할 간격(초) = 트랙 길이 − 크로스페이드 오버랩.
 * 오버랩이 길이 이상인 비정상 입력은 최소값으로 클램프(무한 루프 방지).
 */
export function loopStep(durationS: number, crossfadeS: number): number {
  return Math.max(0.01, durationS - crossfadeS);
}

/**
 * 페이드 한 틱 이동량(느림) — 낭독 덕킹·일반 전환용. 기존 값 그대로.
 * ⚠️ 여기가 원본이다. `useBgm`은 이 값을 import해서 쓴다(상수 중복 금지).
 */
export const FADE_STEP = 0.02;

/**
 * 볼륨 페이드 틱 주기(ms). ⚠️ 여기가 원본이다 — `useBgm`이 이 값을 import해서 쓴다
 * (상수 중복 금지). 테스트(`bgmCore.test.ts`)도 하드코딩하지 않고 이걸 import한다 —
 * 그래야 이 값이 바뀌어도 "빠른 페이드가 뜸 안에 끝나는가" 테스트가 실제 값을 검증한다.
 */
export const FADE_TICK_MS = 200;

/**
 * 페이드 한 틱 이동량(빠름) — **게임 진입 전용**.
 *
 * ## 왜 필요한가
 * 느린 계수로는 데스크탑 0.30 → 0에 200ms × 15틱 = **3.0초**가 걸린다. 포털은 2.0초라
 * 게임 BGM이 시작된 뒤에도 챗 테마곡이 1초 넘게 겹쳐 울렸다(2026-07-25 계측).
 * 0.15면 데스크탑 0.30 → 0.15 → 0으로 **2틱 = 400ms**, 모바일 0.18도 2틱이라
 * 둘 다 뜸(500ms) 안에 물러난다. 겹침이 0이 된다.
 */
export const FADE_STEP_FAST = 0.15;

/** 이 전환에 쓸 페이드 계수 — 게임 진입만 빠르게 */
export function fadeStepFor(fast: boolean): number {
  return fast ? FADE_STEP_FAST : FADE_STEP;
}

// ─────────────────────────────────────────────────────────────
// iOS 세션 강등 복구 — "노래만 안 들린다"의 뿌리 (2026-08-04)
// ─────────────────────────────────────────────────────────────

/**
 * 이 상태면 소리가 안 난다 = resume을 시도해야 한다.
 *
 * ## 왜 `"suspended"`만으로는 부족한가
 * 종전 `useBgm`의 자가치유 조건은 `state === "suspended"` **하나뿐**이었다. 그런데
 * **Safari는 표준 3상태(suspended/running/closed) 밖에 `"interrupted"`를 쓴다** — 전화·Siri·
 * 알람·타 앱 재생, 그리고 **HTMLAudio(낭독)와 WebAudio(BGM)가 오디오 세션을 주고받을 때**
 * 컨텍스트가 이 상태로 간다. 이 값은 위 가드에 걸리지 않으므로 **복구가 영영 시도되지 않았다.**
 *
 * 이 결함의 증상은 이미 한 번 관측됐다 — 커밋 `772aa9ae`(2026-07-30) "모바일에서 TTS가 읽는
 * 동안에만 배경음이 들림 / 원인: BGM=WebAudio(iOS 세션 강등에 걸림) vs TTS=HTMLAudio".
 * 그때 처방(무음 키퍼)은 **강등을 덜 일어나게** 했을 뿐, 일어난 뒤 **돌아오는 길**은 없었다.
 * 낭독을 켠 세션에서 "노래만 안 들린다"(낭독은 들린다)가 정확히 이 비대칭의 모양이다.
 *
 * `closed`는 제외한다 — 되살릴 수 없고, resume()이 예외를 던진다.
 */
export function needsAudioResume(state: string): boolean {
  return state === "suspended" || state === "interrupted";
}

/**
 * 스케줄이 이만큼(초) 과거로 밀렸으면 "멈춰 있었다"고 본다.
 * 250ms 틱의 정상 지터(수십 ms)와 **타이머가 통째로 얼어붙은 것**을 가르는 선이다.
 */
export const BGM_STALL_S = 2;

/** 다음 재생 시각이 현재보다 이만큼 뒤처졌나 = 스케줄러가 멈춰 있었나 */
export function isScheduleStalled(nextStart: number, now: number): boolean {
  return now - nextStart >= BGM_STALL_S;
}

/**
 * 다음 재생 시각 재동기화 — **과거로 밀린 스케줄을 지금 기준으로 다시 잡는다.**
 *
 * ## 왜 필요한가
 * 스케줄러는 다음 루프를 `LOOKAHEAD_S`(1초) 앞에서만 예약한다(`useBgm`). 그런데 예약을 거는
 * `setInterval`은 iOS가 백그라운드·화면잠금에서 **얼린다.** 그동안 세션 키퍼가 미디어 세션을
 * 살려 두므로 `AudioContext.currentTime`은 계속 가고, 현재 버퍼가 끝나면 **다음이 없어 조용해진다.**
 * 트랙이 112~162초이므로(실측: 가장 짧은 magic 112.5s · 가장 긴 family 161.6s) 무음은 배경 전환 뒤
 * **최대 162초**가 지나 시작한다 — 2026-09-16 에셋 교체로 이 거리가 90초에서 늘었다.
 * **원인과 증상의 거리가 멀어 "랜덤으로 안 들린다"로 보인다.**
 *
 * 복귀하면 더 나빠진다: `while (nextStart < now + 1)`이 한참 과거의 시각으로 **N개를 한꺼번에**
 * 예약하고, WebAudio는 과거 시각을 "즉시"로 해석하므로 같은 곡 N겹이 동시에 울린다
 * (300초 이탈 · magic 112.5초 트랙 = 3겹. 트랙이 짧을수록 겹이 많아진다).
 *
 * 그래서 예약 루프에 들어가기 **전에** 한 번 접는다. 밀리지 않았으면(정상) 그대로 통과시킨다 —
 * 정상 경로의 크로스페이드 이음매는 건드리지 않는다.
 */
export function resyncNextStart(nextStart: number, now: number, leadS = 0.05): number {
  return nextStart >= now ? nextStart : now + leadS;
}
