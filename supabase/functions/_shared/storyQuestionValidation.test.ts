import { test } from "node:test";
import assert from "node:assert/strict";
import { validateGeneratedStoryQuestion, validateCompanionOutput, validateCompanionSayV2, parseSlots } from "./storyQuestionValidation.ts";

const base = {
  keywords: [],
  isFirstQuestion: false,
  isLastQuestion: false,
  phase: "C" as const,
  level: "sprout" as const,
  companionNative: true,
  heroName: "별이",
};

test("companion: 3인칭 주어면 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "별이는 문을 열었어. 지은아, 나 어떻게 할까?" } as never);
  assert.ok(!r.ok, "3인칭 '별이는' 검출");
});

test("companion: 발견형 질문이면 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "나 지금 숲에 있어. 나무 사이에 무엇이 있을까?" } as never);
  assert.ok(!r.ok, "발견형 검출");
});

test("companion: 1인칭+행동질문이면 통과", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "지은아, 네 덕분에 문이 열렸어! 나 앞에 어두운 길이 보여. 지은아 나 어떻게 갈까?" } as never);
  assert.ok(r.ok, `통과해야: ${r.reasons.join(",")}`);
});

test("companion: '무슨 색일까?'는 통과(발견형 과잉거부 방지)", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "지은아, 네가 문을 열어줬어! 나 앞에 반짝이는 게 보여. 지은아 저건 무슨 색일까?" } as never);
  assert.ok(r.ok, `통과해야: ${r.reasons.join(",")}`);
});

test("companion: '무엇이 있을까?'는 여전히 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "나 지금 숲에 있어. 나무 사이에 무엇이 있을까?" } as never);
  assert.ok(!r.ok, "발견형 유지");
});

