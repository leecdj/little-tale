/**
 * companionGameState.test.ts — TDD: RED → GREEN
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ③ + D6 + D10
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  deriveGameState,
  deriveInjectedMustInclude,
} from "./companionGameState.ts";
import { PALETTES } from "./companionPalette.ts";

// ── coreStems replica (beatEnricher.ts) ──────────────────────────────────────
function coreStems(phrase: string): string[] {
  return String(phrase ?? "")
    .split(/\s+/)
    .map((t) => t.replace(/(이야|야|를|을|과|와|가|이|은|는|에게|에|도|해줘|줘)+$/u, ""))
    .filter((t) => t.length >= 2);
}

// ── 헬퍼: 10개 선택 답변 생성 ────────────────────────────────────────────────

/**
 * adventure 테마용 10개 완전 답변 배열을 생성한다.
 * Q3 = goal 답, Q4 = helper 답 (D6 기준).
 */
function makeAdventureAnswers(
  goalAnswer = "보물 찾기",
  helperAnswer = "강아지",
): Array<{ question: string; answer: string }> {
  return [
    { question: "Q1 도입",   answer: "숲속을 탐험하자" },           // Q1 action
    { question: "Q2 일상",   answer: "시냇가에서 놀았어" },          // Q2 action
    { question: "Q3 계기",   answer: goalAnswer },                   // Q3 goal
    { question: "Q4 조력자", answer: helperAnswer },                 // Q4 helper
    { question: "Q5 위기1",  answer: "밧줄을 꽉 잡고 영차 빠져나오기" },    // Q5 challenge
    { question: "Q6 상승",   answer: "계속 앞으로 나아갔어" },      // Q6 action
    { question: "Q7 위기2",  answer: "손전등으로 놀래켰어" },       // Q7 challenge
    { question: "Q8 절정",   answer: "드디어 보물을 찾았어!" },     // Q8 climax
    { question: "Q9 해소",   answer: "친구와 함께 쉬었어" },        // Q9 action
    { question: "Q10 마무리", answer: "또 오자!" },                  // Q10 close
  ];
}

// ── deriveGameState: 기본 동작 ────────────────────────────────────────────────

test("deriveGameState — adventure 10개 완전 답변: goal === Q3 답", () => {
  const answers = makeAdventureAnswers("아기 동물 구출", "파랑새");
  const state = deriveGameState(answers, "adventure");
  assert.strictEqual(state.goal, "아기 동물 구출");
});

test("deriveGameState — adventure 10개 완전 답변: helper === Q4 답", () => {
  const answers = makeAdventureAnswers("보물 찾기", "다람쥐");
  const state = deriveGameState(answers, "adventure");
  assert.strictEqual(state.helper, "다람쥐");
});

test("deriveGameState — background = paletteFor(theme).backgrounds[0]", () => {
  const answers = makeAdventureAnswers();
  const state = deriveGameState(answers, "adventure");
  assert.strictEqual(state.background, PALETTES.adventure.backgrounds[0]);
});

test("deriveGameState — lastChoice = 마지막 답변 (Q10)", () => {
  const answers = makeAdventureAnswers();
  const state = deriveGameState(answers, "adventure");
  assert.strictEqual(state.lastChoice, answers[answers.length - 1].answer);
});

test("deriveGameState — facedChallenges 챌린지 비트(Q5, Q7) 인덱스 포함", () => {
  const answers = makeAdventureAnswers();
  const state = deriveGameState(answers, "adventure");
  // Q5=index 4, Q7=index 6 (0-based 배열 인덱스)
  assert.ok(state.facedChallenges.includes(4), `facedChallenges에 4(Q5) 없음: ${JSON.stringify(state.facedChallenges)}`);
  assert.ok(state.facedChallenges.includes(6), `facedChallenges에 6(Q7) 없음: ${JSON.stringify(state.facedChallenges)}`);
});

// ── D6 — 비트 q번호 기준: 배열 위치 하드코딩 아님 ───────────────────────────

test("D6 — goal/helper는 src='goal'/'helper' 비트의 답 (배열 인덱스 하드코딩 X)", () => {
  // Q3 = goal, Q4 = helper (BEATS_SPROUT 기준)
  const answers = makeAdventureAnswers("무지개 폭포 찾아가기", "모험가 친구");
  const state = deriveGameState(answers, "adventure");
  assert.strictEqual(state.goal, "무지개 폭포 찾아가기");
  assert.strictEqual(state.helper, "모험가 친구");
});

// ── 부분 answers (진행 중 대화) ──────────────────────────────────────────────

