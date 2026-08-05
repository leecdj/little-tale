import { test } from "node:test";
import assert from "node:assert/strict";
import { helperPhraseFromAnswer, buildPreviewOfferText } from "./previewOfferCopy.ts";
import { PALETTES_V2 } from "../../supabase/functions/_shared/prompts/companionPalette.ts";

test("추출: 팔레트 저작 규칙의 두 형태(가기/하기·랑/이랑)를 다 잡는다", () => {
  assert.equal(helperPhraseFromAnswer("씩씩한 강아지랑 함께 가기"), "씩씩한 강아지");
  assert.equal(helperPhraseFromAnswer("다정한 선생님이랑 함께 하기"), "다정한 선생님");
  assert.equal(helperPhraseFromAnswer("반짝이는 아기 유니콘이랑 함께 가기"), "반짝이는 아기 유니콘");
});

test("비해당 답변은 null → 제네릭 카피 폴백 (폴백 카드·구형 세션 안전망)", () => {
  assert.equal(helperPhraseFromAnswer("커다란 모래성을 함께 쌓기"), null, "랑 없는 문형");
  assert.equal(helperPhraseFromAnswer("그냥 혼자 갈래"), null);
  assert.equal(helperPhraseFromAnswer(""), null);
  assert.equal(helperPhraseFromAnswer(undefined), null);
  assert.equal(
    buildPreviewOfferText(undefined),
    "지금까지 만든 이야기를 그림 한 장에 그렸어. 편지로 보낼게!",
  );
});

test("개인화 카피: 받침 유무에 따라 랑/이랑", () => {
  assert.equal(
    buildPreviewOfferText("씩씩한 강아지랑 함께 가기"),
    "씩씩한 강아지랑 함께 떠나기 전에, 지금까지 만든 이야기를 그림 한 장에 그렸어. 편지로 보낼게!",
  );
  assert.equal(
    buildPreviewOfferText("다정한 선생님이랑 함께 하기"),
    "다정한 선생님이랑 함께 떠나기 전에, 지금까지 만든 이야기를 그림 한 장에 그렸어. 편지로 보낼게!",
  );
});

test("[1-C 2026-08-05] 오퍼 문구는 물음이 아니라 도착 예고다", () => {
  // 선택 버튼이 사라져 "…볼까?"에 답할 곳이 없다. 물음표로 끝나면 아이는 답할 것을 찾다가
  // 편지가 혼자 열리는 걸 본다(대답 없는 질문 = 죽은 턴).
  for (const answer of [undefined, "씩씩한 강아지랑 함께 가기"]) {
    const text = buildPreviewOfferText(answer);
    assert.ok(!text.includes("?"), `물음표가 남아 있다: ${text}`);
    assert.ok(/!$/.test(text), `도착 예고의 끝맺음이 아니다: ${text}`);
  }
});

test("정적 소스 가드: 전 테마 helpers[].value가 전부 추출 가능하다 — 저작 규칙 드리프트 검출", () => {
  // 팔레트 저작이 "(이)랑 함께 가기/하기" 문형을 벗어나면 개인화가 조용히 제네릭으로
  // 떨어진다(기능 파손은 아님). 이 가드는 그 드리프트를 CI에서 소리 나게 만든다 —
  // 문형을 바꾸려면 helperPhraseFromAnswer도 같이 바꿔라.
  let checked = 0;
  for (const [theme, palette] of Object.entries(PALETTES_V2)) {
    for (const h of palette.helpers) {
      const phrase = helperPhraseFromAnswer(h.value);
      assert.ok(phrase, `${theme} ${h.id}: value "${h.value}"에서 조력자 구를 못 뽑았다`);
      assert.ok(h.value.startsWith(phrase!), `${theme} ${h.id}: 추출 구가 value 접두가 아니다`);
    }
    checked += palette.helpers.length;
  }
  assert.ok(checked >= 24, `전 테마 조력자 전수(≥24)가 아니라 ${checked}개만 검사됐다`);
});
