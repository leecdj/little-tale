import { test } from "node:test";
import assert from "node:assert/strict";
import { deterministicTeaserProse, teaserStageBeat } from "./previewTeaserProse.ts";
import { goalPairForSeed, epGoalIdx } from "./companionPalette.ts";

const HERO = "코코"; // 받침 없음 → "코코가" / "코코는"
const AUTHORED = ["magic", "adventure", "family", "friendship", "nature", "growth"];

/**
 * 치환 후 길이 상한. 티저 카드는 `max-w-[24rem]`(384px) · 17px bold · break-keep이라 한 줄에
 * 한글 20자 안팎이 들어간다 — 56자 ≈ 3줄. 옛 4문장 저작은 평균 134자(≈7줄)였고, 그림보다
 * 글자 벽이 먼저 보인다는 것이 이 상한이 생긴 이유다(편집장 지적 2026-08-05).
 * ⚠️ 이름이 길면(3~4자) 상한 대비 1~2자가 더해진다 — 그래서 여유를 두고 56에서 끊는다.
 */
const MAX_LEN = 56;

// 서술 문장 수: 종결부호(.!?)+공백으로 분리. 새 계약은 대사가 없으므로 따옴표 전처리가 필요 없다.
const sentenceCount = (s: string) =>
  s.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean).length;