test("부분 answers(Q1·Q2만 — 3개 미만): goal undefined, helper undefined, 오류 없음", () => {
  const partialAnswers = [
    { question: "Q1", answer: "숲속을 탐험하자" },
    { question: "Q2", answer: "시냇가에서 놀았어" },
  ];
  let state: ReturnType<typeof deriveGameState>;
  assert.doesNotThrow(() => {
    state = deriveGameState(partialAnswers, "adventure");
  });
  assert.strictEqual(state!.goal, undefined);
  assert.strictEqual(state!.helper, undefined);
});

test("부분 answers(Q1~Q3만): goal 있음, helper undefined", () => {
  const partialAnswers = [
    { question: "Q1", answer: "숲속을 탐험하자" },
    { question: "Q2", answer: "시냇가에서 놀았어" },
    { question: "Q3 계기", answer: "비밀 지도 완성" },
  ];
  const state = deriveGameState(partialAnswers, "adventure");
  assert.strictEqual(state.goal, "비밀 지도 완성");
  assert.strictEqual(state.helper, undefined);
});

test("부분 answers(Q1~Q4): goal·helper 모두 있음", () => {
  const partialAnswers = [
    { question: "Q1", answer: "도입" },
    { question: "Q2", answer: "탐색" },
    { question: "Q3", answer: "보물 찾기" },
    { question: "Q4", answer: "강아지" },
  ];
  const state = deriveGameState(partialAnswers, "adventure");
  assert.strictEqual(state.goal, "보물 찾기");
  assert.strictEqual(state.helper, "강아지");
});

test("빈 answers: 기본값 반환, 오류 없음", () => {
  assert.doesNotThrow(() => {
    const state = deriveGameState([], "adventure");
    assert.strictEqual(state.goal, undefined);
    assert.strictEqual(state.helper, undefined);
    assert.deepStrictEqual(state.facedChallenges, []);
    assert.strictEqual(state.lastChoice, undefined);
  });
});

// ── 멱등성 (idempotent) ──────────────────────────────────────────────────────

test("멱등: 동일 입력으로 두 번 호출 → deepEqual 결과", () => {
  const answers = makeAdventureAnswers();
  const state1 = deriveGameState(answers, "adventure");
  const state2 = deriveGameState(answers, "adventure");
  assert.deepStrictEqual(state1, state2);
});

test("멱등: deriveInjectedMustInclude 두 번 호출 → deepEqual", () => {
  const answers = makeAdventureAnswers();
  const list1 = deriveInjectedMustInclude(answers, "adventure");
  const list2 = deriveInjectedMustInclude(answers, "adventure");
  assert.deepStrictEqual(list1, list2);
});

// ── 6테마 동작 확인 ──────────────────────────────────────────────────────────

test("family 테마 — background = '거실 소파'", () => {
  const answers = [
    { question: "Q1", answer: "거실에서 시작" },
    { question: "Q2", answer: "부엌을 돌아다녔어" },
    { question: "Q3", answer: "깜짝 파티" },
    { question: "Q4", answer: "강아지" },
  ];
  const state = deriveGameState(answers, "family");
  assert.strictEqual(state.background, PALETTES.family.backgrounds[0]);
  assert.strictEqual(state.goal, "깜짝 파티");
  assert.strictEqual(state.helper, "강아지");
});

test("magic 테마 — background = '마법 숲'", () => {
  const answers = [
    { question: "Q1", answer: "마법 숲 탐험" },
    { question: "Q2", answer: "마법사 탑 발견" },
    { question: "Q3", answer: "별빛 켜기" },
    { question: "Q4", answer: "꼬마 요정" },
  ];
  const state = deriveGameState(answers, "magic");
  assert.strictEqual(state.background, PALETTES.magic.backgrounds[0]);
});

// ── deriveInjectedMustInclude: D10 계약 ──────────────────────────────────────

test("D10 — 완전 10개 답변: mustInclude 5개 반환", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.strictEqual(list.length, 5, `5개여야 함: ${JSON.stringify(list)}`);
});

test("D10 — 각 항목이 coreStems ≥1 토큰 (≥2자) 보장", () => {
  const answers = makeAdventureAnswers("아기 동물 구출", "파랑새");
  const list = deriveInjectedMustInclude(answers, "adventure");
  for (const item of list) {
    const stems = coreStems(item);
    assert.ok(
      stems.length >= 1,
      `stem 실패: "${item}" → stems=${JSON.stringify(stems)}`,
    );
  }
});

test("D10 — 중복 없음", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  const list = deriveInjectedMustInclude(answers, "adventure");
  const unique = [...new Set(list)];
  assert.strictEqual(list.length, unique.length, `중복 있음: ${JSON.stringify(list)}`);
});

