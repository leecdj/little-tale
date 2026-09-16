/**
 * companionBookRun.test.ts — [북 연동 spec 2026-07-08 검증게이트 2] 전수 스냅샷.
 * 6테마 × 시드 0-3 × A/B 완주 → 북 산출물: 금지어·대시·토큰 잔존 0, 제목 계약, outline 무결.
 */
import { test } from "node:test";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import assert from "node:assert/strict";
import { STORYBOOK_PAGE_COUNT as N } from "../storyPageCount.ts";
import { pageWithRole } from "../pageMap10.ts";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { checkTitleSet } from "./titleRules.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
const BANNED = ["선택", "골라", "무서", "안도감", "{이름}", "{주인공}", "undefined", "null"];

function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

test("전수: 48경로 북 산출물 — 조립 무결", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const allAnswers = playAnswers(theme, seed, pick);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
    const tag = `${theme}/s${seed}/${pick}`;

    // 아이 노출 문장 (summary·titles): 금지어 + K1 대시
    for (const s of [book.summary_ko, ...book.titleSuggestions]) {
      assert.ok(s.trim().length > 0, `${tag} 빈 문장`);
      for (const b of BANNED) assert.ok(!s.includes(b), `${tag} 금지어 "${b}": ${s}`);
      assert.ok(!s.includes("—") && !s.includes("–"), `${tag} 대시 [K1]: ${s}`);
    }
    // 제목 규칙은 titleRules가 원본 — "첫어절 비중복"은 2026-08-05 편집장 전수 편집으로 폐기됐다.
    const titleErrs = checkTitleSet(book.titleSuggestions);
    assert.equal(titleErrs.length, 0, `${tag} 제목 — ${titleErrs.join(" · ")}`);

    // outline: 전 쪽·빈 비트 0·토큰 잔존 0·커버리지 1.0
    assert.equal(book.outline20.length, STORYBOOK_PAGE_COUNT, tag);
    // freeze 불변식: 전 페이지 storyText 존재 → 프론트 authoredPagesInRange가 항상 단락(GPT-4o 0콜).
    // 하나라도 미저작이면 authoredPagesInRange가 null 반환 → generate-story-pages(GPT-4o ~260s) 폴백 → 2장 freeze 재발.
    const rows = book.outline20 as Array<{ page: number; storyText?: string }>;
    for (let p = 1; p <= STORYBOOK_PAGE_COUNT; p++) {
      const st = (rows.find((r) => r.page === p)?.storyText ?? "").trim();
      assert.ok(st.length > 0, `${tag} p${p} storyText 누락 → GPT-4o 폴백=freeze`);
    }
    const beats = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat);
    for (const b of beats) {
      assert.ok(b.trim().length > 0, `${tag} 빈 beat`);
      assert.ok(!b.includes("{이름}") && !b.includes("undefined"), `${tag} beat 토큰/오염: ${b}`);
    }
    const joined = beats.join(" ");
    for (const m of deriveInjectedMustIncludeV2(allAnswers, theme, seed)) {
      assert.ok(joined.includes(m), `${tag} mustInclude 미커버: ${m}`);
    }
  }
});

test("결정론: 같은 (테마,시드,경로) 두 번 = 동일 북 산출물", () => {
  const a = playAnswers("magic", 2, 1);
  assert.deepEqual(
    buildAuthoredBookOutputs({ theme: "magic", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
    buildAuthoredBookOutputs({ theme: "magic", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
  );
});

test("변주: 다른 시드·다른 branch = 다른 요약", () => {
  const s0 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 0, allAnswers: playAnswers("magic", 0, 0), childName: "민준", heroName: "별이" });
  const s1 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 1, allAnswers: playAnswers("magic", 1, 0), childName: "민준", heroName: "별이" });
  const b1 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 0, allAnswers: playAnswers("magic", 0, 1), childName: "민준", heroName: "별이" });
  assert.notEqual(s0.summary_ko, s1.summary_ko);
  assert.notEqual(s0.summary_ko, b1.summary_ko);
});

