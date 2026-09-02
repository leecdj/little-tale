import { test } from "node:test";
import assert from "node:assert/strict";
import {
  faceSquare, transformFor, scanPortrait, HEAD_BAND_RATIO, FACE_PAD_RATIO,
  faceTransformFromBox, sanitizeFaceBox, FACE_BOX_PAD,
} from "./faceCrop.ts";

/** 정사각 크롭을 원에 넣었을 때, 한 점이 원 안인가 */
function insideCircle(f: { x: number; y: number; w: number }, px: number, py: number): boolean {
  const cx = f.x + f.w / 2;
  const cy = f.y + f.w / 2;
  return Math.hypot(px - cx, py - cy) <= f.w / 2;
}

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

test("faceSquare: 머리 띠 높이와 띠 폭 중 큰 쪽이 한 변이 된다 (여백 배수 적용 후)", () => {
  // 세로로 긴 전신 — 띠 높이(0.52×800=416)가 띠 폭(200)보다 크다
  const tall = faceSquare({ x: 400, y: 100, w: 200, h: 800 }, { left: 400, right: 599 }, 1024, 1024);
  assert.equal(tall.w, Math.round(Math.round(800 * HEAD_BAND_RATIO) * FACE_PAD_RATIO));
  // 옆으로 퍼진 띠(고양이 수염) — 띠 폭이 이긴다
  const wide = faceSquare({ x: 200, y: 100, w: 600, h: 700 }, { left: 200, right: 799 }, 1024, 1024);
  assert.equal(wide.w, Math.round(600 * FACE_PAD_RATIO));
  // 이 테스트가 잠그는 것은 «둘 중 큰 쪽이 이긴다»이고, 배수는 그 뒤에 곱해진다.
  assert.ok(tall.w > 200 * FACE_PAD_RATIO, "세로가 이겨야 한다");
});

test("faceSquare: 정사각형은 머리 띠의 가로 중심에 온다 — 몸 전체 중심이 아니라", () => {
  // 팔을 한쪽으로 뻗어 콘텐츠 중심(500)과 머리 중심(400)이 어긋난 경우
  const f = faceSquare({ x: 200, y: 0, w: 600, h: 600 }, { left: 340, right: 460 }, 1024, 1024);
  // 한 변이 홀수일 수 있어(정수 반올림) 중심은 ±1px까지 허용한다 — 잠그는 것은 «몸이 아니라 머리».
  assert.ok(Math.abs(f.x + f.w / 2 - 400) <= 1, `머리 중심에 맞춰야 얼굴이 원 가운데 온다 (${f.x + f.w / 2})`);
  assert.ok(Math.abs(f.x + f.w / 2 - 500) > 50, "몸 전체 중심(500)에 붙으면 안 된다");
});

/**
 * 🔴 [2026-09-02] 이 테스트는 **뒤집힌 계약**이다. 종전 이름은 "이미지 밖으로 나가지 않는다"였다.
 *
 * clamp가 있던 동안 무슨 일이 있었나: 초상은 생성 규약상 «머리가 프레임 위쪽»에 그려지므로
 * 머리 위에 줄 흰 픽셀이 이미지 안에 없는 경우가 많고, 그때 clamp가 위에서 계산한 여유 요구를
 * **조용히 버렸다.** 실측(라이브 버킷 16장) 8장이 그랬고 최대 12.3pt가 사라졌다 —
 * 그 자리에서 원의 호가 정수리를 가로로 잘랐다(편집장 "상단이 horizontal하게 잘린다").
 */
test("faceSquare: 위 여유가 모자라면 이미지 밖으로 나간다 — 배경이 순백이라 여백이 곧 배경", () => {
  // 머리가 위쪽에 붙은 초상(content.y=34) — 요구한 여유(508×0.13≈66px)를 줄 자리가 없다
  const f = faceSquare({ x: 300, y: 34, w: 420, h: 850 }, { left: 300, right: 719 }, 1024, 1024);
  assert.ok(f.y < 0, `clamp가 남아 있으면 여유가 사라진다 (y=${f.y})`);
  const headroom = (34 - f.y) / f.w;
  assert.ok(Math.abs(headroom - 0.13) < 0.005, `요구한 여유가 그대로 지켜져야 한다 (${headroom})`);
  // 무한히 나가지는 않는다 — headroom ≤ 0.5이므로 스스로 묶인다
  assert.ok(f.y > 34 - f.w / 2, `너무 멀리 나갔다 (y=${f.y})`);
});

