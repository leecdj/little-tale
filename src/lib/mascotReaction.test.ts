import { test } from "node:test";
import assert from "node:assert/strict";
import { REACTIONS, pickReaction } from "./mascotReaction.ts";
import { GLYPH_NAMES } from "./gameGlyphs.ts";

test("REACTIONS: 3~4종(스펙 §3.3), duration 0.8~1.2초, 트랙은 제자리 복귀", () => {
  assert.ok(REACTIONS.length >= 3 && REACTIONS.length <= 4);
  for (const r of REACTIONS) {
    assert.ok(r.durationMs >= 800 && r.durationMs <= 1200, `${r.name} duration`);
    const tracks = Object.entries(r.anim);
    assert.ok(tracks.length >= 1, `${r.name} 트랙 존재`);
    for (const [prop, frames] of tracks) {
      assert.ok(Array.isArray(frames) && frames.length >= 3, `${r.name}.${prop} 키프레임 3+`);
      // 제자리 리액션 불변식: 시작≡끝 (rotate는 mod 360 — 잔여 트랜스폼 0, 레이아웃 안 흔듦)
      const first = frames[0];
      const last = frames[frames.length - 1];
      const ok = prop === "rotate"
        ? ((last - first) % 360 + 360) % 360 === 0
        : first === last;
      assert.ok(ok, `${r.name}.${prop} 복귀`);
    }
    assert.ok(r.particles.length >= 2);
    for (const p of r.particles) {
      assert.ok(GLYPH_NAMES.includes(p), `${r.name} 파티클 ${p}는 글리프여야 (이모지 금지)`);
    }
  }
});

test("pickReaction: rand 경계값 안전", () => {
  assert.equal(pickReaction(() => 0), REACTIONS[0]);
  assert.equal(pickReaction(() => 0.999), REACTIONS[REACTIONS.length - 1]);
});

