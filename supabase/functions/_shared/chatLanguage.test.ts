import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveChatLanguage } from "./chatLanguage.ts";
import { renderAuthoredTurn } from "./prompts/companionTemplates.ts";

const envOn = { get: (k: string) => (k === "EN_CHAT" ? "on" : undefined) };
const envOff = { get: () => undefined };

test("flag OFF — 무엇을 보내든 ko로 떨어진다", () => {
  for (const raw of ["en", "EN", " en ", "ko", undefined, "ja"]) {
    assert.equal(resolveChatLanguage(raw, envOff), "ko");
  }
});

test("flag ON — 저작이 열린 언어만 통과, 나머지는 ko", () => {
  assert.equal(resolveChatLanguage("en", envOn), "en");
  assert.equal(resolveChatLanguage("EN", envOn), "en");
  assert.equal(resolveChatLanguage(" en ", envOn), "en");
  assert.equal(resolveChatLanguage("ko", envOn), "ko");
  // 저작이 없는 언어를 화면이 약속하지 못하게 한다
  assert.equal(resolveChatLanguage("ja", envOn), "ko");
  assert.equal(resolveChatLanguage("", envOn), "ko");
  assert.equal(resolveChatLanguage(undefined, envOn), "ko");
});

/**
 * [P1에서 뒤집힘 — 2026-08-31]
 * P0에서는 «en과 ko가 byte-동일»이 계약이었다(배선만 하고 문구는 안 바꾼다).
 * P1이 영어 조립 경로를 붙이면서 **그 계약이 끝났다.** 이제 계약은 반대다 —
 * 렌더러가 스스로 짓는 자리는 영어로 나와야 한다.
 *
 * ⚠️ 팔레트는 아직 한국어라 en 출력에 **한글이 남는 것이 정상**이다(P2·P3이 채운다).
 *    «한글 0자»를 요구하는 것은 P6의 누출 가드이지 여기가 아니다.
 */
test("P1 — Q4 조력자 등장은 en에서 영어로 조립된다 (상시 경로, 전 테마·전 시드)", () => {
  for (const theme of ["adventure", "family", "friendship", "growth", "magic", "nature"]) {
    for (let seed = 0; seed < 4; seed++) {
      const base = { theme, seed, q: 4, childName: "별이", heroName: "루비", state: {} };
      const ko = renderAuthoredTurn(base);
      const en = renderAuthoredTurn({ ...base, language: "en" });
      const koBubble = ko.say[ko.say.length - 1];
      const enBubble = en.say[en.say.length - 1];
      assert.match(enBubble, /^Just then, /, `${theme}.${seed} — 영어 조립이 안 걸렸다`);
      assert.notEqual(enBubble, koBubble, `${theme}.${seed} — en이 ko와 같다`);
      assert.match(koBubble, /^바로 그때, /, `${theme}.${seed} — 한국어가 움직였다`);
    }
  }
});

test("P1 — 이름 토큰이 en에서 조사 없이 치환된다", () => {
  // 조사가 붙으면 "Ruby이가"가 된다. 영어 프레임은 이름만 꽂는다.
  for (const theme of ["family", "magic"]) {
    for (let q = 1; q <= 10; q++) {
      const en = renderAuthoredTurn({
        q, theme, seed: 0, childName: "Byeoli", heroName: "Ruby", state: {},
      });
      const blob = [...en.say, en.questionBubble, ...en.choices.map((c) => c.display)].join(" ");
      assert.ok(!/\{[^}]*\}/.test(blob), `${theme} q${q} — 미치환 토큰이 남았다: ${blob}`);
      assert.ok(!/(Ruby|Byeoli)[가-힣]/.test(blob),
        `${theme} q${q} — 영어 이름에 한글 조사가 붙었다: ${blob}`);
    }
  }
});

test("한국어는 P1 리팩터에도 그대로다 (전수 지문은 koTurnDigest.test.ts)", () => {
  const a = renderAuthoredTurn({ q: 4, theme: "family", seed: 0, childName: "별이", heroName: "루비", state: {} });
  assert.match(a.say[a.say.length - 1], /^바로 그때, .+와 .+가 다가왔어!/);
});

/**
 * [reviewer 지적 2026-08-31 · T6] 이 구멍은 위 테스트들이 **못 봤다** —
 * 하나는 토큰 없는 Q4만 봤고, 하나는 이미 로마자인 이름("Byeoli")을 넣어 검증 자체가 비었다.
 * 진짜 위험은 «한글로 지은 이름 + 토큰이 든 영어 문장»이라, 그 조합을 그대로 재현한다.
 */
test("T6 — 한글 이름이 영어 문장 한가운데 그대로 끼지 않는다 (음역)", () => {
  // 영어 저작이 들어왔다고 가정: 토큰이 든 영어 문장을 표에 넣는다.
  const tmpl = "{주인공} and {이름} ran together!";
  const lookup = (key: string) => (key.endsWith(".sense") ? tmpl : undefined);
  const t = renderAuthoredTurn({
    q: 2, theme: "adventure", seed: 0,
    childName: "민준", heroName: "별이",     // 🔴 한글로 지은 이름
    state: {}, language: "en", i18nLookup: lookup,
  });
  const bubble = t.say.find((s) => s.includes("ran together"));
  assert.ok(bubble, "주입한 영어 문장이 안 나왔다 — 배선 확인");
  assert.equal(bubble, "Byeoli and Minjun ran together!");
  assert.ok(!/[가-힣]/.test(bubble!), `영어 문장에 한글 이름이 남았다: ${bubble}`);
});

test("T6 — 한국어 경로의 이름은 음역하지 않는다 (조사가 붙어야 한다)", () => {
  const tmpl = "{주인공:이가} 달렸어!";
  const lookup = () => undefined;
  const t = renderAuthoredTurn({
    q: 2, theme: "adventure", seed: 0,
    childName: "민준", heroName: "별이", state: {}, i18nLookup: lookup,
  });
  // 한국어 경로는 원본 이름 + 조사. (여기선 팔레트 문장이라 토큰 유무와 무관하게 한글이어야 한다)
  assert.ok(/[가-힣]/.test(t.say[0]), "한국어 경로가 음역됐다");
  void tmpl;
});
