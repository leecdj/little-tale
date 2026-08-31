import { test } from "node:test";
import assert from "node:assert/strict";
import { heroRectInFrame } from "./heroRect.ts";

/**
 * 🔴 이 파일이 잠그는 계약은 하나다 — **캐릭터는 원판에 있던 자리·크기 그대로 선다.**
 * (편집장 2026-08-31: "캐릭터 길이를 늘리지 말고 그냥 캐릭터 그 자체로 두자".)
 *
 * 한때 이 컴포넌트는 «주인공 키 0.85»를 곱해 캐릭터를 키웠다. 그 순간 이 설계의 근거인
 * «같은 픽셀이라 크기가 보장된다»가 깨진다. 곱하는 값이 다시 생기면 여기가 붉는다.
 */
test("비율이 프레임과 같은 초상(3:4)이면 원판의 자리 그대로", () => {
  const box = { x: 0.22, y: 0.08, w: 0.56, h: 0.84 };
  const r = heroRectInFrame({ box, srcAspect: 0.75 }, 0.75);
  assert.ok(Math.abs(r.left - box.x) < 1e-9, `left ${r.left}`);
  assert.ok(Math.abs(r.top - box.y) < 1e-9, `top ${r.top}`);
  assert.ok(Math.abs(r.width - box.w) < 1e-9, `width ${r.width}`);
  assert.ok(Math.abs(r.height - box.h) < 1e-9, `height ${r.height}`);
});

/**
 * 옛 초상(정사각 1024²·세로로 긴 784×1360)은 순백 카드에서 `object-contain`으로 놓인다.
 * 무대판도 **같은 방식**이어야 두 화면에서 캐릭터가 안 움직인다.
 */
test("정사각 초상은 좌우에 여백이 생기고 캐릭터가 그만큼 안으로 들어온다", () => {
  const box = { x: 0.3, y: 0.1, w: 0.4, h: 0.8 };
  const r = heroRectInFrame({ box, srcAspect: 1 }, 0.75); // 원판이 프레임보다 넓다 → 폭 기준
  const drawH = 0.75 / 1;
  assert.ok(Math.abs(r.width - box.w) < 1e-9, "가로는 프레임을 꽉 채우므로 폭은 그대로");
  assert.ok(Math.abs(r.height - box.h * drawH) < 1e-9, "세로는 contain 배율만큼 줄어든다");
  assert.ok(r.top > box.y, "위아래 여백만큼 아래로 내려온다");
});

test("세로로 긴 초상(0.576)은 위아래가 꽉 차고 좌우가 좁아진다", () => {
  const box = { x: 0.2, y: 0.05, w: 0.6, h: 0.9 };
  const r = heroRectInFrame({ box, srcAspect: 0.576 }, 0.75); // 원판이 프레임보다 좁다 → 높이 기준
  const drawW = 0.576 / 0.75;
  assert.ok(Math.abs(r.height - box.h) < 1e-9, "세로는 그대로");
  assert.ok(Math.abs(r.width - box.w * drawW) < 1e-9, "가로만 줄어든다");
  assert.ok(r.left > box.x, "좌우 여백만큼 안으로 들어온다");
});

test("[불변식] 어떤 비율에서도 캐릭터는 프레임 밖으로 안 나간다", () => {
  const box = { x: 0.1, y: 0.02, w: 0.8, h: 0.96 };
  for (const srcAspect of [0.5, 0.576, 0.75, 1, 1.5]) {
    const r = heroRectInFrame({ box, srcAspect }, 0.75);
    assert.ok(r.left >= -1e-9 && r.top >= -1e-9, `${srcAspect}: 왼쪽·위가 음수`);
    assert.ok(r.left + r.width <= 1 + 1e-9, `${srcAspect}: 오른쪽이 넘친다`);
    assert.ok(r.top + r.height <= 1 + 1e-9, `${srcAspect}: 아래가 넘친다`);
  }
});
