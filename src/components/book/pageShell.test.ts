import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PAGE_SHELL,
  PAGE_SHELL_DEMO,
  PAGE_SHELL_LEFT,
  PAGE_SHELL_RIGHT,
  PAGE_SHELL_DEMO_LEFT,
  PAGE_SHELL_DEMO_RIGHT,
} from "./pageShell.ts";

/**
 * 종이 셸의 **조용한 실패**를 막는 가드.
 *
 * 사고(실측 2026-09-05): 펼침 종이가 `PAGE_SHELL + SPINE_SHADE_LEFT`로 조립돼 있었는데,
 * 둘 다 `box-shadow`를 쓰는 유틸리티라 **뒤에 온 하나만 살고 앞의 세 겹이 죽었다.**
 * 브라우저 계산값이 책등 inset 하나뿐이었다 — 윗변 하이라이트도, 낙하 그림자도 없었다.
 * typecheck·기존 test·빌드가 전부 통과했으므로 **육안으로만 잡히던 결함**이다.
 *
 * 이 파일이 그 자리를 기계가 보게 만든다.
 */

const SHELLS: readonly [string, string][] = [
  ["PAGE_SHELL", PAGE_SHELL],
  ["PAGE_SHELL_DEMO", PAGE_SHELL_DEMO],
  ["PAGE_SHELL_LEFT", PAGE_SHELL_LEFT],
  ["PAGE_SHELL_RIGHT", PAGE_SHELL_RIGHT],
  ["PAGE_SHELL_DEMO_LEFT", PAGE_SHELL_DEMO_LEFT],
  ["PAGE_SHELL_DEMO_RIGHT", PAGE_SHELL_DEMO_RIGHT],
];

/** 클래스 문자열에서 `shadow-…` 유틸리티만 센다. 대괄호 안의 공백은 애초에 못 들어온다(`_` 규약). */
function shadowUtilities(cls: string): string[] {
  return cls.split(/\s+/).filter((c) => c.startsWith("shadow-"));
}

test("셸 하나에 shadow-* 유틸리티는 최대 하나다 (둘이면 앞의 것이 조용히 죽는다)", () => {
  for (const [name, cls] of SHELLS) {
    const found = shadowUtilities(cls);
    assert.ok(
      found.length <= 1,
      `${name}에 shadow-*가 ${found.length}개다 — 뒤의 하나만 살아남는다:\n  ${found.join("\n  ")}`,
    );
  }
});

test("펼침 네 장은 그림자를 실제로 들고 있다 (파생 실수로 비지 않게)", () => {
  for (const name of [
    "PAGE_SHELL_LEFT",
    "PAGE_SHELL_RIGHT",
    "PAGE_SHELL_DEMO_LEFT",
    "PAGE_SHELL_DEMO_RIGHT",
  ]) {
    const cls = SHELLS.find(([n]) => n === name)![1];
    assert.equal(shadowUtilities(cls).length, 1, `${name}에 그림자가 없다`);
  }
});

test("펼침 종이는 책등 그늘과 낙하 그림자를 **함께** 가진다", () => {
  const cases: readonly [string, string, string][] = [
    ["PAGE_SHELL_LEFT", PAGE_SHELL_LEFT, "inset_-18px"],
    ["PAGE_SHELL_RIGHT", PAGE_SHELL_RIGHT, "inset_18px"],
    ["PAGE_SHELL_DEMO_LEFT", PAGE_SHELL_DEMO_LEFT, "inset_-18px"],
    ["PAGE_SHELL_DEMO_RIGHT", PAGE_SHELL_DEMO_RIGHT, "inset_18px"],
  ];
  for (const [name, cls, spine] of cases) {
    assert.ok(cls.includes(spine), `${name}에 책등 그늘(${spine})이 없다`);
    assert.ok(
      cls.includes("inset_0_1px_0_rgba(255,255,255,0.6)"),
      `${name}에 윗변 하이라이트가 없다 — 그림자 병합이 풀렸다`,
    );
    assert.ok(
      cls.includes("0_12px_32px_-8px_rgba(0,0,0,0.18)"),
      `${name}에 낙하 그림자가 없다 — 종이가 지면에 붙어 보인다`,
    );
  }
});

test("펼침 낙하 그림자는 좌우가 거울이다 (안쪽으로 지면 옆 종이 밑에 깔린다)", () => {
  assert.ok(PAGE_SHELL_LEFT.includes("-4px_0_24px_-6px"), "왼쪽 종이의 낙하가 바깥(왼쪽)이 아니다");
  assert.ok(
    PAGE_SHELL_RIGHT.includes(",4px_0_24px_-6px"),
    "오른쪽 종이의 낙하가 바깥(오른쪽)이 아니다",
  );
  assert.ok(PAGE_SHELL_DEMO_LEFT.includes("-4px_0_24px_-6px"));
  assert.ok(PAGE_SHELL_DEMO_RIGHT.includes(",4px_0_24px_-6px"));
});

test("종이 색은 넷이 두 벌로 갈린다 (본문=크림 · 시연=흰 종이)", () => {
  for (const cls of [PAGE_SHELL, PAGE_SHELL_LEFT, PAGE_SHELL_RIGHT]) {
    assert.ok(cls.includes("bg-book-paper"), "본문 종이가 크림이 아니다");
  }
  for (const cls of [PAGE_SHELL_DEMO, PAGE_SHELL_DEMO_LEFT, PAGE_SHELL_DEMO_RIGHT]) {
    assert.ok(/\bbg-paper\b/.test(cls), "시연 종이가 흰 종이가 아니다");
    assert.ok(!cls.includes("bg-book-paper"), "시연 종이에 크림이 섞였다");
  }
});

test("Tailwind가 볼 수 있는 형태다 — 클래스에 템플릿 잔여물이 없다", () => {
  for (const [name, cls] of SHELLS) {
    assert.ok(!cls.includes("${"), `${name}에 조립 흔적이 있다 — Tailwind가 못 만든다`);
    assert.ok(!/\s{2,}/.test(cls.trim()), `${name}에 빈 클래스 자리가 있다: "${cls}"`);
  }
});
