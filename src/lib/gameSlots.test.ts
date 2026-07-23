import { test } from "node:test";
import assert from "node:assert/strict";
import { gameSlotFor, isSlotAllowedAt, resolveGameSlot, GAME_SLOTS } from "./gameSlots.ts";
import { PREVIEW_OFFER_AFTER_QUESTION } from "./storyConstants.ts";

test("슬롯이 없는 조합은 null — 호출부가 현행 경로를 탄다", () => {
  // ⚠️ P3가 24/24를 채우는 중 — 실존 (theme,seed)를 "빈 조합" 예시로 쓰면 저작될 때마다 깨진다.
  //    미스 경로는 미지 테마·범위 밖 시드로 검증한다(영원히 빈 케이스).
  assert.equal(gameSlotFor("unknown-theme", 0, 5), null);
  assert.equal(gameSlotFor("magic", 9, 5), null, "범위 밖 시드는 없다");
});

test("슬롯이 있어도 지정한 질문이 아니면 null", () => {
  assert.ok(gameSlotFor("magic", 2, 5), "지정 질문에서는 나온다");
  assert.equal(gameSlotFor("magic", 2, 2), null, "다른 질문에서는 안 나온다");
  assert.equal(gameSlotFor("magic", 2, 7), null);
});

test("theme·seed가 없으면 null — 복원 경로에서 값이 빌 수 있다", () => {
  assert.equal(gameSlotFor(undefined, 2, 5), null);
  assert.equal(gameSlotFor("magic", undefined, 5), null);
});

test("저작된 슬롯은 비트 성격에 맞는 곳에 있다 — 액션=Q5·Q7, 관찰=Q2", () => {
  // 리서치 §7 배치 규칙: 게임을 질문 비트의 성격에 맞춰 놓는다.
  //   sparkle·dodge(액션) → Q5·Q7 / (리듬) → Q6. find(관찰/Q2)는 폐기.
  // ⚠️ 초안 규칙은 "Q5·Q7에만"이었으나 비트별 배치 리서치로 확장됐다.
  // Q4(티저)·Q8(성공 축하)·Q10(인터스티셜)만 게임 자리가 아니다.
  const beatByGame: Record<string, number[]> = { sparkle: [5, 7], dodge: [5, 7] };
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    const allowed = beatByGame[slot.game] ?? [2, 5, 6, 7];
    assert.ok(
      allowed.includes(slot.afterQuestion),
      `${key}(${slot.game})가 어울리지 않는 Q${slot.afterQuestion}에 있다 — 허용 ${allowed}`,
    );
    assert.notEqual(slot.afterQuestion, 8, `${key}가 Q8(성공 축하)에 있다`);
  }
});

test("outro는 이야기를 서술하지 않는다 — 에코와 이중 내레이션 방지(§8.2)", () => {
  // Q5 뒤 다음 턴 첫 버블은 이미 카드별 에코로 교체된다
  // (companionTemplates.ts:196-199). outro가 또 서술하면 같은 장면을 두 번 듣는다.
  // 완벽한 판정은 불가하나, 서사 진행을 뜻하는 표현은 기계로 잡는다.
  const 서사표현 = ["길이 열", "길이 환", "갈 수 있", "앞이 환", "걸었어", "나아갔", "도착"];
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    for (const bad of 서사표현) {
      assert.ok(!slot.outro.includes(bad), `${key} outro가 이야기를 서술한다("${bad}") — 에코의 몫이다`);
    }
  }
});

test("Q10은 금지 — 인터스티셜(피날레 풀스크린)과 동시 개방", () => {
  assert.equal(isSlotAllowedAt(10), false);
});

test("Q4는 금지 — 티저 오퍼 턴(Q4에 답한 직후 오퍼 카드가 뜬다)", () => {
  assert.equal(PREVIEW_OFFER_AFTER_QUESTION, 5, "전제: 오퍼는 Q4에 답한 직후(=Q5 요청 경계)");
  assert.equal(isSlotAllowedAt(PREVIEW_OFFER_AFTER_QUESTION - 1), false);
  assert.equal(isSlotAllowedAt(4), false);
});

