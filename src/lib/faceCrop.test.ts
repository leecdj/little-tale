import { test } from "node:test";
import assert from "node:assert/strict";
import { faceSquare, transformFor, scanPortrait, HEAD_BAND_RATIO } from "./faceCrop.ts";

/** 흰 배경 위에 사각 블롭 하나를 그린 RGBA 버퍼 — 캔버스 없이 스캔을 시험한다. */
function synth(w: number, h: number, blob: { x: number; y: number; w: number; h: number }) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    d[i * 4] = 255;
    d[i * 4 + 1] = 255;
    d[i * 4 + 2] = 255;
    d[i * 4 + 3] = 255;
  }
  for (let y = blob.y; y < blob.y + blob.h; y++) {
    for (let x = blob.x; x < blob.x + blob.w; x++) {
      const i = (y * w + x) * 4;
      d[i] = 20;
      d[i + 1] = 40;
      d[i + 2] = 60;
    }
  }
  return d;
}

test("scanPortrait: 흰 여백을 걷어내고 캐릭터가 실제로 차지한 상자를 찾는다", () => {
  const d = synth(200, 200, { x: 60, y: 40, w: 80, h: 120 });
  const r = scanPortrait(d, 200, 200);
  assert.ok(r);
  // 표본 간격이 2px이라 경계가 1px 안쪽으로 잡힐 수 있다 — 상자의 «의미»만 잠근다.
  assert.ok(Math.abs(r.content.x - 60) <= 2, `x=${r.content.x}`);
  assert.ok(Math.abs(r.content.y - 40) <= 2, `y=${r.content.y}`);
  assert.ok(Math.abs(r.content.w - 80) <= 4, `w=${r.content.w}`);
  assert.ok(Math.abs(r.content.h - 120) <= 4, `h=${r.content.h}`);
});

test("scanPortrait: 온통 흰 이미지는 null — 호출부가 고정 줌으로 떨어진다", () => {
  assert.equal(scanPortrait(synth(50, 50, { x: 0, y: 0, w: 0, h: 0 }), 50, 50), null);
});

test("faceSquare: 머리 띠 높이와 띠 폭 중 큰 쪽이 한 변이 된다", () => {
  // 세로로 긴 전신 — 띠 높이(0.52×800=416)가 띠 폭(200)보다 크다
  const tall = faceSquare({ x: 400, y: 100, w: 200, h: 800 }, { left: 400, right: 599 }, 1024, 1024);
  assert.equal(tall.w, Math.round(800 * HEAD_BAND_RATIO));
  // 옆으로 퍼진 띠(고양이 수염) — 띠 폭이 이긴다
  const wide = faceSquare({ x: 200, y: 100, w: 600, h: 700 }, { left: 200, right: 799 }, 1024, 1024);
  assert.equal(wide.w, 600);
});

test("faceSquare: 정사각형은 머리 띠의 가로 중심에 온다 — 몸 전체 중심이 아니라", () => {
  // 팔을 한쪽으로 뻗어 콘텐츠 중심(500)과 머리 중심(400)이 어긋난 경우
  const f = faceSquare({ x: 200, y: 0, w: 600, h: 600 }, { left: 340, right: 460 }, 1024, 1024);
  assert.equal(f.x + f.w / 2, 400, "머리 중심에 맞춰야 얼굴이 원 가운데 온다");
});

test("faceSquare: 이미지 밖으로 나가지 않는다", () => {
  const f = faceSquare({ x: 0, y: 0, w: 1024, h: 1024 }, { left: 0, right: 1023 }, 1024, 1024);
  assert.ok(f.x >= 0 && f.y >= 0, `x=${f.x} y=${f.y}`);
  assert.ok(f.x + f.w <= 1024 && f.y + f.h <= 1024, `w=${f.w}`);
});

