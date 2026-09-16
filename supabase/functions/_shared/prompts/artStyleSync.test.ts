/**
 * artStyleSync.test.ts — 화풍 문자열 **두 벌**이 갈리지 않는가, 그리고 사물 샷 쪽에
 * 재질 지시가 실제로 실리는가.
 *
 * ## 왜 두 벌인가
 * 화풍 문자열은 프런트(`src/lib/bookTypes.ts` — 책 만들 때 visualAnchor에 박는 쪽)와
 * 엣지(`characterImageStyles.ts` — 초상 생성 프롬프트가 쓰는 쪽)에 **같은 내용으로** 산다.
 * 한쪽만 고치면 **초상과 본편 삽화의 화풍이 갈린다** — 그런데 초상은 참조로 첨부되므로,
 * 모델은 「글로는 크레용, 붙은 그림은 3D」라는 모순을 받고 쪽마다 동전을 던진다.
 *
 * 2026-09-16까지 이 대조를 **아무도 안 하고 있었다**(두 파일 다 손으로 맞춰 왔다).
 * 그날 화풍 문장을 통째로 다시 쓰면서 이 검사를 들였다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHARACTER_IMAGE_STYLE_VARIANT_HINTS } from "../characterImageStyles.ts";
import { CHARACTER_VISUAL_STYLE_VARIANTS } from "../../../../src/lib/bookTypes.ts";
import { buildImageCharacterBlock } from "./image.ts";

test("화풍 문자열 두 벌이 글자 하나까지 같다 — 초상과 본편이 갈리지 않는다", () => {
  assert.equal(
    CHARACTER_IMAGE_STYLE_VARIANT_HINTS.length,
    CHARACTER_VISUAL_STYLE_VARIANTS.length,
    "화풍 개수가 다르다 — 한쪽에만 슬롯을 더했다",
  );
  CHARACTER_VISUAL_STYLE_VARIANTS.forEach((front, i) => {
    assert.equal(
      CHARACTER_IMAGE_STYLE_VARIANT_HINTS[i],
      front,
      `화풍 ${i}번이 프런트와 엣지에서 다르다.\n` +
        `  프런트 src/lib/bookTypes.ts : ${JSON.stringify(front.slice(0, 120))}\n` +
        `  엣지 characterImageStyles.ts: ${JSON.stringify((CHARACTER_IMAGE_STYLE_VARIANT_HINTS[i] ?? "").slice(0, 120))}\n` +
        `초상은 참조로 첨부되므로, 두 벌이 갈리면 모델이 글과 그림 사이에서 쪽마다 동전을 던진다.`,
    );
  });
});

/**
 * 🔴 사물 샷 쪽은 이 결함의 **극단**이었다 — 프롬프트가 「인물을 그리지 마라」라고 못 박으면서
 * 재질로는 「3D cute CGI **character**」를 건넸다. 그리지 말라고 한 것의 재질을 따르라는 말이라
 * **따를 수 있는 재질 지시가 한 줄도 안 남았다.**
 *
 * 그래서 화풍 문장을 그림 전체로 돌린 것(1차)에 더해, 인물이 0명인 쪽에는 재질을 한 번 더
 * 못 박는다(2차 · D1-b). 이 검사는 그 문장이 **실제로 프롬프트에 실리는지**를 본다 —
 * 안 실리면 고친 것이 아니라 적어 둔 것에 그친다.
 */
test("인물 0명인 쪽에도 재질 지시가 실린다 — 「그리지 마라」만 남지 않는다", () => {
  const bible = {
    characterName: "루비",
    traits: ["용감한"],
    visualAnchor: {
      description: "작은 요정",
      signatureFeatures: ["분홍 꽃잎 치마"],
      artStyle: CHARACTER_VISUAL_STYLE_VARIANTS[0]!,
    },
  };

  const objectBlock = buildImageCharacterBlock(bible as never, true);

  assert.match(objectBlock, /NO CHARACTER ON THIS PAGE/, "인물 금지 문장이 사라졌다");
  assert.ok(
    objectBlock.includes(CHARACTER_VISUAL_STYLE_VARIANTS[0]!),
    "사물 샷 블록에 화풍 문자열이 안 실렸다 — 재질의 유일한 출처가 사라진다",
  );
  assert.match(
    objectBlock,
    /medium of this ENTIRE IMAGE/i,
    "인물 0명인 쪽 전용 재질 문장이 없다 — 「인물을 그리지 마라」만 남으면 모델이 기본값(2D 페인팅)으로 미끄러진다",
  );
  assert.match(
    objectBlock,
    /do NOT switch to flat 2D painting/i,
    "실측된 이탈 방향(2D 페인팅)을 이름으로 막는 줄이 없다",
  );
});

test("인물이 있는 쪽은 그 문장을 안 받는다 — 인물 없는 쪽 전용이다", () => {
  const bible = {
    characterName: "루비",
    traits: ["용감한"],
    visualAnchor: {
      description: "작은 요정",
      signatureFeatures: ["분홍 꽃잎 치마"],
      artStyle: CHARACTER_VISUAL_STYLE_VARIANTS[0]!,
    },
  };
  const normalBlock = buildImageCharacterBlock(bible as never, false);
  assert.doesNotMatch(normalBlock, /medium of this ENTIRE IMAGE/i);
  assert.ok(
    normalBlock.includes(CHARACTER_VISUAL_STYLE_VARIANTS[0]!),
    "인물 있는 쪽에도 화풍 문자열은 실려야 한다",
  );
});