test("금지는 Q4·Q10 둘뿐 — 위기 비트 Q5·Q7도 허용된다", () => {
  // 초안은 "Q2·Q6·Q8만 유효"라 적었으나 미검증 가정이었다(2026-07-19 정정).
  // 실제 위기 비트는 Q5(obstaclePlay)·Q7(crisisSingle)이고 코드는 이미 허용한다.
  // spec: docs/superpowers/specs/2026-07-19-game-story-mapping.md §1
  for (const q of [2, 5, 6, 7, 8]) assert.equal(isSlotAllowedAt(q), true, `Q${q}`);
});

test("금지 구간에 슬롯을 저작해도 코드가 막는다 — 문서 규칙이 아니라 가드다", () => {
  // 24조합을 사람이 저작할 때 Q4·Q10이 들어가면 조용히 깨진다.
  // 그래서 규칙을 코드로 승격했다.
  const forbidden = { afterQuestion: 10, game: "sparkle" as const, intro: "", outro: "", reason: "" };
  const slots: Record<string, typeof forbidden> = { "test.0": forbidden };
  // gameSlotFor는 테이블을 직접 받지 않으므로 가드 함수로 검증
  assert.equal(isSlotAllowedAt(slots["test.0"].afterQuestion), false);
});

test("저작된 슬롯은 전부 허용 구간에 있다 — 지금 테이블 자체 검증", () => {
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    assert.ok(isSlotAllowedAt(slot.afterQuestion), `${key}가 금지 구간 Q${slot.afterQuestion}에 있다`);
  }
});

test("저작된 슬롯은 진입·복귀 카피가 비어 있지 않다", () => {
  // 카피가 없으면 아이가 왜 게임을 하는지 모르고, 결과가 이야기로 안 이어진다.
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    assert.ok(slot.intro.trim().length > 5, `${key} intro 비어 있음`);
    assert.ok(slot.outro.trim().length > 5, `${key} outro 비어 있음`);
    assert.ok(slot.reason.trim().length > 5, `${key} reason 비어 있음 — 검수 불가`);
  }
});

test("키 형식은 theme.seed", () => {
  for (const key of Object.keys(GAME_SLOTS)) {
    assert.match(key, /^[a-z]+\.[0-3]$/, `키 형식 위반: ${key}`);
  }
});

test("friendship.0=dodge, magic.2=sparkle — 두 게임이 슬롯 테이블에 공존", () => {
  const slot = gameSlotFor("friendship", 0, 5);
  assert.ok(slot, "friendship.0 Q5에 슬롯이 없다");
  assert.equal(slot.game, "dodge", "friendship.0이 dodge가 아니다");
  // magic.2는 sparkle(반짝이 팡, pop 대체) — 한 테이블에 sparkle·dodge가 공존
  assert.equal(gameSlotFor("magic", 2, 5)?.game, "sparkle");
});


// ── §11.2 카드 변형 ──────────────────────────────────────────────

test("resolveGameSlot: cardIdx=null(폴백 카드)이면 기본 카피 그대로 — §11.4 회귀 0", () => {
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    const r = resolveGameSlot(slot, null);
    assert.equal(r.intro, slot.intro, `${key}: 폴백에서 intro가 변형됐다`);
    assert.equal(r.outro, slot.outro, `${key}: 폴백에서 outro가 변형됐다`);
    assert.equal(r.variantParams, slot.variantParams, `${key}: 폴백에서 params가 변형됐다`);
  }
});

test("resolveGameSlot: 빈 변형({})은 기본 카피와 동일 — 기본 카피가 그 카드 편일 때", () => {
  const slot = GAME_SLOTS["magic.2"];
  const a = resolveGameSlot(slot, 0); // A "뿅뿅 터뜨리며" = 기본
  assert.equal(a.intro, slot.intro);
  assert.equal(a.playLabel, slot.playLabel);
  assert.equal(a.variantParams, undefined, "A는 burst 기본 — params 없음");
});

