import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCompanionSystemBase, buildCompanionTurnGuide, themeAnchor, renderCompanionRecent, verbatimValueOptionsForBeat, buildCompanionSystemBaseV2, buildCompanionTurnGuideV2 } from "./companionQuestion.ts";
import { deriveGameState, deriveGameStateV2 } from "./companionGameState.ts";
import { buildDefaultScenePlan } from "./companionScenePlan.ts";

// ── renderCompanionRecent (Phase 1a: 상태-기억상실 방지) ──────────────────────
test("renderCompanionRecent: 캐릭터 자기 직전 say(question)까지 포함 — 아이 답만이 아님", () => {
  const prev = [
    { question: "안녕! 나는 루비야! 뭐 하고 놀까?", answer: "나무 사이로 가보자" },
    { question: "드디어 인형을 구출했어! 어떻게 축하할까?", answer: "다 같이 춤추자" },
  ];
  const out = renderCompanionRecent(prev, "sprout");
  assert.match(out, /나:/); // 캐릭터 자기 say 렌더
  assert.match(out, /구출했어/); // 직전 say 내용 포함(되감김 방지 근거)
  assert.match(out, /다 같이 춤추자/); // 아이 선택도 포함
  assert.match(out, /이미 이룬 건 다시 하지 마/); // 재추적 금지 지시
});
test("renderCompanionRecent: 빈 입력 안전 + say 40자 클립", () => {
  assert.equal(renderCompanionRecent([], "sprout"), "");
  const longSay = "가".repeat(80);
  const out = renderCompanionRecent([{ question: longSay, answer: "응" }], "sprout");
  assert.ok(out.includes("…")); // 40자 초과 클립
});
import { GOAL_HINT, HELPER_HINT, paletteFor, challengeSetForBeat } from "./companionPalette.ts";

// 테스트 헬퍼: previousAnswers를 특정 비트까지 채운 GameState 파생.
function stateFor(answers: Array<{ question: string; answer: string }>, theme: string) {
  return deriveGameState(answers, theme);
}

// ── system base ──────────────────────────────────────────────────────────────

test("system base: 1인칭 강제 + 3인칭 금지 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /1인칭/, "1인칭 규칙");
  assert.match(s, /3인칭/, "3인칭 서술 금지 명시");
});

test("system base: 아이를 이름으로 부름", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /이름.*불러|호명|아이 이름/, "아이 이름 호명");
});

test("system base: Sprout=2-3 버블 형식", () => {
  assert.match(buildCompanionSystemBase("sprout"), /2-3/, "Sprout 2-3 버블");
});

test("system base: Strong=3-4 버블 형식", () => {
  assert.match(buildCompanionSystemBase("strong"), /3-4/, "Strong 형식");
});

test("system base: per-request 이름 없음(캐시 안정) — '별이'·'지은' 하드코딩 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("별이") && !s.includes("지은"), "구체 이름은 user content에");
});

// ── D5: 새 JSON 계약 (say:string[] / choices:{display,value} / hintType) ──────

test("system base: JSON 계약 = say(배열) + choices(display/value) + hintType 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /say/, "say 필드");
  assert.match(s, /choices/, "choices 필드");
  assert.match(s, /display/, "display 키");
  assert.match(s, /value/, "value 키");
  assert.match(s, /hintType/, "hintType 필드");
  // say = 버블 배열, 마지막 원소 = 질문
  assert.match(s, /버블|배열/, "say는 버블 배열");
  assert.match(s, /마지막.*질문|질문.*마지막/, "say 마지막 원소 = 질문");
});

test("system base: choices = 정확히 2개 (Sprout) 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /2개|정확히 2/, "choices 2개 계약");
});

test("system base: display=이모지 UI용 / value=순수 텍스트 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /이모지/, "display 이모지 언급");
  assert.match(s, /순수 텍스트|book-gen|이모지 없/, "value 순수 텍스트 언급");
});

// ── P2: 첫 버블 = 선택의 인과 결과 + 감정 (judge: choice→consequence 단절 해소) ──

test("system base: 첫 버블 = 인과 신호어로 선택 결과 서술 + 감정 (감정만 금지)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/하니까|그러자/.test(s), "인과 신호어('~하니까/그러자') 지시 없음");
  assert.match(s, /결과/, "선택의 '결과' 서술 지시 없음");
});

// ── P8: choices = 마지막 질문에 대한 두 대답 (질문↔카드 결합 — story-hints ★계약 포팅) ──

test("system base: choices는 마지막 질문에 대한 서로 다른 두 대답이어야 함을 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/질문에 대한.*대답|질문.*두 대답/.test(s), "질문↔choices 결합 규칙 없음");
});

test("system base: 설렘형 긴장 (공포 0)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/조마조마|두근|될까 말까|설렘/.test(s), "설렘형 긴장");
  assert.ok(/공포/.test(s), "공포 0 명시");
});

test("system base: 출력은 JSON만 (마크다운/설명 금지)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /JSON/, "JSON 출력");
  assert.match(s, /마크다운|설명 금지|JSON만|오직/, "JSON 외 금지");
});