/**
 * 🔴 [2026-09-02 편집장] "오른쪽 프로필 사진이 왼쪽으로 쏠린다".
 *
 * 픽스처는 라이브 버킷의 실제 초상(여우·초록 망토, 896×1200)을 스캔한 값이다.
 * 꼬리가 «머리 띠»(콘텐츠 위 52%) 안에 있어 띠 중심이 얼굴에서 74px 오른쪽으로 끌려갔고,
 * 그만큼 얼굴이 원 안에서 왼쪽으로 밀렸다(`tx −8.0%`).
 */
test("[회귀] 꼬리가 머리 띠에 걸려도 크롭 중심은 얼굴에 남는다 (여우 실측)", () => {
  const f = faceSquare(
    { x: 180, y: 106, w: 617, h: 979 },
    { left: 244, right: 796 },  // 띠 — 꼬리 포함
    896, 1200,
    { left: 250, right: 642 },  // 정수리 — 꼬리가 닿지 않는다
  );
  const cx = f.x + f.w / 2;
  assert.ok(Math.abs(cx - 446) <= 1, `정수리 중심(446)에 와야 한다 (${cx})`);
  assert.ok(Math.abs(cx - 520) > 50, `띠 중심(520)에 붙으면 얼굴이 왼쪽으로 쏠린다 (${cx})`);
});

/**
 * 정수리가 띠만큼 넓다 = «맨 위도 실루엣 전체만큼 넓다»(팔을 든 자세 등) = 정수리가 새 정보를
 * 못 준다. 그때는 종전 동작으로 남아야 **이 변경이 현행보다 나빠지는 경우가 없다.**
 * 픽스처는 실제 토끼 초상(784×1360) — 귀가 벌어져 정수리 폭 = 띠 폭이다.
 */
