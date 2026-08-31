import test from "node:test";
import assert from "node:assert/strict";
import {
  GAME_OFFER_LINES, GAME_OFFER_FALLBACK,
  GAME_OFFER_LINES_EN, GAME_OFFER_FALLBACK_EN,
  gameOfferTextFor,
} from "./gameOfferCopy.ts";
import { GAME_SLOTS } from "./gameSlots.ts";
import { renderAuthoredTurn } from "../../supabase/functions/_shared/prompts/companionTemplates.ts";

/**
 * 한마디 **직전**에 아이가 들은 것 — ②위기·③질문 버블과 방금 고른 카드 2장.
 *
 * ⚠️ Q5를 `state:{}`로 바로 렌더하면 **실제로는 일어날 수 없는 조합**을 검사하게 된다.
 *   이 리포엔 정확히 그 전례가 있다(`scripts/render_chat_paths.ts` 헤더 — 손조합으로 검증했다가
 *   "책이 깨졌다"는 틀린 결론, PR #295 자체 정정). 그래서 여기서도 Q1부터 직전 선택을 state로
 *   넘기며 걸어온다. 분기는 목표 카드에서 갈리므로 **A만·B만 고르는 두 경로**가 두 갈래를 덮는다.
 */
function turnsBefore(key: string) {
  const [theme, seedStr] = key.split(".");
  const seed = Number(seedStr);
  const at = GAME_SLOTS[key].afterQuestion;
  return ([0, 1] as const).map((branch) => {
    const state: { goalId?: string; helperId?: string; lastChoice?: string; lastOptionId?: string } = {};
    let turn!: { say: string[]; questionBubble: string; choices: Array<{ id: string; display: string }> };
    for (let q = 1; q <= at; q++) {
      turn = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state }) as typeof turn;
      const picked = turn.choices[branch] ?? turn.choices[0];
      state.lastOptionId = picked.id;
      state.lastChoice = picked.display;
      if (/\.goal\./.test(picked.id)) state.goalId = picked.id;
      if (/\.helper\./.test(picked.id)) state.helperId = picked.id;
    }
    return {
      crisis: turn.say[turn.say.length - 1],
      question: turn.questionBubble,
      cards: turn.choices.map((c) => c.display),
    };
  });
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
    const w = line.split(/\s+/);
    for (const { crisis, question } of turnsBefore(key)) {
      for (let i = 0; i + 2 < w.length; i++) {
        const gram = w.slice(i, i + 3).join(" ");
        assert.ok(!crisis.includes(gram), `${key}: 위기 버블을 되풀이한다 — "${gram}"`);
        assert.ok(!question.includes(gram), `${key}: 질문 버블을 되풀이한다 — "${gram}"`);
      }
    }
  }
});

test("[한마디] 아이가 방금 말한 카드 문구를 되풀이하지 않는다 — 아이 말풍선이 바로 위에 있다", () => {
  for (const [key, line] of Object.entries(GAME_OFFER_LINES)) {
    for (const display of turnsBefore(key).flatMap((t) => t.cards)) {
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

/* ────────────────────────── 영어 (영어 챗 P5 · T23) ────────────────────────── */

test("[한마디·EN] 한국어 표와 키가 같다 — 한쪽만 늘리면 그 슬롯이 폴백으로 떨어진다", () => {
  assert.deepEqual(
    Object.keys(GAME_OFFER_LINES_EN).sort(),
    Object.keys(GAME_OFFER_LINES).sort(),
    "두 언어의 슬롯 키가 갈렸다 — 영어에 없는 슬롯은 조용히 폴백 한 줄이 된다",
  );
});

test("[한마디·EN] 55자 상한 — 자를 옮긴 게 아니라 같은 소리 길이를 영어에서 다시 쟀다", () => {
  // 한국어 30자(≈12음절)와 같은 호흡. 넘기면 낭독이 길어져 [게임하기]가 그만큼 늦게 뜬다(ADR-0042 §9).
  for (const [key, line] of Object.entries(GAME_OFFER_LINES_EN)) {
    assert.ok(/[?!]$/.test(line), `${key}: 물음표/느낌표로 끝나야 한다`);
    assert.ok(line.length <= 55, `${key}: 55자 안 (지금 ${line.length}자)`);
  }
  assert.ok(/[?!]$/.test(GAME_OFFER_FALLBACK_EN) && GAME_OFFER_FALLBACK_EN.length <= 55);
});

test("[한마디·EN] 한글이 없다 — 영어를 고른 아이 화면에 한국어가 섞이면 안 된다", () => {
  for (const [key, line] of Object.entries(GAME_OFFER_LINES_EN)) {
    assert.ok(!/[가-힣]/.test(line), `${key}: 한글이 남았다 — "${line}"`);
  }
  assert.ok(!/[가-힣]/.test(GAME_OFFER_FALLBACK_EN));
});

test("[한마디·EN] '게임'은 버튼의 말이다 — 영어에서도 game/play a game을 부르지 않는다", () => {
  for (const [key, line] of Object.entries(GAME_OFFER_LINES_EN)) {
    assert.ok(!/\bgames?\b/i.test(line), `${key}: companion 버블에 game이 들어갔다`);
  }
});

test("[한마디·EN] 언어로 갈린다 — 모르는 언어·ko는 전부 한국어로 떨어진다", () => {
  assert.equal(gameOfferTextFor("adventure", 3, "en"), GAME_OFFER_LINES_EN["adventure.3"]);
  assert.equal(gameOfferTextFor("adventure", 3, "ko"), GAME_OFFER_LINES["adventure.3"]);
  assert.equal(gameOfferTextFor("adventure", 3), GAME_OFFER_LINES["adventure.3"]);
  assert.equal(gameOfferTextFor("adventure", 3, "ja"), GAME_OFFER_LINES["adventure.3"]);
  // 슬롯을 못 찾아도 언어는 지킨다 — 영어 화면에 한국어 폴백이 뜨면 그게 더 눈에 띈다.
  assert.equal(gameOfferTextFor("no-such-theme", 0, "en"), GAME_OFFER_FALLBACK_EN);
  assert.equal(gameOfferTextFor(undefined, undefined, "en"), GAME_OFFER_FALLBACK_EN);
});