test("transformFor: 이미지 한가운데 얼굴이면 이동 없이 배율만 선다", () => {
  const t = transformFor({ x: 262, y: 262, w: 500, h: 500 }, 1024, 1024);
  // ⚠️ assert.equal은 Object.is라 -0 !== 0으로 걸린다. 여기서 잠글 것은 부호가 아니라 «움직이지 않는다»이다.
  assert.ok(Math.abs(t.tx) < 1e-9, `tx=${t.tx}`);
  assert.ok(Math.abs(t.ty) < 1e-9, `ty=${t.ty}`);
  assert.ok(Math.abs(t.scale - 1024 / 500) < 1e-9);
});

test("transformFor: 얼굴이 위에 있으면 아래로 밀어 가운데로 데려온다", () => {
  const t = transformFor({ x: 262, y: 0, w: 500, h: 500 }, 1024, 1024);
  assert.ok(t.ty > 0, `위쪽 얼굴은 +ty로 내려와야 한다 (ty=${t.ty})`);
});

/**
 * 🔴 **눈으로 승인한 값을 고정한다.**
 *
 * 아래 다섯은 프로덕션 `character-portraits` 버킷에서 받은 실제 초상(사람 아이·거북·별·고양이·
 * 리본 소녀)을 스캔한 값이다. 이 입력으로 나온 크롭을 원형으로 렌더해 편집장 기준
 * («캐릭터 크기가 달라도 얼굴만 잡힌다»)을 만족하는지 **직접 보고** 통과시켰다(2026-08-30).
 *
 * 상수(`HEAD_BAND_RATIO` 등)를 건드리면 여기가 깨진다. 그때 숫자만 고쳐 맞추지 말 것 —
 * 같은 방식으로 **다시 렌더해서 보고** 나서 고쳐야 한다. 이 테스트가 지키는 건 픽셀이 아니라
 * "얼굴이 원 안에 들어온다"는 판정이다.
 */
const REAL = [
  { name: "사람 아이(안경)", W: 1024, H: 1024, content: { x: 308, y: 90, w: 405, h: 845 }, band: { left: 308, right: 712 }, face: { x: 291, y: 68, w: 439 } },
  { name: "거북", W: 1024, H: 1024, content: { x: 242, y: 70, w: 537, h: 885 }, band: { left: 242, right: 778 }, face: { x: 242, y: 43, w: 537 } },
  { name: "별", W: 1024, H: 1024, content: { x: 178, y: 144, w: 669, h: 743 }, band: { left: 178, right: 846 }, face: { x: 178, y: 111, w: 667 } },
  { name: "고양이(수염)", W: 1024, H: 1024, content: { x: 244, y: 86, w: 535, h: 878 }, band: { left: 244, right: 778 }, face: { x: 244, y: 59, w: 535 } },
  { name: "리본 소녀", W: 1024, H: 1024, content: { x: 302, y: 99, w: 417, h: 850 }, band: { left: 302, right: 718 }, face: { x: 290, y: 78, w: 441 } },
];

test("[실측 고정] 프로덕션 초상 5종이 눈으로 승인한 크롭을 그대로 낸다", () => {
  for (const r of REAL) {
    const f = faceSquare(r.content, r.band, r.W, r.H);
    assert.ok(Math.abs(f.w - r.face.w) <= 2, `${r.name}: 한 변 ${f.w} ≠ ${r.face.w}`);
    assert.ok(Math.abs(f.x - r.face.x) <= 2, `${r.name}: x ${f.x} ≠ ${r.face.x}`);
    assert.ok(Math.abs(f.y - r.face.y) <= 2, `${r.name}: y ${f.y} ≠ ${r.face.y}`);
  }
});

test("[실측 고정] 다섯 종 모두 얼굴이 원을 채운다 — 배율이 1.4~2.6 사이", () => {
  for (const r of REAL) {
    const t = transformFor(faceSquare(r.content, r.band, r.W, r.H), r.W, r.H);
    // 1보다 작으면 얼굴이 원보다 작아 여백이 생기고, 3을 넘으면 화질이 무너진다.
    assert.ok(t.scale > 1.4 && t.scale < 2.6, `${r.name}: scale=${t.scale.toFixed(2)}`);
  }
});