// ── D4: 제거 심볼 부재 확인 (base 안에 옛 룰 문자열 없음) ──────────────────────

test("system base: 제거된 옛 룰 문자열 부재 (dilemma/dream/honor-override/anti-repetition)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("dilemma"), "dilemma 부재");
  assert.ok(!s.includes("dream"), "dream 부재");
  assert.ok(!s.includes("honor"), "honor-override 부재");
  assert.ok(!/hints 계약/.test(s), "옛 hints 계약(선택 기반으로 대체) 부재");
  assert.ok(!/grounded-open|빈 위임|선택지 나열/.test(s), "grounded-open/빈위임/선택지나열 룰 부재");
});

// ── D5: 캐싱 하한 — base 길이 (하한 + 상한) ────────────────────────────────────

test("length budget: base 캐싱 하한(≥1300) + 상한(<2800)", () => {
  const base = buildCompanionSystemBase("sprout");
  // D5: OpenAI 캐싱 임계 ≥1024 토큰 프리픽스. 한글 위주 프롬프트에서
  //   1 토큰 ≈ 1자 근사 → 문자수 하한 1300으로 임계 여유 확보.
  // 상한 2800 (R4 2300 → R5 상향): 동료 톤·거짓인과 방지·display 호응·의성어 다양화 계약 추가분.
  //   base는 캐시 프리픽스라 증가분의 실비용 ≈ 캐시 히트 0.1x 요율 — 품질 대비 수용.
  assert.ok(base.length >= 1300, `base ${base.length}자 (캐싱 하한 1300 미달 — 정체성/계약 하드룰 축소됨)`);
  assert.ok(base.length < 2800, `base ${base.length}자 (상한 2800 초과)`);
});

// ── turn guide ───────────────────────────────────────────────────────────────

test("turn guide: 이름 주입 (heroName + childName)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 2, heroName: "별이", childName: "지은", theme: "adventure", state: stateFor([], "adventure"), isLastQuestion: false });
  assert.match(g, /별이/, "주인공 이름");
  assert.match(g, /지은/, "아이 이름");
});

test("변주시드 Fix: Q1 guide는 배경명을 '이름 그대로' 말하라고 지시 (역파생 계약화)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 1, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([], "adventure"), isLastQuestion: false });
  assert.ok(/이름 그대로/.test(g), "배경명 verbatim 지시 없음 — 역파생이 '희망' 상태");
});

test("turn guide: Q1(도입 action)은 인사·소개, 옛날이야기 서술 금지", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 1, heroName: "별이", childName: "지은", theme: "adventure", state: stateFor([], "adventure"), isLastQuestion: false });
  assert.match(g, /안녕|인사|소개/, "첫인사");
  assert.match(g, /어느 날|옛날이야기/, "옛날이야기 서술 금지 명시");
});

// ── Gate B 프롬프트 수정 (P1·P3~P7·P10) — judge 4.9 실측 근거 ─────────────────

test("P1 close(Q10): 마지막 행동 질문 지시 + 미래 설문 금지 명시", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 10, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([], "adventure"), isLastQuestion: true });
  assert.match(g, /마지막 행동/, "마지막 행동 질문 지시 없음");
  assert.ok(/미래 설문|또 뭐 하고 싶어.*금지|설문.*금지/.test(g), "미래 설문 금지 문구 없음");
});

test("P1 해소(Q9): 여운 행동 질문 지시 + 빈 질문 금지", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 9, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([], "adventure"), isLastQuestion: false });
  assert.ok(/이제 뭐 할까.*금지|빈 질문 금지/.test(g), "빈 질문('이제 뭐 할까?') 금지 문구 없음");
});

test("P3 위기1(Q5): 위기 성격별 조마조마 (들킴형 예시 포함, '무서워' 고정 아님)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 5, heroName: "토토", childName: "민준", theme: "family", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }, { question: "q3", answer: "깜짝 파티" }, { question: "q4", answer: "할머니" }], "family"), isLastQuestion: false });
  assert.match(g, /들키면 어떡해/, "들킴형 조마조마 예시 없음");
  assert.ok(/무섭지 않은 위기|위기 성격/.test(g), "위기 성격 적응 지시 없음");
});

test("P4 위기2(Q7): 예시 복붙 금지 — 테마에 맞는 새 장난 지시", () => {
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "보물 찾기" }, { question: "q4", answer: "강아지" },
    { question: "q5", answer: "밧줄을 꽉 잡고 영차 빠져나오기" }, { question: "q6", answer: "c" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 7, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor(answers, "adventure"), isLastQuestion: false });
  assert.ok(/그대로 쓰지 마|복붙 금지|새 장난을 지어내/.test(g), "예시 복붙 금지 문구 없음");
});

test("P5 절정(Q8): 같이 외치는 리추얼 포함", () => {
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "보물 찾기" }, { question: "q4", answer: "강아지" },
    { question: "q5", answer: "s" }, { question: "q6", answer: "c" }, { question: "q7", answer: "s2" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 8, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor(answers, "adventure"), isLastQuestion: false });
  assert.ok(/같이 외치|하나, 둘, 셋/.test(g), "합창 리추얼 지시 없음");
});

