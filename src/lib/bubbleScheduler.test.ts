import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boundaryStartOffset,
  shouldAdvance,
  createBubbleGate,
  decideBubbleMode,
  remainingMinDisplayMs,
  textOnlyDisplayMs,
  isContinuationValid,
  shouldEagerRevealFirstBubble,
  wantsLateAudioCatchUp,
  FIRST_BUBBLE_SYNC_GRACE_MS,
  REVEAL_AUDIO_WAIT_CAP_MS,
  BUBBLE_FALLBACK_TIMER_MS,
  advanceGapMs,
  BUBBLE_GAP_MS,
  CHAT_PLAYBACK_RATE,
  estimateTurnOffsets,
  revealedCountAt,
  nextBoundaryAfter,
  turnAudioWaitCapMs,
  shouldLateJoin,
} from "./bubbleScheduler.ts";
import type { BubbleSignal } from "./bubbleScheduler.ts";

// ── shouldAdvance (순수) ─────────────────────────────────────────────────────

test("shouldAdvance: audioEnded 단독 → true", () => {
  const sigs = new Set<BubbleSignal>(["audioEnded"]);
  assert.ok(shouldAdvance(sigs));
});

test("shouldAdvance: timerFired 단독 → true (오디오 없이도 진행)", () => {
  const sigs = new Set<BubbleSignal>(["timerFired"]);
  assert.ok(shouldAdvance(sigs));
});

test("shouldAdvance: audioErrored 단독 → true (오류도 진행)", () => {
  const sigs = new Set<BubbleSignal>(["audioErrored"]);
  assert.ok(shouldAdvance(sigs));
});

test("shouldAdvance: 빈 집합 → false (아직 아무 신호 없음)", () => {
  const sigs = new Set<BubbleSignal>();
  assert.ok(!shouldAdvance(sigs));
});

test("shouldAdvance: 여러 신호 → true", () => {
  const sigs = new Set<BubbleSignal>(["audioEnded", "timerFired"]);
  assert.ok(shouldAdvance(sigs));
});

// ── createBubbleGate ─────────────────────────────────────────────────────────

test("createBubbleGate: audioEnded → onAdvance 1회 호출", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioEnded");
  assert.equal(calls, 1);
});

test("createBubbleGate: timerFired → onAdvance 호출 (오디오 꺼짐 폴백)", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("timerFired");
  assert.equal(calls, 1);
});

test("createBubbleGate: audioErrored → onAdvance 호출 (실패해도 체인 진행)", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioErrored");
  assert.equal(calls, 1);
});

test("createBubbleGate: 이중 신호 → onAdvance 1회만 (idempotent)", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioEnded");
  gate.receive("timerFired"); // 이미 진행했으므로 무시
  assert.equal(calls, 1);
});

test("createBubbleGate: audioEnded 먼저, timerFired 나중 → 1회만", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioEnded");
  gate.receive("audioEnded"); // 중복 무시
  gate.receive("timerFired");
  assert.equal(calls, 1);
});

test("createBubbleGate: timerFired 먼저 → audioEnded 나중 → 1회만", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("timerFired");
  gate.receive("audioEnded"); // 이미 진행했으므로 무시
  assert.equal(calls, 1);
});

// ── 체인 시뮬레이션 ─────────────────────────────────────────────────────────

test("체인: 3개 버블, 타이머만으로 완주 (오디오 없이도)", () => {
  // 시나리오: isAudioUnlocked()=false → 모든 버블이 타이머로 진행
  const order: number[] = [];
  let doneCount = 0;

  function makeGate(idx: number, onAllDone: () => void) {
    let next: (() => void) | null = null;
    const gate = createBubbleGate(() => {
      order.push(idx);
      if (next) next();
    });
    return { gate, setNext: (fn: () => void) => { next = fn; } };
  }

  const gates = [0, 1, 2].map((i) =>
    makeGate(i, () => { doneCount++; })
  );

  // 체인 연결: gate[i] 완료 → gate[i+1] 시작
  gates[0].setNext(() => gates[1].gate.receive("timerFired"));
  gates[1].setNext(() => gates[2].gate.receive("timerFired"));
  gates[2].setNext(() => { doneCount++; }); // 마지막 = onAllDone

  // 시작
  gates[0].gate.receive("timerFired");

  assert.deepEqual(order, [0, 1, 2]); // 순차 완주
  assert.equal(doneCount, 1);          // onAllDone 1회
});