test("resolveGameSlot: magic.2 카드B = blow 변형(§11.2 유일한 순수 variant)", () => {
  const b = resolveGameSlot(GAME_SLOTS["magic.2"], 1);
  assert.equal(b.variantParams?.sparkleStyle, "blow");
  assert.ok(b.intro.includes("후") || b.intro.includes("바람"), "B intro가 '후~ 불기' 판타지가 아니다");
  assert.ok(b.playLabel && b.playLabel !== GAME_SLOTS["magic.2"].playLabel, "B playLabel이 카드를 안 따른다");
  assert.equal(b.game, "sparkle", "변형은 게임 종을 못 바꾼다 — 엔진 분기 오염 금지");
});

test("resolveGameSlot: friendship.1 카드A = 꽃잎 스킨(재저작), B = 도토리 기본", () => {
  const slot = GAME_SLOTS["friendship.1"];
  const a = resolveGameSlot(slot, 0);
  assert.equal(a.lureArt?.food, "petal", "A는 꽃잎을 놓는다(카드 재저작 §11.2)");
  assert.equal(a.lureArt?.target, "squirrel", "대상은 그대로 다람쥐");
  const b = resolveGameSlot(slot, 1);
  assert.equal(b.lureArt?.food, "acorn", "B는 기본 도토리");
});

test("variants 계약: 있으면 정확히 [A, B] 2개 — cardIdx 인덱스 가정(§11.2)", () => {
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    if (!slot.variants) continue;
    assert.equal(slot.variants.length, 2, `${key} variants가 2개가 아니다`);
  }
});

test("라이브 3슬롯 전부 variants 저작 — P0 성공기준(6경로)", () => {
  for (const key of ["magic.2", "friendship.0", "friendship.1"]) {
    assert.ok(GAME_SLOTS[key]?.variants, `${key}에 variants가 없다 — P0 6경로 미완`);
  }
});

test("변형 outro도 이야기를 서술하지 않는다 — 에코와 이중 내레이션 방지(§8.2·§11.2)", () => {
  const 서사표현 = ["길이 열", "길이 환", "갈 수 있", "앞이 환", "걸었어", "나아갔", "도착"];
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    for (const [i, v] of (slot.variants ?? []).entries()) {
      if (!v.outro) continue;
      for (const bad of 서사표현) {
        assert.ok(!v.outro.includes(bad), `${key} 변형[${i}] outro가 이야기를 서술한다("${bad}")`);
      }
    }
  }
});

test("게이트는 슬롯 테이블 하나뿐 — 테이블을 비우면 게임이 안 뜬다", () => {
  // flag(VITE_STORY_GAME)를 제거했다(2026-07-19). 중복 게이트였고 검증 조합만 2배로 만들었다.
  // 이제 "게임을 끄는 법"은 테이블을 비우는 것 하나다 — 그게 유일한 진실이어야 한다.
  const keys = Object.keys(GAME_SLOTS);
  assert.ok(keys.length > 0, "지금은 최소 1조합이 있어야 한다");
  // 테이블에 없는 조합은 어떤 질문에서도 null
  for (const q of [2, 6, 8]) {
    assert.equal(gameSlotFor("nature", 3, q), null, `없는 조합인데 Q${q}에서 슬롯이 나왔다`);
  }
});

// ── ST-B 배치1 슬롯 변형 resolve (reviewer 권고 — 라이브 3슬롯 선례와 동일한 전용 검증) ──

test("adventure.0 카드B = 구르기 이동 연출 변형(조작 불변) — A.0-5", () => {
  const slot = GAME_SLOTS["adventure.0"];
  assert.equal(slot.game, "dodge");
  assert.equal(slot.obstacleArt?.jumpOnly, true, "낙엽 더미는 점프 전용(시소 선례)");
  const b = resolveGameSlot(slot, 1);
  assert.equal(b.variantParams?.dodgeLocomotion, "roll", "카드B인데 구르기 연출이 아니다");
  const a = resolveGameSlot(slot, 0);
  assert.equal(a.variantParams, undefined, "카드A는 기본 이동");
});

