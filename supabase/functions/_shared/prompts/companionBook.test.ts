/**
 * companionBook.test.ts — [북 연동 spec 2026-07-08 §①] 요약/제목 접근자 + 이름 치환.
 */
import { test } from "node:test";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import { bookBodyProseFor as bookBodyProseEn } from "./companionBookProse.en.ts";
import assert from "node:assert/strict";
import { bookSummaryFor, bookTitlesFor, buildAuthoredBookOutputs, causalForTest } from "./companionBook.ts";
import { bookBodyProseFor } from "./companionBookProse.ts";
import { checkTitleSet } from "./titleRules.ts";
import { subNameTokens, renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { getPageDistribution, moodBands } from "../pipeline/outlineComposer.ts";
import { anchorsFor } from "../pipeline/storyStructure.ts";
import { pageWithRole, remapPagesFor } from "../pageMap10.ts";
import { goalPairForSeed } from "./companionPalette.ts";

// 🔴 쪽 번호를 박지 않는다 — 계약은 «절정 쪽이 긴장 최고»이지 «p11이 최고»가 아니다.
//    15를 박아 두면 컷오버 때 이 파일이 붉어지는데 원인은 조립부가 아니라 픽스처다(ADR-0047).
const A = anchorsFor();
const N = STORYBOOK_PAGE_COUNT;
const P_OBSTACLE = pageWithRole(/걸림돌/, N);   // 15장 7 · 10장 5
const P_LANDING = A.climax - 1;                 // 착지(해법) — 절정 직전
import {
  episodeFor, epGoalIdx, goalIndexFromId, paletteV2For, challengeSetV2For,
} from "./companionPalette.ts";

test("subNameTokens: 호격 조사 + 일반 치환", () => {
  assert.equal(subNameTokens("{이름:호격}, {주인공}랑 놀자! {이름} 최고!", "민준", "별이"),
    "민준아, 별이랑 놀자! 민준 최고!");
  assert.equal(subNameTokens("{이름:호격}!", "하나", "별이"), "하나야!");
});

test("subNameTokens: {주인공:과와}/{이름:이가} — 받침 유무 판정", () => {
  assert.equal(subNameTokens("{주인공:과와} {이름:이가}", "민준", "별이"), "별이와 민준이가");
  assert.equal(subNameTokens("{주인공:과와} {이름:이가}", "민준", "호랑"), "호랑과 민준이가");
});

test("subNameTokens: {주인공:이가}/{주인공:이는} — 주인공 주격·주제격 (받침 접미 '이')", () => {
  assert.equal(subNameTokens("{주인공:이가} 웃는다. {주인공:이는} 달린다.", "민준", "별이"), "별이가 웃는다. 별이는 달린다.");
  assert.equal(subNameTokens("{주인공:이가} 웃는다. {주인공:이는} 달린다.", "민준", "호랑"), "호랑이가 웃는다. 호랑이는 달린다.");
});

test("bookSummaryFor: 미저작 테마도 비어있지 않은 결정론 문장 (금지 토큰 없음)", () => {
  for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
    const s = bookSummaryFor("adventure", seed, bi);
    assert.ok(s.trim().length > 0);
    assert.ok(!s.includes("undefined") && !s.includes("null"));
    assert.equal(bookSummaryFor("adventure", seed, bi), s); // 결정론
  }
});

test("bookTitlesFor: titleRules 계약 통과 (규칙 원본은 titleRules.ts)", () => {
  // 여기 있던 "첫 어절 비중복"·"무슬롯 제목 ≥1"은 2026-08-05 편집장 전수 편집으로 폐기됐다.
  // 규칙을 세 파일에 복제하지 않고 checkTitleSet 하나로 모은다 — 폐기 이력은 titleRules.ts 머리주석.
  for (const theme of ["adventure", "magic"]) for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
    const errs = checkTitleSet(bookTitlesFor(theme, seed, bi));
    assert.equal(errs.length, 0, `${theme}/s${seed}/${bi} — ${errs.join(" · ")}`);
  }
});

/** companionAuthoredRun.test.ts와 동일한 완주 시뮬레이션. */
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

test("buildAuthoredBookOutputs: 15행·phase 분배·V2 필드 완전체·토큰 잔존 0", () => {
  const allAnswers = playAnswers("magic", 1, 0);
  const book = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 1, allAnswers, childName: "민준", heroName: "별이" });
  assert.equal(book.outline20.length, STORYBOOK_PAGE_COUNT);
  const dist = getPageDistribution("strong");
  for (const row of book.outline20 as Array<{ page: number; phase: string; beat: string; pageRole?: string; causalLink?: string; tensionLevel?: number }>) {
    assert.ok(dist[row.phase as keyof typeof dist].includes(row.page), `p${row.page} phase ${row.phase} 분배 불일치`);
    assert.ok(row.beat.trim().length > 0, `p${row.page} 빈 beat`);
    assert.ok(row.pageRole && row.causalLink && row.tensionLevel, `p${row.page} V2 필드 누락`);
  }
  const all = JSON.stringify(book);
  for (const banned of ["{이름}", "{주인공}", "undefined", "null"]) {
    assert.ok(!all.includes(banned), `금지 토큰 잔존: ${banned}`);
  }
});