test("P6 goal(Q3): 질문에 시스템 단어(목표/고르다) 금지 지시", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 3, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }], "adventure"), isLastQuestion: false });
  assert.ok(/시스템 단어 금지|'목표'.*금지|목표.*단어.*금지/.test(g), "메타 단어 금지 지시 없음");
});

test("P7 helper(Q4): 조력자 이름 규칙 (주인공·아이 이름 재사용 금지)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 4, heroName: "토토", childName: "민준", theme: "family", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }, { question: "q3", answer: "깜짝 파티" }], "family"), isLastQuestion: false });
  assert.ok(/이름 재사용 금지|종류로 불러|이름.*붙이지 마/.test(g), "조력자 이름 규칙 없음");
});

test("P10 위기 비트: 대안 value에 구체 명사 포함 지시", () => {
  const g5 = buildCompanionTurnGuide({ questionNumber: 5, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }, { question: "q3", answer: "보물 찾기" }, { question: "q4", answer: "강아지" }], "adventure"), isLastQuestion: false });
  assert.ok(/구체.*명사|명사 1개/.test(g5), "대안 value 명사 지시 없음(위기1)");
});

// ── P9: 재탕 금지 + 콜백 예외 (judge: Q9 "꽃 찾아보자" Q1 회귀) ────────────────

test("P9: allChoices 주입 시 이전 답 목록 + 재탕 금지 + 콜백 권장 렌더", () => {
  const g = buildCompanionTurnGuide({
    questionNumber: 9, heroName: "루비", childName: "지은", theme: "adventure",
    state: stateFor([], "adventure"), isLastQuestion: false,
    allChoices: ["꽃 찾기", "노래 부르기", "보물 찾기"],
  });
  assert.match(g, /꽃 찾기/, "이전 답 목록 렌더 없음");
  assert.ok(/재탕 금지/.test(g), "재탕 금지 문구 없음");
  assert.ok(/콜백|새 행동/.test(g), "콜백 예외(권장) 문구 없음");
});

test("P9: allChoices 미전달/빈 배열이면 재탕 블록 없음 (기존 호출 무해)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 2, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([], "adventure"), isLastQuestion: false });
  assert.ok(!/재탕 금지/.test(g), "allChoices 없이도 재탕 블록이 렌더됨");
});

test("P9: 항목 20자 클립 + 최근 10개 캡", () => {
  const long = "가".repeat(40);
  const many = Array.from({ length: 12 }, (_, i) => `답${i + 1}`);
  const g = buildCompanionTurnGuide({
    questionNumber: 6, heroName: "루비", childName: "지은", theme: "adventure",
    state: stateFor([], "adventure"), isLastQuestion: false,
    allChoices: [...many, long],
  });
  assert.ok(!g.includes(long), "40자 답이 클립 없이 그대로 렌더됨");
  assert.ok(!g.includes("답1 ") && !g.includes(`"답1"`), "10개 캡 초과분(오래된 답1)이 렌더됨");
  assert.match(g, /답12/, "최근 답이 빠짐");
});

// ── Round 4 (S1~S6) — 웹 실측: 끊긴 힌트·질문 중첩·버블 비약·예시 복붙 ─────────

test("S1(프롬프트): 중간 버블 질문 금지 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/중간 버블.*(질문|물음표).*(금지|딱 1개)|물음표는.*딱 1개/.test(s), "중간 버블 질문 금지 없음");
});

test("S2: display 계약 = 완결된 구 + 질문 호응 + 끊긴 말 금지 (4~6글자 제한 제거)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("4~6글자"), "4~6글자 제한 잔존 (끊긴 힌트의 원인)");
  assert.ok(/완결된/.test(s), "완결된 구 계약 없음");
  assert.ok(/끊긴 말/.test(s), "끊긴 말 금지 없음");
  assert.ok(/대답이 되게|그대로 대답/.test(s), "display 질문 호응 계약 없음");
});

test("S3(프롬프트): 카드 대상은 장면에 먼저 구체적으로 정의", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/장면에 먼저/.test(s), "카드 대상 선반영 규칙 없음");
});

test("S4: 버블 서사 규칙 — 버블당 사건 하나 + 단계적 정체 공개", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/사건 하나|사건 1개/.test(s), "버블당 사건 규칙 없음");
  assert.ok(/자세히 보니|단계적/.test(s), "단계적 공개 규칙 없음");
});

test("S5: 예시 복붙 전역 금지 + goal 가이드 복붙 예시 제거", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/그대로 출력 금지|참고용/.test(s), "예시 복붙 금지 없음");
  const g = buildCompanionTurnGuide({ questionNumber: 3, heroName: "코코", childName: "민준", theme: "magic", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }], "magic"), isLastQuestion: false });
  assert.ok(!g.includes("어느 쪽부터 가볼까"), "복붙 실측된 예시('어느 쪽부터 가볼까') 잔존");
});

