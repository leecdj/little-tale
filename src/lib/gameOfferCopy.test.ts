import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAME_OFFER_TEXT } from "./gameOfferCopy.ts";

test("[ADR-0042] 한마디는 한 문장이고 서술어로 끝난다(P1/P9)", () => {
  assert.ok(/[?!]$/.test(GAME_OFFER_TEXT), "물음표/느낌표로 끝나야 한다 — 명사 종결 금지");
  assert.ok(GAME_OFFER_TEXT.length <= 30, "버블 1개 — 30자 안");
});

test("[ADR-0042] 한마디는 위기를 다시 말하지 않는다 — 챗 위기 버블이 이미 말했다(ADR-0016 원칙 1)", () => {
  const palette = readFileSync(
    new URL("../../supabase/functions/_shared/prompts/companionPalette.ts", import.meta.url),
    "utf8",
  );
  // challengeSets의 crisis 문자열에서 2글자 이상 한글 명사 후보를 뽑는다
  // (느슨하지만 '낙엽 더미'·'곰'·'젤리' 같은 재서술을 잡는다). 부사는 사건이 아니라 뺀다.
  const ADVERBS = new Set(["진짜", "갑자기", "자꾸", "엄청", "크게", "살짝", "다시", "계속", "너무", "정말"]);
  const crisisWords = new Set(
    [...palette.matchAll(/crisis:\s*"([^"]+)"/g)]
      .flatMap((m) => m[1].split(/\s+/))
      .map((w) => w.replace(/[이가을를에서로의은는]$/u, ""))
      .filter((w) => /^[가-힣]{2,}$/.test(w) && !ADVERBS.has(w)),
  );
  assert.ok(crisisWords.size > 20, "팔레트 crisis 추출 실패 — 정규식부터 고칠 것");
  const leaked = [...crisisWords].filter((w) => GAME_OFFER_TEXT.includes(w));
  assert.deepEqual(leaked, [], `한마디가 위기 단어를 되풀이한다: ${leaked.join(", ")}`);
});

test("[ADR-0042] 세계 밖 단어를 쓰지 않는다 — '게임'은 버튼의 말이지 친구의 말이 아니다", () => {
  assert.ok(!GAME_OFFER_TEXT.includes("게임"), "companion 버블에 '게임'이 들어갔다");
});
