import { test } from "node:test";
import assert from "node:assert/strict";
import { gameSlotFor, isSlotAllowedAt, resolveGameSlot, slotBgKey, GAME_SLOTS } from "./gameSlots.ts";
import { CHARACTER_REVEAL_DEADLINE_QUESTION } from "./storyConstants.ts";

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

// [ADR-0016] intro/outro 카피 가드 테스트들은 필드 자체가 사라져 함께 소멸했다 —
// 이중 내레이션 방지는 이제 구조(셸이 말을 안 함)가 보장한다. 서사는 챗 팔레트가 전담.

test("Q10은 금지 — 인터스티셜(피날레 풀스크린)과 동시 개방", () => {
  assert.equal(isSlotAllowedAt(10), false);
});

test("[ADR-0045] Q1~Q2는 금지 — 리빌 편지가 그 턴을 쓴다", () => {
  assert.equal(CHARACTER_REVEAL_DEADLINE_QUESTION, 2, "전제: 리빌 마감은 Q2에 답한 직후");
  assert.equal(isSlotAllowedAt(1), false);
  assert.equal(isSlotAllowedAt(CHARACTER_REVEAL_DEADLINE_QUESTION), false);
});

test("[ADR-0045] Q4는 이제 허용 — 티저가 사라져 그 턴이 풀렸다(저작 슬롯은 전부 Q5라 실배치 변화 0)", () => {
  assert.equal(isSlotAllowedAt(4), true);
});

test("금지는 리빌 턴(Q1~Q2)·Q10뿐 — 위기 비트 Q5·Q7도 허용된다", () => {
  // 초안은 "Q2·Q6·Q8만 유효"라 적었으나 미검증 가정이었다(2026-07-19 정정).
  // 실제 위기 비트는 Q5(obstaclePlay)·Q7(crisisSingle)이고 코드는 이미 허용한다.
  // spec: docs/superpowers/specs/2026-07-19-game-story-mapping.md §1
  for (const q of [3, 4, 5, 6, 7, 8]) assert.equal(isSlotAllowedAt(q), true, `Q${q}`);
});

test("금지 구간에 슬롯을 저작해도 코드가 막는다 — 문서 규칙이 아니라 가드다", () => {
  // 24조합을 사람이 저작할 때 리빌 턴(Q1~Q2)·Q10이 들어가면 조용히 깨진다.
  // 그래서 규칙을 코드로 승격했다.
  const forbidden = { afterQuestion: 10, game: "sparkle" as const, reason: "" };
  const slots: Record<string, typeof forbidden> = { "test.0": forbidden };
  // gameSlotFor는 테이블을 직접 받지 않으므로 가드 함수로 검증
  assert.equal(isSlotAllowedAt(slots["test.0"].afterQuestion), false);
});

test("저작된 슬롯은 전부 허용 구간에 있다 — 지금 테이블 자체 검증", () => {
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    assert.ok(isSlotAllowedAt(slot.afterQuestion), `${key}가 금지 구간 Q${slot.afterQuestion}에 있다`);
  }
});

