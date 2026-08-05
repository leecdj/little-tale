import { test } from "node:test";
import assert from "node:assert/strict";
import { startPreviewAdvance } from "./previewAdvance.ts";

/**
 * ADR-0037의 불변식을 **실제로 실행해서** 지킨다: 어떤 경로로도 다음 질문은 반드시 온다.
 *
 * 이 자리에는 "계속 이야기하기" 버튼이 있었다. 버튼을 없앤 뒤로 낭독이 끝나야 넘어가는데,
 * 소리가 안 나는 아이에게는 그 끝이 오지 않는다 — 폴백이 하나라도 빠지면 그 아이의 이야기는
 * 버튼도 없는 카드 앞에서 끝난다. 화면을 봐야만 보이는 종류의 결함이라 여기서 대신 본다.
 */

/** 수동으로 굴리는 타이머 — 실제 시간을 기다리지 않고 경과를 만든다. */
function fakeClock() {
  let now = 0;
  let nextId = 1;
  const scheduled = new Map<number, { at: number; fn: () => void }>();
  return {
    setTimer: (fn: () => void, ms: number) => {
      const id = nextId++;
      scheduled.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimer: (id: number) => void scheduled.delete(id),
    /** ms만큼 흘려보내고 그 사이 만기된 타이머를 순서대로 실행한다. */
    advance(ms: number) {
      const target = now + ms;
      for (;;) {
        const due = [...scheduled.entries()]
          .filter(([, t]) => t.at <= target)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        scheduled.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = target;
    },
    pending: () => scheduled.size,
  };
}

const READ_MS = 9000;
const STALL_MS = 30000;

/** 낭독이 정상 재생되는 경우 — `end()`로 종료 시점을 직접 만든다. */
function narrationThatPlays() {
  let end: () => void = () => {};
  return {
    play: async (onEnded: () => void) => {
      end = onEnded;
      return true;
    },
    end: () => end(),
  };
}

function harness(play: (onEnded: () => void) => Promise<boolean>) {
  const clock = fakeClock();
  let advanced = 0;
  const handle = startPreviewAdvance({
    playNarration: play,
    readMs: READ_MS,
    stallCapMs: STALL_MS,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    onAdvance: () => void advanced++,
  });
  return { clock, handle, advancedCount: () => advanced };
}

/** playNarration의 .then은 마이크로태스크 — 타이머를 굴리기 전에 한 번 비워준다. */
const flush = () => new Promise((r) => setImmediate(r));

test("낭독이 끝나면 다음 질문이 온다 — 이것이 버튼을 대신하는 정상 경로", async () => {
  const n = narrationThatPlays();
  const h = harness(n.play);
  await flush();
  assert.equal(h.advancedCount(), 0, "낭독이 아직인데 넘어갔다");
  n.end();
  assert.equal(h.advancedCount(), 1, "낭독이 끝났는데 다음 질문이 안 온다");
});

test("소리가 없는 아이도 읽기 시간 뒤에 넘어간다 — 막다른 카드 금지", async () => {
  // 읽어주기 OFF · TTS 실패 · 오디오 잠김 — playNarration이 false를 돌려주는 모든 경로.
  const h = harness(async () => false);
  await flush();
  h.clock.advance(READ_MS - 1);
  assert.equal(h.advancedCount(), 0, "읽을 시간을 안 주고 넘어갔다(2026-07-11 '감상 0초' 재현)");
  h.clock.advance(1);
  assert.equal(h.advancedCount(), 1, "소리 없는 아이가 카드 앞에 갇혔다");
});

test("낭독이 끝을 못 알려도 상한에서 풀린다 — 브라우저 stall 탈출구", async () => {
  const n = narrationThatPlays(); // 재생은 시작되지만 end()를 영영 안 부른다
  const h = harness(n.play);
  await flush();
  h.clock.advance(READ_MS + 1);
  assert.equal(h.advancedCount(), 0, "낭독 중인데 읽기 시간 타이머가 끼어들었다(두 목소리)");
  h.clock.advance(STALL_MS);
  assert.equal(h.advancedCount(), 1, "상한이 안 걸려 카드가 영원히 멈춘다");
});

test("읽어주기를 끄면 읽기 시간으로 갈아탄다 — 상한까지 기다리지 않는다", async () => {
  const n = narrationThatPlays();
  const h = harness(n.play);
  await flush();
  h.handle.armReading(); // 토글 OFF가 stopTeaserNarration과 함께 부르는 것
  h.clock.advance(READ_MS);
  assert.equal(h.advancedCount(), 1, "소리를 끈 아이가 상한(30s)까지 갇힌다");
});

test("신호가 겹쳐도 배달은 1회 — 질문이 두 번 오지 않는다", async () => {
  const n = narrationThatPlays();
  const h = harness(n.play);
  await flush();
  h.handle.armReading();
  n.end(); // audioEnded
  h.clock.advance(STALL_MS * 2); // timerFired 둘 다 만기시킨다
  assert.equal(h.advancedCount(), 1, "신호마다 배달돼 질문이 중복된다");
});

test("cancel 뒤에는 어떤 신호도 배달하지 않는다 — 유령 질문 금지", async () => {
  const n = narrationThatPlays();
  const h = harness(n.play);
  await flush();
  h.handle.cancel(); // 언마운트·다음 턴
  n.end();
  h.clock.advance(STALL_MS * 2);
  assert.equal(h.advancedCount(), 0, "화면을 떠난 뒤에도 질문이 배달된다");
  assert.equal(h.clock.pending(), 0, "타이머가 남아 있다(누수)");
});

test("재생 경로가 예외를 던져도 아이는 갇히지 않는다", async () => {
  const h = harness(async () => {
    throw new Error("tts exploded");
  });
  await flush();
  h.clock.advance(READ_MS);
  assert.equal(h.advancedCount(), 1, "재생이 던지면 카드가 막다른 길이 된다");
});

test("배달 시 타이머를 걷는다 — 상한이 뒤늦게 터지지 않는다", async () => {
  const n = narrationThatPlays();
  const h = harness(n.play);
  await flush();
  n.end();
  assert.equal(h.clock.pending(), 0, "배달 후에도 상한 타이머가 살아 있다");
});