test("체인: 2번째 버블 오디오 오류 → 타이머 폴백으로 체인 계속", () => {
  const completed: number[] = [];

  const gate0 = createBubbleGate(() => {
    completed.push(0);
    // gate1은 audioErrored로 진행
    gate1.receive("audioErrored");
  });
  const gate1 = createBubbleGate(() => {
    completed.push(1);
  });

  gate0.receive("audioEnded");

  assert.deepEqual(completed, [0, 1]);
});

test("체인: 마지막 버블 종료 → onAllDone 정확히 1회", () => {
  let doneCalls = 0;
  const onAllDone = () => { doneCalls++; };

  // 버블 2개 체인
  const gate1 = createBubbleGate(() => {
    gate2.receive("audioEnded");
  });
  const gate2 = createBubbleGate(() => {
    onAllDone();
  });

  gate1.receive("audioEnded");
  // 중복 신호 — onAllDone은 1회여야 함
  gate2.receive("timerFired");

  assert.equal(doneCalls, 1);
});

// ── decideBubbleMode ────────────────────────────────────────────────────────

test("decideBubbleMode: enabled+unlocked+url 전부 참 → audio", () => {
  assert.equal(decideBubbleMode({ enabled: true, unlocked: true, audioUrlReady: true }), "audio");
});

test("decideBubbleMode: 하나라도 거짓 → textOnly (읽어주기 OFF/미언락/합성실패 모두 텍스트 진행)", () => {
  assert.equal(decideBubbleMode({ enabled: false, unlocked: true, audioUrlReady: true }), "textOnly");
  assert.equal(decideBubbleMode({ enabled: true, unlocked: false, audioUrlReady: true }), "textOnly");
  assert.equal(decideBubbleMode({ enabled: true, unlocked: true, audioUrlReady: false }), "textOnly");
});

// ── remainingMinDisplayMs ──────────────────────────────────────────────────

test("remainingMinDisplayMs: 최소 노출 보장 — 경과 0→1500, 700→800, 2000→0", () => {
  assert.equal(remainingMinDisplayMs(0), 1500);
  assert.equal(remainingMinDisplayMs(700), 800);
  assert.equal(remainingMinDisplayMs(2000), 0);
});

// ── textOnlyDisplayMs (2026-07-13, ④ 버블 통합 companion 픽스) ─────────────

test("textOnlyDisplayMs: 짧은 버블은 기존 최소 1500ms 그대로", () => {
  assert.equal(textOnlyDisplayMs("그래!"), 1500);
});

test("textOnlyDisplayMs: 긴 버블은 글자수 비례로 늘어남", () => {
  const long = "안녕 지호! 나는 토토야! 여긴 숲속 산책길이야. 새들이 짹짹, 나뭇잎이 사락사락 노래해!";
  assert.equal(textOnlyDisplayMs(long), Math.min(6500, long.length * 130));
});

test("textOnlyDisplayMs: 아주 긴 버블도 6500ms 상한", () => {
  const veryLong = "가".repeat(200);
  assert.equal(textOnlyDisplayMs(veryLong), 6500);
});

// ── userTapped (2026-07-29, 감사 P1 A-1 탭-스킵) ────────────────────────────

test("userTapped 단독으로도 진행한다 — 탭이 기존 3신호와 동등", () => {
  assert.equal(shouldAdvance(new Set<BubbleSignal>(["userTapped"])), true);
});

test("탭은 게이트를 1회만 연다 — 연타해도 advance 1회 (idempotent)", () => {
  let advanced = 0;
  const gate = createBubbleGate(() => { advanced += 1; });
  gate.receive("userTapped");
  gate.receive("userTapped");
  gate.receive("userTapped");
  assert.equal(advanced, 1);
});

test("탭 뒤 늦게 도착한 오디오 신호는 무시된다 — 중복 진행 없음", () => {
  let advanced = 0;
  const gate = createBubbleGate(() => { advanced += 1; });
  gate.receive("userTapped");
  gate.receive("audioEnded");   // 탭으로 멈춘 오디오의 뒤늦은 onended
  gate.receive("timerFired");   // 아직 살아있던 폴백 타이머
  assert.equal(advanced, 1);
});

test("탭이 없으면 기존 동작 그대로 — 신호 없는 상태는 대기", () => {
  assert.equal(shouldAdvance(new Set<BubbleSignal>()), false);
});

test("isContinuationValid: 이미 진행한 버블의 늦은 TTS 연속은 무효 — 두 목소리·reveal 되감김 방지", () => {
  // 탭으로 앞당긴 뒤 뒤늦게 도착한 오디오 콜백
  assert.equal(isContinuationValid({ seqMatches: true, alreadyAdvanced: true }), false);
  // 새 턴이 시작돼 시퀀스가 바뀐 경우
  assert.equal(isContinuationValid({ seqMatches: false, alreadyAdvanced: false }), false);
  assert.equal(isContinuationValid({ seqMatches: false, alreadyAdvanced: true }), false);
  // 정상 경로 — 같은 시퀀스이고 아직 진행 전
  assert.equal(isContinuationValid({ seqMatches: true, alreadyAdvanced: false }), true);
});

