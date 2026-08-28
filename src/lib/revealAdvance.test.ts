import { test } from "node:test";
import assert from "node:assert/strict";
import { startRevealAdvance } from "./revealAdvance.ts";
import { REVEAL_LOOK_MS } from "./revealLetterTiming.ts";

/**
 * ADR-0037의 불변식을 **실제로 실행해서** 지킨다: 어떤 경로로도 다음 질문은 반드시 온다.
 *
 * 이 자리에는 "계속 이야기하기" 버튼이 있었다. 버튼을 없앤 뒤로 카드에는 아이가 누를 것이
 * 없다 — 문을 여는 신호가 유실되면 그 아이의 이야기는 카드 앞에서 끝난다. 화면을 봐야만
 * 보이는 종류의 결함이라 여기서 대신 본다.
 *
 * [ADR-0045] 신호는 셋에서 **하나**(보는 시간)로 줄었다 — 리빌에는 읽어줄 산문이 없다.
 * 줄어든 만큼 남은 하나가 절대 유실되지 않아야 하고, 이 파일이 그것을 본다.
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

function harness(lookMs = REVEAL_LOOK_MS) {
  const clock = fakeClock();
  let advanced = 0;
  const handle = startRevealAdvance({
    lookMs,
    setTimer: clock.setTimer,
    clearTimer: clock.clearTimer,
    onAdvance: () => void advanced++,
  });
  return { clock, handle, advancedCount: () => advanced };
}

test("얼굴을 보는 시간이 지나면 다음 질문이 온다 — 이것이 버튼을 대신하는 유일한 경로", () => {
  const h = harness();
  h.clock.advance(REVEAL_LOOK_MS - 1);
  assert.equal(h.advancedCount(), 0, "볼 시간을 안 주고 넘어갔다(2026-07-11 '감상 0초' 재현)");
  h.clock.advance(1);
  assert.equal(h.advancedCount(), 1, "아이가 카드 앞에 갇혔다");
});

test("소리 여부와 무관하게 온다 — 읽어주기 OFF·TTS 실패·오디오 잠김 전부 같은 경로", () => {
  // 리빌에는 낭독 의존 경로가 없다. 소리가 하나도 없는 세션도 같은 타이머를 탄다.
  const h = harness();
  h.clock.advance(REVEAL_LOOK_MS);
  assert.equal(h.advancedCount(), 1, "소리 없는 아이가 카드 앞에 갇혔다");
});

test("시간이 더 흘러도 배달은 1회 — 질문이 두 번 오지 않는다", () => {
  const h = harness();
  h.clock.advance(REVEAL_LOOK_MS * 5);
  assert.equal(h.advancedCount(), 1, "타이머가 반복 배달됐다");
});

test("cancel 뒤에는 배달하지 않는다 — 유령 질문 금지", () => {
  const h = harness();
  h.handle.cancel(); // 언마운트·다음 턴·재무장
  h.clock.advance(REVEAL_LOOK_MS * 2);
  assert.equal(h.advancedCount(), 0, "화면을 떠난 뒤에도 질문이 배달된다");
  assert.equal(h.clock.pending(), 0, "타이머가 남아 있다(누수)");
});

test("배달 시 타이머를 걷는다 — 뒤늦게 터지는 타이머가 없다", () => {
  const h = harness();
  h.clock.advance(REVEAL_LOOK_MS);
  assert.equal(h.clock.pending(), 0, "배달 후에도 타이머가 살아 있다");
});
