import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHILD_PHOTO_CHARACTERS, isChildPhotoCharacter } from "./childPhotoHero.ts";
import { LANDING_CHARACTER_VALUES } from "../../../src/lib/landingStartCopy.ts";

test("사진 주인공 모습 목록 = 랜딩 6종 — 한쪽만 늘면 고른 모습이 엔진에서 거절된다", () => {
  assert.deepEqual([...CHILD_PHOTO_CHARACTERS], [...LANDING_CHARACTER_VALUES]);
});

test("엔진(Modal)의 옷 목록이 child 외 5종을 모두 갖는다", () => {
  const py = readFileSync(new URL("../../../infra/modal/photo_hero.py", import.meta.url), "utf8");
  for (const c of CHILD_PHOTO_CHARACTERS.filter((c) => c !== "child")) {
    assert.match(py, new RegExp(`"${c}":`), `엔진에 ${c} 옷이 없다`);
  }
});

test("모르는 모습은 거절", () => {
  assert.equal(isChildPhotoCharacter("dinosaur"), false);
  assert.equal(isChildPhotoCharacter("wizard"), true);
});

test("🔴 사진을 로그에 남기지 않는다 — 중계 함수가 사진·요청 본문을 console에 찍지 않는다", () => {
  const src = readFileSync(new URL("../child-photo-hero/index.ts", import.meta.url), "utf8");
  const logs = src.split("\n").filter((l) => /console\.(log|error|warn)/.test(l));
  assert.ok(logs.length > 0);
  for (const line of logs) {
    assert.ok(!/photoB64|input\b|\bout\.image/.test(line), `사진이 로그로 샐 수 있다: ${line.trim()}`);
  }
});