test("adventure.1·2 스킨 채널 — 룩·배경·위험물이 슬롯 층에서 그대로 통과한다(R6)", () => {
  const a1 = resolveGameSlot(GAME_SLOTS["adventure.1"], 1);
  assert.equal(a1.sparkleArt?.look, "spray");
  assert.equal(a1.sparkleArt?.bg, "streamDay");
  assert.equal(a1.sparkleArt?.hazard, "pufferfish", "물보라 위험물은 복어(천둥 아님 — R6)");
  const a2 = resolveGameSlot(GAME_SLOTS["adventure.2"], 0);
  assert.equal(a2.sparkleArt?.hazard, "bee", "홀씨밭 위험물은 벌(R6)");
  assert.equal(a2.variantParams?.sparkleStyle, "blow", "adventure.2 카드A는 blow");
  assert.equal(resolveGameSlot(GAME_SLOTS["adventure.2"], 1).variantParams?.sparkleStyle, "waft", "카드B는 waft");
});

test("adventure.1 피날레 = 물보라 아치(무지개는 물속 부정합 — R6c)", () => {
  assert.equal(GAME_SLOTS["adventure.1"].sparkleArt?.finale, "splash");
  // 다른 sparkle 슬롯은 기본(무지개) — finale 미지정
  assert.equal(GAME_SLOTS["magic.2"].sparkleArt?.finale, undefined);
  assert.equal(GAME_SLOTS["adventure.2"].sparkleArt?.finale, undefined);
});

test("ST-B 배치2 스킨 4요소·변형 resolve (A.5)", () => {
  // magic.1 — slide 공통, B는 spark 궤적
  const m1a = resolveGameSlot(GAME_SLOTS["magic.1"], 0);
  const m1b = resolveGameSlot(GAME_SLOTS["magic.1"], 1);
  assert.equal(m1a.variantParams?.dodgeLocomotion, "slide");
  assert.equal(m1b.variantParams?.dodgeLocomotion, "slide");
  assert.equal(m1b.variantParams?.dodgeTrail, "spark");
  assert.equal(m1a.obstacleArt?.low, "spellbookPile");
  // magic.3 — B는 roll 재사용
  assert.equal(resolveGameSlot(GAME_SLOTS["magic.3"], 1).variantParams?.dodgeLocomotion, "roll");
  assert.equal(GAME_SLOTS["magic.3"].obstacleArt?.low, "jellyMound");
  // family.2 — B는 rainbow 궤적(카드 "무지개 사이로")
  assert.equal(resolveGameSlot(GAME_SLOTS["family.2"], 1).variantParams?.dodgeTrail, "rainbow");
  assert.equal(GAME_SLOTS["family.2"].obstacleArt?.low, "waterJet");
  // family.3 — 4요소 정합: 알람시계 위험물·별빛 피날레·밤 침실(무지개 부정합 선차단 — R6c 교훈)
  const f3 = GAME_SLOTS["family.3"];
  assert.equal(f3.sparkleArt?.hazard, "alarmClock");
  assert.equal(f3.sparkleArt?.finale, "starglow");
  assert.equal(f3.sparkleArt?.bg, "bedroomNight");
  assert.equal(resolveGameSlot(f3, 0).variantParams?.sparkleStyle, "blow");
  assert.equal(resolveGameSlot(f3, 1).variantParams?.sparkleStyle, "waft");
});

test("ST-B 배치3 스킨·변형 resolve (A.6)", () => {
  // friendship.2 — family.2 클러스터 재사용(waterJet·rainbow 궤적)
  assert.equal(GAME_SLOTS["friendship.2"].obstacleArt?.low, "waterJet");
  assert.equal(resolveGameSlot(GAME_SLOTS["friendship.2"], 1).variantParams?.dodgeTrail, "rainbow");
  // growth.0 — 첫 풀 dodge: 수레(high, 숙이기)+책더미(low), jumpOnly 아님
  const g0 = GAME_SLOTS["growth.0"];
  assert.equal(g0.obstacleArt?.high, "bookCart");
  assert.equal(g0.obstacleArt?.jumpOnly, undefined, "growth.0은 점프+숙이기 온전");
  assert.ok((g0.obstacleArt?.highOpening ?? 0) > 0, "수레 개구부 시각 정렬값 필요");
  // growth.1 — 커튼 + B roll / growth.3 — 자갈, 카피만 변형
  assert.equal(resolveGameSlot(GAME_SLOTS["growth.1"], 1).variantParams?.dodgeLocomotion, "roll");
  assert.equal(GAME_SLOTS["growth.3"].obstacleArt?.low, "pebbleCluster");
  assert.equal(resolveGameSlot(GAME_SLOTS["growth.3"], 1).variantParams, undefined, "growth.3 B는 카피만");
  // nature.1 — adventure.2 홀씨 클러스터 전체 재사용 + A blow/B burst
  const n1 = GAME_SLOTS["nature.1"];
  assert.equal(n1.sparkleArt?.hazard, "bee");
  assert.equal(n1.sparkleArt?.finale, undefined, "꽃밭 하늘 — 무지개 기본 유지(A.6 정합)");
  assert.equal(resolveGameSlot(n1, 0).variantParams?.sparkleStyle, "blow");
  assert.equal(resolveGameSlot(n1, 1).variantParams, undefined, "B는 burst 기본");
});