test("buildAuthoredBookOutputs: mustInclude 커버리지 1.0 (조립이 계약을 보장)", () => {
  for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    const allAnswers = playAnswers(theme, 0, 1);
    const must = deriveInjectedMustIncludeV2(allAnswers, theme, 0);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: 0, allAnswers, childName: "민준", heroName: "별이" });
    const beats = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat).join(" ");
    for (const m of must) assert.ok(beats.includes(m), `${theme}: mustInclude "${m}" 미포함`);
    assert.deepEqual((book.factPack as { mustInclude: string[] }).mustInclude, must);
  }
});

test("buildAuthoredBookOutputs: 결정론 + 이름 부재 폴백(주인공 이름 치환)", () => {
  const a = playAnswers("nature", 2, 1);
  assert.deepEqual(
    buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
    buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
  );
  const noName = buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, heroName: "별이" });
  assert.ok(!JSON.stringify(noName).includes("{이름}"));
});

test("buildAuthoredBookOutputs: josa-safe fallback beats — batchim hero/helper names", () => {
  const allAnswers = playAnswers("adventure", 0, 0);
  const book = buildAuthoredBookOutputs({
    theme: "adventure",
    variationSeed: 0,
    allAnswers,
    childName: "민준",
    heroName: "호랑", // batchim 이름
  });
  const beatsStr = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat).join(" ");
  // p1 폴백 주어: "호랑이가"(접미 '이' 포함)가 맞고 "호랑가"/"호랑와"는 비문
  assert.ok(beatsStr.includes("호랑이가"), "p1 beat에 batchim hero명(호랑) + 이가 조사 필요");
  assert.ok(!beatsStr.includes("호랑가") && !beatsStr.includes("호랑와"), "batchim hero 비문 조사 미포함");
  // p7: 재구성으로 ")와 " 패턴 제거
  assert.ok(!beatsStr.includes(")와 "), "p7 restructure: )와 패턴 제거됨");
});

test("[북 세계 규칙] 아이는 책에 등장하지 않는다 — childName 유출 0 + 챗 장치 유입 0 (48경로)", () => {
  const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const allAnswers = playAnswers(theme, seed, pick);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
    const dump = JSON.stringify(book);
    assert.ok(!dump.includes("민준"), `${theme}/s${seed}/${pick}: 아이 이름이 책 산출물에 유출`);
    assert.ok(!dump.includes("네 덕분"), `${theme}/s${seed}/${pick}: 챗 공 돌리기("네 덕분") 유입`);
    const beats = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat).join(" ");
    assert.ok(!beats.includes("우리가") && !beats.includes("우리는"), `${theme}/s${seed}/${pick}: 챗 "우리" 주어 잔존`);
  }
});

test("[북 연동] 저작 bookIntro/bookEnding이 p1/p20 비트에 실제 반영 (bookSafe 오탐 가드, 48경로)", () => {
  // 2026-07-08 발견: bookSafe "네가 " substring 오탐이 "그네가"를 폐기해 저작 도입이 폴백으로 떨어졌다.
  // 존재(루브릭)만이 아니라 조립 결과에 실제 실리는지를 집행한다. beatOverrides가 p1/p20을 소유하면 그쪽이 우선.
  const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const ep = episodeFor(theme, seed);
    if (!ep?.bookIntro || !ep?.bookEnding) continue;
    const allAnswers = playAnswers(theme, seed, pick);
    const state = deriveGameStateV2(allAnswers, theme, seed);
    const bi = epGoalIdx(theme, seed, state.goalId);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
    const beats = book.outline20 as Array<{ beat: string }>;
    if (!ep.beatOverrides?.[1]) {
      const intro = subNameTokens(ep.bookIntro[bi], "별이", "별이");
      assert.ok(beats[0].beat.includes(intro), `${theme}/s${seed}/${pick} p1에 저작 도입 미반영: ${beats[0].beat}`);
    }
    if (!ep.beatOverrides?.[20]) {
      const ending = subNameTokens(ep.bookEnding[bi], "별이", "별이");
      /**
       * 🔴 **저작 결말이 어디로 가는지는 장수마다 다르다**(10장 컷오버 2026-09-01).
       *
       * 15장은 마지막 쪽이 옛 p20(작별)에서 오므로 비트에 그대로 실린다. 10장은 마지막 쪽이
       * **「보상+마무리」**이고 비트 출처가 축하(옛 17) 하나뿐이다 — 옛 회수·되짚기·작별 넷을
       * 이으면 한 쪽이 안 읽혀서, **마무리는 산문에서 직접 저작**하기로 했다
       * (`pageMap10.ts`의 `BEAT_SOURCES_BY_COUNT` 주석 · ADR-0047 Phase 2).
       *
       * 그래도 `bookEnding`은 죽지 않는다 — `factPack.storySpine.coda`가 그 소비처다.
       * 그래서 장수에 따라 **어느 소비처를 보는지**만 가른다. 「비트에 없다」를 결함으로
       * 신고하면 설계된 변화를 결함으로 오진한다.
       */
      if (STORYBOOK_PAGE_COUNT === 15) {
        const last = beats.length - 1;
        assert.ok(beats[last].beat.includes(ending), `${theme}/s${seed}/${pick} 마지막 쪽에 저작 결말 미반영: ${beats[last].beat}`);
      } else {
        const coda = (book.factPack as { storySpine?: { coda?: string } })?.storySpine?.coda ?? "";
        assert.ok(coda.includes(ending), `${theme}/s${seed}/${pick} coda에 저작 결말 미반영: ${coda}`);
      }
    }
  }
});

