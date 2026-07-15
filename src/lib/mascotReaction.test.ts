import { test } from "node:test";
import assert from "node:assert/strict";
import { REACTIONS, pickReaction, sceneReactionIntensity } from "./mascotReaction.ts";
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

test("sceneReactionIntensity: 씬 진행할수록 커짐(강도 경사) — scene1 기본, scene4 최대", () => {
  const s1 = sceneReactionIntensity(1);
  const s3 = sceneReactionIntensity(3);
  const s4 = sceneReactionIntensity(4);
  // scene1 = 기본(배율 1·추가파티클 0)
  assert.equal(s1.scale, 1);
  assert.equal(s1.extraParticles, 0);
  // 단조 증가 — 진행할수록 크고 파티클 많음
  assert.ok(s3.scale > s1.scale && s4.scale > s3.scale, "배율 단조 증가");
  assert.ok(s4.extraParticles > s1.extraParticles, "파티클 증가");
});

test("sceneReactionIntensity: 범위 밖 방어 — 0↓은 scene1로, 5↑은 scene4로 클램프", () => {
  assert.deepEqual(sceneReactionIntensity(0), sceneReactionIntensity(1));
  assert.deepEqual(sceneReactionIntensity(9), sceneReactionIntensity(4));
});
