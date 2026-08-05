import { test } from "node:test";
import assert from "node:assert/strict";
import { deterministicTeaserProse, teaserStageBeat } from "./previewTeaserProse.ts";
import { goalPairForSeed, epGoalIdx, paletteV2For } from "./companionPalette.ts";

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
  // seed0: goalPair[0]=아기별 켜기 → 티저 훅에 '아기 별'; goalPair[1]=요정 웃게 → '요정을 웃게'
  const [gA, gB] = goalPairForSeed("magic", 0);
  assert.equal(epGoalIdx("magic", 0, gA.id), 0);
  assert.equal(epGoalIdx("magic", 0, gB.id), 1);
  const a = deterministicTeaserProse({ theme: "magic", variationSeed: 0, goalOptionId: gA.id, heroName: HERO })!;
  const b = deterministicTeaserProse({ theme: "magic", variationSeed: 0, goalOptionId: gB.id, heroName: HERO })!;
  assert.ok(a.includes("꺼진 아기 별을 켜 줬을까요?"), `seed0 branch0 목표 불일치: ${a}`);
  assert.ok(b.includes("우는 요정을 웃게 했을까요?"), `seed0 branch1 목표 불일치: ${b}`);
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

// ── [챗 근거 2026-08-05] 상황 문장의 명사는 그 경로의 챗에 실재해야 한다 ──

/**
 * 이 테스트가 존재하는 이유 = 실사고. 첫 저작이 상황 문장을 **그림 지시서**(companionCoverCrisis)
 * 에서 뽑는 바람에 챗에 없는 소품(밀짚모자·의자·간식 바구니)과 챗에 없는 목표(둥지 되찾기)가
 * 아이 화면에 나갔다(편집장 전수 지적). 사람 눈으로만 잡히던 것을 CI가 잡게 한다.
 *
 * 판정: 상황 문장의 각 어절에서 조사를 벗겨(접두 1자까지) 그 경로 **챗 묶음**의 부분문자열인지 본다.
 * 대조 대상은 **사물·인물 명사**뿐 — 서술어(…요/다/며/고/…)와 기능어·의태어는 제외한다.
 */
const FUNC_WORDS = new Set(
  ("과연 그 저 이 무언가 무슨 하나 한 두 만 것 우리 다 더 또 채 위 밑 안 앞 뒤 옆 속 아래 사이 " +
   "저기 여기 정말 아주 멀리 나란히 혼자 같이 다시 자꾸 계속 맨날 급하게 가득 커다란 작은 높은 " +
   "붉은 새하얀 알록달록 반짝 반짝반짝 훌쩍 훌쩍훌쩍 쿵쿵 꽁꽁 쏙 딱 우뚝 수북하게 눈부신 " +
   "눈부시게 희미하게 아슬아슬 새근새근 부스럭부스럭 꿈틀꿈틀 팔랑팔랑 초롱초롱 쿨쿨").split(" "),
);
/** 챗에 없지만 저작 승인된 표현 — 새 사물이 아니라 상태 서술이다(추가 시 편집장 확인 필요). */
const ALLOWED_OFF_CHAT = new Set(["꿈쩍도", "꽂혀", "솟아", "듯"]);
const isPredicate = (w: string) => w.length > 1 && /(요|다|며|고|지|게|자|니|서|어|여|아|은|던|들|줄)$/.test(w);

test("[챗 근거] 상황 문장의 명사는 48경로 전부 그 경로 챗에 실재한다 (지어내기 0)", () => {
  for (const theme of AUTHORED) {
    for (let seed = 0; seed < 4; seed++) {
      const p = paletteV2For(theme);
      const ep = p.episodes?.[seed];
      const pair = goalPairForSeed(theme, seed);
      pair.forEach((goal) => {
        // 아이가 Q1~Q4에서 실제로 읽은 글 전부 — 이 밖의 명사는 지어낸 것이다.
        const bundle = [
          p.backgrounds[seed], p.inviteChat ?? p.invite?.bubble,
          ep?.senseChat, ep?.sense, ep?.senseQuestion,
          ...(ep?.approaches ?? []).map((a) => a.display),
          ep?.situationChat, ep?.situation, ...(ep?.situationChatByExplore ?? []),
          ep?.goalQuestion, goal.display, goal.value, goal.label, goal.introFrag,
          ...(ep?.goalResultsChat ?? []), ...(ep?.goalResults ?? []),
        ].filter(Boolean).join(" ");
        const s = deterministicTeaserProse({ theme, variationSeed: seed, goalOptionId: goal.id, heroName: HERO })!;
        const situation = s.split(/(?<=[.!?])\s+/)[0];
        for (const raw of situation.split(/\s+/)) {
          const w = raw.replace(/[.,!?~…]/g, "");
          if (!w || FUNC_WORDS.has(w) || ALLOWED_OFF_CHAT.has(w) || isPredicate(w)) continue;
          let found = false;
          for (let n = w.length; n >= 1 && !found; n--) found = bundle.includes(w.slice(0, n));
          assert.ok(found, `${theme} s${seed} ${goal.id}: 챗에 없는 말 "${w}" — ${situation}`);
        }
      });
    }
  }
});

test("[챗 근거] 훅은 아이가 탭한 목표 카드의 말을 되짚는다", () => {
  // 아이가 Q3에서 탭한 **그 카드**의 말이 훅에 살아 있어야 한다. 훅이 다른 목표를 말하면
  // 아이는 자기가 고르지 않은 이야기를 미리보기로 받는다.
  // ⚠️ 이 가드가 잡는 것: 목표가 **통째로 다른** 경우. 못 잡는 것: 명사는 같은데 **동사가
  //    바뀐** 경우("둥지를 살펴보자" → "둥지를 되찾아 줬을까요" 실사고). 한국어 어간 일치를
  //    형태소 분석 없이 판정할 수 없어서다 — 동사 층위는 seed 주석의 카드·챗 원문과 사람 검수가 진다.
  for (const theme of AUTHORED) {
    for (let seed = 0; seed < 4; seed++) {
      for (const goal of goalPairForSeed(theme, seed)) {
        const s = deterministicTeaserProse({ theme, variationSeed: seed, goalOptionId: goal.id, heroName: HERO })!;
        const hook = s.split(/(?<=[.!?])\s+/)[1];
        const words = (goal.display.match(/[가-힣]+/g) ?? []).filter((w) => w.length >= 2);
        if (!words.length) continue;
        const echoed = words.some((w) => {
          for (let n = w.length; n >= 2; n--) if (hook.includes(w.slice(0, n))) return true;
          return false;
        });
        assert.ok(echoed, `${theme} s${seed} ${goal.id}: 훅이 카드«${goal.display}»를 안 받는다 — ${hook}`);
      }
    }
  }
});
