import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { allSceneAssets, wideSrcFor, BASE_SCENE_COUNT, SCENE_THEMES } from "./sceneInventory.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const scenesDir = join(root, "public", "assets", "scenes");

/** 세로(모바일) 에셋만 — `-wide`는 데스크탑 짝이고 목록의 단위가 아니다. */
function actualPortraitScenes(): Set<string> {
  return new Set(
    readdirSync(scenesDir)
      .filter((f) => f.endsWith(".webp") && !f.endsWith("-wide.webp"))
      .map((f) => f.replace(/\.webp$/, "")),
  );
}

/**
 * 🔴 **목록은 규칙으로 만들고, 진실은 디스크다.**
 *
 * 이 테스트가 없으면 배경을 한 장 추가·삭제했을 때 대조 시트만 조용히 낡는다 —
 * 화면에 «깨진 그림 한 칸»이 생기거나(추가를 놓침) 검수하지 않은 무대가 라이브에
 * 남는다(삭제를 놓침). 둘 다 에러를 안 낸다.
 */
test("[전수 대조] 코드가 만든 무대 목록 = 디스크의 세로 배경 파일", () => {
  const actual = actualPortraitScenes();
  const listed = new Set(allSceneAssets().map((a) => a.key));

  const missing = [...actual].filter((k) => !listed.has(k)).sort();
  const phantom = [...listed].filter((k) => !actual.has(k)).sort();

  assert.deepEqual(
    missing,
    [],
    `디스크에는 있는데 목록에 없다(대조 시트에서 빠진 무대):\n${missing.join("\n")}`,
  );
  assert.deepEqual(
    phantom,
    [],
    `목록에는 있는데 디스크에 없다(시트에 깨진 칸이 생긴다):\n${phantom.join("\n")}`,
  );
});

test("[전수 대조] 테마별 기본 씬 장수가 실제와 같다", () => {
  const actual = actualPortraitScenes();
  for (const theme of SCENE_THEMES) {
    let n = 0;
    while (actual.has(`${theme}-${n + 1}`)) n++;
    assert.equal(
      BASE_SCENE_COUNT[theme],
      n,
      `${theme}: 상수 ${BASE_SCENE_COUNT[theme]}장 ≠ 실제 ${n}장`,
    );
  }
});

test("목록이 세 종류를 모두 낸다 — 종류가 하나라도 0이면 시트가 반쪽이다", () => {
  const kinds = new Set(allSceneAssets().map((a) => a.kind));
  assert.deepEqual([...kinds].sort(), ["base", "goal", "theme"]);
});

/**
 * 🔴 `<picture><source>`는 **404여도 아래 `<img>`로 안 내려간다.** 없는 가로 경로를 넘기면
 * 그 칸은 조용히 깨진 이미지가 된다 — 폴백이 있는 것처럼 보이지만 없다.
 * (2026-08-31 대조 시트 1차 렌더에서 테마 벽지 6칸이 그래서 흰 칸이었다.)
 */
test("[전수 대조] 넘기는 가로 경로는 전부 디스크에 있다", () => {
  const actual = new Set(readdirSync(scenesDir).filter((f) => f.endsWith("-wide.webp")).map((f) => f.replace(/\.webp$/, "")));
  const broken = allSceneAssets()
    .map((a) => wideSrcFor(a))
    .filter((s): s is string => !!s)
    .map((s) => s.split("/").pop()!.replace(/\.webp$/, ""))
    .filter((k) => !actual.has(k));
  assert.deepEqual(broken, [], `가로 짝이 없는데 경로를 넘긴다:\n${broken.join("\n")}`);
});

test("테마 벽지는 가로 짝이 없다 — undefined를 낸다", () => {
  const themes = allSceneAssets().filter((a) => a.kind === "theme");
  assert.equal(themes.length, SCENE_THEMES.length);
  for (const t of themes) assert.equal(wideSrcFor(t), undefined, `${t.key}`);
});
