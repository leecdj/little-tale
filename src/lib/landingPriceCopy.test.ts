import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PRICE_ARM, finalCtaLead, midCtaCaption,
  FINAL_CTA_LEAD_CONTROL, FINAL_CTA_LEAD_PRICE, MID_CTA_CAPTION_PRICE,
} from "./landingPriceCopy.ts";
import { DIGITAL_PRICE_LABEL } from "./checkoutProduct.ts";
import { EXPERIMENTS, LANDING_PRICE_EXPERIMENT_ID } from "./experiments.ts";

/**
 * 랜딩 가격 실험 문구(편집장 결정 1-A, 2026-09-17) 잠금.
 * 실험이 «가격 유/무»를 재려면 control엔 가격이 **없고** price엔 **있어야** 한다 — 둘 중 하나가
 * 무너지면 실험이 아무것도 재지 않는다. 가격은 `DIGITAL_PRICE_LABEL` 하나에서만 온다.
 */

test("control(=활성 실험 없음 'none' 포함)은 현행 문구 그대로 · 가격 0 · 캡션 없음", () => {
  for (const arm of ["none", "control", "", "anything"]) {
    assert.equal(finalCtaLead(arm), FINAL_CTA_LEAD_CONTROL, `arm=${arm}`);
    assert.equal(finalCtaLead(arm), "무료로 시작해보세요.", "현행 최종 CTA 첫 줄과 글자까지 같아야 한다");
    assert.ok(!finalCtaLead(arm).includes("₩"), `control에 가격이 섰다(arm=${arm})`);
    assert.equal(midCtaCaption(arm), null, `control에 캡션이 생겼다(arm=${arm})`);
  }
});

test("price 군은 두 자리에 가격이 서고, 그 가격은 DIGITAL_PRICE_LABEL 하나에서 온다", () => {
  assert.equal(finalCtaLead(PRICE_ARM), FINAL_CTA_LEAD_PRICE);
  assert.equal(midCtaCaption(PRICE_ARM), MID_CTA_CAPTION_PRICE);
  for (const s of [FINAL_CTA_LEAD_PRICE, MID_CTA_CAPTION_PRICE]) {
    assert.ok(s.includes(DIGITAL_PRICE_LABEL), `가격 라벨이 상수에서 오지 않았다: "${s}"`);
    assert.ok(s.includes("무료"), `무료 프레임이 가격보다 먼저여야 한다(카운슬 F6): "${s}"`);
    assert.ok(s.indexOf("무료") < s.indexOf(DIGITAL_PRICE_LABEL), `«무료»가 가격 앞에 와야 한다: "${s}"`);
    // 결제 시점 접미는 결제 시트의 몫 — 랜딩 문구엔 없다
    for (const suffix of ["전체 공개", "남은 이야기", "이야기를 마치면"]) {
      assert.ok(!s.includes(suffix), `결제 시점 접미 "${suffix}"는 랜딩에 뜻이 없다: "${s}"`);
    }
  }
});

test("price 군 키가 레지스트리의 arm key와 같다 — 어긋나면 price 문구를 아무도 못 본다", () => {
  const exp = EXPERIMENTS.find((e) => e.id === LANDING_PRICE_EXPERIMENT_ID);
  assert.ok(exp);
  assert.ok(exp!.arms.some((a) => a.key === PRICE_ARM), `레지스트리에 '${PRICE_ARM}' 군이 없다`);
});