test("[무해] 정수리가 띠만큼 넓으면 종전대로 띠 중심을 쓴다", () => {
  const content = { x: 184, y: 210, w: 429, h: 923 };
  const band = { left: 184, right: 612 };
  const withCrown = faceSquare(content, band, 784, 1360, { left: 184, right: 612 });
  const without = faceSquare(content, band, 784, 1360);
  assert.equal(withCrown.x, without.x, "폭이 같으면 가로 중심은 종전과 같아야 한다");
  // y는 다르다 — 넓은 정수리가 «더 깊은 여유»를 요구하는 것은 별개 기능(2026-08-31)이고 그대로 산다.
  // 크롭 윗변이 더 위로 올라간다(y가 작아진다) = 머리가 원 안쪽으로 더 내려 앉는다.
  assert.ok(withCrown.y < without.y, `넓은 정수리는 여유를 더 요구한다 (${withCrown.y} vs ${without.y})`);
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
 *
 * 🔴 [2026-08-31 갱신] `face` 기대값이 바뀌었다 — `HEADROOM_RATIO` 0.05→0.13,
 * `FACE_PAD_RATIO` 신설(1.15). 편집장이 실화면에서 «위가 크롭되어 있다»를 지적했고, 원인은
 * 정사각 크롭을 **원**에 넣는 데 있었다(사유 = `faceCrop.ts` 머리 주석).
 * 규율대로 숫자만 맞추지 않았다: 프로덕션 초상 **6종을 새로 받아**(세로형 784×1360 4종 +
 * 정사각 1024 2종) 네 조합을 원형 88px로 렌더해 비교하고 채택안을 골랐다
 * (`ab-shots.local/12·13-facecrop-calibration*.png`).
 * ⚠️ 다만 아래 다섯 줄의 `face` 값 자체는 그 6종이 아니라 **옛 다섯 표본에 새 상수를 적용한
 *    계산값**이다 — 두 정사각 표본이 같은 부류를 대신 보증한다는 뜻이지, 이 다섯을 다시
 *    렌더해 본 것은 아니다.
 */
const REAL = [
  { name: "사람 아이(안경)", W: 1024, H: 1024, content: { x: 308, y: 90, w: 405, h: 845 }, band: { left: 308, right: 712 }, face: { x: 258, y: 24, w: 505 } },
  // 🔴 y가 0 → −10 (2026-09-02). clamp를 없앤 결과다 — 이 초상은 머리 위 여유(618×0.13≈80px)를
  //    줄 흰 픽셀이 70px밖에 없어, 종전엔 요구한 여유의 1/8만 받고 정수리가 호에 잘렸다.
  { name: "거북", W: 1024, H: 1024, content: { x: 242, y: 70, w: 537, h: 885 }, band: { left: 242, right: 778 }, face: { x: 201, y: -10, w: 618 } },
  { name: "별", W: 1024, H: 1024, content: { x: 178, y: 144, w: 669, h: 743 }, band: { left: 178, right: 846 }, face: { x: 128, y: 44, w: 769 } },
  { name: "고양이(수염)", W: 1024, H: 1024, content: { x: 244, y: 86, w: 535, h: 878 }, band: { left: 244, right: 778 }, face: { x: 204, y: 6, w: 615 } },
  { name: "리본 소녀", W: 1024, H: 1024, content: { x: 302, y: 99, w: 417, h: 850 }, band: { left: 302, right: 718 }, face: { x: 256, y: 33, w: 508 } },
];

test("[실측 고정] 프로덕션 초상 5종이 눈으로 승인한 크롭을 그대로 낸다", () => {
  for (const r of REAL) {
    const f = faceSquare(r.content, r.band, r.W, r.H);
    assert.ok(Math.abs(f.w - r.face.w) <= 2, `${r.name}: 한 변 ${f.w} ≠ ${r.face.w}`);
    assert.ok(Math.abs(f.x - r.face.x) <= 2, `${r.name}: x ${f.x} ≠ ${r.face.x}`);
    assert.ok(Math.abs(f.y - r.face.y) <= 2, `${r.name}: y ${f.y} ≠ ${r.face.y}`);
  }
});

test("[실측 고정] 다섯 종 모두 얼굴이 원을 채운다 — 배율이 1.2~2.4 사이", () => {
  for (const r of REAL) {
    const t = transformFor(faceSquare(r.content, r.band, r.W, r.H), r.W, r.H);
    // 1보다 작으면 얼굴이 원보다 작아 여백이 생기고, 3을 넘으면 화질이 무너진다.
    // 상·하한이 1.4~2.6에서 내려온 것은 `FACE_PAD_RATIO`(1.15)만큼 크롭이 넓어졌기 때문이다
    // — 실측 배율은 1.33~2.03(2026-08-31). 여유를 더 주면 여기부터 다시 재고 고칠 것.
    assert.ok(t.scale > 1.2 && t.scale < 2.4, `${r.name}: scale=${t.scale.toFixed(2)}`);
  }
});

/**
 * 🔴 **세로가 긴 초상**(2026-08-29 모델 교체 이후 실측 784×1360 = 0.576).
 *
 * 위의 실측 5종이 전부 1024×1024라 «정사각이 아니면 어떻게 되는가»를 아무도 안 물었다.
 * 그 사이 `transformFor`가 세로 환산에 `imageH`를 쓰고 있었고(올바른 값은 짧은 변),
 * 초상이 세로로 길어진 순간 얼굴이 1.73배 덜 내려와 **아바타에서 머리 위가 잘렸다.**
 *
 * 그래서 이 테스트는 계산값을 비교하지 않고 **렌더를 흉내 내서** 잠근다 — 정사각 컨테이너에
 * object-cover로 깔고 변환을 먹였을 때 «얼굴 중심이 컨테이너 한가운데에 온다»가 계약이다.
 * 공식을 어떻게 다시 쓰든 이 판정은 그대로 남는다.
 */
function faceCenterInContainer(face: { x: number; y: number; w: number; h: number }, W: number, H: number) {
  const t = transformFor(face, W, H);
  const S = 1; // 정사각 컨테이너 한 변(비율만 보므로 1로 둔다)
  const cover = S / Math.min(W, H); // object-cover 배율 — 두 축 공통
  const cx = face.x + face.w / 2;
  const cy = face.y + face.h / 2;
  // 변환 전, 컨테이너 중심 기준 얼굴 중심의 위치
  const px = (cx - W / 2) * cover;
  const py = (cy - H / 2) * cover;
  // CSS `scale(k) translate(tx%, ty%)` — translate가 먼저 적용되고 그 결과가 중심 기준으로 확대된다.
  return {
    x: t.scale * (px + (t.tx / 100) * S),
    y: t.scale * (py + (t.ty / 100) * S),
    filled: t.scale * face.w * cover, // 1이면 얼굴이 컨테이너를 정확히 채운다
  };
}

test("[회귀] 세로 긴 초상(784×1360)에서도 얼굴이 원 한가운데에 온다", () => {
  // 머리가 위쪽에 있는 전신 초상 — 세로 환산이 틀리면 y가 0에서 크게 벗어난다.
  const r = faceCenterInContainer({ x: 160, y: 60, w: 470, h: 470 }, 784, 1360);
  assert.ok(Math.abs(r.x) < 1e-9, `x=${r.x}`);
  assert.ok(Math.abs(r.y) < 1e-9, `y=${r.y} — 얼굴이 원 중심에 안 온다(세로 환산 오류)`);
  assert.ok(Math.abs(r.filled - 1) < 1e-9, `filled=${r.filled}`);
});

test("[회귀] 정사각 초상(1024×1024)도 같은 계약을 지킨다", () => {
  const r = faceCenterInContainer({ x: 291, y: 68, w: 439, h: 439 }, 1024, 1024);
  assert.ok(Math.abs(r.x) < 1e-9, `x=${r.x}`);
  assert.ok(Math.abs(r.y) < 1e-9, `y=${r.y}`);
  assert.ok(Math.abs(r.filled - 1) < 1e-9, `filled=${r.filled}`);
});

/**
 * 🔴 [2026-08-31 편집장] "circle 안에 캐릭터가 crop돼서 위에 귀가 잘렸는데".
 *
 * 원인은 «머리 위 여유»가 **고정 비율**이었다는 것이다. 원의 위쪽은 가운데만 깊고 좌우로
 * 갈수록 급히 얕아지므로, 필요한 여유는 «정수리가 얼마나 넓은가»에 따라 다르다.
 * 좁은 얼굴에 맞춘 13%는 귀·뿔·모자가 벌어진 캐릭터에서 모자란다.
 *
 * 이 테스트가 잠그는 것은 숫자가 아니라 **«정수리가 원 안에 있다»**이다.
 */
test("[회귀] 정수리가 넓어도 원 밖으로 안 나간다 (귀·뿔·모자)", () => {
  const content = { x: 200, y: 100, w: 600, h: 700 };
  const band = { left: 200, right: 799 };
  const wideCrown = { left: 262, right: 737 }; // 정수리 폭 476 — 긴 귀가 벌어진 캐릭터

  const fixed = faceSquare(content, band, 1024, 1024); // 종전(고정 13%)
  const solved = faceSquare(content, band, 1024, 1024, wideCrown); // 신규(정수리 기반)

  // 종전 규칙에서는 정수리 양 끝이 원 밖이다 = 편집장이 본 «잘린 귀»
  assert.ok(
    !insideCircle(fixed, wideCrown.left, content.y) || !insideCircle(fixed, wideCrown.right, content.y),
    "픽스처가 약하다 — 종전 규칙에서도 안 잘리면 이 테스트는 아무것도 안 잠근다",
  );
  // 신규 규칙에서는 둘 다 원 안이다
  assert.ok(insideCircle(solved, wideCrown.left, content.y), "정수리 왼쪽 끝이 원 밖");
  assert.ok(insideCircle(solved, wideCrown.right, content.y), "정수리 오른쪽 끝이 원 밖");
});

test("[무해] 정수리가 좁으면 종전과 같은 결과 — 얼굴을 괜히 줄이지 않는다", () => {
  const content = { x: 300, y: 90, w: 420, h: 850 };
  const band = { left: 300, right: 719 };
  const narrowCrown = { left: 430, right: 590 }; // 폭 161 — 사람 아이의 머리
  const fixed = faceSquare(content, band, 1024, 1024);
  const solved = faceSquare(content, band, 1024, 1024, narrowCrown);
  assert.deepEqual(solved, fixed, "좁은 정수리에서 결과가 달라지면 얼굴이 이유 없이 작아진다");
});

test("scanPortrait가 정수리 띠도 낸다 — 없으면 위 계산이 폴백으로 조용히 떨어진다", () => {
  const r = scanPortrait(synth(60, 60, { x: 20, y: 10, w: 20, h: 40 }), 60, 60);
  assert.ok(r?.crown, "crown이 없다");
  assert.ok(r!.crown.right >= r!.crown.left, "정수리 범위가 뒤집혔다");
});


/* ─── Vision 얼굴 상자 경로 ─────────────────────────────────────────────
 * 실루엣이 못 푸는 축(귀가 긴 캐릭터)을 여는 경로다. 여기서 잠그는 것은 두 가지 —
 * ① 모델 출력을 그대로 믿지 않는다 ② 상자가 오면 얼굴이 원 한가운데에 정확히 온다.
 */

test("sanitizeFaceBox: 쓸 수 있는 상자만 통과 — 나머지는 undefined로 폴백을 부른다", () => {
  assert.deepEqual(sanitizeFaceBox({ x: 0.3, y: 0.1, w: 0.4, h: 0.35 }), { x: 0.3, y: 0.1, w: 0.4, h: 0.35 });
  assert.equal(sanitizeFaceBox(undefined), undefined);
  assert.equal(sanitizeFaceBox("0.3,0.1"), undefined);
  assert.equal(sanitizeFaceBox({ x: 0.3, y: 0.1, w: 0.4 }), undefined, "h 누락");
  assert.equal(sanitizeFaceBox({ x: 0.3, y: 0.1, w: 0.02, h: 0.02 }), undefined, "점을 찍은 출력");
  assert.equal(sanitizeFaceBox({ x: 0.8, y: 0.1, w: 0.4, h: 0.3 }), undefined, "오른쪽으로 넘친다");
  assert.equal(sanitizeFaceBox({ x: -0.1, y: 0.1, w: 0.4, h: 0.3 }), undefined, "음수");
  assert.equal(sanitizeFaceBox({ x: 30, y: 10, w: 40, h: 35 }), undefined, "정규화 안 된 px 좌표");
  assert.equal(sanitizeFaceBox({ x: 0.3, y: 0.1, w: Number.NaN, h: 0.3 }), undefined, "NaN");
});

test("faceTransformFromBox: 상자가 정사각 컨테이너 한가운데에 온다 (정사각 초상)", () => {
  const t = faceTransformFromBox({ x: 0.3, y: 0.3, w: 0.4, h: 0.4 }, 1000, 1000);
  assert.ok(Math.abs(t.tx) < 1e-9, `tx=${t.tx}`);
  assert.ok(Math.abs(t.ty) < 1e-9, `ty=${t.ty}`);
  assert.ok(Math.abs(t.scale - 1000 / (400 * FACE_BOX_PAD)) < 1e-9, `scale=${t.scale}`);
});

test("[회귀] 세로 긴 초상(784×1360)에서도 상자 중심이 원 한가운데에 온다", () => {
  // 세로 환산을 imageH로 하면 여기가 어긋난다 — 2026-08-29에 실제로 밟은 사고의 상자판.
  const box = { x: 0.32, y: 0.06, w: 0.36, h: 0.24 };
  const W = 784, H = 1360;
  const t = faceTransformFromBox(box, W, H);
  const side = Math.max(box.w * W, box.h * H) * FACE_BOX_PAD;
  const face = {
    x: (box.x + box.w / 2) * W - side / 2,
    y: (box.y + box.h / 2) * H - side / 2,
    w: side, h: side,
  };
  const r = faceCenterInContainer(face, W, H);
  assert.ok(Math.abs(r.x) < 1e-9, `x=${r.x}`);
  assert.ok(Math.abs(r.y) < 1e-9, `y=${r.y}`);
  assert.ok(Math.abs(r.filled - 1) < 1e-9, `filled=${r.filled}`);
  assert.ok(t.scale > 1, "얼굴 상자는 전신보다 좁으므로 확대가 걸려야 한다");
});

test("faceTransformFromBox: 세로로 긴 상자는 긴 변이 한 변이 된다 — 턱이 잘리지 않는다", () => {
  // 얼굴은 대개 세로가 길다. 짧은 변을 쓰면 이마나 턱이 정사각 밖으로 나간다.
  const t = faceTransformFromBox({ x: 0.35, y: 0.1, w: 0.2, h: 0.4 }, 1000, 1000);
  assert.ok(Math.abs(t.scale - 1000 / (400 * FACE_BOX_PAD)) < 1e-9, `긴 변(0.4)이 한 변이어야 한다 (${t.scale})`);
});
