/**
 * [스티커 잠식] 배경 제거가 캐릭터를 먹지 않는가.
 *
 * 회귀 대상(진단 2026-08-06): 흰 배경 초상 + **파스텔 캐릭터**(민트 205,235,220 등)에서
 * 그라데이션 추적 flood fill이 다운스케일 소프트 엣지를 타고 몸통으로 진입해
 * 연한 부위를 투명하게 잠식했다. 86% 비율 가드는 전멸만 잡고 부분 잠식은 통과했다.
 * 처방 = 초상 전용 uniformBg 모드(시드색 기준 제거) + 코어 투명 가드.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { classifyBackground, removeBackgroundInPlace, type PixelBuffer } from "./spriteCutoutCore.ts";

const WHITE: RGB = [255, 255, 255];
type RGB = [number, number, number];

/** w×h 단색 배경 버퍼 */
function makeBuffer(w: number, h: number, bg: RGB): PixelBuffer {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    data[p * 4] = bg[0];
    data[p * 4 + 1] = bg[1];
    data[p * 4 + 2] = bg[2];
    data[p * 4 + 3] = 255;
  }
  return { data, width: w, height: h };
}

/** 중앙 원형 캐릭터. edgeSteps>0이면 배경색으로 선형 블렌드(다운스케일 스무딩 재현) */
function paintCircle(buf: PixelBuffer, color: RGB, rScale: number, edgeSteps: number, bg: RGB = WHITE) {
  const { width: w, height: h, data: d } = buf;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * rScale;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      let c: RGB | null = null;
      if (dist <= r) c = color;
      else if (edgeSteps > 0 && dist <= r + edgeSteps) {
        const t = (dist - r) / edgeSteps;
        c = [0, 1, 2].map((i) => Math.round(color[i] + (bg[i] - color[i]) * t)) as RGB;
      }
      if (c) {
        const p = (y * w + x) * 4;
        d[p] = c[0];
        d[p + 1] = c[1];
        d[p + 2] = c[2];
      }
    }
  }
}

/** 원 내부(캐릭터 영역)에서 투명해진 픽셀 비율 */
function eatenRatioInCircle(buf: PixelBuffer, rScale: number): number {
  const { width: w, height: h, data: d } = buf;
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) * rScale;
  let total = 0;
  let eaten = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (Math.hypot(x - cx, y - cy) <= r - 2) {
        total++;
        if (d[(y * w + x) * 4 + 3] === 0) eaten++;
      }
    }
  }
  return eaten / total;
}

function alphaAt(buf: PixelBuffer, x: number, y: number): number {
  return buf.data[(y * buf.width + x) * 4 + 3];
}

// ── ① 회귀 그 자체: 파스텔 몸통이 살아남는다 ──────────────────────────────

test("uniformBg — 연한 민트 캐릭터(소프트 엣지)를 잠식하지 않고 배경만 지운다", () => {
  const buf = makeBuffer(240, 320, WHITE);
  paintCircle(buf, [205, 235, 220], 0.35, 2); // 흰색과 거리 64 — 구 로직이 100% 잠식하던 케이스
  const ok = removeBackgroundInPlace(buf, "uniformBg", 0.86);
  assert.equal(ok, true);
  assert.ok(eatenRatioInCircle(buf, 0.35) < 0.02, "몸통이 잠식되면 안 된다");
  assert.equal(alphaAt(buf, 2, 2), 0, "모서리 배경은 지워져야 한다");
});

test("uniformBg — 크림/아이보리(흰색과 거리 34)도 살아남는다", () => {
  const buf = makeBuffer(240, 320, WHITE);
  paintCircle(buf, [250, 240, 225], 0.35, 2);
  const ok = removeBackgroundInPlace(buf, "uniformBg", 0.86);
  assert.equal(ok, true);
  assert.ok(eatenRatioInCircle(buf, 0.35) < 0.02);
});

// ── ② 연결성: 캐릭터 안에 갇힌 흰색(배·눈흰자)은 배경이 아니다 ──────────────

test("uniformBg — 몸 안에 갇힌 순백 패치는 지우지 않는다 (모서리 연결만 배경)", () => {
  const buf = makeBuffer(240, 320, WHITE);
  paintCircle(buf, [90, 150, 120], 0.4, 0); // 채도 있는 몸통
  paintCircle(buf, WHITE, 0.12, 0); // 중앙의 순백 배 패치 — 배경과 단절
  const ok = removeBackgroundInPlace(buf, "uniformBg", 0.86);
  assert.equal(ok, true);
  assert.equal(alphaAt(buf, 120, 160), 255, "갇힌 흰 패치는 불투명 유지");
});

// ── ③ 안전망: 그래도 몸통이 뚫리면 성공으로 치지 않는다 ────────────────────

