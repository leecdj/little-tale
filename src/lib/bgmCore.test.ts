import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bgmSrc,
  targetBgmVolume,
  stepToward,
  loopStep,
  fadeStepFor,
  BGM_DUCK_FACTOR,
  BGM_DUCK_FACTOR_MOBILE,
  BGM_BASE_VOLUME,
  BGM_BASE_VOLUME_MOBILE,
  BGM_READING_SCALE,
  BGM_LOOP_CROSSFADE_S,
  FADE_STEP,
  FADE_TICK_MS,
  needsAudioResume,
  isScheduleStalled,
  resyncNextStart,
  BGM_STALL_S,
} from "./bgmCore.ts";
import { GAME_OPEN_MS } from "../components/games/gameStageTiming.ts";

test("bgmSrc: 테마 경로 + 미지/누락 폴백", () => {
  assert.equal(bgmSrc("magic"), "/bgm/magic.mp3");
  assert.equal(bgmSrc("unknown"), "/bgm/adventure.mp3");
  assert.equal(bgmSrc(undefined), "/bgm/adventure.mp3");
});

test("targetBgmVolume: 상시 일관 — 덕킹 곱·음소거 0 (진행 페이드 폐기)", () => {
  assert.equal(targetBgmVolume(false, false), 0.3);
  assert.ok(Math.abs(targetBgmVolume(true, false) - 0.3 * BGM_DUCK_FACTOR) < 1e-9);
  assert.equal(targetBgmVolume(false, true), 0);
  assert.equal(targetBgmVolume(true, true), 0);
});

test("targetBgmVolume: isMobile — 모바일 전용 기본볼륨·덕킹 (2026-07-30 실기기 상향)", () => {
  assert.equal(targetBgmVolume(false, false, true), BGM_BASE_VOLUME_MOBILE);
  assert.ok(BGM_BASE_VOLUME_MOBILE < BGM_BASE_VOLUME);
  assert.ok(Math.abs(targetBgmVolume(true, false, true) - BGM_BASE_VOLUME_MOBILE * BGM_DUCK_FACTOR_MOBILE) < 1e-9);
  assert.equal(targetBgmVolume(false, true, true), 0); // 음소거는 모바일이어도 0
});

test("[T2·실기기 2026-07-30] 모바일 덕킹 게인은 가청 하한 위 — '끊김' 지각 방지", () => {
  // 종전 0.18×0.35=0.063이 아이폰 스피커에서 사실상 무음이라 버블 내내 "BGM 끊김"으로
  // 지각됐다(CEO 실기기). 덕킹 중에도 0.1 이상을 유지한다(어림 가청 하한 — 재조정 가능).
  assert.ok(targetBgmVolume(true, false, true) >= 0.1);
  // 덕킹은 여전히 유효해야 한다 — 목소리가 BGM에 묻히면 안 됨
  assert.ok(targetBgmVolume(true, false, true) < targetBgmVolume(false, false, true));
});

test("[읽는 화면] scale은 챗을 안 건드리고 뷰어만 낮춘다", () => {
  // 기본값 1 = 챗. 이게 깨지면 무대 BGM이 같이 작아진다(공유 함수라 회귀가 조용하다).
  assert.equal(targetBgmVolume(false, false), BGM_BASE_VOLUME);
  assert.equal(targetBgmVolume(false, false, true), BGM_BASE_VOLUME_MOBILE);
  // 뷰어 배율
  assert.ok(Math.abs(targetBgmVolume(false, false, false, BGM_READING_SCALE) - BGM_BASE_VOLUME * BGM_READING_SCALE) < 1e-9);
  assert.ok(Math.abs(targetBgmVolume(false, false, true, BGM_READING_SCALE) - BGM_BASE_VOLUME_MOBILE * BGM_READING_SCALE) < 1e-9);
});

test("[읽는 화면] 음소거는 배율보다 우선 — scale이 뮤트를 뚫지 않는다", () => {
  assert.equal(targetBgmVolume(false, true, false, BGM_READING_SCALE), 0);
  assert.equal(targetBgmVolume(true, true, true, BGM_READING_SCALE), 0);
});

test("[읽는 화면] 배율은 챗보다 낮되 0은 아니다 — 0이면 BGM을 넣은 의미가 없다", () => {
  assert.ok(BGM_READING_SCALE > 0 && BGM_READING_SCALE < 1, `BGM_READING_SCALE=${BGM_READING_SCALE}`);
  // 낭독 덕킹까지 곱해진 최악값이 가청 하한 아래로 떨어지지 않는지 — 모바일 덕킹 계수 상향
  // (2026-07-30 실기기)의 취지를 이 배율이 되돌리면 안 된다.
  const worst = targetBgmVolume(true, false, true, BGM_READING_SCALE);
  assert.ok(worst > 0.05, `모바일 낭독 중 게인 ${worst.toFixed(3)} — 실기기에서 '끊김'으로 지각될 수 있다`);
});

test("stepToward: 수렴 클램프 (오버슛 없음)", () => {
  assert.equal(stepToward(0.3, 0, 0.02), 0.28);
  assert.equal(stepToward(0.01, 0, 0.02), 0);
  assert.equal(stepToward(0.28, 0.3, 0.02), 0.3);
  assert.equal(stepToward(0.3, 0.3, 0.02), 0.3);
});