test("S6: base 예시에서 '방귀 뿡' 제거 + 위기2 장난=해결 수단 인과", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("방귀 뿡"), "base display 예시에 방귀 잔존 (복붙 원인)");
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "별빛 켜기" }, { question: "q4", answer: "꼬마 요정" },
    { question: "q5", answer: "s" }, { question: "q6", answer: "c" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 7, heroName: "코코", childName: "민준", theme: "magic", state: stateFor(answers, "magic"), isLastQuestion: false });
  assert.ok(/장난.*(푸는|해결)|풀리는 그림/.test(g), "장난-위기 인과 지시 없음 (메롱이 열쇠를 어떻게 잡나)");
});

// ── Round 3 (R2·R3·R5) — magic 인과 잔존 + 사장님 실측 후속 ───────────────────

test("R5: turn guide에 themeAnchor 주입 + 테마 밖 클리셰 소품 금지", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 2, heroName: "토토", childName: "민준", theme: "family", state: stateFor([{ question: "q1", answer: "a" }], "family"), isLastQuestion: false });
  assert.match(g, /가족 이야기/, "family themeAnchor 미주입");
  assert.ok(/테마 밖|클리셰/.test(g) && /금지/.test(g), "테마 밖 클리셰 소품 금지 문구 없음");
});

test("R2: Q6(위기1 다음 턴) guide에 직전 crisis 주입 + 해소 명시 강제", () => {
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "보물 찾기" }, { question: "q4", answer: "강아지" },
    { question: "q5", answer: "노래 부르며 달래기" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 6, heroName: "루비", childName: "민준", theme: "adventure", state: stateFor(answers, "adventure"), isLastQuestion: false });
  assert.match(g, /진흙 구덩이/, "직전 crisis(위기1) 미주입"); // goalIndex(보물 찾기)=0 → sets[0]
  assert.ok(/풀렸는지|해소|반전/.test(g), "위기 해소 명시 지시 없음");
});

test("R2: Q8(위기2 다음 턴) guide에 위기2 crisis 주입", () => {
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "보물 찾기" }, { question: "q4", answer: "강아지" },
    { question: "q5", answer: "밧줄을 꽉 잡고 영차 빠져나오기" }, { question: "q6", answer: "c" },
    { question: "q7", answer: "엉덩이 춤으로 웃기기" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 8, heroName: "루비", childName: "민준", theme: "adventure", state: stateFor(answers, "adventure"), isLastQuestion: false });
  assert.match(g, /거대한 곰/, "직전 crisis(위기2 = sets[1]) 미주입");
  assert.ok(/풀렸는지|해소|반전/.test(g), "위기 해소 명시 지시 없음");
});

test("R2: 위기 직후가 아닌 턴(Q3)에는 해소 블록 없음", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 3, heroName: "루비", childName: "민준", theme: "adventure", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }], "adventure"), isLastQuestion: false });
  assert.ok(!/위기 해소 명시/.test(g), "위기 직후가 아닌데 해소 블록 렌더");
});

test("R3: 위기2(Q7)에 테마 소품 기반 장난 + 동일 개그 반복 금지", () => {
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "깜짝 파티" }, { question: "q4", answer: "할머니" },
    { question: "q5", answer: "s" }, { question: "q6", answer: "c" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 7, heroName: "토토", childName: "민준", theme: "family", state: stateFor(answers, "family"), isLastQuestion: false });
  assert.ok(/테마.*소품|소품.*엮어|세계의 소품/.test(g), "테마 소품 기반 장난 지시 없음");
  assert.ok(/엉덩이 춤만|같은 개그|반복 금지/.test(g), "동일 개그 반복 금지 없음");
});

test("R4(프롬프트): static base value 계약 = 질문에 대답되는 완결 행동구", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/완결 행동구|대답이 되는|대답되는/.test(s), "value 완결 행동구 계약 없음");
});

// ── Round 5 (Sprout 마감): 실측 4건 + judge 3차 잔존 부채 ─────────────────────

test("R5-E: 동료 대등 톤 — '아이 = 감독' 제거, 단짝·우리-화법·네 덕분", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("아이 = 감독"), "'아이 = 감독' 잔존 — 동료 대등으로 전환 필요");
  assert.ok(/단짝|동료/.test(s), "동료/단짝 정체성 없음");
  assert.ok(/네 덕분/.test(s), "선택 공로('네 덕분') 표현 없음");
  assert.ok(/우리/.test(s), "우리-화법 없음");
});

test("R5-B: 거짓 인과 방지 — 우연한 새 사건은 시간 연결어 + 아이 탓 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/하던 그때|바로 그때/.test(s), "시간 연결어 대안 없음");
  assert.ok(/탓/.test(s), "아이 탓 금지 문구 없음");
});

test("R5-B2: display 질문 유형 호응 — 행동 질문은 행동어 종결, 부사·도구 종결 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/행동어로 끝/.test(s), "행동어 종결 규칙 없음");
  assert.ok(/살살/.test(s), "부사 종결 반례('살살') 없음");
});