// [동료 커플링 fix 2026-07-13] 회귀 게이트 — 아이가 고른 **Q7 카드B**(동료의 두 번째 방법 = cs*.s2/s3)가
//   책 본문에 실제로 반영되는가. 근본: deriveGameStateV2가 solutionId를 `s[01]`로만 인식해 s2/s3를
//   조용히 버렸고 → 책이 폴백(동료의 첫 방법)을 쓰면서 아이의 선택이 사라졌다(테스트는 늘 카드A만 골라 못 잡음).
test("전수: Q7 카드B(동료별 두 번째 방법) 선택이 책에 반영된다", async () => {
  const { paletteV2For, episodeFor, goalPairForSeed, helperPairForSeed, solutionsForHelper } =
    await import("./companionPalette.ts");
  let covered = 0;
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) {
    const ep = episodeFor(theme, seed);
    if (!ep?.obstaclePlay || !ep.crisisSingle) continue;
    const sets = paletteV2For(theme).challengeSets;
    if (sets[ep.crisisSingle[0]].solutions.length < 4) continue;   // 동료별 미이관 테마 스킵
    for (const bi of [0, 1] as const) for (const hi of [0, 1] as const) {
      const goals = goalPairForSeed(theme, seed), helpers = helperPairForSeed(theme, seed);
      const set = sets[ep.crisisSingle[bi]];
      const solB = solutionsForHelper(set, hi)[1];                 // 카드B = 그 동료의 두 번째 방법
      const allAnswers: QaPair[] = [
        { question: "", answer: goals[bi].value, optionId: goals[bi].id },
        { question: "", answer: helpers[hi].value, optionId: helpers[hi].id },
        { question: "", answer: solB.value, optionId: solB.id },
      ];
      const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
      const tag = `${theme}/s${seed}/목표${bi}/동료=${helpers[hi].label}`;
      /**
       * 아이가 고른 도구가 실리는 쪽 = **착지**. 옛 20장 p13이 여기로 온다.
       * 🔴 쪽 번호를 박지 않는다(10장 컷오버 2026-09-01) — 15장은 「착지」 p10, 10장은
       *    같은 자리가 「해법」 p8이다(비트 출처표에서도 10장 p8 ← 옛 13·14). 박아 두면
       *    컷오버 후 **엉뚱한 쪽을 검사**해 「선택 무시됨」이라는 없는 결함을 만든다.
       */
      const LANDING_PAGE = pageWithRole(/착지|해법/, N);
      const landing = (book.outline20 as Array<{ page: number; storyText?: string }>).find((r) => r.page === LANDING_PAGE)?.storyText ?? "";
      assert.ok(landing.includes(solB.item), `${tag}: 고른 Q7 카드B의 소품 "${solB.item}"이 착지 쪽(p${LANDING_PAGE})에 없음 → 선택 무시됨: ${landing}`);
      const must = deriveInjectedMustIncludeV2(allAnswers, theme, seed);
      assert.ok(must.includes(solB.item), `${tag}: mustInclude에 "${solB.item}" 누락`);
      covered++;
    }
  }
  assert.ok(covered > 0, "커버된 v2 시드 0 — 게이트가 헛돌고 있다");
});

/* [상태 아크 2026-09-16] expressionsByBook — 상태 곡선은 권 키로만 실린다.
 * goal은 시드 회전으로 여러 권에 공유된다(magic goal.0 = s0A·s3B / goal.1 = s0B·s1A).
 * 검수 적발: goal.1 기본 expressions의 «별을 안은» 곡선이 별 없는 s1A에 유령 소품을 만들 뻔했다.
 * 키 오타·bi 오산정은 fail-open(조용히 프리셋 폴백)이라 이 테스트가 유일한 그물이다. */
test("expressionsByBook: magic 4권 — 곡선이 제 권에만 실리고 s1A엔 별이 없다", () => {
  const helpeeExprs = (seed: number, pick: 0 | 1): string[] => {
    const book = buildAuthoredBookOutputs({ theme: "magic", variationSeed: seed, allAnswers: playAnswers("magic", seed, pick), childName: "민준", heroName: "별이" });
    return (book.outline20 as Array<{ sceneSpec?: { cast?: Array<{ ref: string; expression?: string }> } }>)
      .flatMap((r) => (r.sceneSpec?.cast ?? []).filter((c) => c.ref === "helpee" && c.expression).map((c) => c.expression as string));
  };
  const s0A = helpeeExprs(0, 0), s0B = helpeeExprs(0, 1), s1A = helpeeExprs(1, 0), s3B = helpeeExprs(3, 1);
  // s0A = 승인 곡선(동행·p8 상승 점등) — 오버라이드 선택이 맞는지 s0A 전용 비트로 확인
  assert.ok(s0A.some((e) => e.includes("as it rises")), "s0A: 승인 곡선(as it rises)이 안 실렸다");
  // s3B = 꼭대기 붙박이·p9 전 소등 — s3B 전용 비트로 확인
  assert.ok(s3B.some((e) => e.includes("castle's top tower")), "s3B: 꼭대기 곡선이 안 실렸다");
  assert.ok(s3B.some((e) => e.includes("not lit yet")), "s3B: p8 소등 유지가 안 실렸다");
  assert.ok(!s3B.some((e) => e.includes("as it rises")), "s3B: s0A 곡선이 새어 들어왔다");
  // s0B = 요정이 별을 안은 곡선
  assert.ok(s0B.some((e) => e.includes("ash-grey star")), "s0B: 요정 별 곡선이 안 실렸다");
  // s1A = 별 없는 이야기 — 어떤 쪽에도 별이 나오면 유령 소품(검수 적발 재발)
  assert.ok(s1A.length > 0, "s1A: helpee가 한 쪽도 없다(검증이 공회전)");
  for (const e of s1A) assert.ok(!/\bstar\b|ash-grey/i.test(e), `s1A: 유령 별 — "${e}"`);
});

/* [상태 아크 p5 2026-09-16] pagesByBook — s3B만 p5에서 별을 뺀다(원경 축척에서 모델이 별을
 * 못 그려 2연속 유령 생물 — 편집장 «여기에는 별이 없어도 되는»). s0A p5는 별 동행이 승인분. */
test("pagesByBook: s3B는 p5에 별이 없고 s0A는 있다", () => {
  const castPages = (seed: number, pick: 0 | 1): number[] => {
    const book = buildAuthoredBookOutputs({ theme: "magic", variationSeed: seed, allAnswers: playAnswers("magic", seed, pick), childName: "민준", heroName: "별이" });
    return (book.outline20 as Array<{ page: number; sceneSpec?: { cast?: Array<{ ref: string }> } }>)
      .filter((r) => r.sceneSpec?.cast?.some((c) => c.ref === "helpee")).map((r) => r.page);
  };
  assert.ok(castPages(0, 0).includes(5), "s0A: p5 별 동행(승인분)이 사라졌다");
  assert.ok(!castPages(3, 1).includes(5), "s3B: p5에 별이 다시 나타났다(pagesByBook 미적용)");
});
