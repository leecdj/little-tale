import { test } from "node:test";
import assert from "node:assert/strict";
import { heroRectInSafeArea } from "./heroSafeArea.ts";

/**
 * 「토끼처럼 긴 캐릭터도 안 짤리도록」 — 편집장 2026-10-02.
 *
 * 🔴 이 파일이 지키는 것은 **잘림이 구조적으로 불가능하다**는 것 하나다.
 *    눈으로 「안 잘리네」를 확인하는 것은 그 그림 한 장에 대한 말일 뿐이다 —
 *    실제 주인공은 아이가 만들기 때문에 **어떤 모양이 올지 모른다.**
 */

/** 2026-10-02 실측 — 서 있는 토끼 6장 중 **가장 큰 것**(세로 85%, 가로 44%). */
const 긴토끼 = { left: 0.28, top: 0.073, width: 0.44, height: 0.85 };
/** 같은 실측의 평균적인 것 — 안전칸에 그냥 들어간다. */
const 보통 = { left: 0.35, top: 0.09, width: 0.3, height: 0.8 };

const 안쪽 = (r: { left: number; top: number; width: number; height: number }, inset: number) =>
  r.left >= inset - 1e-9 &&
  r.top >= inset - 1e-9 &&
  r.left + r.width <= 1 - inset + 1e-9 &&
  r.top + r.height <= 1 - inset + 1e-9;

test("🔴 긴 토끼가 안전칸을 **절대** 안 넘는다 — 여백을 1%씩 올려 가며 전부", () => {
  for (let pct = 1; pct <= 20; pct++) {
    const inset = pct / 100;
    const out = heroRectInSafeArea(긴토끼, { inset });
    assert.ok(
      안쪽(out, inset),
      `여백 ${pct}% 에서 넘쳤다: top=${out.top.toFixed(3)} bottom=${(out.top + out.height).toFixed(3)}`,
    );
  }
});

test("🔴 **어떤 모양이 와도** 안 넘는다 — 아이가 만드는 캐릭터는 예측 불가다", () => {
  for (const w of [0.1, 0.4, 0.8, 1]) {
    for (const h of [0.2, 0.6, 0.95, 1]) {
      const out = heroRectInSafeArea({ left: 0, top: 0, width: w, height: h }, { inset: 0.08 });
      assert.ok(안쪽(out, 0.08), `w=${w} h=${h} 에서 넘쳤다`);
    }
  }
});

test("🔴 안전칸에 **이미 들어가는** 캐릭터는 크기가 안 바뀐다 — 늘리지 않는다(2026-08-31 결정)", () => {
  const out = heroRectInSafeArea(보통, { inset: 0.05 });
  assert.equal(out.width, 보통.width, "폭이 바뀌었다");
  assert.equal(out.height, 보통.height, "높이가 바뀌었다");
});

test("줄일 때는 가로세로 **같은 비율**로 줄인다 — 캐릭터가 홀쭉해지거나 뚱뚱해지면 안 된다", () => {
  const out = heroRectInSafeArea(긴토끼, { inset: 0.12 });
  const before = 긴토끼.width / 긴토끼.height;
  const after = out.width / out.height;
  assert.ok(Math.abs(before - after) < 1e-9, `종횡비가 ${before} → ${after} 로 바뀌었다`);
});

test("🔴 **바닥을 맞춘다** — 가운데 두면 서 있는 그림의 발이 뜬다", () => {
  const out = heroRectInSafeArea(긴토끼, { inset: 0.12 });
  assert.ok(Math.abs(out.top + out.height - (1 - 0.12)) < 1e-9, "발이 안전칸 바닥에 안 닿는다");
});

test("아래만 더 비울 수 있다 — 띠·캡션이 들어가는 액자용", () => {
  const out = heroRectInSafeArea(긴토끼, { inset: 0.06, bottomInset: 0.22 });
  assert.ok(out.top >= 0.06 - 1e-9, "위를 넘쳤다");
  assert.ok(out.top + out.height <= 1 - 0.22 + 1e-9, "띠 자리를 침범했다");
});

test("이상한 값에 갇히지 않는다 — 음수·과대 여백", () => {
  for (const inset of [-1, 0, 0.9, 5]) {
    const out = heroRectInSafeArea(긴토끼, { inset });
    assert.ok(Number.isFinite(out.left) && Number.isFinite(out.top), `inset=${inset} 에서 NaN`);
    assert.ok(out.width > 0 && out.height > 0, `inset=${inset} 에서 크기가 0 이하`);
  }
});
