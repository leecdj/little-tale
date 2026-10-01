import { test } from "node:test";
import assert from "node:assert/strict";
import { bandScrollLines, bandLineStyle } from "./stageBubbleBand.ts";

/**
 * [살아 있는 무대] 띠의 줄 규칙 — **스크롤 ⓐ** (편집장 2026-10-01).
 *
 * 🔴 이 파일은 통째로 다시 썼다. 종전 테스트는 「꼬리 4줄만 생존 · 폰 3줄 · 나이별 축소」를
 *    지켰는데, 그 셋 다 **스크롤이 없어서** 있던 규칙이다. 편집장이 「스크롤하면 이전
 *    텍스트들은 위에서 볼 수 있어야 해」라고 하면서 전제가 바뀌었다 —
 *    자르면 올려도 없고, 26% 로 흐리면 올려도 못 읽는다.
 */

test("🔴 자르지 않는다 — 넘치는 것은 스크롤이 받는다", () => {
  const many = Array.from({ length: 12 }, (_, i) => `줄 ${i}`);
  const lines = bandScrollLines(many);
  assert.equal(lines.length, 12, "한 줄이라도 잘라 내면 「올려서 본다」가 성립하지 않는다");
  assert.deepEqual(lines.map((l) => l.item), many, "순서는 오래된 것 → 새것 그대로");
});

test("🔴 전부 같은 크기 — 올려서 읽을 글이 작아져 있으면 안 된다", () => {
  const lines = bandScrollLines(["첫", "둘", "셋", "넷", "다섯"]);
  for (const l of lines) {
    assert.equal(l.age, 0, "나이가 붙으면 그만큼 작아지고 흐려진다");
    assert.equal(l.desktopOnly, false, "폰에서 감추면 올려도 안 보인다");
  }
});

test("빈 배열·한 줄도 안전하다", () => {
  assert.deepEqual(bandScrollLines([]), []);
  assert.deepEqual(bandScrollLines(["혼자"]), [{ item: "혼자", age: 0, desktopOnly: false }]);
});

test("나이 0 의 변형 = 온전한 크기·불투명", () => {
  const s = bandLineStyle(0);
  assert.equal(s.transform, "scale(1)");
  assert.equal(s.opacity, 1);
});

test("🔴 왼쪽 끝 고정은 **여전히 계약**이다 — 빼면 줄마다 왼쪽 여백이 달라진다", () => {
  for (const age of [0, 1, 2, 3, 9]) {
    assert.equal(
      bandLineStyle(age).transformOrigin,
      "0 50%",
      "가운데 기준으로 줄면 «흔들리는 것»으로 읽힌다",
    );
  }
});

test("나이 표는 남겨 둔다 — 편집장이 되돌리라 하면 여기 하나만 고친다", () => {
  /* 지금 호출부는 언제나 0 을 넘기지만, 표가 사라지면 시안 값(.9/.68 · .81/.42)을 다시
     찾아 헤매게 된다. 값이 그대로인지만 지킨다. */
  assert.equal(bandLineStyle(1).transform, "scale(0.9)");
  assert.equal(bandLineStyle(1).opacity, 0.68);
  assert.equal(bandLineStyle(2).transform, "scale(0.81)");
  assert.equal(bandLineStyle(2).opacity, 0.42);
});

test("상한을 넘는 나이는 마지막 값으로 고정 — 끝없이 작아지지 않는다", () => {
  assert.deepEqual(bandLineStyle(99), bandLineStyle(3));
});
