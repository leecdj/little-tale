import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { MILLI_STAGE_POSES, milliPoseFor, milliPoseSrc } from "./milliStagePose.ts";

/**
 * [살아 있는 무대] 밀리 포즈 규칙의 가드 — ADR-0060 「포즈 배정」.
 *
 * 🔴 지금 순번은 **임시 자리표**다(배정표는 D4 에서 따로 온다). 그래도 규칙은 지금부터 잠근다 —
 *    나중에 표를 넣을 때 그 표가 규칙을 깨면 여기서 잡힌다.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

test("🔴 인접한 줄은 절대 같은 포즈가 아니다 — 굳어 보이면 안 된다", () => {
  for (let turn = 1; turn <= 10; turn++) {
    for (let b = 0; b < 5; b++) {
      assert.notEqual(
        milliPoseFor(turn, b),
        milliPoseFor(turn, b + 1),
        `Q${turn} 의 ${b}번째와 ${b + 1}번째 줄이 같은 포즈다 — 「말이 넘어갈 때 밀리도 넘어간다」가 깨진다`,
      );
    }
  }
});

test("🔴 턴이 바뀌면 포즈도 바뀐다 — 안 그러면 「질문이 바뀌었는데 밀리는 그대로」", () => {
  for (let turn = 1; turn < 10; turn++) {
    const lastOfTurn = milliPoseFor(turn, 2); // 흔한 3버블 턴의 마지막 줄
    const firstOfNext = milliPoseFor(turn + 1, 0);
    assert.notEqual(
      lastOfTurn,
      firstOfNext,
      `Q${turn} 마지막 줄과 Q${turn + 1} 첫 줄이 같은 포즈다 — 턴 경계가 안 읽힌다`,
    );
  }
});

test("열세 장을 다 쓴다 — 몇 장만 돌면 「또 저 그림」이 된다", () => {
  const seen = new Set<string>();
  for (let turn = 1; turn <= 10; turn++) {
    for (let b = 0; b < 4; b++) seen.add(milliPoseFor(turn, b));
  }
  assert.equal(
    seen.size,
    MILLI_STAGE_POSES.length,
    `한 이야기(10턴)를 도는 동안 ${seen.size}/${MILLI_STAGE_POSES.length} 장만 나왔다`,
  );
});

test("표 밖으로 안 나간다 — 이상한 값이 와도", () => {
  for (const [t, b] of [[0, 0], [-3, -7], [999, 999], [NaN, 1], [1, NaN], [2.7, 1.2]]) {
    const pose = milliPoseFor(t as number, b as number);
    assert.ok(
      (MILLI_STAGE_POSES as readonly string[]).includes(pose),
      `milliPoseFor(${t}, ${b}) 가 표 밖 값을 냈다: ${pose}`,
    );
  }
});

test("🔴 표에 적힌 포즈 파일이 **실재한다** — 오타는 조용히 빈 그림이 된다", () => {
  const dir = join(repoRoot, "public", "characters", "milli-stage");
  const files = new Set(readdirSync(dir));
  for (const pose of MILLI_STAGE_POSES) {
    assert.ok(files.has(`${pose}.webp`), `${pose}.webp 가 없다 — 화면에 빈 자리가 생긴다`);
  }
});

test("🔴 깜빡임은 쓰지 않는다 — 표에 그 개념이 남아 있으면 안 된다", () => {
  /**
   * 편집장 2026-09-30: 눈 깜빡임을 걷었다. 패치가 `12-talk-shut` 에서 잘려 나온 조각이라
   * **13포즈 중 하나에서만** 깜빡일 수 있었고, 그러면 생명감이 아니라 글리치로 읽힌다.
   * 되살리려면 **전 포즈용 패치를 다시 잘라야** 한다 — 상수만 되돌리면 같은 문제가 그대로다.
   * 그래서 「그 포즈 하나만 깜빡인다」는 개념 자체를 표에서 지운 것이 계약이다.
   */
  const src = readFileSync(join(repoRoot, "src", "lib", "milliStagePose.ts"), "utf8");
  assert.ok(
    !/BLINKABLE_POSE/.test(src),
    "포즈 표에 깜빡임 개념이 되살아났다 — 한 포즈만 깜빡이면 글리치로 읽힌다",
  );
  const comp = readFileSync(join(repoRoot, "src", "components", "studio", "StageMilli.tsx"), "utf8");
  const codeOnly = comp.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.ok(!/blink\.webp/.test(codeOnly), "깜빡임 패치를 다시 그리고 있다");
});

test("🔴 책 속 「숨은 밀리」와 섞지 않는다 — 경로가 milli-stage 여야 한다", () => {
  for (const pose of MILLI_STAGE_POSES) {
    const src = milliPoseSrc(pose);
    assert.ok(
      src.startsWith("/characters/milli-stage/"),
      `${src} 가 무대 폴더 밖이다 — milli-poses/ 는 크기 규격이 달라 포즈를 바꿀 때 밀리가 커졌다 작아진다`,
    );
    assert.ok(src.endsWith(".webp"));
  }
});