test("저작된 슬롯은 reason(검수 근거)이 비어 있지 않다", () => {
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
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

test("resolveGameSlot: cardIdx=null(폴백 카드)이면 슬롯 그대로 — §11.4 회귀 0", () => {
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    const r = resolveGameSlot(slot, null);
    assert.equal(r, slot, `${key}: 폴백에서 슬롯이 변형됐다`);
  }
});

test("resolveGameSlot: 빈 변형({})은 기본과 동일 — 기본이 이미 그 카드 편일 때", () => {
  const slot = GAME_SLOTS["magic.2"];
  const a = resolveGameSlot(slot, 0); // A "뿅뿅 터뜨리며" = 기본
  assert.equal(a.variantParams, undefined, "A는 burst 기본 — params 없음");
  assert.equal(a.sparkleArt, slot.sparkleArt, "스킨도 기본 그대로");
});

test("resolveGameSlot: magic.2 카드B = blow 변형(§11.2)", () => {
  const b = resolveGameSlot(GAME_SLOTS["magic.2"], 1);
  assert.equal(b.variantParams?.sparkleStyle, "blow");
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

test("variants가 남은 슬롯은 스킨/파라미터 변형이 실재한다 — 빈 쌍은 ADR-0016에서 정리", () => {
  // 카피 변형 소멸로 [{}, {}]가 된 쌍은 제거됐다. 남은 variants는 최소 한쪽에
  // 아트/파라미터가 있어야 한다 — 다시 빈 쌍이 생기면 죽은 무게다.
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    if (!slot.variants) continue;
    const meaningful = slot.variants.some((v) => Object.keys(v).length > 0);
    assert.ok(meaningful, `${key} variants가 양쪽 다 빈 객체 — 제거 대상`);
  }
  // 파라미터 변형의 대표 슬롯들은 여전히 저작돼 있다(§11.2 선례 보존)
  for (const key of ["magic.2", "friendship.1", "adventure.0"]) {
    assert.ok(GAME_SLOTS[key]?.variants, `${key}에 variants가 없다`);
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
  // magic.1 — slide 엔진(G9)으로 교체(카드 동사"미끄러져 내려가자"=조작 정합, 2-axis 감사).
  // 두 카드 모두 미끄럼이라 변형 불필요 — 폴백·카드A·카드B 모두 slide/마법탑 배경.
  const m1 = GAME_SLOTS["magic.1"];
  assert.equal(m1.game, "slide", "magic.1은 slide 엔진");
  assert.equal(m1.slideArt?.bg, "magicTower", "깜깜한 마법 탑 배경");
  assert.equal(m1.variants, undefined, "미끄럼 단일 — 변형 없음");
  assert.equal(m1.obstacleArt, undefined, "dodge 잔재 없음(엔진 교체)");
  assert.equal(resolveGameSlot(m1, 1).game, "slide", "카드B도 slide");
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
  assert.equal(resolveGameSlot(GAME_SLOTS["growth.3"], 1).variantParams, undefined, "growth.3 B는 연출 변형 없음");
  // nature.1 — adventure.2 홀씨 클러스터 전체 재사용 + A blow/B burst
  const n1 = GAME_SLOTS["nature.1"];
  assert.equal(n1.sparkleArt?.hazard, "bee");
  assert.equal(n1.sparkleArt?.finale, undefined, "꽃밭 하늘 — 무지개 기본 유지(A.6 정합)");
  assert.equal(resolveGameSlot(n1, 0).variantParams?.sparkleStyle, "blow");
  assert.equal(resolveGameSlot(n1, 1).variantParams, undefined, "B는 burst 기본");
});

test("[간격 균등 2026-07-26] dodge 8슬롯 전부 even — 폰에서 장애물이 붙어 보이던 문제", () => {
  // 옛 계약은 3-3-2(even/cluster/sprint)로 "같은 스킨을 리듬으로 차별화"였다. 두 가지가 바뀌었다.
  // ① 근본 문제: 장애물 **높이**는 화면 높이 %인데 스폰 **간격**은 화면 폭 %라, 세로 폰에서
  //    장애물이 화면 폭의 73%가 된다(390×844 실측 284px). 간격 31~62%보다 넓어 **항상 겹쳤다**.
  //    cluster는 끝판 빈틈이 9px까지 줄어 완전히 붙었다(사용자 판정 "두 개가 붙어 있잖아").
  // ② 차별화 근거 이동: 이제 dodge 8슬롯이 **각자 배경**을 가진다(B5). 간격 리듬으로 억지로
  //    가르지 않아도 "또 이거야"가 안 생긴다. 속도도 이미 오른다(반응 2.18s→1.43s).
  const dodgeSlots = Object.entries(GAME_SLOTS).filter(([, s]) => s.game === "dodge");
  assert.equal(dodgeSlots.length, 8, "dodge 슬롯 수가 8이 아니다");
  for (const [key, slot] of dodgeSlots) {
    assert.equal(slot.obstacleArt?.dodgePattern, "even", `${key} 간격이 균등하지 않다`);
  }

  // 쌍둥이 스킨(waterJet 2슬롯)은 이제 **배경**으로 갈린다 — 리듬이 하던 일을 배경이 이어받았다.
  const f2 = GAME_SLOTS["family.2"].obstacleArt;
  const fr2 = GAME_SLOTS["friendship.2"].obstacleArt;
  assert.equal(f2?.low, "waterJet");
  assert.equal(fr2?.low, "waterJet");
  assert.notEqual(f2?.bg, fr2?.bg, "같은 물줄기 스킨인데 배경까지 같으면 '또 이거야'가 안 풀린다");

  // 프리셋이 스킨 채널(variant)에 안 새는지 — resolveGameSlot 통과 후에도 유지
  assert.equal(resolveGameSlot(GAME_SLOTS["magic.3"], 1).obstacleArt?.dodgePattern, "even",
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

test("[ST-G G-2] dodge 점프 정점 수집 프리셋 — 1슬롯, pattern과 additive 공존", () => {
  // magic.1이 slide로 빠지며 collect는 growth.1 단독(2→1). 정점 수집은 dodge 잔여 슬롯에만.
  const collectSlots = ["growth.1"];
  for (const key of collectSlots) {
    const slot = GAME_SLOTS[key];
    assert.equal(slot.game, "dodge", `${key}가 dodge가 아니다`);
    assert.equal(slot.obstacleArt?.dodgeCollect, true, `${key} 수집 프리셋 미설정`);
    assert.equal(slot.obstacleArt?.jumpOnly, true, `${key} collect는 jumpOnly와 함께여야(정점 수집물이 낮은 장애물 위)`);
    // G-1 리듬 프리셋과 공존(additive) — 서로 안 덮는다
    assert.ok(slot.obstacleArt?.dodgePattern, `${key} collect가 pattern을 덮었다(공존 실패)`);
  }
  // 나머지 dodge 슬롯엔 collect 없음(1슬롯만)
  const collectCount = Object.values(GAME_SLOTS).filter((s) => s.obstacleArt?.dodgeCollect).length;
  assert.equal(collectCount, 1, `collect 슬롯이 1개가 아니다: ${collectCount}`);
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

test("배경을 가진 모든 슬롯에서 slotBgKey가 그 배경을 찾아낸다 — 채널 추가 시 누락 방지", () => {
  // 손으로 나열한 체인은 새 아트 채널이 생기면 조용히 썩는다(slide 누락 실사고).
  // 각 슬롯을 직접 훑어 bg를 가진 채널이 있으면 slotBgKey도 반드시 찾아야 한다.
  const missed: string[] = [];
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    const anyBg = Object.values(slot).some(
      (v) => v && typeof v === "object" && "bg" in v && (v as { bg?: string }).bg,
    );
    if (anyBg && !slotBgKey(slot)) missed.push(key);
  }
  assert.deepEqual(missed, [], "bg를 가졌는데 slotBgKey가 못 찾은 슬롯");
});

test("slide 슬롯(magic.1)의 배경을 찾는다 — 실제 누락 사고 회귀 가드", () => {
  assert.equal(slotBgKey(GAME_SLOTS["magic.1"]), "magicTower");
});

test("배경이 없는 슬롯은 undefined", () => {
  const noBg = Object.values(GAME_SLOTS).find(
    (s) => !Object.values(s).some((v) => v && typeof v === "object" && "bg" in v && (v as { bg?: string }).bg),
  );
  if (noBg) assert.equal(slotBgKey(noBg), undefined);
});

test("dodge 슬롯은 전부 '진행할수록 변하는 세계'를 갖는다", () => {
  // dodge는 월드가 초당 38~58% 흐르는 탓에 발밑 자국 같은 **누적 오브젝트가 불가능**하다
  // (DodgeGame.tsx 상단). 그래서 축적 신호가 화면 전체 연출(dodgeGlow)뿐인데,
  // 2026-07-26까지 8슬롯 중 walkPathDawn **1곳만** 켜져 있었다 — 나머지 7개는 아무리 잘해도
  // 세계가 그대로였다. dodge는 24슬롯의 1/3이라 그 대부분이 축적 없이 돌던 셈이다.
  // 새 dodge 슬롯을 저작할 때 이걸 빠뜨리면 여기서 잡힌다.
  const missing: string[] = [];
  for (const [key, slot] of Object.entries(GAME_SLOTS)) {
    // as const 필수 — 없으면 number[]로 추론돼 resolveGameSlot의 `0 | 1`과 안 맞는다.
    // npm test는 타입을 안 보고 지나가므로 CI의 typecheck에서만 터진다.
    for (const card of [0, 1] as const) {
      const r = resolveGameSlot(slot, card);
      if (r.game !== "dodge") continue;
      if (!r.obstacleArt?.dodgeGlow) missing.push(`${key} card${card === 0 ? "A" : "B"}`);
    }
  }
  assert.deepEqual(missing, [], `세상 변화(dodgeGlow)가 없는 dodge 슬롯: ${missing.join(", ")}`);
});