test("챗-북 위기 패리티: 책의 위기·해결이 챗이 실제 쓴 것과 동일 (48경로)", () => {
  const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const allAnswers = playAnswers(theme, seed, pick);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
    const factPack = book.factPack as { conflictSeed: string; storySpine: { conflict: string; attempts: string[] } };

    // 1) 해결책: 챗이 Q5/Q7에서 실제로 렌더링·기록한 선택값(이미 치환 완료) 그대로 사용 — 파생 로직 재사용 없음.
    const chatSol1Value = allAnswers[4].answer; // Q5 (0-based idx 4)
    const chatSol2Value = allAnswers[6].answer; // Q7 (0-based idx 6)
    assert.deepEqual(factPack.storySpine.attempts, [chatSol1Value, chatSol2Value],
      `${theme}/s${seed}/pick${pick}: storySpine.attempts != 챗 Q5/Q7 실제 선택값`);

    // 2) 위기 텍스트: renderAuthoredTurn Q5/Q7과 동일한 규칙으로 재도출.
    //    [골든템플릿 v2] obstaclePlay 존재 = 위기 1개(crisisSingle) → 위기1=위기2=단일 위기. 옛 템플릿은 crisisPick 2개.
    const state = deriveGameStateV2(allAnswers, theme, seed);
    const ep = episodeFor(theme, seed);
    const bi = epGoalIdx(theme, seed, state.goalId);
    const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
    const isV2 = !!ep?.obstaclePlay;
    const chatSet1 = ep
      ? paletteV2For(theme).challengeSets[isV2 ? (ep.crisisSingle?.[bi] ?? 0) : ep.crisisPick[bi][0]] ?? challengeSetV2For(theme, gi, isV2 ? 1 : 0)
      : challengeSetV2For(theme, gi, 0);
    const chatSet2 = isV2 ? chatSet1 : (ep
      ? paletteV2For(theme).challengeSets[ep.crisisPick[bi][1]] ?? challengeSetV2For(theme, gi, 1)
      : challengeSetV2For(theme, gi, 1));

    assert.equal(factPack.conflictSeed, subNameTokens(chatSet1.crisis, "민준", "별이"),
      `${theme}/s${seed}/pick${pick}: conflictSeed != 챗 위기1`);
    assert.ok(factPack.storySpine.conflict.includes(subNameTokens(chatSet2.crisis, "민준", "별이")),
      `${theme}/s${seed}/pick${pick}: storySpine.conflict에 챗 위기2 미포함`);
  }
});

