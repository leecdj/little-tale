import { test } from "node:test";
import assert from "node:assert/strict";
import { deterministicTeaserProse } from "./previewTeaserProse.ts";
import { goalPairForSeed, epGoalIdx } from "./companionPalette.ts";

const HERO = "코코"; // 받침 없음 → "코코가" / "코코는"
const AUTHORED = ["magic", "adventure", "family", "friendship", "nature", "growth"];

// 서술 문장 수: 대사(따옴표 안)를 먼저 제거해 대사 내부 !/?/… 오분리를 막고, 종결부호(.!?)+공백으로 분리.
const sentenceCount = (s: string) =>
  s.replace(/"[^"]*"/g, "❞").split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter(Boolean).length;

test("6테마 48경로: 결정론 티저 전수 — 4문장·도입'가'·유도질문·대사1·토큰0·결정론", () => {
  for (const theme of AUTHORED) {
    for (let seed = 0; seed < 4; seed++) {
      const pair = goalPairForSeed(theme, seed);
      for (const goal of pair) {
        const tag = `${theme} s${seed} ${goal.id}`;
        const out = deterministicTeaserProse({ theme, variationSeed: seed, goalOptionId: goal.id, heroName: HERO });
        assert.ok(out, `${tag} → null (저작 누락)`);
        const s = out!;
        assert.ok(!s.includes("{주인공") && !s.includes("undefined") && !s.includes("null"), `${tag} 토큰 잔존: ${s}`);
        assert.ok(s.startsWith("코코가 "), `${tag} 도입 '가' 아님: ${s.slice(0, 12)}`);
        assert.ok(s.includes("과연 코코는 "), `${tag} 유도질문 없음`);
        assert.ok(s.trim().endsWith("까요?"), `${tag} 질문 종결 아님: …${s.slice(-14)}`);
        // 대사 자체가 질문형("우리 쿠키 만들까?")일 수 있으므로, 대사 제외 후 훅 물음표만 정확히 1개.
        assert.equal((s.replace(/"[^"]*"/g, "❞").match(/\?/g) || []).length, 1, `${tag} 서술 물음표(훅) ≠ 1`);
        assert.equal((s.match(/"/g) || []).length, 2, `${tag} 대사(따옴표 쌍) ≠ 1개`);
        assert.equal(sentenceCount(s), 4, `${tag} 문장 수 ≠ 4`);
        // [내레이터형 2026-08-02 편집장 확정] 보고체("라고 말했어요")는 금지 — 내레이터 낭독 톤으로 전환.
        //   리듬 계약: 서술부(대사 제외)에 "~지요/~뭐예요/~거예요" 변주가 최소 1회 — 네 문장이
        //   전부 "~었어요."로 끝나는 밋밋한 보고문으로 회귀하면 실패한다.
        assert.ok(!/라고 (말했어요|외쳤어요)/.test(s), `${tag} 보고체('라고 말했어요') 회귀`);
        const narrative = s.replace(/"[^"]*"/g, "❞");
        assert.ok(/(지요|뭐예요|거예요)\./.test(narrative), `${tag} 내레이터 리듬 마커 없음`);
        assert.equal(deterministicTeaserProse({ theme, variationSeed: seed, goalOptionId: goal.id, heroName: HERO }), s);
      }
    }
  }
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

test("받침 있는 이름: '별' → '별이가'/'별이는'", () => {
  const out = deterministicTeaserProse({ theme: "magic", variationSeed: 0, goalOptionId: goalPairForSeed("magic", 0)[0].id, heroName: "별" })!;
  assert.ok(out.startsWith("별이가 "), `받침 도입 조사 오류: ${out.slice(0, 12)}`);
  assert.ok(out.includes("과연 별이는 "), `받침 유도질문 조사 오류`);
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