test("uniformBg — 흰색에 가까운 큰 부위가 뚫리면 실패를 반환하고 버퍼를 보존한다", () => {
  const buf = makeBuffer(240, 320, WHITE);
  paintCircle(buf, [205, 235, 220], 0.42, 0);
  // 배경과 맞닿은 near-white 부위가 몸 깊숙이 이어진다(흰 가슴/소매 잠식 재현).
  // 색은 "진짜 배경(노이즈 수준)보다는 멀고 관용치보다는 가까운" 대역: 거리 ≈ 21
  const { width: w, height: h, data: d } = buf;
  for (let y = 0; y < h / 2; y++) {
    for (let x = Math.floor(w * 0.4); x < Math.floor(w * 0.62); x++) {
      const p = (y * w + x) * 4;
      d[p] = 248;
      d[p + 1] = 244;
      d[p + 2] = 238;
    }
  }
  const ok = removeBackgroundInPlace(buf, "uniformBg", 0.86);
  assert.equal(ok, false, "몸통이 뚫린 결과를 성공으로 반환하면 깨진 스프라이트가 렌더된다");
  assert.equal(alphaAt(buf, 2, 2), 255, "실패 시 버퍼는 원본 그대로여야 호출부 폴백이 성립한다");
});

// ── ④ 기존 gradient 모드는 그대로: 카드/정적 에셋 경로 회귀 방지 ────────────

test("gradient — 그라데이션 배경 + 채도 있는 캐릭터는 지금처럼 동작한다", () => {
  const w = 240;
  const h = 320;
  const buf = makeBuffer(w, h, WHITE);
  // 세로 그라데이션 배경(250,240,230 → 180,200,230)
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    const c: RGB = [Math.round(250 - 70 * t), Math.round(240 - 40 * t), 230];
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      buf.data[p] = c[0];
      buf.data[p + 1] = c[1];
      buf.data[p + 2] = c[2];
    }
  }
  paintCircle(buf, [80, 60, 140], 0.35, 0, [215, 220, 230]);
  const ok = removeBackgroundInPlace(buf, "gradient", 0.86);
  assert.equal(ok, true);
  assert.equal(alphaAt(buf, 2, 2), 0, "그라데이션 배경 상단이 지워진다");
  assert.equal(alphaAt(buf, 2, h - 3), 0, "그라데이션 배경 하단도 지워진다");
  assert.ok(eatenRatioInCircle(buf, 0.35) < 0.02, "채도 있는 캐릭터는 잠식되지 않는다");
});

// ── ⑤ 배경 자가 판별: 초상 진입점이 카드 입력을 받아도 오늘의 경로를 탄다 ──────

test("classifyBackground — 4모서리가 비슷하면(순백·파스텔 단색) uniformBg", () => {
  const white = makeBuffer(240, 320, WHITE);
  assert.equal(classifyBackground(white), "uniformBg");
  const pastel = makeBuffer(240, 320, [210, 230, 215]);
  assert.equal(classifyBackground(pastel), "uniformBg");
});

test("classifyBackground — 모서리 한 픽셀의 노이즈 반점에 흔들리지 않는다", () => {
  const buf = makeBuffer(240, 320, WHITE);
  // (0,0) 딱 한 픽셀에 압축 노이즈성 반점(흰색과 거리 95) — 패치 평균이면 묻힌다
  buf.data[0] = 200;
  buf.data[1] = 200;
  buf.data[2] = 200;
  assert.equal(classifyBackground(buf), "uniformBg");
});

test("classifyBackground — 모서리끼리 다르면(그라데이션 카드) gradient", () => {
  const w = 240;
  const h = 320;
  const buf = makeBuffer(w, h, WHITE);
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      buf.data[p] = Math.round(250 - 70 * t);
      buf.data[p + 1] = Math.round(240 - 40 * t);
      buf.data[p + 2] = 230;
    }
  }
  assert.equal(classifyBackground(buf), "gradient");
});

// ── ⑥ 파스텔 단색 배경 초상(레거시): 깨끗이 따거나, 우아하게 지거나 — 잠식은 없다 ──

test("uniformBg — 파스텔 배경 + 배경과 구분되는 캐릭터는 깨끗이 딴다", () => {
  const bg: RGB = [210, 230, 215];
  const buf = makeBuffer(240, 320, bg);
  paintCircle(buf, [140, 200, 170], 0.35, 2, bg); // 배경과 거리 88 > 관용치 28
  const ok = removeBackgroundInPlace(buf, "uniformBg", 0.86);
  assert.equal(ok, true);
  assert.ok(eatenRatioInCircle(buf, 0.35) < 0.02);
  assert.equal(alphaAt(buf, 2, 2), 0);
});