test("R5-J2: 의성어 풀 확대 + 두 턴 연속 재사용 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/폴짝폴짝|둥실둥실|사르르/.test(s), "의성어 풀 확대 안 됨 (고정 4개가 반복의 근원 — judge 실측)");
  assert.ok(/연속.*(금지|쓰지 마)|같은 의성어/.test(s), "의성어 연속 재사용 금지 없음");
});

test("R5-A: base display 예시에서 '반짝이는 곳' 제거 (복붙 앵커 3곳 중 1)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("반짝이는 곳"), "base 예시 '반짝이는 곳' 잔존");
});

test("R5-A: Q2(일상)·Q3(goal) 가이드에 '반짝' 하드코딩 없음 (반짝 앵무새 해소)", () => {
  const q2 = buildCompanionTurnGuide({ questionNumber: 2, heroName: "별이", childName: "민준", theme: "nature", state: stateFor([{ question: "q1", answer: "a" }], "nature"), isLastQuestion: false });
  const q3 = buildCompanionTurnGuide({ questionNumber: 3, heroName: "별이", childName: "민준", theme: "nature", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }], "nature"), isLastQuestion: false });
  assert.ok(!/반짝/.test(q2), "Q2 가이드 반짝 잔존");
  assert.ok(!/반짝/.test(q3), "Q3 가이드 반짝 잔존");
});

test("R5-J3: goal 비트도 첫 버블 = 직전 선택 결과로 열기", () => {
  const q3 = buildCompanionTurnGuide({ questionNumber: 3, heroName: "별이", childName: "민준", theme: "adventure", state: stateFor([{ question: "q1", answer: "a" }, { question: "q2", answer: "b" }], "adventure"), isLastQuestion: false });
  assert.ok(/직전 선택|하니까/.test(q3), "goal 비트 즉각반영 지시 없음 (judge 3차)");
});

test("R5-J1: 위기2 장난 씨앗 — 테마·시드 로테이션 주입 (엉덩이춤 수렴 차단)", () => {
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "별빛 켜기" }, { question: "q4", answer: "꼬마 요정" },
    { question: "q5", answer: "s" }, { question: "q6", answer: "c" },
  ];
  const g0 = buildCompanionTurnGuide({ questionNumber: 7, heroName: "별이", childName: "민준", theme: "magic", state: stateFor(answers, "magic"), isLastQuestion: false });
  const g1 = buildCompanionTurnGuide({ questionNumber: 7, heroName: "별이", childName: "민준", theme: "magic", state: stateFor(answers, "magic"), isLastQuestion: false, variationSeed: 1 });
  assert.ok(/장난 씨앗/.test(g0), "장난 씨앗 주입 없음");
  assert.notEqual(g0, g1, "시드가 달라도 같은 씨앗 — 로테이션 안 됨");
  assert.ok(/변형·창작|변형하거나/.test(g0), "변형·창작 허용 문구 없음");
});

test("R5-len: Q7(위기2+장난씨앗) worst-case < 1000자 (6테마 — reviewer 실측 회귀)", () => {
  const longAns = (s: string) => s.padEnd(25, "가");
  const answers = [
    { question: "q1", answer: longAns("숲속을 신나게 탐험하기") },
    { question: "q2", answer: longAns("궁금한 곳 살펴보기") },
    { question: "q3", answer: "지도 조각 모아 붙이기" },
    { question: "q4", answer: "모험가 친구" },
    { question: "q5", answer: longAns("밧줄을 꽉 잡고 영차 빠져나오기") },
    { question: "q6", answer: longAns("씩씩하게 앞으로 가보기") },
  ];
  for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    const g = buildCompanionTurnGuide({
      questionNumber: 7, heroName: "루비루비", childName: "민준민준", theme,
      state: stateFor(answers, theme), isLastQuestion: false,
      allChoices: answers.map((a) => a.answer), variationSeed: 3,
    });
    assert.ok(g.length < 1000, `${theme} Q7 worst-case ${g.length}자 (한도 1000)`);
  }
});

test("R5-A: Q1 가이드에도 '반짝' 하드코딩 없음 (잔존 1건 — reviewer)", () => {
  const q1 = buildCompanionTurnGuide({ questionNumber: 1, heroName: "별이", childName: "민준", theme: "nature", state: stateFor([], "nature"), isLastQuestion: false });
  assert.ok(!/반짝/.test(q1), "Q1 가이드 반짝 잔존");
});

test("R5-C: close — display도 계획 선언('또 오자!')이 아니라 지금 하는 행동", () => {
  const q10 = buildCompanionTurnGuide({ questionNumber: 10, heroName: "별이", childName: "민준", theme: "nature", state: stateFor([], "nature"), isLastQuestion: true });
  assert.ok(/계획 선언|지금 하는 행동/.test(q10), "close display 행동형 규칙 없음");
});

// ── 팔레트 개편: 위기2 ①/② 톤 정합 (준비된 해결도 웃기게) ────────────────────