test("D10 — 부분 answers(Q1~Q3만): goal 포함, 5개 미만 가능", () => {
  const partialAnswers = [
    { question: "Q1", answer: "숲속을 탐험하자" },
    { question: "Q2", answer: "시냇가에서 놀았어" },
    { question: "Q3", answer: "보물 찾기" },
  ];
  assert.doesNotThrow(() => {
    const list = deriveInjectedMustInclude(partialAnswers, "adventure");
    // 부분 상태: background + goal + item1 + item2 = 최대 4개 (helper 없음)
    assert.ok(list.length >= 1, "최소 1개 이상이어야 함");
    assert.ok(list.length <= 5, "최대 5개 이하여야 함");
  });
});

test("D10 — family 테마 완전 답변: coreStems 보장", () => {
  const answers = [
    { question: "Q1", answer: "거실에서" },
    { question: "Q2", answer: "부엌에서" },
    { question: "Q3", answer: "깜짝 파티" },
    { question: "Q4", answer: "강아지" },
    { question: "Q5", answer: "하트 편지" },
    { question: "Q6", answer: "계속" },
    { question: "Q7", answer: "포근한 담요" },
    { question: "Q8", answer: "성공!" },
    { question: "Q9", answer: "쉬었어" },
    { question: "Q10", answer: "또 오자!" },
  ];
  const list = deriveInjectedMustInclude(answers, "family");
  assert.strictEqual(list.length, 5);
  for (const item of list) {
    const stems = coreStems(item);
    assert.ok(stems.length >= 1, `family stem 실패: "${item}"`);
  }
});

test("D10 — 알 수 없는 테마 폴백: 오류 없음 + 반환값 있음", () => {
  const answers = makeAdventureAnswers();
  assert.doesNotThrow(() => {
    const list = deriveInjectedMustInclude(answers, "unknown_theme");
    assert.ok(list.length >= 1);
  });
});

// ── 변주 시드: 시작 배경 로테이션 + Q1 질문 역파생 (재플레이 변주) ─────────────

test("변주시드 — deriveGameState(_, _, seed=2): 시작 배경 = backgrounds[2]", () => {
  const state = deriveGameState([], "adventure", 2);
  assert.strictEqual(state.background, PALETTES.adventure.backgrounds[2]);
});

test("변주시드 — seed 미전달: backgrounds[0] (기존 동작 하위호환)", () => {
  const state = deriveGameState([], "adventure");
  assert.strictEqual(state.background, PALETTES.adventure.backgrounds[0]);
});

test("변주시드 — 범위 밖 seed(7)도 안전 (7%4=3)", () => {
  const state = deriveGameState([], "adventure", 7);
  assert.strictEqual(state.background, PALETTES.adventure.backgrounds[3]);
});

test("변주시드 — Q1 질문에 배경 이름이 있으면 역파생이 seed보다 우선 (resume 시드 소실 대비)", () => {
  const answers = [{ question: "안녕! 여기 깜깜 동굴 앞이야! 뭐 하고 놀까?", answer: "탐험하기" }];
  const state = deriveGameState(answers, "adventure", 0); // seed 0이지만 Q1이 동굴
  assert.strictEqual(state.background, "깜깜 동굴");
});

test("변주시드 Fix — Q1에 배경명이 없어도 seed가 전달되면 mustInclude 배경 = backgrounds[seed]", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  answers[0] = { question: "안녕! 정말 예쁜 곳이야! 뭐 하고 놀까?", answer: answers[0].answer }; // 배경명 리터럴 없음
  const list = deriveInjectedMustInclude(answers, "adventure", 2);
  assert.strictEqual(list[0], PALETTES.adventure.backgrounds[2], "seed가 백업으로 작동해야 함");
});

test("변주시드 — deriveInjectedMustInclude도 역파생 배경을 첫 항목으로", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  answers[0] = { question: "여기 초록 언덕이야! 뭐 하고 놀까?", answer: answers[0].answer };
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.strictEqual(list[0], "초록 언덕");
});

// ── 조건부 위기 앵커: 아이가 대안(②)을 고르면 대안이 앵커 (미등장 소품 강제 주입 방지) ──

test("위기 앵커 — Q5 답이 solution 원문이면 item 유지 (기존 동작)", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지"); // Q5 = "밧줄을 꽉 잡고 영차 빠져나오기"
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.ok(list.includes("밧줄"), `solution 선택인데 item(밧줄) 없음: ${JSON.stringify(list)}`);
});