test("[ST-G G-1] dodge 9슬롯 리듬 프리셋 배정 — 3-3-3, 동일 스킨 차별화", () => {
  const expected: Record<string, "even" | "cluster" | "sprint"> = {
    "adventure.0": "even", "family.2": "even", "growth.0": "even",
    "magic.3": "cluster", "growth.1": "cluster", "friendship.0": "cluster",
    "magic.1": "sprint", "friendship.2": "sprint", "growth.3": "sprint",
  };
  const counts = { even: 0, cluster: 0, sprint: 0 };
  for (const [key, pat] of Object.entries(expected)) {
    const slot = GAME_SLOTS[key];
    assert.equal(slot.game, "dodge", `${key}가 dodge가 아니다`);
    assert.equal(slot.obstacleArt?.dodgePattern, pat, `${key} 프리셋 불일치`);
    counts[pat]++;
  }
  assert.deepEqual(counts, { even: 3, cluster: 3, sprint: 3 }, "3-3-3 분포가 아니다");
  // 동일 물줄기(waterJet) 스킨을 다른 리듬으로 차별화 — ST-G의 핵심 목적
  assert.equal(GAME_SLOTS["family.2"].obstacleArt?.low, "waterJet");
  assert.equal(GAME_SLOTS["friendship.2"].obstacleArt?.low, "waterJet");
  assert.notEqual(
    GAME_SLOTS["family.2"].obstacleArt?.dodgePattern,
    GAME_SLOTS["friendship.2"].obstacleArt?.dodgePattern,
    "같은 물줄기 스킨인데 리듬까지 같으면 '또 이거야'가 안 풀린다",
  );
  // 리듬 프리셋이 스킨 채널(variant)에 안 새는지 — resolveGameSlot 통과 후에도 유지
  assert.equal(resolveGameSlot(GAME_SLOTS["magic.3"], 1).obstacleArt?.dodgePattern, "cluster",
    "variant 통과 후 프리셋 유실");
});

test("[ST-G G-4] sparkle 5슬롯 거동 프리셋 배정 — 동일 홀씨 스킨 차별화", () => {
  const expected: Record<string, "bounce" | "drift" | "spiral"> = {
    "magic.2": "bounce", "adventure.1": "bounce",
    "family.3": "drift", "nature.1": "drift",
    "adventure.2": "spiral",
  };
  for (const [key, m] of Object.entries(expected)) {
    const slot = GAME_SLOTS[key];
    assert.equal(slot.game, "sparkle", `${key}가 sparkle가 아니다`);
    assert.equal(slot.sparkleArt?.motion, m, `${key} 거동 불일치`);
  }
  // adventure.2 vs nature.1 — 둘 다 홀씨(fluff/meadowDay/bee) 스킨인데 거동을 다르게
  const a2 = GAME_SLOTS["adventure.2"].sparkleArt;
  const n1 = GAME_SLOTS["nature.1"].sparkleArt;
  assert.equal(a2?.look, n1?.look, "전제: 둘 다 fluff");
  assert.equal(a2?.hazard, n1?.hazard, "전제: 둘 다 bee");
  assert.notEqual(a2?.motion, n1?.motion, "같은 홀씨 스킨인데 거동까지 같으면 '또 이거야'");
  // 거동이 variant(카드 blow 등) 통과 후에도 유지
  assert.equal(resolveGameSlot(GAME_SLOTS["magic.2"], 1).sparkleArt?.motion, "bounce",
    "variant 통과 후 거동 유실");
});