test("loopStep: 다음 시작 간격 = 길이 − 오버랩 (오버랩≥길이 클램프)", () => {
  assert.ok(Math.abs(loopStep(112.5, BGM_LOOP_CROSSFADE_S) - 111.0) < 1e-9); // magic(가장 짧은 트랙)
  assert.ok(Math.abs(loopStep(161.6, BGM_LOOP_CROSSFADE_S) - 160.1) < 1e-9); // family(가장 긴 트랙)
  assert.equal(loopStep(1.0, 1.5), 0.01); // 오버랩이 길이보다 큰 비정상 입력 → 클램프
  assert.equal(BGM_LOOP_CROSSFADE_S, 1.5); // 에셋 afade 규격과 동기 — 에셋을 다시 굽지 않고 여기만 바꾸면 깨진다
});

test("빠른 페이드는 데스크탑·모바일 모두 아이리스(GAME_OPEN_MS) 안에 0에 닿는다", () => {
  // [ADR-0042] 포털 뜸(2000ms)이 사라지고 진입이 450ms 아이리스뿐이라, 챗곡 꼬리가 게임곡 첫 마디와
  // 겹치지 않으려면 빠른 페이드가 이 안에 끝나야 한다(0.15 × 200ms 틱 → 실측 400ms).
  for (const base of [BGM_BASE_VOLUME, BGM_BASE_VOLUME_MOBILE]) {
    let v = base;
    let ticks = 0;
    while (v > 0 && ticks < 50) {
      v = stepToward(v, 0, fadeStepFor(true));
      ticks++;
    }
    assert.equal(v, 0, `base ${base}가 0에 수렴하지 않았다`);
    assert.ok(
      ticks * FADE_TICK_MS <= GAME_OPEN_MS,
      `base ${base}: ${ticks * FADE_TICK_MS}ms > 아이리스 ${GAME_OPEN_MS}ms`,
    );
  }
});

test("느린 페이드는 기존 값 그대로 — 낭독 덕킹·일반 전환의 부드러움을 안 건드린다", () => {
  assert.equal(fadeStepFor(false), FADE_STEP);
});

// ── iOS 세션 강등 복구 (2026-08-04) — "모바일에서 노래만 안 들린다" ──

test("[복구] Safari 전용 'interrupted'도 resume 대상이다 — 종전엔 통째로 샜다", () => {
  // 🔴 이게 이 수정의 심장이다. 종전 조건은 `state === "suspended"` 하나뿐이라,
  //    전화·Siri·타 앱 재생, 그리고 **낭독(HTMLAudio)과 BGM(WebAudio)이 오디오 세션을
  //    주고받을 때** 가는 "interrupted"에서 복구가 영영 시도되지 않았다.
  assert.equal(needsAudioResume("interrupted"), true);
  assert.equal(needsAudioResume("suspended"), true);
  // running은 이미 소리가 나는 중 — 부르면 불필요한 resume + 계측 오염
  assert.equal(needsAudioResume("running"), false);
  // closed는 되살릴 수 없다. resume()이 예외를 던지므로 반드시 제외해야 한다.
  assert.equal(needsAudioResume("closed"), false);
});

test("[복구] 스케줄 정지 판정 — 정상 지터는 스톨이 아니다", () => {
  // 250ms 틱의 정상 지터(수십~수백 ms)를 스톨로 세면 계측이 노이즈가 되고 재동기화가 남발된다.
  assert.equal(isScheduleStalled(10.0, 10.2), false); // 0.2s 지연 = 정상
  assert.equal(isScheduleStalled(10.0, 11.9), false); // 1.9s = 아직 임계 아래
  assert.equal(isScheduleStalled(10.0, 12.0), true); // 임계 도달 = 타이머가 얼었다
  assert.equal(isScheduleStalled(10.0, 310.0), true); // 5분 백그라운드
  assert.equal(BGM_STALL_S, 2);
});

test("[복구] 재동기화는 밀린 스케줄만 접는다 — 정상 예약은 손대지 않는다", () => {
  // 정상: 다음 재생이 미래에 있다 → 그대로 통과(크로스페이드 이음매 불변)
  assert.equal(resyncNextStart(10.5, 10.0), 10.5);
  assert.equal(resyncNextStart(10.0, 10.0), 10.0); // 경계 = 지금 = 그대로
  // 비정상: 과거로 밀렸다 → 지금 기준으로 다시 잡는다
  assert.ok(Math.abs(resyncNextStart(10.0, 310.0) - 310.05) < 1e-9);
});

test("[복구] 재동기화가 없으면 복귀 시 같은 곡이 N겹으로 울린다 (회귀 잠금)", () => {
  // 이 테스트가 지키는 것: `while (nextStart < now + LOOKAHEAD)`에 들어가기 **전에** 접는다는 계약.
  // WebAudio는 과거 시각의 start()를 "즉시"로 해석하므로, 접지 않으면 밀린 만큼 동시 발음이 된다.
  const LOOKAHEAD_S = 1.0; // useBgm과 같은 값(그쪽이 원본, 여기선 시나리오 재현용)
  // 임의의 짧은 트랙 — 이 테스트가 지키는 건 스케줄러 산수지 에셋 길이가 아니다.
  // (종전엔 adventure.mp3 실측값을 박아 둬서 에셋을 갈 때마다 같이 깨졌다.)
  const stepS = loopStep(45, BGM_LOOP_CROSSFADE_S);
  const now = 300; // 5분간 백그라운드 — 그동안 setInterval이 얼었다
  const countScheduled = (start: number) => {
    let n = 0;
    let next = start;
    while (next < now + LOOKAHEAD_S && n < 100) {
      n++;
      next += stepS;
    }
    return n;
  };
  assert.ok(countScheduled(0) >= 7, "재동기화 없이는 7겹 이상이 한꺼번에 예약된다");
  assert.equal(countScheduled(resyncNextStart(0, now)), 1, "재동기화 후에는 정확히 1개");
});