test("companion: heroName에 정규식 메타문자 있어도 throw 안 함", () => {
  const r = validateGeneratedStoryQuestion({ keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", level: "sprout", companionNative: true, heroName: "루비(별)", text: "지은아, 네 덕분에 문이 열렸어! 나 앞이 보여. 지은아 나 어떻게 갈까?" } as never);
  assert.ok(r.ok, `throw 없이 통과: ${r.reasons?.join(",")}`);
});

test("companion: 70/30 긴 대사(5문장) 열린질문 통과", () => {
  const t = "지은아, 나 빛을 따라왔더니 연못이 나왔어! 나 보트 타고 건너보고 싶어. 근데 물이 깊어서 조마조마해. 그래도 네가 있으니 괜찮아. 지은아, 우리 어떻게 건너볼까?";
  const r = validateGeneratedStoryQuestion({ text: t, keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, r.reasons.join());
});
test("companion: 3인칭 부분일치 오탐 없음('특별이' 통과)", () => {
  const t = "지은아, 특별이 반짝이는 문이 나왔어! 나 두근거려. 지은아, 왼쪽 갈까 오른쪽 갈까?";
  const r = validateGeneratedStoryQuestion({ text: t, keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, "heroName 부분일치 오탐: " + r.reasons.join());
});
test("companion: 3인칭 부분일치 오탐 — '특별이가'(hero 별이)는 통과", () => {
  const r = validateGeneratedStoryQuestion({ text: "지은아, 나 성으로 갔어! 특별이가 옆에 있어. 지은아, 왼쪽 갈까 오른쪽 갈까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, "특별이(별이 부분일치)를 3인칭으로 오탐하면 안 됨: " + r.reasons.join());
});
test("companion: 진짜 3인칭('별이가 갔어')는 여전히 실패", () => {
  const r = validateGeneratedStoryQuestion({ text: "별이가 문으로 갔어. 지은아 뭐 할까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(!r.ok);
});

test("companion say: 열린질문 통과, '선택지 나열' 실패", () => {
  const ok = validateGeneratedStoryQuestion({ text: "지은아, 네가 문을 열어줘서 방이 환해졌어! 나 저 반짝이는 상자에 다가가고 싶어. 지은아, 우리 저 상자를 어떻게 열어볼까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(ok.ok, ok.reasons.join());
  const menu = validateGeneratedStoryQuestion({ text: "지은아, 왼쪽으로 갈까 아니면 오른쪽으로 갈까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(!menu.ok, "A할까 B할까 메뉴는 실패해야");
});

test("companion: 이진메뉴 변형('노래를 부를까 아니면 춤을 출까?') 실패", () => {
  const r = validateGeneratedStoryQuestion({ text: "지은아, 우리 드디어 무대에 왔어! 지은아, 노래를 부를까 아니면 춤을 출까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(!r.ok, "노래/춤 이진메뉴는 실패해야");
});

test("companion: 단일 열린 '어떻게 건너볼까?' 과잉거부 없음", () => {
  const r = validateGeneratedStoryQuestion({ text: "지은아, 앞에 강이 나왔어! 나 건너가고 싶어. 지은아, 어떻게 건너볼까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "루비" });
  assert.ok(r.ok, "단일 열린질문 과잉거부: " + r.reasons.join());
});

// ── D3: validateCompanionOutput (say[] + choices[]) 검증 ──

test("validateCompanionOutput: join된 say에 3인칭 주어('루비가 갔어') → invalid (3인칭 회귀 방지)", () => {
  // isThirdPersonSubject는 주어+조사 바로 뒤에 서술 동사가 붙는 패턴을 검출.
  // "루비가 갔어" — 조사 가 바로 뒤에 종결 동사(갔) → 패턴 일치.
  const r = validateCompanionOutput(
    ["루비가 갔어.", "지은아, 어디로 갈까?"],
    [{ display: "🌊 바다로", value: "바다로 가기" }, { display: "🌲 숲으로", value: "숲으로 가기" }],
    "루비",
  );
  assert.ok(!r.valid, "3인칭 '루비가 갔어' 검출 실패");
  assert.ok(r.issues.length > 0, "issues가 비어 있음");
});

test("validateCompanionOutput: 마지막 버블이 물음표로 끝나지 않으면 invalid", () => {
  const r = validateCompanionOutput(
    ["지은아, 앞에 강이 나왔어!", "나 건너가고 싶어."],
    [{ display: "🪢 밧줄", value: "밧줄로 건너기" }, { display: "🛶 보트", value: "보트 타기" }],
    "루비",
  );
  assert.ok(!r.valid, "마지막 버블 물음표 없음 → invalid 아님");
  assert.ok(r.issues.some((i) => i.includes("물음표")), "물음표 관련 issue 없음");
});

test("validateCompanionOutput: sayBubbles 4개면 invalid", () => {
  const r = validateCompanionOutput(
    ["문장1", "문장2", "문장3", "지은아, 뭐 할까?"],
    [{ display: "A", value: "a" }, { display: "B", value: "b" }],
    "루비",
  );
  assert.ok(!r.valid, "sayBubbles 4개 → invalid 아님");
  assert.ok(r.issues.some((i) => i.includes("2-3")), "길이 관련 issue 없음");
});

test("validateCompanionOutput: choices 1개면 invalid", () => {
  const r = validateCompanionOutput(
    ["지은아, 앞에 강이 나왔어!", "어떻게 건너볼까?"],
    [{ display: "🛶 보트", value: "보트 타기" }],
    "루비",
  );
  assert.ok(!r.valid, "choices 1개 → invalid 아님");
  assert.ok(r.issues.some((i) => i.includes("choices")), "choices 관련 issue 없음");
});

// ── verbatim value 계약 (goal/helper 비트: 팔레트 원문 강제 — 상태추적 매칭 보호) ──

test("validateCompanionOutput: verbatimValueOptions 있을 때 옵션 밖 value → invalid", () => {
  const r = validateCompanionOutput(
    ["지은아, 저기 반짝!", "지은아, 뭐부터 해볼까?"],
    [{ display: "💎 보물이다!", value: "보물 찾으러 가기" }, { display: "🐾 구출!", value: "아기 동물 구출" }],
    "루비",
    { verbatimValueOptions: ["보물 찾기", "아기 동물 구출", "언덕 정복", "비밀 지도 완성"] },
  );
  assert.ok(!r.valid, "옵션 밖 value('보물 찾으러 가기') → invalid여야 함");
  assert.ok(r.issues.some((i) => i.includes("원문")), "verbatim(원문) 관련 issue 없음");
});

test("validateCompanionOutput: verbatimValueOptions 원문 2개 + 서로 다름 → valid", () => {
  const r = validateCompanionOutput(
    ["지은아, 저기 반짝!", "지은아, 뭘 해볼까?"],
    [{ display: "💎 보물이다!", value: "보물 찾기" }, { display: "🐾 발자국!", value: "아기 동물 구출" }],
    "루비",
    { verbatimValueOptions: ["보물 찾기", "아기 동물 구출", "언덕 정복", "비밀 지도 완성"] },
  );
  assert.ok(r.valid, `valid여야 하는데: ${r.issues.join(", ")}`);
});

test("validateCompanionOutput: verbatimValueOptions 있을 때 같은 옵션 중복 → invalid", () => {
  const r = validateCompanionOutput(
    ["지은아, 저기 반짝!", "지은아, 뭘 해볼까?"],
    [{ display: "💎 보물!", value: "보물 찾기" }, { display: "✨ 보물이다!", value: "보물 찾기" }],
    "루비",
    { verbatimValueOptions: ["보물 찾기", "아기 동물 구출"] },
  );
  assert.ok(!r.valid, "중복 value → invalid여야 함");
  assert.ok(r.issues.some((i) => i.includes("서로 달라야")), "중복 관련 issue 없음");
});

test("validateCompanionOutput: verbatimValueOptions value 앞뒤 공백은 허용(trim 매칭)", () => {
  const r = validateCompanionOutput(
    ["지은아, 저기 반짝!", "지은아, 뭘 해볼까?"],
    [{ display: "💎 보물!", value: " 보물 찾기 " }, { display: "🐾 구출!", value: "아기 동물 구출" }],
    "루비",
    { verbatimValueOptions: ["보물 찾기", "아기 동물 구출"] },
  );
  assert.ok(r.valid, `trim 매칭이어야 하는데: ${r.issues.join(", ")}`);
});

// ── S1: 물음표 단일성 — 질문은 마지막 버블에 딱 1개 (웹 실측: 질문 2개 중첩) ──

test("validateCompanionOutput: 중간 버블에 물음표 → invalid", () => {
  const r = validateCompanionOutput(
    ["저기 반짝이는 게 보여. 저게 뭐지?", "지은아, 어디 먼저 가볼까?"],
    [{ display: "✨ 반짝이는 곳!", value: "반짝이는 곳 보러 가기" }, { display: "🌊 연못!", value: "연못에 가서 살펴보기" }],
    "루비",
    {},
  );
  assert.ok(!r.valid, "중간 버블 물음표('저게 뭐지?')인데 valid");
  assert.ok(r.issues.some((i) => i.includes("물음표") || i.includes("질문")), "물음표 단일성 issue 없음");
});

test("validateCompanionOutput: 마지막 버블에 물음표 2개 → invalid", () => {
  const r = validateCompanionOutput(
    ["반짝이는 게 보여!", "뭘 찾아낸 걸까? 어느 쪽부터 가볼까?"],
    [{ display: "✨ 별빛 쪽!", value: "별빛 쪽으로 가보기" }, { display: "🌊 연못 쪽!", value: "연못 쪽으로 가보기" }],
    "루비",
    {},
  );
  assert.ok(!r.valid, "마지막 버블 물음표 2개인데 valid");
});

test("validateCompanionOutput: 물음표가 마지막 버블 끝에 딱 1개 → valid", () => {
  const r = validateCompanionOutput(
    ["반짝이는 게 보여! 빛나는 나비 같아!", "지은아, 나비 따라 가볼까?"],
    [{ display: "🦋 나비 따라!", value: "나비 따라 걸어가기" }, { display: "🌊 연못 쪽!", value: "연못 쪽으로 가보기" }],
    "루비",
    { lastAnswer: "반짝이는 곳 보러 가기" },
  );
  assert.ok(r.valid, `정상 케이스인데 invalid: ${r.issues.join(", ")}`);
});

// ── S2b: display 하드캡 — 이모지 제외 18자 초과 시 재작성 유도 (폭주 방지) ─────

test("validateCompanionOutput: display 18자 초과 → invalid (더 짧은 완결 표현으로 재작성 유도)", () => {
  const r = validateCompanionOutput(
    ["반짝이는 나비가 나타났어!", "지은아, 나비 따라 가볼까?"],
    [
      { display: "🦋 반짝이는 나비를 따라서 저기 멀리 꽃밭까지 함께 가보자!", value: "나비 따라 꽃밭까지 가보기" },
      { display: "🌊 연못 쪽!", value: "연못 쪽으로 가보기" },
    ],
    "루비",
    {},
  );
  assert.ok(!r.valid, "display 18자 초과인데 valid");
  assert.ok(r.issues.some((i) => i.includes("짧") || i.includes("18자")), "display 길이 issue 없음");
});

test("validateCompanionOutput: display 18자 이내(이모지 제외) → 통과", () => {
  const r = validateCompanionOutput(
    ["반짝이는 나비가 나타났어! 연못도 보여!", "지은아, 어디로 가볼까?"],
    [
      { display: "🦋 반짝이는 나비 따라가기!", value: "반짝이는 나비 따라가기" },
      { display: "🌊 연못 쪽으로!", value: "연못 쪽으로 가보기" },
    ],
    "루비",
    {},
  );
  assert.ok(r.valid, `18자 이내 완결 display인데 invalid: ${r.issues.join(", ")}`);
});

// ── 변주시드 Fix: Q1 배경명 verbatim — 역파생을 희망이 아니라 계약으로 ─────────

test("validateCompanionOutput: requireBackgroundInSay — say에 배경명 없으면 invalid", () => {
  const r = validateCompanionOutput(
    ["안녕! 나는 루비야! 여기 정말 예쁜 곳이야!", "지은아, 뭐 하고 놀까?"],
    [{ display: "🌈 뛰어놀기!", value: "신나게 뛰어놀기" }, { display: "🎵 노래하기!", value: "신나는 노래 부르기" }],
    "루비",
    { requireBackgroundInSay: "깜깜 동굴" },
  );
  assert.ok(!r.valid, "배경명('깜깜 동굴') 없는 Q1인데 valid");
  assert.ok(r.issues.some((i) => i.includes("배경")), "배경 verbatim issue 없음");
});

test("validateCompanionOutput: requireBackgroundInSay — 배경명 포함 → valid", () => {
  const r = validateCompanionOutput(
    ["안녕! 나는 루비야! 여긴 깜깜 동굴이야, 반짝반짝 신기해!", "지은아, 뭐 하고 놀까?"],
    [{ display: "🔦 동굴 탐험!", value: "동굴 안 살펴보기" }, { display: "🎵 노래하기!", value: "신나는 노래 부르기" }],
    "루비",
    { requireBackgroundInSay: "깜깜 동굴" },
  );
  assert.ok(r.valid, `배경명 포함인데 invalid: ${r.issues.join(", ")}`);
});

// ── S3: helper 비트 — 카드의 두 대상이 say 장면에 먼저 등장해야 함 ─────────────

test("validateCompanionOutput: requireChoiceReferentsInSay에서 say에 없는 후보 → invalid", () => {
  const r = validateCompanionOutput(
    ["불빛 사이로 꼬마 요정이 날아와 손을 흔들어!", "지은아, 누구랑 친구가 되고 싶어?"],
    [{ display: "🧚 꼬마 요정!", value: "꼬마 요정" }, { display: "🦉 부엉이!", value: "부엉이" }],
    "루비",
    { requireChoiceReferentsInSay: true },
  );
  assert.ok(!r.valid, "부엉이가 say에 없는데 valid");
  assert.ok(r.issues.some((i) => i.includes("장면")), "선반영 issue 없음");
});

test("validateCompanionOutput: requireChoiceReferentsInSay에서 둘 다 장면에 등장 → valid", () => {
  const r = validateCompanionOutput(
    ["불빛 사이로 꼬마 요정이 날아와 손을 흔들어! 나무 위에선 부엉이가 내려다봐!", "지은아, 누구랑 친구가 되고 싶어?"],
    [{ display: "🧚 꼬마 요정!", value: "꼬마 요정" }, { display: "🦉 부엉이!", value: "부엉이" }],
    "루비",
    { requireChoiceReferentsInSay: true },
  );
  assert.ok(r.valid, `둘 다 등장인데 invalid: ${r.issues.join(", ")}`);
});

// ── R1: say가 직전 답을 반영해야 함 (judge: magic Q4→Q5 무연결) ────────────────

test("validateCompanionOutput: lastAnswer 핵심어가 say에 없으면 invalid", () => {
  const r = validateCompanionOutput(
    ["갑자기 주변 물건들이 거대하게 커졌어!", "지은아, 어떻게 할까?"],
    [{ display: "🪞 거울!", value: "요술 거울로 비춰 작게 줄이기" }, { display: "✨ 주문!", value: "작아져라 주문 외우기" }],
    "루비",
    { lastAnswer: "꼬마 요정" },
  );
  assert.ok(!r.valid, "직전 답('꼬마 요정') 미반영인데 valid");
  assert.ok(r.issues.some((i) => i.includes("직전")), "직전 답 반영 issue 없음");
});

test("validateCompanionOutput: lastAnswer 핵심어가 say에 있으면 통과", () => {
  const r = validateCompanionOutput(
    ["꼬마 요정이 반짝이며 날아오니까 길이 환해졌어!", "지은아, 이제 어디로 갈까?"],
    [{ display: "🌟 빛 따라!", value: "빛을 따라 걸어가기" }, { display: "🍄 버섯 길!", value: "버섯 길로 걸어가기" }],
    "루비",
    { lastAnswer: "꼬마 요정" },
  );
  assert.ok(r.valid, `직전 답 반영인데 invalid: ${r.issues.join(", ")}`);
});

test("validateCompanionOutput: lastAnswer 미전달(Q1) → 반영 검사 스킵", () => {
  const r = validateCompanionOutput(
    ["안녕! 나는 루비야!", "지은아, 뭐 하고 놀까?"],
    [{ display: "🌈 놀자!", value: "숲속 놀이터로 뛰어가기" }, { display: "🎵 노래!", value: "신나는 노래 부르기" }],
    "루비",
    {},
  );
  assert.ok(r.valid, `Q1(직전 답 없음)인데 invalid: ${r.issues.join(", ")}`);
});

// ── R4: value = 완결 행동구 (명사 단독 금지 — "손전등" 사고) ───────────────────

test("validateCompanionOutput: requireActionValues=true에서 명사 단독 value → invalid", () => {
  const r = validateCompanionOutput(
    ["곰이 우리 앞을 막았어!", "지은아, 어떻게 지나갈까?"],
    [{ display: "🔦 손전등!", value: "손전등" }, { display: "🎵 노래!", value: "노래 부르며 곰 달래기" }],
    "루비",
    { requireActionValues: true },
  );
  assert.ok(!r.valid, "명사 단독 value('손전등')인데 valid");
  assert.ok(r.issues.some((i) => i.includes("행동구") || i.includes("어절")), "행동구 issue 없음");
});

test("validateCompanionOutput: requireActionValues=true에서 동사 없는 명사구('손전등 불빛') → invalid", () => {
  const r = validateCompanionOutput(
    ["곰이 우리 앞을 막았어!", "지은아, 어떻게 지나갈까?"],
    [{ display: "🔦 손전등!", value: "손전등 불빛" }, { display: "🎵 노래!", value: "노래 부르며 곰 달래기" }],
    "루비",
    { requireActionValues: true },
  );
  assert.ok(!r.valid, "동사 없는 명사구('손전등 불빛')인데 valid");
});

test("validateCompanionOutput: requireActionValues=true에서 2어절+ 행동구 → 통과", () => {
  const r = validateCompanionOutput(
    ["곰이 우리 앞을 막았어!", "지은아, 어떻게 지나갈까?"],
    [{ display: "🔦 손전등!", value: "손전등 불빛으로 놀래키기" }, { display: "🎵 노래!", value: "노래 부르며 곰 달래기" }],
    "루비",
    { requireActionValues: true },
  );
  assert.ok(r.valid, `완결 행동구인데 invalid: ${r.issues.join(", ")}`);
});

test("validateCompanionOutput: verbatim 비트에선 1어절 value 허용 (requireActionValues 미적용)", () => {
  const r = validateCompanionOutput(
    ["누군가 나타났어!", "지은아, 누구랑 갈까?"],
    [{ display: "🐶 강아지!", value: "강아지" }, { display: "🐦 파랑새!", value: "파랑새" }],
    "루비",
    { verbatimValueOptions: ["강아지", "파랑새", "다람쥐", "모험가 친구"] },
  );
  assert.ok(r.valid, `helper verbatim 1어절인데 invalid: ${r.issues.join(", ")}`);
});

test("validateCompanionOutput: verbatimValueOptions 미전달 → 기존 동작(자유 value 허용)", () => {
  const r = validateCompanionOutput(
    ["지은아, 강이 나왔어!", "지은아, 어떻게 건너볼까?"],
    [{ display: "🛶 보트", value: "보트 타기" }, { display: "🪢 밧줄", value: "밧줄 던져 건너기" }],
    "루비",
  );
  assert.ok(r.valid, `기존 동작 보존: ${r.issues.join(", ")}`);
});

test("validateCompanionOutput: 정상(2버블+질문+2choices) → valid", () => {
  const r = validateCompanionOutput(
    ["지은아, 앞에 강이 나왔어!", "지은아, 어떻게 건너볼까?"],
    [{ display: "🛶 보트 타기", value: "보트 타기" }, { display: "🪢 밧줄 던지기", value: "밧줄 던져 건너기" }],
    "루비",
  );
  assert.ok(r.valid, `valid여야 하는데: ${r.issues.join(", ")}`);
  assert.equal(r.issues.length, 0);
});

test("validateCompanionOutput: choices display 빈 문자열 → invalid", () => {
  const r = validateCompanionOutput(
    ["지은아, 숲에 도착했어!", "지은아, 어디로 갈까?"],
    [{ display: "", value: "왼쪽으로 가기" }, { display: "오른쪽", value: "오른쪽으로 가기" }],
    "루비",
  );
  assert.ok(!r.valid, "display 빈 문자열 → invalid 아님");
});

test("validateCompanionOutput: choices value 빈 문자열 → invalid", () => {
  const r = validateCompanionOutput(
    ["지은아, 숲에 도착했어!", "지은아, 어디로 갈까?"],
    [{ display: "왼쪽", value: "" }, { display: "오른쪽", value: "오른쪽으로 가기" }],
    "루비",
  );
  assert.ok(!r.valid, "value 빈 문자열 → invalid 아님");
});

// ── V2: validateCompanionSayV2 + parseSlots ────────────────────────────────────

test("sayV2: 물음표 금지·1-2개·R1 stem", () => {
  assert.equal(validateCompanionSayV2(["우리가 자장가를 부르니까 곰이 쿨쿨 잠들었어!"], "코코", { lastAnswer: "자장가를 불러서 곰을 재우기" }).valid, true);
  // 알려진 한계(V1 동일): lastAnswer의 2자+ stem을 하나도 에코하지 않으면 정상 문장도 거부 → retry 유도
  assert.equal(validateCompanionSayV2(["곰이 잠들었어!"], "코코", { lastAnswer: "자장가를 불러서 곰을 재우기" }).valid, false);
  assert.equal(validateCompanionSayV2(["뭐가 있을까?"], "코코", {}).valid, false);          // 물음표
  assert.equal(validateCompanionSayV2([], "코코", {}).valid, false);                        // 빈 배열
  assert.equal(validateCompanionSayV2(["a","b","c"], "코코", {}).valid, false);             // 3개
  assert.equal(validateCompanionSayV2(["코코는 웃었어!"], "코코", {}).valid, false);        // 3인칭
  assert.equal(validateCompanionSayV2(["신나는 아침이야!"], "코코", { lastAnswer: "자장가 부르기" }).valid, false); // stem 미반영
});
test("parseSlots: verb 정규화·불량 null", () => {
  const ok = parseSlots({ optionA: { text: "노래 부르기", emoji: "🎵" }, optionB: { text: "춤추자", emoji: "💃" } }, "verb");
  assert.equal(ok?.optionA.text, "노래 부르자");
  assert.equal(parseSlots({ optionA: { text: "손전등", emoji: "🔦" }, optionB: { text: "춤추자", emoji: "" } }, "verb"), null);
  assert.equal(parseSlots(null, "noun"), null);
});

test("sayV2: 비배열·null 원소 입력도 throw 없이 invalid (이중 방어)", () => {
  // deno-lint-ignore no-explicit-any
  assert.equal(validateCompanionSayV2("hello" as any, "코코", {}).valid, false);
  // deno-lint-ignore no-explicit-any
  assert.equal(validateCompanionSayV2([null] as any, "코코", {}).valid, false);
});