test("6테마 48경로: 짧은 티저 전수 — 2문장·≤56자·대사0·훅1·이름1회·토큰0·결정론", () => {
  let checked = 0;
  for (const theme of AUTHORED) {
    for (let seed = 0; seed < 4; seed++) {
      const pair = goalPairForSeed(theme, seed);
      for (const goal of pair) {
        const tag = `${theme} s${seed} ${goal.id}`;
        const out = deterministicTeaserProse({ theme, variationSeed: seed, goalOptionId: goal.id, heroName: HERO });
        assert.ok(out, `${tag} → null (저작 누락)`);
        const s = out!;
        assert.ok(!s.includes("{주인공") && !s.includes("undefined") && !s.includes("null"), `${tag} 토큰 잔존: ${s}`);

        // ① 길이 — 이 재저작의 목적. 넘으면 카드에서 4줄이 되어 다시 글자 벽이 된다.
        assert.ok(s.length <= MAX_LEN, `${tag} ${s.length}자 > ${MAX_LEN}자: ${s}`);
        assert.equal(sentenceCount(s), 2, `${tag} 문장 수 ≠ 2: ${s}`);

        // ② 대사 금지 — 대사를 넣으면 화자·반응이 따라붙어 문장이 하나 더 필요해진다(3문장 회귀).
        assert.equal((s.match(/["'“”‘’]/g) || []).length, 0, `${tag} 대사·인용부호 유입: ${s}`);

        // ③ 훅 — 마지막 문장이 "과연 {주인공}는 …까요?". 결말은 말하지 않는다(전환 후크).
        const [situation, hook] = s.split(/(?<=[.!?])\s+/);
        assert.ok(hook.startsWith(`과연 ${HERO}는 `), `${tag} 훅 형식 아님: ${hook}`);
        assert.ok(s.trim().endsWith("까요?"), `${tag} 질문 종결 아님: …${s.slice(-14)}`);
        assert.equal((s.match(/\?/g) || []).length, 1, `${tag} 물음표(훅) ≠ 1`);

        // ④ 상황 문장은 주인공 이름을 쓰지 않는다 — 짧은 두 문장에서 이름이 두 번 나오면
        //    같은 말이 반복돼 읽히고, 아껴 둔 이름이 훅에서 주는 "내 주인공" 감각이 죽는다.
        assert.ok(!situation.includes(HERO), `${tag} 상황 문장에 주인공 이름 중복: ${situation}`);
        assert.equal((s.match(new RegExp(HERO, "g")) || []).length, 1, `${tag} 주인공 이름 ≠ 1회`);
        assert.ok(situation.length >= 12, `${tag} 상황 문장 빈약: ${situation}`);

        // ⑤ 놀이 도입 회귀 금지 — 옛 ①문장(그림 beat)이 아이가 읽는 글로 되돌아오면 안 된다.
        //    그림은 곤경의 순간이고 글이 놀이를 말하면 둘이 다시 어긋난다(ADR-0033의 반대 방향).
        const beat = teaserStageBeat({ theme, variationSeed: seed, heroName: HERO })!;
        assert.ok(!s.includes(beat), `${tag} 산문이 그림 beat(놀이 도입)로 회귀: ${s}`);

        assert.equal(deterministicTeaserProse({ theme, variationSeed: seed, goalOptionId: goal.id, heroName: HERO }), s);
        checked++;
      }
    }
  }
  assert.equal(checked, 48);
});

test("branch 정렬: goalPair 순서 = epGoalIdx = 테이블 인덱스 (아기별/요정 등 목표 일치)", () => {
  // seed0: goalPair[0]=아기별 켜기 → 티저에 '아기 별'; goalPair[1]=요정 웃게 → '요정을 웃게'
  const [gA, gB] = goalPairForSeed("magic", 0);
  assert.equal(epGoalIdx("magic", 0, gA.id), 0);
  assert.equal(epGoalIdx("magic", 0, gB.id), 1);
  const a = deterministicTeaserProse({ theme: "magic", variationSeed: 0, goalOptionId: gA.id, heroName: HERO })!;
  const b = deterministicTeaserProse({ theme: "magic", variationSeed: 0, goalOptionId: gB.id, heroName: HERO })!;
  assert.ok(a.includes("아기 별을 다시 켰을까요?"), `seed0 branch0 목표 불일치: ${a}`);
  assert.ok(b.includes("요정을 웃게 했을까요?"), `seed0 branch1 목표 불일치: ${b}`);
});

test("받침 있는 이름: '별' → 훅 조사 '별이는'", () => {
  const out = deterministicTeaserProse({ theme: "magic", variationSeed: 0, goalOptionId: goalPairForSeed("magic", 0)[0].id, heroName: "별" })!;
  assert.ok(out.includes("과연 별이는 "), `받침 훅 조사 오류: ${out}`);
});

test("폴백: 미저작 테마·optionId 없음 → null (호출부 LLM 폴백)", () => {
  // 6테마 전량 저작이므로 미저작 폴백은 존재하지 않는 테마 문자열로만 재현.
  assert.equal(deterministicTeaserProse({ theme: "nonesuch", variationSeed: 0, goalOptionId: "x.goal.0", heroName: HERO }), null);
  // 레거시(optionId 없는) 세션 → null
  assert.equal(deterministicTeaserProse({ theme: "magic", variationSeed: 0, goalOptionId: undefined, heroName: HERO }), null);
});

test("seed 정규화: 범위 밖 variationSeed도 %4로 안전", () => {
  const g = goalPairForSeed("magic", 2)[0].id;
  assert.equal(
    deterministicTeaserProse({ theme: "magic", variationSeed: 6, goalOptionId: g, heroName: HERO }),
    deterministicTeaserProse({ theme: "magic", variationSeed: 2, goalOptionId: g, heroName: HERO }),
  );
});

// ── 그림 beat(STAGE_OPENINGS) — 아이에게 보이지 않는 그림 지시서 전용 ──

test("[그림 불변] teaserStageBeat: 24개(테마×seed) 모두 있고 seed 안에서 분기와 무관하다", () => {
  for (const theme of AUTHORED) {
    for (let seed = 0; seed < 4; seed++) {
      const beat = teaserStageBeat({ theme, variationSeed: seed, heroName: HERO });
      assert.ok(beat, `${theme} s${seed}: 그림 beat 누락 → 그 조합이 LLM 폴백으로 샌다`);
      // previewTeaserScene.firstSentence가 걸던 하한(8자)과 같은 계약을 여기서 유지한다.
      assert.ok(beat!.length >= 8, `${theme} s${seed}: beat 8자 미만`);
      assert.ok(beat!.startsWith(`${HERO}가 `), `${theme} s${seed}: 도입 '가' 아님: ${beat}`);
      assert.ok(!/까요\?|["“”]/.test(beat!), `${theme} s${seed}: 유도질문·인용부호 유입(그림에 글자가 그려진다)`);
      assert.ok(!beat!.includes("{주인공"), `${theme} s${seed}: 토큰 잔존`);
    }
  }
  assert.equal(teaserStageBeat({ theme: "nonesuch", variationSeed: 0, heroName: HERO }), null);
});