// ── [S11] 버블1 텍스트-먼저 (감사 A-2) ──────────────────────────────────────

test("shouldEagerRevealFirstBubble: 첫 버블 + 2버블 이상 턴에만 true", () => {
  assert.equal(shouldEagerRevealFirstBubble({ index: 0, bubbleCount: 2 }), true);
  assert.equal(shouldEagerRevealFirstBubble({ index: 0, bubbleCount: 3 }), true);
});

test("shouldEagerRevealFirstBubble: 단일 버블 턴(피날레·재시도)은 제외 — 무표시·무음 정적 방지(W3)", () => {
  assert.equal(shouldEagerRevealFirstBubble({ index: 0, bubbleCount: 1 }), false);
});

test("shouldEagerRevealFirstBubble: 버블2+는 현행 동기 유지 — 재생 시간이 프리페치를 덮는다", () => {
  assert.equal(shouldEagerRevealFirstBubble({ index: 1, bubbleCount: 3 }), false);
  assert.equal(shouldEagerRevealFirstBubble({ index: 2, bubbleCount: 3 }), false);
});

test("shouldEagerRevealFirstBubble: 빈 턴(0버블)은 대상 없음", () => {
  assert.equal(shouldEagerRevealFirstBubble({ index: 0, bubbleCount: 0 }), false);
});

// ── [B안 · CEO 확정 2026-07-30] 첫 버블 글+음성 동기 그레이스 ──

test("동기 그레이스는 오디오 대기 캡보다 짧다 — 이중 폴백(그레이스→텍스트, 캡→늦은 합류) 계약", () => {
  assert.ok(FIRST_BUBBLE_SYNC_GRACE_MS < REVEAL_AUDIO_WAIT_CAP_MS);
});

test("동기 그레이스는 S11이 없앤 '7초 점 3개'로 회귀하지 않는다 — 상한 3초 미만", () => {
  assert.ok(FIRST_BUBBLE_SYNC_GRACE_MS < 3000);
});

// ── wantsLateAudioCatchUp (T1 · RC2): 상한 초과 늦은 오디오 합류 판정 ──

test("wantsLateAudioCatchUp: 오디오를 원했는데 준비만 늦음 → 합류", () => {
  assert.equal(
    wantsLateAudioCatchUp({ enabled: true, unlocked: true, audioUrlReady: false }),
    true,
  );
});

test("wantsLateAudioCatchUp: 읽어주기 OFF·미언락은 합류 금지 — 소리를 원치 않은 텍스트 모드", () => {
  assert.equal(
    wantsLateAudioCatchUp({ enabled: false, unlocked: true, audioUrlReady: false }),
    false,
  );
  assert.equal(
    wantsLateAudioCatchUp({ enabled: true, unlocked: false, audioUrlReady: false }),
    false,
  );
});

test("wantsLateAudioCatchUp: 오디오가 이미 준비됐으면 대상 아님 — 정상 재생 경로가 처리", () => {
  assert.equal(
    wantsLateAudioCatchUp({ enabled: true, unlocked: true, audioUrlReady: true }),
    false,
  );
});

// ── advanceGapMs (숨 2026-08-19): 버블 사이 쉼 ──

test("advanceGapMs: 보통 버블 → 쉰다 (40개월 피드백 '말이 너무 빠르다'의 처방)", () => {
  assert.equal(advanceGapMs({ tapped: false, isLast: false }), BUBBLE_GAP_MS);
});

test("advanceGapMs: 탭으로 끝난 버블 → 0 (탭은 '빨리 가자'인데 쉬면 먹통으로 느껴진다)", () => {
  assert.equal(advanceGapMs({ tapped: true, isLast: false }), 0);
});

test("advanceGapMs: 마지막 버블 → 0 — 선택지 카드 타이밍은 이 변경의 범위가 아니다", () => {
  assert.equal(advanceGapMs({ tapped: false, isLast: true }), 0);
  assert.equal(advanceGapMs({ tapped: true, isLast: true }), 0);
});

test("쉼은 버블 최소 노출 시간보다 짧다 — 침묵이 말보다 길어지면 안 된다", () => {
  assert.ok(BUBBLE_GAP_MS > 0);
  assert.ok(BUBBLE_GAP_MS < BUBBLE_FALLBACK_TIMER_MS);
});