test("위기2(Q7): ①(준비된 해결)도 웃긴 말투로 voicing — ②와 톤 부조화 해소", () => {
  const answers = [
    { question: "q1", answer: "a" }, { question: "q2", answer: "b" },
    { question: "q3", answer: "별빛 켜기" }, { question: "q4", answer: "꼬마 요정" },
    { question: "q5", answer: "s" }, { question: "q6", answer: "c" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 7, heroName: "코코", childName: "민준", theme: "magic", state: stateFor(answers, "magic"), isLastQuestion: false });
  assert.ok(/①.*웃긴 말투|준비된 해결.*웃/.test(g), "① 유머 voicing 지시 없음");
});

// ── verbatimValueOptionsForBeat: goal/helper 비트 verbatim 계약 옵션 ───────────

test("verbatimValueOptionsForBeat: Q3(goal)→GOAL_HINT, Q4(helper)→HELPER_HINT, 그 외→undefined", () => {
  const goals = GOAL_HINT.adventure.split("·").map((s) => s.trim());
  const helpers = HELPER_HINT.magic.split("·").map((s) => s.trim());
  assert.deepEqual(verbatimValueOptionsForBeat(3, "adventure"), goals);
  assert.deepEqual(verbatimValueOptionsForBeat(4, "magic"), helpers);
  assert.equal(verbatimValueOptionsForBeat(1, "adventure"), undefined);
  assert.equal(verbatimValueOptionsForBeat(5, "adventure"), undefined); // challenge는 자유 대안 허용
  assert.equal(verbatimValueOptionsForBeat(10, "adventure"), undefined);
});

test("verbatimValueOptionsForBeat: 알 수 없는 테마 → adventure 폴백", () => {
  const goals = GOAL_HINT.adventure.split("·").map((s) => s.trim());
  assert.deepEqual(verbatimValueOptionsForBeat(3, "no-such-theme"), goals);
});

// ── Q2(일상): 호기심/두근 flavor + 유형4(직관투표) 톤 (차트 감정층 잔여 구현) ──

test("turn guide: Q2(일상)는 호기심/두근 flavor — 상승(모험/신남) 라벨과 구분", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 2, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([{ question: "q1", answer: "a1" }], "adventure"), isLastQuestion: false });
  assert.match(g, /일상 · 호기심\/두근/, "일상 비트 감정 flavor 라벨");
  assert.ok(!g.includes("모험/신남"), "상승 비트용 모험/신남 라벨 미사용");
  assert.ok(/뭘까|뭐지|궁금/.test(g), "직관투표(유형4)형 호기심 유도 어휘");
});

test("turn guide: Q6(상승)은 모험/신남 flavor 유지 (Q2 분기와 독립)", () => {
  const answers = [
    { question: "q1", answer: "a1" },
    { question: "q2", answer: "a2" },
    { question: "q3", answer: "보물 찾기" },
    { question: "q4", answer: "강아지" },
    { question: "q5", answer: "밧줄을 꽉 잡고 영차 빠져나오기" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 6, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor(answers, "adventure"), isLastQuestion: false });
  assert.match(g, /상승 · 모험\/신남/, "상승 비트 flavor 유지");
});

test("turn guide: 배경 팔레트 = paletteFor(theme) 주입 (THEME_BACKGROUNDS 아님)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 2, heroName: "루비", childName: "지은", theme: "family", state: stateFor([], "family"), isLastQuestion: false });
  const bg = paletteFor("family").backgrounds;
  assert.ok(bg.some((b) => g.includes(b)), `family 팔레트 배경 주입 (${bg.join("/")})`);
});

test("turn guide: 옛 angle 파라미터 흔적 없음", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 2, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([], "adventure"), isLastQuestion: false });
  assert.ok(!/역할역전|공모|예측깨기|리추얼|roleReversal|conspiracy|predictionBreak|ritual/.test(g), "angle 없음");
});

// ── goal 비트: GOAL_HINT verbatim을 choice value로 지시 (Task 3 concern 해소) ──

test("turn guide: goal 비트(Q3)는 시드 로테이션 후보 2개만 verbatim 주입 (기본 seed=0 → 앞 2개)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 3, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([{ question: "q1", answer: "a1" }, { question: "q2", answer: "a2" }], "adventure"), isLastQuestion: false });
  const goals = GOAL_HINT.adventure.split("·").map((s) => s.trim());
  assert.ok(g.includes(goals[0]) && g.includes(goals[1]), "seed=0 후보(앞 2개) 주입");
  assert.ok(!g.includes(goals[2]) && !g.includes(goals[3]), "로테이션 밖 후보가 주입됨 (2개만 제시해야 변주 결정론)");
  assert.match(g, /그대로|verbatim|정확히|원문/, "value=옵션 원문 그대로 지시");
});

test("변주시드: goal 비트 seed=2 → 후보 = opts[2]·opts[3]", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 3, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([{ question: "q1", answer: "a1" }, { question: "q2", answer: "a2" }], "adventure"), isLastQuestion: false, variationSeed: 2 });
  const goals = GOAL_HINT.adventure.split("·").map((s) => s.trim());
  assert.ok(g.includes(goals[2]) && g.includes(goals[3]), "seed=2 후보 주입");
  assert.ok(!g.includes(goals[0]) && !g.includes(goals[1]), "seed=0 후보가 남아 있음");
});

