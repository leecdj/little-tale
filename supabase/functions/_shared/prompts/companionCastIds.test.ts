/**
 * companionCastIds.test.ts — 정체 id 전수 대조 + 저작 문구 드리프트 차단
 *
 * 이 테스트가 **가드 본체**다. 조연 에셋을 굽기 전에 이게 CI에 들어가야 한다 —
 * 가드 없이 구운 그림은 팔레트 문구가 바뀌는 순간 조용히 거짓이 된다.
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  HELPEE_CAST_IDS,
  CAST_TRAIT_HASHES,
  helpeeCastId,
  traitHash,
  castAssetPath,
} from "./companionCastIds.ts";
import * as palette from "./companionPalette.ts";

/** 팔레트를 훑어 goal에 달린 helpee를 전수 수집한다(구조 변경에 견디도록 재귀 탐색). */
function collectHelpees(): Array<{
  goalId: string;
  name: string;
  trait?: string;
  byWorld?: { animal: string; human: string };
}> {
  const out: Array<{ goalId: string; name: string; trait?: string; byWorld?: { animal: string; human: string } }> = [];
  const seen = new Set<unknown>();
  const walk = (o: unknown): void => {
    if (!o || typeof o !== "object") return;
    if (seen.has(o)) return;
    seen.add(o);
    if (Array.isArray(o)) { o.forEach(walk); return; }
    const rec = o as Record<string, any>;
    if (typeof rec.id === "string" && /\.goal\.\d+$/.test(rec.id) && rec.helpee?.name) {
      out.push({
        goalId: rec.id,
        name: rec.helpee.name,
        trait: rec.helpee.trait,
        byWorld: rec.helpee.traitByWorld,
      });
    }
    Object.values(rec).forEach(walk);
  };
  walk(palette);
  return out;
}

const HELPEES = collectHelpees();

test("표본 자체가 비면 이 테스트는 무의미하다 — 수집이 실제로 되는지 먼저 본다", () => {
  assert.ok(HELPEES.length >= 15, `helpee 저작을 못 찾았다(${HELPEES.length}건) — 팔레트 구조가 바뀌었는지 확인`);
});

test("팔레트의 모든 helpee 이름이 정체 id를 갖는다 — 새 조연을 추가하면 여기서 막힌다", () => {
  const missing = [...new Set(HELPEES.filter((h) => !HELPEE_CAST_IDS[h.name]).map((h) => h.name))];
  assert.deepEqual(missing, [], `정체 id 미등재: ${missing.join(", ")} → companionCastIds.ts에 추가할 것`);
});

test("정체 id는 1:1이다 — 서로 다른 조연이 같은 그림을 가리키면 안 된다", () => {
  const flat: string[] = [];
  for (const e of Object.values(HELPEE_CAST_IDS)) {
    if (typeof e === "string") flat.push(e);
    else flat.push(e.animal, e.human);
  }
  assert.equal(new Set(flat).size, flat.length, `중복 castId: ${flat.filter((v, i) => flat.indexOf(v) !== i).join(", ")}`);
});

test("같은 이름의 조연은 어느 목표에서든 외형 문구가 동일하다 — 한 장을 공유할 수 있는 근거", () => {
  const byName = new Map<string, Set<string>>();
  for (const h of HELPEES) {
    const key = h.trait ?? JSON.stringify(h.byWorld ?? "");
    if (!byName.has(h.name)) byName.set(h.name, new Set());
    byName.get(h.name)!.add(key);
  }
  const conflicts = [...byName].filter(([, v]) => v.size > 1).map(([n, v]) => `${n}(${v.size}종)`);
  assert.deepEqual(conflicts, [], `같은 이름인데 문구가 다르다: ${conflicts.join(", ")} — 한 장을 공유할 수 없다`);
});

test("🔴 저작 문구 드리프트 차단 — 문구가 바뀌면 그 정체의 그림을 다시 구워야 한다", () => {
  const drifted: string[] = [];
  for (const h of HELPEES) {
    if (h.byWorld) {
      for (const world of ["animal", "human"] as const) {
        const id = helpeeCastId(h.name, world);
        if (!id) continue;
        const now = traitHash(h.byWorld[world]);
        if (CAST_TRAIT_HASHES[id] !== now) drifted.push(`${id} 저장=${CAST_TRAIT_HASHES[id]} 현재=${now}`);
      }
    } else {
      const id = helpeeCastId(h.name);
      if (!id) continue;
      const now = traitHash(h.trait ?? "");
      if (CAST_TRAIT_HASHES[id] !== now) drifted.push(`${id} 저장=${CAST_TRAIT_HASHES[id]} 현재=${now}`);
    }
  }
  assert.deepEqual(
    [...new Set(drifted)],
    [],
    `외형 문구가 바뀌었다 → companionCastIds.ts의 해시를 갱신하고 **그 정체의 에셋을 재생성**할 것:\n${[...new Set(drifted)].join("\n")}`,
  );
});

test("해시 표에 죽은 항목이 없다 — 등재만 되고 저작이 사라진 정체는 잡는다", () => {
  const live = new Set<string>();
  for (const h of HELPEES) {
    if (h.byWorld) { for (const w of ["animal", "human"] as const) { const i = helpeeCastId(h.name, w); if (i) live.add(i); } }
    else { const i = helpeeCastId(h.name); if (i) live.add(i); }
  }
  const orphan = Object.keys(CAST_TRAIT_HASHES).filter((k) => !live.has(k));
  assert.deepEqual(orphan, [], `저작에 없는 정체가 해시 표에 남아 있다: ${orphan.join(", ")}`);
});

test("세계관 2변형은 animal/human이 서로 다른 그림을 가리킨다", () => {
  const two = Object.entries(HELPEE_CAST_IDS).filter(([, e]) => typeof e !== "string");
  assert.ok(two.length >= 1, "세계관 2변형 조연이 최소 1종 있어야 한다(우정 테마)");
  for (const [name, e] of two) {
    const v = e as { animal: string; human: string };
    assert.notEqual(v.animal, v.human, `${name}: animal/human이 같은 id다`);
  }
});

test("helpeeCastId: 미등재 이름은 null — 호출부는 현행 런타임 경로로 폴백한다", () => {
  assert.equal(helpeeCastId("존재하지 않는 조연"), null);
});

test("에셋 경로 규약 — 힌트 카드와 같은 패턴, 스타일 인덱스 포함", () => {
  assert.equal(castAssetPath("helpee.baby-rabbit"), "/assets/cast/helpee.baby-rabbit.0.webp");
  assert.equal(castAssetPath("helpee.baby-rabbit", 2), "/assets/cast/helpee.baby-rabbit.2.webp");
});

test("traitHash: 결정론 · 한 글자만 바뀌어도 달라진다", () => {
  assert.equal(traitHash("크림색 아기 토끼"), traitHash("크림색 아기 토끼"));
  assert.notEqual(traitHash("크림색 아기 토끼"), traitHash("크림색 아기 토끼."));
});