test("위기 앵커 — Q5 답이 대안(소품 무관)이면 item 대신 아이의 대안 텍스트 포함", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  answers[4] = { question: "Q5 위기1", answer: "커다란 나뭇가지 잡고 나오기" }; // 밧줄 안 씀
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.ok(!list.includes("밧줄"), `대안 선택인데 미등장 소품(밧줄) 주입: ${JSON.stringify(list)}`);
  assert.ok(list.includes("커다란 나뭇가지 잡고 나오기"), `아이의 대안이 앵커에 없음: ${JSON.stringify(list)}`);
});

test("위기 앵커 — 답이 item stem을 포함한 변형이면 item 유지", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  answers[4] = { question: "Q5 위기1", answer: "밧줄로 그네 만들며 건너기" }; // 밧줄 재사용
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.ok(list.includes("밧줄"), `item stem 포함 답인데 item(밧줄) 없음: ${JSON.stringify(list)}`);
});

test("위기 앵커 — 대안에 ≥2자 stem이 없으면 item 폴백 (D10 계약 유지)", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  answers[4] = { question: "Q5 위기1", answer: "야 해" }; // stems 0개
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.ok(list.includes("밧줄"), `stem 없는 대안인데 item 폴백 안 됨: ${JSON.stringify(list)}`);
  assert.ok(!list.includes("야 해"), "stem 없는 텍스트가 앵커로 주입됨");
});

test("위기 앵커 — Q7(위기2)도 동일 규칙 (대안이면 대안 텍스트)", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지"); // set1 item = 손전등
  answers[6] = { question: "Q7 위기2", answer: "엉덩이 춤으로 곰 웃기기" };
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.ok(!list.includes("손전등"), `대안 선택인데 미등장 소품(손전등) 주입: ${JSON.stringify(list)}`);
  assert.ok(list.includes("엉덩이 춤으로 곰 웃기기"), "위기2 대안이 앵커에 없음");
});

test("위기 앵커 — 대안 텍스트가 item 이름을 우연히 포함하면 item으로 분류 (self-bounded 현 동작 문서화)", () => {
  // reviewer 지적: substring 매칭의 false-positive — 결과는 구버전 동작(item 주입)으로
  // 되돌아갈 뿐 새 실패 모드는 아님. 이 테스트는 그 동작을 고정 문서화한다.
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  answers[4] = { question: "Q5 위기1", answer: "밧줄 말고 나뭇가지로 건너기" }; // '밧줄' 포함
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.ok(list.includes("밧줄"), "item 이름 포함 답 → item 앵커 (현 동작)");
  assert.ok(!list.includes("밧줄 말고 나뭇가지로 건너기"), "대안 텍스트는 앵커로 중복 주입되지 않음");
});

// ── deriveInjectedMustInclude — 반환 순서 검증 ──────────────────────────────

test("D10 — 첫 번째 항목 = background", () => {
  const answers = makeAdventureAnswers("보물 찾기", "강아지");
  const list = deriveInjectedMustInclude(answers, "adventure");
  assert.strictEqual(list[0], PALETTES.adventure.backgrounds[0]);
});

// ── Fix 1: 1자 stem 필터 (D10 강제) ─────────────────────────────────────────

test("D10 Fix1 — goal/helper 1자 입력('나') 필터: 결과에 포함되지 않음", () => {
  // goal = "나" (1자 → coreStems 0개 → 필터 대상)
  const answers = makeAdventureAnswers("나", "나");
  const list = deriveInjectedMustInclude(answers, "adventure");

  assert.ok(
    !list.includes("나"),
    `1자 입력 "나"가 mustInclude에 포함됨: ${JSON.stringify(list)}`,
  );

  // 모든 반환값은 ≥2자 stem ≥1개 보장
  for (const item of list) {
    const stems = coreStems(item);
    assert.ok(
      stems.length >= 1,
      `stem 없는 항목 포함: "${item}" → stems=${JSON.stringify(stems)}`,
    );
  }
});

// ── V2: optionId resolve + deterministic mustInclude ─────────────────────────

import { deriveGameStateV2, deriveInjectedMustIncludeV2 } from "./companionGameState.ts";
import { PALETTES_V2 } from "./companionPalette.ts";

const A = PALETTES_V2.adventure;
const answersUpTo = (n: number) => [
  { question: "숲속 산책길이야! 뭘 하고 놀까?", answer: "나뭇잎 배 띄우기", optionId: "t2.q1.a" },
  { question: "뭐부터 볼까?", answer: "반짝이는 벌레 먼저 보기", optionId: "t2.q2.a" },
  { question: "뭐부터 해 볼까?", answer: A.goals[1].value, optionId: A.goals[1].id },
  { question: "누구랑 같이 갈까?", answer: A.helpers[2].value, optionId: A.helpers[2].id },
  { question: A.challengeSets[1].crisisQuestion, answer: A.challengeSets[1].solutions[0].value, optionId: A.challengeSets[1].solutions[0].id },
].slice(0, n);