test("변주시드: helper 비트 seed=3 → 후보 = opts[3]·opts[0] (wrap)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 4, heroName: "루비", childName: "지은", theme: "magic", state: stateFor([{ question: "q1", answer: "a1" }, { question: "q2", answer: "a2" }, { question: "q3", answer: "별빛 켜기" }], "magic"), isLastQuestion: false, variationSeed: 3 });
  const helpers = HELPER_HINT.magic.split("·").map((s) => s.trim());
  assert.ok(g.includes(helpers[3]) && g.includes(helpers[0]), "wrap 후보 주입");
  assert.ok(!g.includes(helpers[1]) && !g.includes(helpers[2]), "로테이션 밖 후보 잔존");
});

test("turn guide: helper 비트(Q4)는 시드 로테이션 후보 2개만 주입 (기본 seed=0 → 앞 2개)", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 4, heroName: "루비", childName: "지은", theme: "magic", state: stateFor([{ question: "q1", answer: "a1" }, { question: "q2", answer: "a2" }, { question: "q3", answer: "별빛 켜기" }], "magic"), isLastQuestion: false });
  const helpers = HELPER_HINT.magic.split("·").map((s) => s.trim());
  assert.ok(g.includes(helpers[0]) && g.includes(helpers[1]), "seed=0 후보(앞 2개) 주입");
  assert.ok(!g.includes(helpers[2]) && !g.includes(helpers[3]), "로테이션 밖 후보가 주입됨");
});

// ── challenge 비트: challengeSet.solution+item + 대안 1개 ──────────────────────

test("turn guide: challenge 비트(Q5=위기1)는 challengeSet crisis+solution 주입", () => {
  const theme = "adventure";
  // Q3 goal 답 = "보물 찾기" (GOAL_HINT.adventure의 0번) → goalIndex 0 → 위기1=sets[0]
  const answers = [
    { question: "q1", answer: "a1" },
    { question: "q2", answer: "a2" },
    { question: "q3", answer: "보물 찾기" },
    { question: "q4", answer: "강아지" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 5, heroName: "루비", childName: "지은", theme, state: stateFor(answers, theme), isLastQuestion: false });
  const set = challengeSetForBeat(theme, 0, 0); // goalIndex 0, 위기1
  assert.ok(g.includes(set.crisis), `crisis 주입: "${set.crisis}"`);
  assert.ok(g.includes(set.solution) || g.includes(set.item), `solution/item 주입: "${set.solution}" / "${set.item}"`);
  assert.match(g, /대안|다른/, "대안 1개 지시");
});

test("turn guide: challenge 비트(Q7=위기2)는 goalIndex+1 세트 사용", () => {
  const theme = "adventure";
  const answers = [
    { question: "q1", answer: "a1" },
    { question: "q2", answer: "a2" },
    { question: "q3", answer: "보물 찾기" }, // goalIndex 0
    { question: "q4", answer: "강아지" },
    { question: "q5", answer: "s5" },
    { question: "q6", answer: "s6" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 7, heroName: "루비", childName: "지은", theme, state: stateFor(answers, theme), isLastQuestion: false });
  const set = challengeSetForBeat(theme, 0, 1); // 위기2 = sets[(0+1)%4]
  assert.ok(g.includes(set.crisis), `위기2 crisis 주입: "${set.crisis}"`);
});

// ── climax / close ────────────────────────────────────────────────────────────

test("turn guide: climax 비트(Q8)는 목표 달성 지시", () => {
  const answers = Array.from({ length: 7 }, (_, i) => ({ question: `q${i + 1}`, answer: i === 2 ? "보물 찾기" : `a${i + 1}` }));
  const g = buildCompanionTurnGuide({ questionNumber: 8, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor(answers, "adventure"), isLastQuestion: false });
  assert.match(g, /달성|이뤄|해냈|절정|목표/, "climax 달성 지시");
});

test("turn guide: close 비트(Q10, isLastQuestion) 따뜻한 마무리", () => {
  const answers = Array.from({ length: 9 }, (_, i) => ({ question: `q${i + 1}`, answer: `a${i + 1}` }));
  const g = buildCompanionTurnGuide({ questionNumber: 10, heroName: "루비", childName: "지은", theme: "family", state: stateFor(answers, "family"), isLastQuestion: true });
  assert.ok(/마무리|따뜻|닫|안녕|또/.test(g), "마지막 처리");
  assert.ok(!/새 탐험|새 모험|새로운 모험/.test(g) || /금지/.test(g), "새 모험 제안 금지");
});

// ── 선택된 goal/helper 상태 주입 (불변식: 이야기 내내 유지) ─────────────────────

