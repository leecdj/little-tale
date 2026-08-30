/**
 * imageArcRole.test.ts — **앵커 파생 연출표의 가드** (ADR-0047 Phase 2 슬라이스 3a).
 *
 * `SCALE_BY_ROLE`·`MOMENT_BY_ROLE`·`INNER_VISION`은 예전에 쪽 «번호»(4·9·11)를 키에 박고 있었다.
 * 장수를 바꾸면 그 키들이 아무 쪽과도 안 맞아 **조용히 사라진다** — 에러가 아니라 «연출이 안 붙음».
 * 두 벌로 복제하는 대신 앵커에서 파생시켰으므로, 여기서 지킬 것은 «파생이 실제로 두 장수 모두에서
 * 맞는가»다. 이게 맞으면 이 세 표는 컷오버에 **아무 작업도 필요 없다**.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { arcRoleOfPage, PAGE_ANCHORS } from "../pipeline/storyStructure.ts";
import { buildMomentBlock, buildScaleBlock, buildInnerVisionBlock } from "./image.ts";
import { PAGE_COUNT_10 } from "../pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";

/**
 * 이 세 표를 **직접** 읽는 블록 빌더들 — 여기를 때리는 것이 가장 좁은 검증이다.
 *
 * ⚠️ «전체 조립부는 이 표를 안 지난다»는 **틀린 말이다**(검수 정정 2026-08-30).
 *    `buildPageImagePrompt`는 `sceneSpec`이 있을 때 `buildSceneBlock`을 거쳐 이 표들에 닿고,
 *    그게 실제 프로덕션 경로다(`generate-images/index.ts`가 sceneSpec을 상시 전달).
 *    다만 표를 **참조하는 소스 라인**은 아래 세 함수뿐이라, 검증은 여기서 하는 것이 정확하다.
 */
const stagingAt = (page: number) => `${buildMomentBlock(page)}\n${buildScaleBlock(page)}`;
const visionAt = (page: number, theme = "growth", seed = 0, branch = 0) => buildInnerVisionBlock(theme, seed, branch, page);

test("arcRoleOfPage: 두 장수 모두에서 앵커 셋을 정확히 짚는다", () => {
  for (const count of [15, PAGE_COUNT_10]) {
    const a = PAGE_ANCHORS[count]!;
    assert.equal(arcRoleOfPage(a.inciting, count), "inciting");
    assert.equal(arcRoleOfPage(a.darkest, count), "darkest");
    assert.equal(arcRoleOfPage(a.climax, count), "climax");
    // 앵커가 아닌 쪽은 undefined — 연출이 엉뚱한 쪽에 붙으면 안 된다.
    const hits = [...Array(count)].map((_, i) => arcRoleOfPage(i + 1, count)).filter(Boolean);
    assert.equal(hits.length, 3, `${count}장에서 앵커 판정이 ${hits.length}쪽 (3 기대)`);
  }
});

test("연출이 현행 장수의 앵커 쪽에 실제로 실린다 (프롬프트 본문 확인)", () => {
  const a = PAGE_ANCHORS[STORYBOOK_PAGE_COUNT]!;
  assert.match(stagingAt(a.inciting), /the trouble is HAPPENING/, "곤경 쪽에 «순간» 지시가 없다");
  assert.match(stagingAt(a.darkest), /PEAK of the danger/, "위기 쪽에 «순간» 지시가 없다");
  assert.match(stagingAt(a.climax), /INSTANT it works/, "절정 쪽에 «순간» 지시가 없다");
  assert.match(stagingAt(a.darkest), /at their smallest in the whole book/, "위기 쪽에 «크기» 지시가 없다");
  assert.match(stagingAt(a.climax), /fills the frame/, "절정 쪽에 «크기» 지시가 없다");
});

test("앵커가 아닌 쪽에는 그 연출이 안 붙는다", () => {
  const a = PAGE_ANCHORS[STORYBOOK_PAGE_COUNT]!;
  const nonAnchor = [...Array(STORYBOOK_PAGE_COUNT)].map((_, i) => i + 1)
    .filter((p) => p !== a.inciting && p !== a.darkest && p !== a.climax);
  for (const p of nonAnchor) {
    assert.doesNotMatch(stagingAt(p), /PEAK of the danger|INSTANT it works|the trouble is HAPPENING/,
      `p${p}는 앵커가 아닌데 «순간» 지시가 붙었다`);
  }
});

test("INNER_VISION도 역할로 붙는다 — 쪽 번호를 박지 않았다", () => {
  const a = PAGE_ANCHORS[STORYBOOK_PAGE_COUNT]!;
  // growth s0A는 세 앵커 전부에 내면 이미지가 저작돼 있다(image.ts INNER_VISION).
  assert.match(visionAt(a.inciting), /glowing threads rise out of the open book/);
  assert.match(visionAt(a.darkest), /drift up and scatter like pale butterflies/);
  assert.match(visionAt(a.climax), /pours out of the closed book/);
  // 앵커가 아닌 쪽엔 안 붙는다 — 역할 파생이 엉뚱한 쪽으로 새지 않는지.
  assert.equal(visionAt(a.climax - 1), "", "앵커가 아닌 쪽에 내면 이미지가 붙었다");
});

test("무음 금지: 리터럴 쪽 키가 소스에 남아 있지 않다", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync("supabase/functions/_shared/prompts/image.ts", "utf8");
  assert.doesNotMatch(src, /SCALE_BY_PAGE|MOMENT_BY_PAGE/, "옛 쪽-번호 표가 남아 있다");
  assert.doesNotMatch(src, /:p(4|9|11)":/, "INNER_VISION 키에 쪽 번호가 남아 있다 — 장수 전환에서 조용히 사라진다");
});

// 걸쇠(상수가 아직 15인가)는 `pageMap10.test.ts`가 진다 — 여기서 또 재면 컷오버가
// 7개 파일을 붉히고, 그 무더기를 치우는 동안 진짜 결함이 섞여 들어간다.