test("[ST-G G-2] dodge 점프 정점 수집 프리셋 — 2슬롯, pattern과 additive 공존", () => {
  const collectSlots = ["magic.1", "growth.1"];
  for (const key of collectSlots) {
    const slot = GAME_SLOTS[key];
    assert.equal(slot.game, "dodge", `${key}가 dodge가 아니다`);
    assert.equal(slot.obstacleArt?.dodgeCollect, true, `${key} 수집 프리셋 미설정`);
    assert.equal(slot.obstacleArt?.jumpOnly, true, `${key} collect는 jumpOnly와 함께여야(정점 수집물이 낮은 장애물 위)`);
    // G-1 리듬 프리셋과 공존(additive) — 서로 안 덮는다
    assert.ok(slot.obstacleArt?.dodgePattern, `${key} collect가 pattern을 덮었다(공존 실패)`);
  }
  // 나머지 dodge 슬롯엔 collect 없음(2슬롯만)
  const collectCount = Object.values(GAME_SLOTS).filter((s) => s.obstacleArt?.dodgeCollect).length;
  assert.equal(collectCount, 2, `collect 슬롯이 2개가 아니다: ${collectCount}`);
});

test("[T5] family.3 깃털은 기본 blow — 폴백·카드A=blow / 카드B=waft (절대 burst 안 함)", () => {
  assert.equal(resolveGameSlot(GAME_SLOTS["family.3"], null).variantParams?.sparkleStyle, "blow", "폴백(무카드)이 blow 아님 — 깃털이 터진다");
  assert.equal(resolveGameSlot(GAME_SLOTS["family.3"], 0).variantParams?.sparkleStyle, "blow");
  assert.equal(resolveGameSlot(GAME_SLOTS["family.3"], 1).variantParams?.sparkleStyle, "waft");
});

test("[ST-G G-5] sparkle 2단 팝 프리셋 — 2슬롯, motion과 additive 공존", () => {
  const twoStageSlots = ["magic.2", "adventure.1"];
  for (const key of twoStageSlots) {
    const slot = GAME_SLOTS[key];
    assert.equal(slot.game, "sparkle", `${key}가 sparkle가 아니다`);
    assert.equal(slot.sparkleArt?.twoStage, true, `${key} 2단 팝 미설정`);
    assert.ok(slot.sparkleArt?.motion, `${key} 2단 팝이 motion을 덮었다(공존 실패)`);
  }
  const twoStageCount = Object.values(GAME_SLOTS).filter((s) => s.sparkleArt?.twoStage).length;
  assert.equal(twoStageCount, 2, `2단 팝 슬롯이 2개가 아니다: ${twoStageCount}`);
});

test("[ST-G G-3] dodge 아치문 선택 — growth.0(dual)에만, jumpOnly 아님", () => {
  const g0 = GAME_SLOTS["growth.0"];
  assert.equal(g0.game, "dodge");
  assert.equal(g0.obstacleArt?.dodgeChoice, true, "growth.0 아치문 선택 미설정");
  // choice는 위(점프)/아래(숙이기) 둘 다 써야 하므로 jumpOnly면 안 된다
  assert.notEqual(g0.obstacleArt?.jumpOnly, true, "choice 슬롯이 jumpOnly면 선택이 무의미");
  assert.ok(g0.obstacleArt?.high, "choice엔 숙이기용 high 스킨 필요(dual)");
  // 1슬롯만
  const choiceCount = Object.values(GAME_SLOTS).filter((s) => s.obstacleArt?.dodgeChoice).length;
  assert.equal(choiceCount, 1, `아치문 선택 슬롯이 1개가 아니다: ${choiceCount}`);
  // G-1 리듬과 additive 공존
  assert.ok(g0.obstacleArt?.dodgePattern, "choice가 pattern을 덮었다");
});