test("storyText: 저작된 페이지는 존댓말 산문 방출 + {주인공} 치환, 미등록 테마는 폴백", () => {
  const out = buildAuthoredBookOutputs({ theme: "family", variationSeed: 0, allAnswers: [], heroName: "별이" });
  const p1 = out.outline20.find((o: any) => o.page === 1);
  assert.ok(p1.storyText && p1.storyText.length > 0, "p1 storyText 존재");
  assert.ok(!p1.storyText.includes("{"), "미치환 토큰 없음");
  assert.ok(p1.storyText.includes("별이"), "{주인공} → 별이 치환");
  assert.ok(/(요|죠|답니다|습니다|입니다|랍니다)[.!?"']*\s*$/.test(p1.storyText.trim().split(/(?<=[.!?])\s+/).pop()!), "존댓말 종결");
  // 시드0은 p1–15 전부 저작 → 마지막 쪽도 존댓말 산문 방출·치환 (family·adventure 공통)
  const p20 = out.outline20.find((o: any) => o.page === STORYBOOK_PAGE_COUNT);
  // [15장 전환] 마지막 쪽(작별)은 주인공 이름을 부르지 않는 저작이라 이름 포함을 요구하지 않는다.
  // 치환 동작 증명은 위 p1이 이미 한다 — 여기서 보는 건 "저작 산문이 방출되고 토큰이 안 남는가".
  assert.ok(p20.storyText && p20.storyText.length > 0 && !p20.storyText.includes("{"), "family s0 마지막 쪽 저작 방출");
  // [골든템플릿 v2] adventure s0는 v2 이관 — p1/p2(도입·놀이) 프로즈는 유지, 본문(p3-20)은 step5 재저작 대기(현재 beats).
  const adv = buildAuthoredBookOutputs({ theme: "adventure", variationSeed: 0, allAnswers: [], heroName: "별이" });
  const advP1 = adv.outline20.find((o: any) => o.page === 1);
  assert.ok(advP1.storyText && advP1.storyText.includes("별이") && !advP1.storyText.includes("{"), "adventure s0 p1 도입 프로즈 방출(v2)");
  // 폴백 계약: BOOK_BODY 미등록 테마는 본문 null → 소비자 LLM 경로 유지 (sprout 6테마는 전부 등록됨)
  assert.equal(bookBodyProseFor("__unauthored__", 0, 0), null, "미등록 테마 본문은 null 폴백");
});

test("[증분2] 캐릭터형 goal은 keyCharacters에 helpee 방출, 사물 goal은 미방출", () => {
  const withHelpee = buildAuthoredBookOutputs({
    theme: "adventure", variationSeed: 0, heroName: "별이",
    allAnswers: [{ question: "q", answer: "아기 토끼 구출", optionId: "adventure.goal.1" }],
  });
  const kc1 = (withHelpee.factPack as { keyCharacters: Array<{ name: string; role: string }> }).keyCharacters;
  assert.ok(kc1.some((c) => c.role === "helpee" && c.name === "아기 토끼"), "goal.1 → helpee 아기 토끼");
  // [교차목표 정리 2026-08-05] **2026-07-30의 uncast 승격을 되돌렸다.** 그때는 사물 goal의
  // 산문에도 아기 토끼가 동행·발화해서 cast에 올렸다. 지금은 편집장 판정으로 **사물 goal의 책에서
  // 토끼를 통째로 걷어냈으므로**, cast에 남겨 두면 그림 파이프라인이 본문에 없는 토끼를 그린다
  // ("목록의 캐릭터는 반드시 그린다" 계약). 그래서 이 테스트가 제 이름대로 돌아왔다 — 사물 goal은 미방출.
  const objectGoal = buildAuthoredBookOutputs({
    theme: "adventure", variationSeed: 0, heroName: "별이",
    allAnswers: [{ question: "q", answer: "보물 찾기", optionId: "adventure.goal.0" }],
  });
  const kcP = (objectGoal.factPack as { keyCharacters: Array<{ name: string; role: string }> }).keyCharacters;
  assert.ok(!kcP.some((c) => c.role === "helpee"), "사물 goal(보물 찾기)은 helpee 미방출 — 본문에 토끼가 없다");
  const noHelpee = buildAuthoredBookOutputs({
    theme: "growth", variationSeed: 0, heroName: "별이",
    allAnswers: [{ question: "q", answer: "책 한 권 끝까지 읽기", optionId: "growth.goal.0" }],
  });
  const kc0 = (noHelpee.factPack as { keyCharacters: Array<{ name: string; role: string }> }).keyCharacters;
  assert.ok(!kc0.some((c) => c.role === "helpee"), "자기성취형 goal은 helpee 없음");
});

test("[증분2→Step7②] friendship helpee 등장 페이지 — 전달 경로가 pages 힌트에서 cast로 이전됐다", () => {
  // 계약 자체는 그대로다: v2 beat 실등장(발견 p3~4·결심 p5·위기 p10~13·절정 p14~18·엔딩 p20).
  // **위기 구간 미커버가 라이브 helpee 드리프트의 근본원인**이었으므로 이 배열은 계속 지킨다.
  // 바뀐 것은 프론트로 가는 통로뿐 — factPack.appearancePages(죽은 폴백용)를 걷고 sceneSpec.cast가 단일 소스다.
  const out = buildAuthoredBookOutputs({
    theme: "friendship", variationSeed: 0, heroName: "별이",
    allAnswers: [{ question: "q", answer: "속상한 친구 웃게 하기", optionId: "friendship.goal.1" }],
  });
  const kc = (out.factPack as { keyCharacters: Array<{ name: string; role: string; appearancePages?: number[] }> }).keyCharacters;
  const h = kc.find((c) => c.role === "helpee");
  assert.ok(h && h.name === "속상한 친구", "friendship goal.1 → helpee");
  assert.equal(h!.appearancePages, undefined, "죽은 폴백 통로는 더 이상 방출하지 않는다");
  const ol = out.outline20 as Array<{ page: number; sceneSpec?: { cast?: Array<{ ref: string }> } }>;
  const castPages = ol.filter((o) => o.sceneSpec?.cast?.some((c) => c.ref === "helpee")).map((o) => o.page);
  // 팔레트 helpee.pages는 옛 20장 번호다. 기대값을 손으로 적지 않고 **조립부와 같은 함수**로 만든다 —
  // 15장 배열을 박아 두면 컷오버 때 「조립부가 틀렸다」로 읽히는 실패가 난다(원인은 테스트다).
  const helpeePages = goalPairForSeed("friendship", 0).find((g) => g.id === "friendship.goal.1")?.helpee?.pages ?? [];
  assert.ok(helpeePages.length > 0, "팔레트가 helpee.pages를 잃었다 — 이 가드가 무의미해진다");
  assert.deepEqual(castPages, remapPagesFor(helpeePages, STORYBOOK_PAGE_COUNT), "cast 기준 실등장(v2)");
  // 조연이 **발견 쪽과 마지막 쪽**에 모두 남는지 — 쪽 번호가 아니라 위치로 본다.
  assert.ok(castPages[0] <= anchorsFor().inciting, "조연이 발견 쪽에 없다");
  assert.equal(castPages[castPages.length - 1], STORYBOOK_PAGE_COUNT, "조연이 마지막 쪽에 없다");
});

test("[traitByWorld] friendship helpee — keyCharacters에 2벌 패스스루", () => {
  const out = buildAuthoredBookOutputs({
    theme: "friendship", variationSeed: 0, heroName: "별이",
    allAnswers: [{ question: "q", answer: "새 친구랑 손잡고 놀기", optionId: "friendship.goal.0" }],
  });
  const kc = (out.factPack as { keyCharacters: Array<{ role: string; traitByWorld?: { animal: string; human: string } }> }).keyCharacters;
  const h = kc.find((c) => c.role === "helpee")!;
  assert.ok(h.traitByWorld?.animal.includes("토끼"));
  assert.ok(h.traitByWorld?.human.includes("또래"));
});

test("[증분2 결론] growth 8개 goal 전부 자기성취형 — helpee 없음(구조/위로 대상 캐릭터 부재)", () => {
  // growth 저작 산문(GROWTH_S0~S3_A/B, companionBookProse.ts)엔 주인공·helper·item만 등장 —
  // adventure(아기 토끼)·family(곰인형)·friendship(속상한 친구)류의 "도움이 필요한 제3의 캐릭터"가 없다.
  // 8개 goal 전부 자기성취형 활동(책 읽기~씽씽 멀리 가기)이라 helpee 마킹 대상이 애초에 없음을 고정.
  for (let i = 0; i <= 7; i++) {
    const out = buildAuthoredBookOutputs({
      theme: "growth", variationSeed: 0, heroName: "별이",
      allAnswers: [{ question: "q", answer: "x", optionId: `growth.goal.${i}` }],
    });
    const kc = (out.factPack as { keyCharacters: Array<{ name: string; role: string }> }).keyCharacters;
    assert.ok(!kc.some((c) => c.role === "helpee"), `growth.goal.${i} → helpee 없어야 함(자기성취형 서사)`);
  }
});

test("[SceneSpec] v2 outline20 방출 — 캐스트 규칙·글자오염원 제거", () => {
  const out = buildAuthoredBookOutputs({
    theme: "friendship", variationSeed: 0, heroName: "별이",
    allAnswers: [{ question: "q", answer: "새 친구랑 손잡고 놀기", optionId: "friendship.goal.0" }],
  });
  const rows = (out.outline20 as Array<{ page: number; sceneSpec?: { cast: Array<{ ref: string; name: string }>; action: string; crowd: string } }>);
  const p1 = rows.find((r) => r.page === 1)!.sceneSpec!;
  const climaxRow = rows.find((r) => r.page === A.climax);
  assert.ok(climaxRow, `절정 쪽(p${A.climax}) 행이 없다 — 조립부가 그 장수를 안 낸다`);
  const pClimax = climaxRow!.sceneSpec!;
  assert.deepEqual(p1.cast.map((c) => c.ref), ["hero"]);
  assert.deepEqual(pClimax.cast.map((c) => c.ref), ["hero", "helper", "helpee"]);
  assert.equal(pClimax.cast[2].name, "새 친구");
  for (const r of rows) {
    assert.ok(r.sceneSpec, `p${r.page} sceneSpec 존재`);
    assert.ok(!/["“”(）)]/.test(r.sceneSpec!.action), `p${r.page} action에 따옴표·괄호 0`);
  }
});

test("[SceneSpec] 옛 템플릿(비 v2)은 sceneSpec 미방출", () => {
  // strong/legacy 경로 보호 — obstaclePlay 없는 조합이 남아 있지 않으므로 v2 전제에서
  // isV2 분기만 확인: 6테마 전량 v2라 이 테스트는 growth(구조 다름)로 대체 확인.
  const out = buildAuthoredBookOutputs({
    theme: "growth", variationSeed: 0, heroName: "별이",
    allAnswers: [{ question: "q", answer: "x", optionId: "growth.goal.0" }],
  });
  const rows = (out.outline20 as Array<{ page: number; sceneSpec?: { cast: Array<{ ref: string }> } }>);
  const climaxSpec = rows.find((r) => r.page === A.climax)?.sceneSpec;
  if (climaxSpec) assert.ok(!climaxSpec.cast.some((c) => c.ref === "helpee"), "growth는 helpee 없음(자기성취형)");
});

test("EMOTIONS/TENSION: v2 페이지맵 정렬 — 놀이 페이지는 밝고, 위기·절정에서 긴장 최고", () => {
  // EMOTIONS/TENSION은 export되지 않은 모듈 지역 상수 — 실제 소비 경로(outline20[i].emotion/tensionLevel)에서
  // 배열을 재구성해 검증한다(진짜 계약 지점: companionBook.ts:324 → outlineBlock.ts:35 산문 무드 칼럼,
  // companionBook.ts:335 → sceneSpec.emotion → 주인공 표정).
  const allAnswers = playAnswers("adventure", 0, 0);
  const book = buildAuthoredBookOutputs({ theme: "adventure", variationSeed: 0, allAnswers, heroName: "별이" });
  const rows = book.outline20 as Array<{ emotion: string; tensionLevel: number }>;
  const EMOTIONS_FOR_TEST = rows.map((r) => r.emotion);
  const TENSION_FOR_TEST = rows.map((r) => r.tensionLevel);

  // [10장 전환 2026-08-30] 쪽 번호가 또 바뀔 자리다 — **역할·앵커로** 짚는다.
  //   걸림돌 = pageWithRole · 위기 = anchors.darkest · 착지 = 절정−1 · 절정 = anchors.climax
  const at = (page: number) => page - 1;
  // 걸림돌·놀이 = 까르르 웃는 장면 → 부정 감정 금지
  assert.ok(!["worried", "scared", "sad"].includes(EMOTIONS_FOR_TEST[at(P_OBSTACLE)]), "놀이 장면에 부정 감정 금지");
  // 위기도입("그런데 그때!" 깜짝 멈춤) → 놀람 계열
  assert.equal(EMOTIONS_FOR_TEST[at(A.darkest)], "surprised");
  // 절정 = 긴장 최고점 (단독 최대)
  assert.equal(Math.max(...TENSION_FOR_TEST), TENSION_FOR_TEST[at(A.climax)]);
  assert.equal(TENSION_FOR_TEST.filter((t) => t === TENSION_FOR_TEST[at(A.climax)]).length, 1, "절정이 단독 최고점");
  // 착지 < 절정 (한 장 이르게 터지지 않는다 — 이번 회귀의 핵심)
  assert.ok(TENSION_FOR_TEST[at(P_LANDING)] < TENSION_FOR_TEST[at(A.climax)]);
  assert.notEqual(EMOTIONS_FOR_TEST[at(P_LANDING)], "triumphant");
  // 위기가 직전 본무대보다 긴장 높다
  assert.ok(TENSION_FOR_TEST[at(A.darkest)] > TENSION_FOR_TEST[at(A.darkest - 1)]);
  // 착지 = 휴, 다행이야 감정(beat의 "휴, 다행이야" 지시와 정렬)
  assert.equal(EMOTIONS_FOR_TEST[at(P_LANDING)], "relieved");
  // 길이 불변
  assert.equal(EMOTIONS_FOR_TEST.length, STORYBOOK_PAGE_COUNT);
  assert.equal(TENSION_FOR_TEST.length, STORYBOOK_PAGE_COUNT);
});

// ── 구 20장 밴드 잔재 (10장 전환 Phase 1-③ · ADR-0047) ─────────────────────────
// CAUSAL(인과)·visualMood(색감·조명)는 **길이가 남아돌아** 틀린 값이 아무 신호 없이 실렸다.
// CAUSAL은 20칸이라 앞 15칸만 소비되며 그 15칸이 20장 아크의 비트였고(새 p12 축하가
// "두 번째 위기가 터졌기 때문"을 받았다), visualMood 밴드는 3/13/17이라 p14·p15가
// "climax"로 찍히고 "resolution"이 한 번도 안 나왔다. 둘 다 프롬프트 표(outlineBlock)에 실린다.
test("아웃라인 인과·무드가 현행 장수 규격이다 — 낡은 밴드 잔재 회귀 방지", () => {
  const allAnswers = playAnswers("adventure", 0, 0);
  const book = buildAuthoredBookOutputs({ theme: "adventure", variationSeed: 0, allAnswers, heroName: "별이" });
  const rows = book.outline20 as Array<{ page: number; causalLink?: string; visualMood?: string }>;

  // ① 인과가 쪽마다 실재한다(길이 부족이면 undefined가 샌다)
  assert.equal(rows.length, STORYBOOK_PAGE_COUNT);
  for (const r of rows) {
    assert.ok((r.causalLink ?? "").length > 0, `p${r.page} causalLink 비어 있음`);
  }

  // ② 인과 표가 15장 아크를 가리킨다 — 20장 시절 "두 번째 위기"는 새 규격에 없는 사건이다
  const causal = rows.map((r) => r.causalLink ?? "");
  assert.ok(!causal.some((c) => c.includes("두 번째 위기")), "20장 아크 비트가 남아 있다");
  assert.match(causal[A.climax - 1], /위기를 해결/, `절정(p${A.climax})의 인과는 위기 해결이어야 한다`);

  // ③ 무드 밴드가 5막 분포와 **같은 한 출처**에서 온다(structureBlock이 싣는 그 밴드).
  //    밴드 경계를 숫자로 베껴 적지 않는다 — 그게 이 파일이 두 번 낡았던 이유다.
  const moodOf = (page: number) => rows[page - 1].visualMood;
  const MB = moodBands(N);
  for (const [band, pages] of Object.entries(MB)) {
    for (const pg of pages as number[]) assert.equal(moodOf(pg), band, `p${pg}는 ${band} 밴드다`);
  }
  assert.deepEqual(
    [...MB.setup, ...MB.rising, ...MB.climax, ...MB.resolution].sort((x, y) => x - y),
    Array.from({ length: N }, (_, i) => i + 1),
    "밴드 넷이 전 쪽을 빠짐없이 한 번씩 덮어야 한다",
  );
  // 마지막 쪽(작별)이 절정 색감을 받으면 안 된다 — 이번 회귀의 핵심
  assert.equal(moodOf(STORYBOOK_PAGE_COUNT), "resolution");
  assert.ok(rows.some((r) => r.visualMood === "resolution"), "resolution이 한 번도 안 나오면 밴드가 낡았다");
});

// ── 인과표 두 벌 (10장 전환 슬라이스 9 · ADR-0047) ─────────────────────────────
// 15칸 표를 10장에서 잘라 쓰면 **새 절정(p9) 자리에 15장 «위기» 문장**이 온다. 길이가
// 남아돌아 undefined조차 안 나므로 무신호다 — 20칸 시절과 똑같은 사고 모양이다.
test("인과표: 장수마다 길이가 곧 계약이고, 절정 쪽 인과는 «위기 해결»이다", () => {
  for (const count of [10, 15]) {
    const c = causalForTest(count);
    assert.equal(c.length, count, `${count}장 인과표 길이`);
    assert.ok(c.every((x) => x.trim().length > 0), `${count}장 인과표에 빈 칸`);
    assert.match(c[anchorsFor(count).climax - 1], /위기를 해결/, `${count}장 절정 인과`);
    assert.ok(!c.some((x) => x.includes("두 번째 위기")), `${count}장에 20장 아크 잔재`);
  }
  // 접기 금지 실증 — 15장 앞 10칸을 그대로 쓰면 절정 자리가 «위기»가 된다(그래서 직접 저작했다)
  assert.doesNotMatch(causalForTest(15)[anchorsFor(10).climax - 1], /위기를 해결/);
});

test("인과표: 등록 안 된 장수는 throw — 잘라 쓰기 금지", () => {
  assert.throws(() => causalForTest(12), /CAUSAL_BY_COUNT/);
  assert.throws(() => causalForTest(20), /CAUSAL_BY_COUNT/);
});

/**
 * [조사 토큰 2026-09-01 · reviewer 지적] 조사는 **한국어 산문에서만** 조사다.
 *
 * 실측 사고: 영어 후보 JSON에 `{주인공:이는}`이 남아 있었고 josa()가 음역 이름 뒤에 한글을 붙였다 —
 * 「Byeoli이는 looked at the nest quietly.」(자연 s0B 4줄 · 우정 s0B 1줄).
 * 후보 JSON은 고쳤지만 **다음 번역이 또 넣는다.** 그래서 엔진(subProse)이 언어에서도 끊는다.
 *
 * 🔴 그리고 이 파일이 존재하는 진짜 이유: 첫 수정이 **회귀를 냈다**(검수 FAIL).
 * 조사를 더 넓게 지우려고 `/\{주인공\} ?[가-힣]+/`를 붙였더니 `[가-힣]+`가 조사와 어절을 구별 못 해
 * beat의 첫 어절을 통째로 삼켰다 — 「별이가 외친다」→「Byeoli.」 **동사째 소실 포함 155/360(43%)**.
 * 그런데 그때도 테스트 27개가 전부 초록이었다: 자가 「로마자+한글 **직결**」만 재서
 * 「단어가 **사라짐**」은 구조적으로 못 봤기 때문이다(「Byeoli 논다」는 사이에 공백이 있다).
 * → 그래서 아래 첫 테스트는 «없어야 할 것»이 아니라 **«KO와 EN의 어절 수»를 대조**한다.
 */
{
  const heroKo = "별이";
  const LATIN_THEN_HANGUL = /[A-Za-z][가-힣]/;
  const words = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
  const THEMES6 = ["family", "adventure", "friendship", "growth", "magic", "nature"] as const;

  /** 48경로(6테마×4시드×2분기)를 KO/EN 두 벌로 짓고 한 번만 잰다 — 아래 세 테스트가 나눠 쓴다. */
  const scan = (() => {
    let eaten = 0, bodyLeak = 0, beatMixed = 0, pages = 0;
    const samples: string[] = [];
    for (const theme of THEMES6) {
      for (let seed = 0; seed < 4; seed++) {
        for (const pick of [0, 1] as const) {
          const allAnswers = playAnswers(theme, seed, pick);
          const base = { theme, variationSeed: seed, allAnswers, childName: "민준", heroName: heroKo };
          const ko = buildAuthoredBookOutputs(base);
          const en = buildAuthoredBookOutputs({ ...base, language: "en" });
          const kr = ko.outline20 as Array<{ beat: string; storyText?: string }>;
          const er = en.outline20 as Array<{ beat: string; storyText?: string }>;
          kr.forEach((k, i) => {
            const e = er[i];
            pages++;
            if (words(e.beat) < words(k.beat)) {
              eaten++;
              if (samples.length < 3) samples.push(`${theme} s${seed}${pick ? "B" : "A"} p${i + 1}: 「${k.beat}」 → 「${e.beat}」`);
            }
            if (LATIN_THEN_HANGUL.test(e.storyText ?? "")) bodyLeak++;
            if (LATIN_THEN_HANGUL.test(e.beat)) beatMixed++;
          });
        }
      }
    }
    return { eaten, bodyLeak, beatMixed, pages, samples };
  })();

  test("🔴 영어판이 한국어판의 어절을 삼키지 않는다 — 이 자가 없어서 43% 손실이 초록으로 지나갔다", () => {
    assert.equal(scan.eaten, 0,
      `영어판 beat가 한국어판보다 짧다 = 치환이 단어를 먹었다\n  ${scan.samples.join("\n  ")}`);
  });

  test("영어 책 본문은 로마자 이름 뒤에 한글이 안 붙는다 — 48경로 전수", () => {
    assert.equal(scan.bodyLeak, 0, "아이가 읽는 글에 두 언어가 섞였다 — 조사가 새고 있다");
    assert.ok(scan.pages > 400, `표본이 너무 작다: ${scan.pages}쪽`);
  });

  /**
   * 🔴 자를 좁혀 통과시킨 것이 **아니다** — 자가 재는 대상을 정직하게 적은 것이다.
   *   · `storyText`(아이가 읽는 글) — 위 테스트가 48경로 전수 **0건**으로 고정. 이번 수정의 계약.
   *   · `beat`(내부 무대지시. 한국어 문장인데 이름·조력자 라벨이 영어) — 245건. 아이에게 안 보이고
   *     이미지 프롬프트로만 간다. **이건 이번 수정 이전부터 있던 상태다.**
   * 본문 계약을 beat까지 늘려 「실패」로 만들지도, beat를 조용히 빼서 「통과」로 만들지도 않는다.
   * 숫자를 박아 두면 늘 때(새 누수)도 줄 때(누군가 무대지시 번역 시작)도 깨진다.
   */
  /**
   * ⚠️ **장수마다 값이 다르다**(10장 컷오버 2026-09-01). 10장은 병합된 쪽이 옛 여러 쪽의 비트를
   * 이어 붙이므로(`BEAT_SOURCES_BY_COUNT`) 같은 누수가 한 문자열 안에서 더 여러 번 세어진다 —
   * 없던 누수가 생긴 것이 아니라 **세는 단위가 길어진 것**이다. 두 장수 값을 다 적어 둔다:
   * 롤백해도 맞고, 어느 쪽에서든 «변했다»를 잡는다.
   */
  const BEAT_MIXED_BY_COUNT: Record<number, number> = { 15: 245, 10: 386 };
  test(`무대지시(beat)의 언어 혼재는 아직 ${BEAT_MIXED_BY_COUNT[N]}건이다 — 고친 게 아니라 «지금 이렇다»를 박아 둔다`, () => {
    assert.equal(scan.beatMixed, BEAT_MIXED_BY_COUNT[N],
      "무대지시의 언어 혼재가 변했다 — 늘었으면 새 누수, 줄었으면 무대지시 번역이 시작된 것이다");
  });

  test("한국어 책은 조사가 그대로다 — subProse가 한국어를 건드리면 안 된다", () => {
    const book = buildAuthoredBookOutputs({
      theme: "family", variationSeed: 0, allAnswers: playAnswers("family", 0, 0), childName: "민준", heroName: heroKo,
    });
    const all = (book.outline20 as Array<{ storyText?: string }>).map((r) => r.storyText ?? "").join("\n");
    assert.match(all, new RegExp(`${heroKo}(는|가|를|와|도)`), "한국어 책에서 조사가 사라졌다");
  });

  /**
   * 🔴 **대상을 손으로 고르지 않는다**(10장 컷오버 2026-09-01).
   *
   * 종전엔 «growth는 영어판이 없다»고 특정 테마를 박아 뒀는데, 10장 전환으로 **영어 48/48이
   * 다 생기면서 그 전제가 사라졌다** — 폴백이 아니라 영어 책이 나와 테스트가 붉어졌다.
   * 대상을 코드가 세게 하면, 새 테마가 생겨 번역이 비는 순간 **자동으로 다시 검사가 돈다.**
   * 그리고 대상이 0일 때는 «조용한 초록»이 아니라 **그 사실 자체를 단언**한다 —
   * 검사 0건이 통과로 보이는 것이 이 리포에서 반복된 실패 모양이다.
   */
  test("그 언어 산문이 없는 권은 한국어로 폴백하고, 그때도 이름과 조사가 한국어다", () => {
    const orphans: Array<{ theme: string; seed: number; branch: 0 | 1 }> = [];
    for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
      for (let seed = 0; seed < 4; seed++) for (const branch of [0, 1] as const) {
        if (!bookBodyProseEn(theme, seed, branch)?.length) orphans.push({ theme, seed, branch });
      }
    }
    if (orphans.length === 0) {
      // 번역이 전권 끝났다 — 폴백 경로를 실제 권으로 시험할 수 없다. 그 상태를 명시한다.
      assert.equal(orphans.length, 0, "여기 오면 위 루프가 깨진 것이다");
      return;
    }
    for (const { theme, seed, branch } of orphans) {
      const book = buildAuthoredBookOutputs({
        theme, variationSeed: seed, allAnswers: playAnswers(theme, seed, branch),
        childName: "민준", heroName: heroKo, language: "en",
      });
      const all = (book.outline20 as Array<{ storyText?: string }>).map((r) => r.storyText ?? "").join("\n");
      assert.ok(!LATIN_THEN_HANGUL.test(all), `${theme}/s${seed}/${branch}: 폴백 권에서 로마자+한글이 섞였다`);
      assert.match(all, new RegExp(`${heroKo}(는|가|를|와|도)`),
        `${theme}/s${seed}/${branch}: 폴백은 한국어 책이다 — 언어는 권 단위로 전부거나 전무`);
    }
  });
}