// ── CHAT_PLAYBACK_RATE (속도 2026-08-19) ──

test("챗 배속은 감속이다 — 1.0 초과면 원인 진단과 반대 방향", () => {
  assert.ok(CHAT_PLAYBACK_RATE > 0 && CHAT_PLAYBACK_RATE <= 1);
});

test("과감속 금지선 0.8 — 너무 느린 말도 이해를 떨어뜨린다(JASA 2026)", () => {
  assert.ok(CHAT_PLAYBACK_RATE >= 0.8);
});

test("배속은 쉼과 짝 — 쉼 0이면 감속 효과가 안 난다(Tanaka 2011)", () => {
  assert.ok(BUBBLE_GAP_MS >= 300, "쉼이 300ms 미만이면 감속의 전제가 깨진다");
});

// ── 턴 원테이크 재생 (ADR-0041) ─────────────────────────────────────────────
test("추정 오프셋: 글자수 비례로 나누고 첫 버블은 항상 0", () => {
  const o = estimateTurnOffsets(["가나다라", "마바"], 6); // 4:2 → 4초 지점에서 갈린다
  assert.deepEqual(o, [0, 4]);
  assert.equal(estimateTurnOffsets(["하나"], 3)[0], 0, "단일 버블도 0에서 시작");
});

test("추정 오프셋: 빈 버블도 0으로 나누지 않는다", () => {
  const o = estimateTurnOffsets(["", "  ", "글"], 3);
  assert.equal(o.length, 3);
  assert.ok(o.every((v) => Number.isFinite(v)), "NaN이 새면 reveal이 통째로 멈춘다");
  assert.equal(o[0], 0);
});

test("드러난 개수: 재생이 시작되면 첫 버블은 항상 보인다", () => {
  const offsets = [0, 4.88, 10.8];
  assert.equal(revealedCountAt(offsets, 0), 1);
  assert.equal(revealedCountAt(offsets, 4.87), 1);
  assert.equal(revealedCountAt(offsets, 4.88), 2, "경계에 닿으면 드러난다");
  assert.equal(revealedCountAt(offsets, 11), 3);
  assert.equal(revealedCountAt(offsets, 999), 3, "끝을 넘어도 개수를 넘지 않는다");
});

test("탭: 다음 버블 경계로 건너뛰고, 마지막이면 null(턴 종료)", () => {
  const offsets = [0, 4.88, 10.8];
  assert.equal(nextBoundaryAfter(offsets, 0), 4.88);
  assert.equal(nextBoundaryAfter(offsets, 5), 10.8);
  assert.equal(nextBoundaryAfter(offsets, 10.8), null, "마지막 버블에서 탭 = 턴 끝");
  assert.equal(nextBoundaryAfter([0], 0), null, "단일 버블 턴");
});

test("턴 대기 상한: 선굽기가 도는 중이면 길게, 아니면 짧게 끊는다", () => {
  // 캐시 히트 왕복은 라이브 실측 0.50초 — 3초면 느린 모바일에도 6배 여유다.
  assert.equal(turnAudioWaitCapMs({ prewarmInFlight: false }), 3000);
  // 선굽기 중이면 «올지»가 아니라 «언제»의 문제다. 합성 7.3초를 덮어야 헛수고가 안 된다.
  assert.equal(turnAudioWaitCapMs({ prewarmInFlight: true }), 8000);
  assert.ok(
    turnAudioWaitCapMs({ prewarmInFlight: true }) > 7300,
    "콜드 합성 실측 7.3초를 못 덮으면 돈만 쓰고 소리는 못 듣는다",
  );
});

/* ───────────────────────────────────────────────────────────────────────────
   `boundaryStartOffset` — 경계에서 멈출 때 **되감을 지점** (편집장 2026-10-05
   「두 번째 버블에서 끊긴다」).

   🔴 이 산술은 훅 안에 인라인돼 있었고 소스 정규식으로만 지켜졌다 — 「사라짐」은 막아도
      **「틀린 숫자」는 못 잡았다**(검수 지적). DOM 이 필요 없는 순수 인덱싱이라 숫자로 잰다.
      하나만 어긋나도 **엉뚱한 자리로 되감겨 줄이 반복 재생된다.**
   ─────────────────────────────────────────────────────────────────────────── */

const OFF = [0, 1.2, 2.9, 4.4]; // 네 줄짜리 구간

