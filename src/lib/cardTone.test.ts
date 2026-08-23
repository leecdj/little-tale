import { test } from "node:test";
import assert from "node:assert/strict";
import { cardTone } from "./cardTone.ts";

test("cardTone: 스펙 §6 테마 매핑 — adventure=sky, magic=lilac", () => {
  assert.equal(cardTone("adventure").border, "border-sky/50");
  assert.equal(cardTone("magic").border, "border-lilac/50");
});

test("cardTone: friendship·family → peach, growth·nature → mint", () => {
  assert.equal(cardTone("friendship").border, "border-peach/50");
  assert.equal(cardTone("family").border, "border-peach/50");
  assert.equal(cardTone("growth").border, "border-mint/50");
  assert.equal(cardTone("nature").border, "border-mint/50");
});

test("cardTone: 미지 테마·undefined → sky 폴백", () => {
  assert.equal(cardTone("unknown-theme").border, "border-sky/50");
  assert.equal(cardTone(undefined).border, "border-sky/50");
});

test("cardTone: band·tile 클래스도 같은 색 계열", () => {
  const t = cardTone("magic");
  assert.equal(t.band, "bg-lilac/25");
  assert.equal(t.tile, "bg-lilac/15");
});

/**
 * 🔴 **알파 규율 불변식** [추가 2026-08-23 · 미감 헌장 배치3-A6]
 *
 * 이 테스트가 없으면 `scripts/check_border_scale.mjs`에 구멍이 난다.
 * 그 게이트는 컬러 보더 **고유 종수**를 잠그는데, 이 파일만은 세는 대상에서 뺐다 —
 * 톤 넷이 **색만 다르고 알파는 전부 같은** 규율 있는 지도라, "값 4종"으로 세면
 * 올바른 체계를 벌주기 때문이다. 그 면제의 근거가 바로 "여기 정합은 테스트가 지킨다"였다.
 *
 * 그런데 종전 테스트는 **테마별 현재 값을 하드코딩 비교**할 뿐이라, 다섯 번째 톤이
 * 다른 알파로 들어와도 게이트(파일 제외)도 테스트(값 대조)도 못 잡았다(reviewer 지적).
 * 그래서 값이 아니라 **규율 자체**를 여기서 단언한다.
 */
test("cardTone: 알파 규율 — 모든 톤이 border/50 · band/25 · tile/15 · wash/40", () => {
  const themes = ["adventure", "magic", "friendship", "family", "growth", "nature", "알 수 없는 테마"];
  for (const theme of themes) {
    const t = cardTone(theme);
    assert.match(t.border, /^border-[a-z]+\/50$/, `${theme}: border는 /50`);
    // 색 이름을 보더에서 뽑아, 나머지 셋이 **같은 색**에 **정해진 알파**인지 본다.
    const hue = t.border.slice("border-".length, -"/50".length);
    assert.equal(t.band, `bg-${hue}/25`, `${theme}: band`);
    assert.equal(t.tile, `bg-${hue}/15`, `${theme}: tile`);
    assert.equal(t.wash, `from-${hue}/40`, `${theme}: wash`);
  }
});