test("turn guide: 선택된 goal이 상태로 주입됨 (이후 비트에 유지)", () => {
  const theme = "adventure";
  const answers = [
    { question: "q1", answer: "a1" },
    { question: "q2", answer: "a2" },
    { question: "q3", answer: "보물 찾기" },
    { question: "q4", answer: "강아지" },
    { question: "q5", answer: "s5" },
  ];
  const g = buildCompanionTurnGuide({ questionNumber: 6, heroName: "루비", childName: "지은", theme, state: stateFor(answers, theme), isLastQuestion: false });
  assert.ok(g.includes("보물 찾기"), "선택된 goal 주입");
  assert.ok(g.includes("강아지"), "선택된 helper 주입");
});

// ── length budget (turn) ──────────────────────────────────────────────────────

test("length budget: worst-case(Q8 위기해소노트 + pastChoices 7개 20자캡 + 긴 상태) < 1000자", () => {
  const longAns = (s: string) => s.padEnd(25, "가"); // 20자 클립 대상
  const answers = [
    { question: "q1", answer: longAns("숲속을 신나게 탐험하기") },
    { question: "q2", answer: longAns("반짝이는 곳 살펴보기") },
    { question: "q3", answer: "지도 조각 모아 붙이기" }, // 현행 팔레트 최장 goal 옵션 (worst-case 충실도)
    { question: "q4", answer: "모험가 친구" },
    { question: "q5", answer: longAns("밧줄을 꽉 잡고 영차 빠져나오기") },
    { question: "q6", answer: longAns("씩씩하게 앞으로 가보기") },
    { question: "q7", answer: longAns("엉덩이 춤으로 웃기기") },
  ];
  for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    const g = buildCompanionTurnGuide({
      questionNumber: 8, heroName: "루비루비", childName: "민준민준", theme,
      state: stateFor(answers, theme), isLastQuestion: false,
      allChoices: answers.map((a) => a.answer),
    });
    assert.ok(g.length < 1000, `${theme} Q8 worst-case ${g.length}자 (한도 1000)`);
  }
});

test("length budget: turn guide < 1000자", () => {
  const g = buildCompanionTurnGuide({ questionNumber: 5, heroName: "루비", childName: "지은", theme: "adventure", state: stateFor([{ question: "q1", answer: "a1" }, { question: "q2", answer: "a2" }, { question: "q3", answer: "보물 찾기" }, { question: "q4", answer: "강아지" }], "adventure"), isLastQuestion: false });
  assert.ok(g.length < 1000, `turn ${g.length}자`);
});

// ── themeAnchor (보존) ────────────────────────────────────────────────────────

test("themeAnchor: 6테마 각각 다른 문자열 + 폴백", () => {
  assert.ok(themeAnchor("magic").includes("마법"));
  assert.ok(themeAnchor("friendship").includes("우정") || themeAnchor("friendship").includes("함께"));
  assert.notEqual(themeAnchor("magic"), themeAnchor("adventure"));
  assert.ok(themeAnchor("nature").includes("자연") || themeAnchor("nature").includes("숲"));
  assert.ok(themeAnchor("family").includes("가족"));
  assert.ok(themeAnchor("growth").includes("배움") || themeAnchor("growth").includes("성장"));
  assert.equal(themeAnchor("존재안함"), themeAnchor("adventure")); // 안전 폴백
});

// ── V2 — say+slots 계약 + 장면 스크립트 ─────────────────────────────────────────

test("V2 static base: 캐싱 프리픽스 하한(한글 1자≈1토큰 근사, 1600자 플로어) + 계약 키워드", () => {
  const base = buildCompanionSystemBaseV2();
  assert.ok(base.length >= 1600, `${base.length}자 — D5 캐싱 하한 미달 위험`);
  for (const kw of ["say", "slots", "물음표", "1인칭", "JSON"]) assert.ok(base.includes(kw), kw);
});
test("V2 turn guide: 장면 컨텍스트 주입 + 비트 강제 셋업 부재", () => {
  const plan = buildDefaultScenePlan("adventure", 0);
  const state = deriveGameStateV2([], "adventure", 0);
  const g1 = buildCompanionTurnGuideV2({ questionNumber: 1, heroName: "코코", childName: "지은", theme: "adventure", plan, state, variationSeed: 0 });
  assert.ok(g1.includes(plan.scenes[0].stage));
  assert.ok(!g1.includes("웃긴 생각")); // 구 강제 셋업 지시 제거 확인
});
test("V2 turn guide Q5(Tier1 위기): 위기·causalLine·슬롯 지시 없음", () => {
  const plan = buildDefaultScenePlan("adventure", 0);
  const answers = [
    { question: "q1", answer: "a1" }, { question: "q2", answer: "a2" },
    { question: "q3", answer: "보물 찾기", optionId: "adventure.goal.0" },
    { question: "q4", answer: "강아지랑 함께 가기", optionId: "adventure.helper.0" },
  ];
  const state = deriveGameStateV2(answers, "adventure", 0);
  const g5 = buildCompanionTurnGuideV2({ questionNumber: 5, heroName: "코코", childName: "지은", theme: "adventure", plan, state, variationSeed: 0 });
  assert.ok(g5.includes("진흙")); // goal.0 → cs0 위기
  assert.ok(g5.includes("slots를 출력하지 마")); // Tier1은 슬롯 없음
});