test("한 구간짜리 턴 — 둘째 줄을 열 때는 둘째 줄의 시작으로 되감는다", () => {
  // want=2 (두 줄이 드러나려 함), from=0 → 로컬 1번 줄 = 1.2s
  assert.equal(boundaryStartOffset(OFF, 2, 0), 1.2);
  assert.equal(boundaryStartOffset(OFF, 3, 0), 2.9);
  assert.equal(boundaryStartOffset(OFF, 4, 0), 4.4);
});

test("🔴 **여러 구간**이면 구간 시작을 뺀다 — 전역 번호를 그대로 쓰면 엉뚱한 데로 간다", () => {
  // 이 구간이 전체의 2번 줄부터 시작(from=2). want=3 → 로컬 0번 = 0s
  assert.equal(boundaryStartOffset(OFF, 3, 2), 0);
  assert.equal(boundaryStartOffset(OFF, 4, 2), 1.2);
  assert.equal(boundaryStartOffset(OFF, 5, 2), 2.9);
});

test("🔴 범위 밖이면 **되감지 않는다**(null) — 없는 자리로 seek 하면 재생이 깨진다", () => {
  assert.equal(boundaryStartOffset(OFF, 1, 0), 0); // 첫 줄은 0s — 유효하다
  assert.equal(boundaryStartOffset(OFF, 0, 0), null); // 로컬 -1
  assert.equal(boundaryStartOffset(OFF, 5, 0), null); // 로컬 4 — 배열 밖
  assert.equal(boundaryStartOffset(OFF, 2, 5), null); // 구간 시작이 더 큼
});

test("오프셋이 없거나 비면 null — 호출부는 그 자리에서 그냥 기다린다", () => {
  assert.equal(boundaryStartOffset(null, 2, 0), null);
  assert.equal(boundaryStartOffset(undefined, 2, 0), null);
  assert.equal(boundaryStartOffset([], 2, 0), null);
});

test("수상한 값에 갇히지 않는다 — NaN·Infinity", () => {
  assert.equal(boundaryStartOffset(OFF, NaN, 0), null);
  assert.equal(boundaryStartOffset(OFF, 2, NaN), null);
  assert.equal(boundaryStartOffset([0, NaN, 2], 2, 0), null);
  assert.equal(boundaryStartOffset([0, Infinity], 2, 0), null);
});


/**
 * 🔴 [늦은 합류 2026-10-07] 상한을 넘겨 도착한 소리를 **버리지 않는다** — 다만 조건이 있다.
 *
 * 편집장 실기기 2회에서 **Q8·Q2**, 서로 **다른 질문**에서 무음이 났다. 코퍼스는 790/790
 * 꽉 차 있으므로 「없어서」가 아니라 **「늦어서」**다 — 폰 왕복이 상한 8초를 넘긴 것이다.
 *
 * 합류가 안전한 이유는 **지점**에 있다: 아직 안 열린 첫 줄의 경계에서 울리므로 소리가 글을
 * 앞지를 수 없다. 그래서 **실측 오프셋이 없으면 합류하지 않는다**(추정으로 되감으면 경계가
 * 틀려 바로 그 어긋남이 난다 — 금지의 원래 이유였다).
 */
test("늦은 합류: 평소 조건이면 참", () => {
  assert.equal(
    shouldLateJoin({ finished: false, hasRealOffsets: true, revealedCount: 1, segmentTo: 3, audioAlreadyPlaying: false }),
    true,
  );
});

test("늦은 합류: 🔴 실측 오프셋이 없으면 거짓 — 추정으로 되감지 않는다(콜드 경로 제외)", () => {
  assert.equal(
    shouldLateJoin({ finished: false, hasRealOffsets: false, revealedCount: 1, segmentTo: 3, audioAlreadyPlaying: false }),
    false,
  );
});

test("늦은 합류: 턴이 끝났으면 거짓 — 카드가 떴는데 소리가 나면 더 이상하다", () => {
  assert.equal(
    shouldLateJoin({ finished: true, hasRealOffsets: true, revealedCount: 1, segmentTo: 3, audioAlreadyPlaying: false }),
    false,
  );
});

test("늦은 합류: 글이 이미 다 열렸으면 거짓 — 읽을 줄이 없다", () => {
  for (const revealed of [3, 4]) {
    assert.equal(
      shouldLateJoin({ finished: false, hasRealOffsets: true, revealedCount: revealed, segmentTo: 3, audioAlreadyPlaying: false }),
      false,
      `revealedCount=${revealed}`,
    );
  }
});

test("늦은 합류: 이미 소리가 붙어 있으면 거짓 — 두 목소리가 겹친다", () => {
  assert.equal(
    shouldLateJoin({ finished: false, hasRealOffsets: true, revealedCount: 1, segmentTo: 3, audioAlreadyPlaying: true }),
    false,
  );
});
