import { readFileSync } from "fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveStoryLevel } from "./storyLevelPolicy.ts";

test("[P1-8] 클라이언트가 strong을 보내도 서버가 sprout으로 확정한다", () => {
  // 이게 이 모듈의 존재 이유 — 한 줄로 LLM 0콜 경로가 최대비용 경로로 바뀌던 것을 막는다.
  assert.equal(resolveStoryLevel("strong"), "sprout");
  assert.equal(resolveStoryLevel("STRONG"), "sprout");
});

test("[P1-8] 미지정·이상값도 sprout — 제품은 sprout 단일(ADR-0013·0018)", () => {
  for (const v of [undefined, null, "", "adult", 1, {}, []]) {
    assert.equal(resolveStoryLevel(v), "sprout");
  }
});

test("[P1-8] sprout 요청은 그대로", () => {
  assert.equal(resolveStoryLevel("sprout"), "sprout");
});

test("[P1-8] 재개 스위치가 없다 — ADR-0018이 strong을 영구 폐기했다", () => {
  // env로 되살릴 수 있으면 제품 결정(폐기)과 코드가 어긋난다. 어떤 입력으로도 strong이 나오면 안 된다.
  // 주석은 제외한다 — 파일 상단이 "왜 스위치를 없앴는지"를 설명하며 그 이름을 인용하기 때문.
  const src = readFileSync(new URL("./storyLevelPolicy.ts", import.meta.url), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.ok(!/STORY_LEVEL_STRONG_ENABLED/.test(src), "재개 스위치가 부활했다 — ADR-0018 위반");
  assert.ok(!/Deno\.env/.test(src), "env 의존이 생겼다 — 서버 상수 고정 계약 위반");
  // 그리고 실제로 어떤 입력으로도 strong이 나오지 않아야 한다(문자열 검사만으로는 부족).
  for (const v of ["strong", "Strong", { toString: () => "strong" }]) {
    assert.equal(resolveStoryLevel(v), "sprout");
  }
});
