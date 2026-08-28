import test from "node:test";
import assert from "node:assert/strict";
import { GAME_OFFER_LINES, GAME_OFFER_FALLBACK, gameOfferTextFor } from "./gameOfferCopy.ts";
import { GAME_SLOTS } from "./gameSlots.ts";
import { renderAuthoredTurn } from "../../supabase/functions/_shared/prompts/companionTemplates.ts";

/** 한마디 **직전**에 아이가 들은 것 — ②위기·③질문 버블과 방금 고른 카드 2장. */
function turnBefore(key: string) {
  const [theme, seedStr] = key.split(".");
  const seed = Number(seedStr);
  const t = renderAuthoredTurn({
    q: GAME_SLOTS[key].afterQuestion,
    theme,
    seed,
    childName: "민준",
    heroName: "별이",
    state: {},
  }) as { say: string[]; questionBubble: string; choices: Array<{ display: string }> };
  return {
    crisis: t.say[t.say.length - 1],
    question: t.questionBubble,
    cards: t.choices.map((c) => c.display),
  };
}

test("[한마디] 슬롯과 전수 일치 — 슬롯을 늘리면서 줄을 잊을 수 없다", () => {
  assert.deepEqual(
    Object.keys(GAME_OFFER_LINES).sort(),
    Object.keys(GAME_SLOTS).sort(),
    "한마디 표와 슬롯 표의 키가 다르다 — 줄 없는 슬롯은 폴백 한 줄로 되돌아간다",
  );
});

test("[한마디] 한 버블 · 서술어 종결 — 낭독이 길어지면 버튼이 그만큼 늦게 뜬다(§9 실측 4.0s)", () => {
  for (const [key, line] of Object.entries(GAME_OFFER_LINES)) {
    assert.ok(/[?!]$/.test(line), `${key}: 물음표/느낌표로 끝나야 한다 — 명사 종결 금지`);
    assert.ok(line.length <= 30, `${key}: 버블 1개 — 30자 안 (지금 ${line.length}자)`);
  }
  assert.ok(/[?!]$/.test(GAME_OFFER_FALLBACK) && GAME_OFFER_FALLBACK.length <= 30);
});

test("[한마디] 자기 슬롯의 위기·질문을 다시 서술하지 않는다(ADR-0016 원칙 1)", () => {
  // ⚠️ 옛 게이트는 팔레트 **전 테마**의 crisis에서 뽑은 266개를 전역 금칙어로 썼다. 한 줄일 때는
  //   맞았지만 슬롯별로 나뉜 지금은 «낙엽»·«동굴»을 부르는 것 자체를 막는다 — 그건 이 설계의 목적이다.
  //   막아야 할 것은 명사 재사용이 아니라 **사건 재진술**이라, 자기 슬롯 버블과의 3어절 연속 일치로 잰다.
  for (const [key, line] of Object.entries(GAME_OFFER_LINES)) {
    const { crisis, question } = turnBefore(key);
    const w = line.split(/\s+/);
    for (let i = 0; i + 2 < w.length; i++) {
      const gram = w.slice(i, i + 3).join(" ");
      assert.ok(!crisis.includes(gram), `${key}: 위기 버블을 되풀이한다 — "${gram}"`);
      assert.ok(!question.includes(gram), `${key}: 질문 버블을 되풀이한다 — "${gram}"`);
    }
  }
});

test("[한마디] 아이가 방금 말한 카드 문구를 되풀이하지 않는다 — 아이 말풍선이 바로 위에 있다", () => {
  for (const [key, line] of Object.entries(GAME_OFFER_LINES)) {
    for (const display of turnBefore(key).cards) {
      const body = display.replace(/^\S+\s+/, "").replace(/[!?]$/, "").trim();
      if (body.length <= 3) continue;
      assert.ok(!line.includes(body), `${key}: 카드 문구를 그대로 되풀이한다 — "${body}"`);
    }
  }
});

test("[한마디] 세계 밖 단어를 쓰지 않는다 — '게임'은 버튼의 말이지 친구의 말이 아니다", () => {
  for (const [key, line] of Object.entries(GAME_OFFER_LINES)) {
    assert.ok(!line.includes("게임"), `${key}: companion 버블에 '게임'이 들어갔다`);
  }
});

test("[한마디] 슬롯이 없으면 폴백 — 호출부는 언제나 문자열을 받는다", () => {
  assert.equal(gameOfferTextFor("adventure", 3), GAME_OFFER_LINES["adventure.3"]);
  assert.equal(gameOfferTextFor(undefined, 3), GAME_OFFER_FALLBACK);
  assert.equal(gameOfferTextFor("adventure", undefined), GAME_OFFER_FALLBACK);
  assert.equal(gameOfferTextFor("no-such-theme", 0), GAME_OFFER_FALLBACK);
});