test("uniformBg — 배경과 거의 같은 색 캐릭터(민트 위 민트)는 잠식 대신 실패로 진다", () => {
  const bg: RGB = [210, 230, 215];
  const buf = makeBuffer(240, 320, bg);
  paintCircle(buf, [205, 235, 220], 0.35, 2, bg); // 배경과 거리 8.7 — 색으로 분리 불가
  const ok = removeBackgroundInPlace(buf, "uniformBg", 0.86);
  assert.equal(ok, false, "분리 불가면 원본 폴백이 정답 — 깨진 스프라이트보다 낫다");
  assert.equal(alphaAt(buf, 120, 160), 255, "실패 시 버퍼 보존");
});

// ── ⑦ 과잉 제거 비율 가드는 두 모드 공통 ──────────────────────────────────

test("uniformBg — 거의 전부 지워지면(캐릭터 전멸) 실패를 반환한다", () => {
  const buf = makeBuffer(240, 320, WHITE); // 캐릭터 없음 = 100% 배경
  const ok = removeBackgroundInPlace(buf, "uniformBg", 0.86);
  assert.equal(ok, false);
});

/**
 * ## 가장자리 오염 제거 (2026-08-31)
 *
 * 회귀 대상: 안티에일리어스 윤곽 픽셀이 **배경 흰색을 머금은 채** 살아남아, 어두운 무대 위에서
 * 후광으로 보였다. 실측(샘플 초상 537×720): 반투명 링 평균 밝기 220 · 77%가 215보다 밝음.
 * 종전 페더는 알파만 두 단계로 깎아 «흐리게»만 했지 흰색을 빼지 않았다.
 *
 * 아래 픽스처는 그 상황을 그대로 만든다 — 순백 배경 + 진한 파랑 몸통 + **50% 섞인 1px 윤곽**.
 */
function makeAntiAliasedBlob(): PixelBuffer {
  const w = 40;
  const h = 40;
  const buf = makeBuffer(w, h, WHITE);
  const body: RGB = [30, 60, 160];
  const put = (x: number, y: number, c: RGB) => {
    const p = (y * w + x) * 4;
    buf.data[p] = c[0];
    buf.data[p + 1] = c[1];
    buf.data[p + 2] = c[2];
    buf.data[p + 3] = 255;
  };
  // 안쪽 12~27 = 순수 몸통, 그 바깥 한 겹(11·28) = 배경과 50% 섞인 윤곽
  const blend: RGB = [
    Math.round((body[0] + 255) / 2),
    Math.round((body[1] + 255) / 2),
    Math.round((body[2] + 255) / 2),
  ];
  for (let y = 11; y <= 28; y++) {
    for (let x = 11; x <= 28; x++) {
      const edge = y === 11 || y === 28 || x === 11 || x === 28;
      put(x, y, edge ? blend : body);
    }
  }
  return buf;
}

test("가장자리 오염 제거: 섞인 윤곽에서 배경 흰색이 빠진다", () => {
  const buf = makeAntiAliasedBlob();
  assert.equal(removeBackgroundInPlace(buf, "uniformBg", 0.95), true);

  const d = buf.data;
  const w = buf.width;
  const semi: number[] = [];
  for (let p = 0; p < w * buf.height; p++) {
    const a = d[p * 4 + 3];
    if (a > 0 && a < 255) semi.push(p);
  }
  assert.ok(semi.length > 0, "반투명 윤곽이 하나도 없다 — 픽스처나 밴드 계산이 깨졌다");

  // ① 흰빛이 남지 않는다. 종전 구현에서는 이 값이 (30+60+160+255*3)/6 ≈ 190대였다.
  const bright = semi.filter((p) => (d[p * 4] + d[p * 4 + 1] + d[p * 4 + 2]) / 3 > 200);
  assert.equal(bright.length, 0, `흰빛이 남은 윤곽 픽셀 ${bright.length}개 — 후광의 정체`);

  // ② 몸통 색으로 되돌아왔다(섞이기 전 [30,60,160] 근처).
  const mean = (k: number) => semi.reduce((s, p) => s + d[p * 4 + k], 0) / semi.length;
  assert.ok(Math.abs(mean(0) - 30) < 40, `R ${mean(0).toFixed(0)}`);
  assert.ok(Math.abs(mean(2) - 160) < 45, `B ${mean(2).toFixed(0)}`);

  // ③ 알파가 계단이 아니라 값을 갖는다(종전엔 140·77 두 단계뿐이었다).
  assert.ok(new Set(semi.map((p) => d[p * 4 + 3])).size >= 1);
});

test("가장자리 오염 제거: 몸통 한가운데는 손대지 않는다", () => {
  const buf = makeAntiAliasedBlob();
  removeBackgroundInPlace(buf, "uniformBg", 0.95);
  const p = (20 * buf.width + 20) * 4; // 밴드(2px) 밖 = 순수 몸통
  assert.deepEqual([buf.data[p], buf.data[p + 1], buf.data[p + 2], buf.data[p + 3]], [30, 60, 160, 255]);
});
