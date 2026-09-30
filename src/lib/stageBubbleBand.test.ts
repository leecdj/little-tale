import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bandLines,
  bandLineStyle,
  BAND_MAX_PHONE,
  BAND_MAX_DESKTOP,
} from "./stageBubbleBand.ts";

/**
 * [살아 있는 무대] 말풍선 띠의 나이 규칙 가드 — ADR-0060 「움직임의 계약」.
 *
 * 🔴 왜 여기에 테스트가 있는가: 같은 개편에서 «컴포넌트 안에 박힌 판정»이 두 번 검수 FAIL을 냈다.
 *    두 번 다 typecheck 초록 · 기존 테스트 초록이었다. 판정을 함수로 빼 여기서 잡는다.
 */

test("방금 나온 줄이 가장 아래·가장 크다 — 나이 0", () => {
  const lines = bandLines(["첫", "둘", "셋"]);
  assert.equal(lines.length, 3);
  assert.equal(lines[2].item, "셋", "배열 마지막이 방금 나온 줄이다");
  assert.equal(lines[2].age, 0);
  assert.equal(lines[0].age, 2, "가장 먼저 나온 줄이 가장 늙는다");
});

test("🔴 넘치면 가장 오래된 줄이 사라진다 — 안 그러면 위로 자라 보드를 덮는다", () => {
  const lines = bandLines(["1", "2", "3", "4", "5", "6"]);
  assert.equal(lines.length, BAND_MAX_DESKTOP);
  assert.equal(lines[lines.length - 1].item, "6", "새것은 언제나 남는다");
  assert.ok(
    !lines.some((l) => l.item === "1" || l.item === "2"),
    "오래된 줄이 남아 있으면 띠가 무한히 자란다",
  );
});

test("폰 상한을 넘긴 줄은 데스크톱 전용으로 표시된다", () => {
  const lines = bandLines(["1", "2", "3", "4"]);
  const shownOnPhone = lines.filter((l) => !l.desktopOnly);
  assert.equal(shownOnPhone.length, BAND_MAX_PHONE, "폰은 3줄 (ADR-0060 확정)");
  assert.equal(lines.filter((l) => l.desktopOnly).length, 1);
  assert.equal(
    lines.find((l) => l.desktopOnly)!.item,
    "1",
    "폰에서 감추는 것은 «가장 오래된» 줄이어야 한다 — 새것을 감추면 지금 하는 말이 안 보인다",
  );
});

test("한 줄뿐일 때도 그 줄은 온전하다 — 첫 버블이 작게 시작하면 안 된다", () => {
  const lines = bandLines(["혼자"]);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].age, 0);
  assert.equal(lines[0].desktopOnly, false);
  const s = bandLineStyle(lines[0].age);
  assert.equal(s.transform, "scale(1)");
  assert.equal(s.opacity, 1);
});

test("빈 배열은 빈 띠 — 버블이 없을 때 자리만 차지하지 않는다", () => {
  assert.deepEqual(bandLines([]), []);
});

test("나이가 들수록 작아지고 옅어진다 (ADR-0060 확정: .9 → .81 → .74)", () => {
  assert.equal(bandLineStyle(1).transform, "scale(0.9)");
  assert.equal(bandLineStyle(2).transform, "scale(0.81)");
  assert.equal(bandLineStyle(3).transform, "scale(0.74)");
  const op = [0, 1, 2, 3].map((a) => bandLineStyle(a).opacity);
  assert.deepEqual(
    [...op].sort((a, b) => b - a),
    op,
    "옅어지는 순서가 뒤집히면 지난 줄이 지금 말보다 진해진다",
  );
});

test("🔴 왼쪽 끝은 항상 같은 자리 — transform-origin 이 빠지면 줄마다 왼쪽이 달라진다", () => {
  for (const age of [0, 1, 2, 3, 9]) {
    assert.equal(bandLineStyle(age).transformOrigin, "0 50%");
  }
});

test("상한을 넘는 나이는 마지막 값으로 고정 — 끝없이 작아지지 않는다", () => {
  assert.deepEqual(bandLineStyle(99), bandLineStyle(3));
});
