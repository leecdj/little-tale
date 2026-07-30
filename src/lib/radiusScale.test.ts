/**
 * [S19 · 감사 F-2] radius 스케일 단조성 가드 — 설정 파일을 읽어 회귀를 고정한다.
 *
 * 이 프로젝트에서 radius 역전(xl < lg)은 "조용한 실패"였다: 타입도 테스트도 안 걸리고
 * 컴포넌트 작성자만 이름을 믿다가 틀린다. 값이 코드가 아니라 설정에 있으므로,
 * 설정 텍스트를 파싱해 **이름 순서 = 크기 순서**를 CI에서 강제한다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/** --radius 기준값(px) — index.css에서 **읽어서** 도출한다.
 *  하드코딩하면 --radius가 바뀌어도 절대값 assertion이 계속 green을 내 실측과 어긋난다(리뷰 지적). */
function readBasePx(): number {
  const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
  const m = css.match(/--radius:\s*([\d.]+)(rem|px)\s*;/);
  assert.ok(m, "index.css에서 --radius 정의를 찾지 못했다");
  return m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
}

const BASE_PX = readBasePx();

/** tailwind.config.ts의 borderRadius 블록에서 `이름: "calc(var(--radius) ± Npx)"`를 px로 해석 */
function readRadiusScale(): Record<string, number> {
  const src = readFileSync(new URL("../../tailwind.config.ts", import.meta.url), "utf8");
  const block = src.match(/borderRadius:\s*\{([\s\S]*?)\n\s{6}\}/);
  assert.ok(block, "tailwind.config.ts에서 borderRadius 블록을 찾지 못했다");
  const out: Record<string, number> = {};
  for (const line of block[1].split("\n")) {
    const m = line.match(/^\s*"?([a-z0-9]+)"?:\s*"([^"]+)"/);
    if (!m) continue;
    const [, name, value] = m;
    if (value === "var(--radius)") { out[name] = BASE_PX; continue; }
    const calc = value.match(/calc\(var\(--radius\)\s*([+-])\s*(\d+)px\)/);
    if (calc) out[name] = BASE_PX + (calc[1] === "-" ? -1 : 1) * Number(calc[2]);
  }
  return out;
}

const ORDER = ["sm", "md", "lg", "xl", "2xl", "3xl"];

test("radius 스케일: 6단계가 전부 토큰으로 정의돼 있다 (Tailwind 기본값 혼입 금지)", () => {
  const scale = readRadiusScale();
  for (const name of ORDER) {
    assert.ok(typeof scale[name] === "number", `${name} 토큰 누락 — Tailwind 기본값으로 새면 역전이 재발한다`);
  }
});

test("radius 스케일: 이름 순서 = 크기 순서 (단조 증가 — 감사 F-2 회귀 가드)", () => {
  const scale = readRadiusScale();
  for (let i = 1; i < ORDER.length; i++) {
    const prev = ORDER[i - 1];
    const cur = ORDER[i];
    assert.ok(
      scale[cur] > scale[prev],
      `${cur}(${scale[cur]}px)가 ${prev}(${scale[prev]}px)보다 크지 않다 — 이름↔값 역전`,
    );
  }
});

test("radius 스케일: 3xl은 24px 유지 (가장 넓게 쓰이는 곡률 — 시각 변화 없음)", () => {
  assert.equal(readRadiusScale()["3xl"], 24);
});
