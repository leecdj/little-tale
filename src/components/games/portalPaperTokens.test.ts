/**
 * portalPaperTokens.test.ts — "넘어가는 종이의 색은 토큰으로 조절된다" 가드.
 *
 * ## 왜 필요한가 (실제 사고 2026-08-13)
 * 편집장이 게임 진입 화면을 보고 세 번 말했다: "배경색이 너무 연해" → "진한 주황으로" →
 * **"그거 색이 조절이 안 되네. 어떻게 해야 너와 내가 align 할 수 있지?"**
 *
 * 그동안 나는 `--background`를 고치고, 무대 바닥을 `--peach`로 바꾸고, 검수 라우트에 색을
 * 깔았다. 전부 **다른 레이어**였다. 진짜 원인은 취향 차이가 아니라 —
 * 화면에서 가장 큰 면인 **넘어가는 종이의 색이 어떤 토큰도 안 읽는 하드코딩 리터럴**이었다는
 * 것이다. 토큰을 바꿔도 그 판만 그대로였으니 "조절이 안 된다"가 정확한 관찰이었다.
 *
 * 이 사고의 특징은 **말로는 못 좁힌다**는 것이다. 편집장은 화면을 가리키는데 나는 DOM 이름을
 * 대고 있었다. 실제 해결은 진입 시퀀스의 레이어를 시각별로 **전수 열거**해서 나온다
 * (CDP로 전체 화면급 요소를 시각별 스냅샷 — 그때 z-47 118deg 레이어가 튀어나왔다).
 *
 * ## 이 가드가 지키는 것
 * 그 색이 다시 리터럴로 굳는 것. 리터럴로 돌아가면 **조절 불가 상태가 재발**하고,
 * 같은 대화를 처음부터 다시 하게 된다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { PAPER_TINT, PORTAL_PAPER_GRADIENT } from "./portalVariants.ts";

const dir = dirname(fileURLToPath(import.meta.url));
const fxSrc = readFileSync(join(dir, "PortalVariantFx.tsx"), "utf8");

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/[^\n]*/g, " ");

test("종이 색은 토큰만 쓴다 — 하드코딩 hsl 리터럴 금지(DESIGN.md)", () => {
  // `hsl(var(--x))`는 허용, `hsl(42 52% 97%)`처럼 숫자로 시작하는 것은 금지
  const literals = [...PORTAL_PAPER_GRADIENT.matchAll(/hsl\(\s*[\d.]/g)].map((m) => m[0]);
  assert.deepEqual(
    literals,
    [],
    `종이 색에 하드코딩 값 ${literals.join(", ")} — 토큰을 바꿔도 이 판만 안 움직이는 상태가 재발한다`,
  );
  assert.match(PORTAL_PAPER_GRADIENT, /var\(--/, "토큰을 하나도 안 쓴다 — 조절 지점이 없다");
});

test("색의 진실은 한 곳이다 — 렌더가 자기 리터럴을 다시 들고 있지 않다", () => {
  const body = stripComments(fxSrc);
  assert.ok(
    body.includes("PORTAL_PAPER_GRADIENT"),
    "PortalVariantFx가 공용 상수를 안 쓴다 — 색이 두 곳으로 갈라졌다",
  );
  // 넘어가는 종이 판(z-47 inset-0)에 118deg 리터럴이 되살아났는지
  assert.ok(
    !/linear-gradient\(\s*118deg/.test(body),
    "118deg 그라데이션 리터럴이 렌더에 되살아났다 — 상수와 갈라지면 어느 쪽이 보이는지 알 수 없다",
  );
});

test("연하게는 **종이색을 섞어서** 한다 — 알파로는 안 연해진다", () => {
  // 이 판 뒤가 이미 --peach(무대 바닥)라, 알파를 내리면 peach와 섞일 뿐이다.
  // 실측 계산(2026-08-13): 0.92 → 0.74로 내려도 G값이 8밖에 안 움직인다.
  // 흰 종이색(--paper)을 섞어야 실제로 연해진다.
  assert.match(PORTAL_PAPER_GRADIENT, /color-mix/, "농도 조절이 color-mix가 아니다");
  assert.match(PORTAL_PAPER_GRADIENT, /--paper/, "섞을 종이색이 없다 — 알파만으로는 안 연해진다");
  assert.ok(
    !/\/\s*0?\.\d/.test(PORTAL_PAPER_GRADIENT),
    "알파(/0.x)로 농도를 조절하고 있다 — 뒤가 peach라 눈에 띄게 안 연해진다",
  );
});

test("농도는 숫자 하나로 조절된다 — 편집장이 '20%만'이라고 말할 수 있게", () => {
  assert.match(PAPER_TINT, /^\d+%$/, `PAPER_TINT=${PAPER_TINT} — 퍼센트 한 값이어야 조절 지점이 하나다`);
  const n = parseInt(PAPER_TINT, 10);
  assert.ok(n >= 0 && n <= 60, `${PAPER_TINT} — 60%를 넘으면 코랄이 사라져 다시 흰 종이가 된다`);
  // 그라데이션이 실제로 그 값을 쓴다(상수만 바꾸고 문자열은 그대로인 사고 방지)
  assert.ok(
    PORTAL_PAPER_GRADIENT.includes(PAPER_TINT),
    "PAPER_TINT를 선언만 하고 그라데이션이 안 쓴다 — 조절해도 화면이 안 바뀐다",
  );
});

test("종이가 무대 바닥과 온도가 이어진다 — 넘어간 뒤 드러나는 면과 같은 계열", () => {
  // 무대 바닥은 --peach다(GameStage). 종이가 완전히 다른 계열이면 문을 열었는데 딴 세상이 된다.
  assert.match(PORTAL_PAPER_GRADIENT, /--peach/, "종이와 무대 바닥의 계열이 끊겼다");
});