test("V2: optionId로 goal/helper/solution resolve", () => {
  const s = deriveGameStateV2(answersUpTo(5), "adventure", 0);
  assert.equal(s.goalId, "adventure.goal.1");
  assert.equal(s.goal, A.goals[1].label);         // goal 텍스트 = label(명사형)
  assert.equal(s.helperId, "adventure.helper.2");
  assert.deepEqual(s.solutionIds, ["adventure.cs1.s0"]);
});
test("V2: optionId 없으면 레거시 텍스트 매칭 폴백(기존 세션 안전)", () => {
  const legacy = [
    { question: "숲속 산책길!", answer: "숨은 보물 찾기" },
    { question: "뭘까?", answer: "반짝반짝" },
    { question: "골라!", answer: "보물 찾기" },   // 구 GOAL_HINT verbatim
  ];
  const s = deriveGameStateV2(legacy, "adventure", 0);
  assert.equal(s.goal, "보물 찾기");
  assert.equal(s.goalId, undefined);
});
test("V2 mustInclude: [배경, goal.label, helper.label, item...] — ID 직조회·중복 제거", () => {
  const mi = deriveInjectedMustIncludeV2(answersUpTo(5), "adventure", 0);
  assert.ok(mi.includes("숲속 산책길"));
  assert.ok(mi.includes(A.goals[1].label));
  assert.ok(mi.includes(A.helpers[2].label));
  assert.ok(mi.includes(A.challengeSets[1].solutions[0].item));
  assert.equal(new Set(mi).size, mi.length);
});

test("V2: 크로스-테마 optionId 무시 — 다른 테마 label이 mustInclude에 유입되지 않음", () => {
  const answers = [
    { question: "q1", answer: "a1" }, { question: "q2", answer: "a2" },
    { question: "q3", answer: "소원 꽃을 활짝 피우기", optionId: "magic.goal.2" },
  ];
  const s = deriveGameStateV2(answers, "adventure", 0);
  assert.equal(s.goalId, undefined);
  const mi = deriveInjectedMustIncludeV2(answers, "adventure", 0);
  assert.ok(!mi.includes("소원 꽃 피우기"));
});
test("V2: 자유입력 goal + optionId 위기 혼합 — v2(위기 1개)는 앵커 보충 없이 1개만", () => {
  // [골든템플릿 v2 2026-07-14] 6테마 전 시드가 v2 이관 완료(obstaclePlay 보유) → 2앵커 보충 분기(companionGameState.ts:236-249)는
  //   현재 데이터로는 도달 불가(episodeFor가 항상 obstaclePlay 있는 에피소드를 반환). v2 단일위기 분기(같은 파일 229-235)가
  //   실제 실행되는 경로이므로 그 계약(1개만, 보충 없음)을 검증한다.
  const A = PALETTES_V2.nature;
  const allItems = A.challengeSets.flatMap((cs) => cs.solutions.map((so) => so.item));
  const answers = [
    { question: "q1", answer: "단풍 언덕에서 놀자" }, { question: "q2", answer: "놀기" },
    { question: "q3", answer: "그냥 놀고 싶어" }, { question: "q4", answer: "혼자 갈래" },
    { question: A.challengeSets[1].crisisQuestion, answer: A.challengeSets[1].solutions[0].value, optionId: "nature.cs1.s0" },
  ];
  const mi = deriveInjectedMustIncludeV2(answers, "nature", 3);
  const anchors = mi.filter((x) => allItems.includes(x));
  assert.equal(anchors.length, 1);
  assert.equal(new Set(anchors).size, 1);
});

// ── [완전저작 spec 2026-07-07 §④] lastOptionId ──────────────────────────────

test("deriveGameStateV2 — lastOptionId는 마지막 답의 optionId (풀 종류 무관)", () => {
  const s = deriveGameStateV2([
    { question: "q1", answer: "a1", optionId: "magic.play.0" },
    { question: "q2", answer: "a2", optionId: "magic.explore.0.a" },
  ], "magic", 0);
  assert.equal(s.lastOptionId, "magic.explore.0.a");
});

test("deriveGameStateV2 — optionId 없으면 lastOptionId undefined", () => {
  const s = deriveGameStateV2([{ question: "q", answer: "a" }], "magic", 0);
  assert.equal(s.lastOptionId, undefined);
});
