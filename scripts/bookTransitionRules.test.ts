/**
 * 이음말 규칙 시험 — **실제로 새 나갔던 문자열**로 red를 본다(DEV-LESSONS 규칙 1).
 * 손으로 지어낸 입력이 아니라 편집장이 짚었거나 감사가 오탐했던 그 줄들이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { rejectAdd, koHead, enMark, enHead, findParityGaps, ALLOWED_ADD, REVIEWED_EXCEPTIONS } from "./bookTransitionRules.ts";

test("🎯 편집장이 「그때」가 필요하다고 짚은 그 줄은 반드시 통과한다", () => {
  // family-s3A p5 L5 — 이 줄이 필터에 걸리면 감사 전체가 무의미하다.
  // 「는 순간」을 이어짐 규칙에 넣었다가 실제로 이 줄을 지웠다(2026-09-04).
  assert.equal(rejectAdd("{주인공:이가} 베개를 꼭 끌어안는 순간, 퍽!", "그때", 5), undefined);
});

test("편집장이 본 중복 — 이미 이음말로 열린 줄에 또 붙이지 않는다", () => {
  // 「그런데 그런데 호랑이 인형이 휙 미끄러졌어요」 (family-s1B p6)
  assert.match(rejectAdd("그런데 호랑이 인형이 휙 미끄러졌어요.", "그런데", 5) ?? "", /이미 「그런데」/);
});

test("대사 줄은 제외한다 — 따옴표 «안»에 이음말이 들어간다", () => {
  assert.match(rejectAdd("“내가 도와줄게!”", "그러고는", 3) ?? "", /대사 줄/);
});

test("쪽 첫 줄은 제외한다 — 이을 앞이 없다", () => {
  assert.match(rejectAdd("창고에서 파티 상자를 찾아 돌아왔어요.", "그때", 1) ?? "", /첫 줄/);
});

test("문어체·조어 이음말은 허용 목록이 막는다", () => {
  // 모델이 실제로 낸 것들: 「이후」·「그러나」·「순식간에」
  for (const bad of ["이후", "그러나", "순식간에", "그렇게"]) {
    assert.match(rejectAdd("연필이 뚝 멈췄답니다.", bad, 4) ?? "", /허용 목록 밖/, bad);
  }
  for (const good of ALLOWED_ADD) {
    assert.equal(rejectAdd("연필이 뚝 멈췄답니다.", good, 4), undefined, good);
  }
});

test("앞 어절이 이미 이어 주면 군더더기다 — 단 줄 «앞»에서 찾는다", () => {
  // 초판은 줄 끝(…$)에서 찾았고 실제 사례는 전부 줄 앞이었다.
  assert.match(rejectAdd("밟자마자 뿅! 몸이 튀어 올랐지요.", "그러자", 4) ?? "", /이미 이어/);
  assert.match(rejectAdd("{주인공:이가} 속상해하자, %HELPER_가% 곁에 섰어요.", "그때", 5) ?? "", /이미 이어/);
});

test("음성 대조 — 멀쩡한 자리는 안 막는다", () => {
  assert.equal(rejectAdd("댕댕이 귀가 쫑긋 움직였어요.", "그때", 5), undefined);
  assert.equal(rejectAdd("{주인공:이는} %OBSTACLE_ACT%.", "그러고는", 6), undefined);
});

test("koHead는 내레이터 줄만 본다 — 대사 안의 말은 표지가 아니다", () => {
  assert.equal(koHead("그때 바람이 불었어요."), "그때");
  assert.equal(koHead("바람이 불었어요."), undefined);
  // 🔴 계약이 바뀌었다(2026-09-04). 「“이제 코앞이야!”」의 「이제」는 인물이 말하는 now지
  //    이야기를 잇는 표지가 아니다 — 영어가 「We’re almost there!」로 옮긴 것이 옳은데
  //    정합 검사가 「영어가 흘렸다」고 잡았다(편집장 회신에서 드러남). 대사 8줄이 오탐이었다.
  assert.equal(koHead("“그런데 이게 뭐지?”"), undefined);
  assert.equal(koHead("“이제 코앞이야!”"), undefined);
});

test("영어는 두 자를 쓴다 — 머리(enHead)와 줄 전체(enMark)", () => {
  // 「Soft」가 「So」로 잡히던 startsWith 버그의 회귀 시험
  assert.equal(enHead("Soft leaves covered the path."), undefined);
  assert.equal(enHead("So the leaves fell."), "so");
  // 문장 «안»의 finally는 한국어 머리 표지를 받은 것이다
  assert.ok(enMark("{주인공} finally reached the gate next door."));
  // 「next to」는 자리를 가리키는 말이지 전환이 아니다
  assert.equal(enHead("Next to the castle, Dangdang was napping."), undefined);
  /* 「Just as …」도 시간 연결어다. 사전에 「just then」만 있어서 family-s3A p5의
     「Just as {주인공} hugged the pillow tight, poof!」를 「영어가 흘렸다」고 잡았다
     — 내 편집이 만든 결함이 아니라 사전 구멍이었다(2026-09-04). */
  assert.ok(enMark("Just as {주인공} hugged the pillow tight, poof!"));
});

test("정합 검사는 줄 수가 다르면 건드리지 않는다 — 다른 게이트 몫", () => {
  const gaps = findParityGaps([{ key: "t", ko: ["그때 갔어요.\n둘이 웃었어요."], en: ["They went."] }]);
  assert.equal(gaps.length, 0);
});

test("정합 — 한국어만 표지가 있으면 KO만, 영어만 있으면 EN만", () => {
  const gaps = findParityGaps([{
    key: "t",
    ko: ["그때 소리가 났어요.\n둘이 웃었어요."],
    en: ["A sound came.\nBut they laughed."],
  }]);
  assert.deepEqual(gaps.map((g) => g.kind), ["KO만", "EN만"]);
});

/* ── 정합 검출기의 «정상» 세 가지 (2026-09-04 전수 재분류) ───────────────────
   편집장 회신 뒤 남은 열 건을 다시 보니 **여덟이 검출기 결함**이었다. 그 셋을 여기서 잠근다 —
   넓히면 진짜 결함까지 조용히 지워지므로 각각 음성 대조를 같이 둔다. */

test("대사 줄의 영어 이음말은 결함이 아니다 — “So nice to meet you!”의 So는 강조다", () => {
  const gaps = findParityGaps([{ key: "t",
    ko: ['문지기도 뛰어나와 환하게 웃었지요.\n"만나서 정말 반가워, 문지기야!"'],
    en: ["The gatekeeper jumped out with a big smile.\n“So nice to meet you, gatekeeper!”"] }]);
  assert.equal(gaps.length, 0);
});

test("앞 한국어 줄이 이미 이어 주면 영어가 다음 줄 머리에서 이어도 정상이다", () => {
  // 「~하려던 순간,」로 끝나면 한국어는 그 줄에서 잇고 영어는 다음 줄에서 잇는다 — 짝은 맞는다.
  const gaps = findParityGaps([{ key: "t",
    ko: ["{주인공:이가} 발자국을 따라가려던 순간,\n%HELPER_가% 다가왔어요."],
    en: ["{주인공} was about to follow the footprints…\nJust then, %HELPER% came over."] }]);
  assert.equal(gaps.length, 0);
});

test("음성 대조 — 앞줄이 안 이어 주면 그대로 잡는다", () => {
  const gaps = findParityGaps([{ key: "t",
    ko: ["바람이 불었어요.\n%HELPER_가% 다가왔어요."],
    en: ["The wind blew.\nJust then, %HELPER% came over."] }]);
  assert.equal(gaps.length, 1);
  assert.equal(gaps[0].kind, "EN만");
});

test("🔴 게이트가 진짜 막는다 — 영어에서 이음말을 빼면 잡힌다", () => {
  // 실제 라이브 줄(adventure-s2A p7L1)로 red를 본다. 이 시험이 초록이면 게이트는 죽은 것이다.
  const ko = ["그때 바람이 휘이잉 불었어요.\n마른 나뭇잎이 흩날렸지요."];
  assert.equal(findParityGaps([{ key: "t", ko, en: ["Just then, whoosh! The wind blew hard.\nDry leaves scattered."] }]).length, 0);
  const broken = findParityGaps([{ key: "t", ko, en: ["Whoosh! The wind blew hard.\nDry leaves scattered."] }]);
  assert.equal(broken.length, 1);
  assert.equal(broken[0].kind, "KO만");
});

test("검수 예외는 이유를 갖는다 — 목록이 조용히 늘지 않게", () => {
  for (const e of REVIEWED_EXCEPTIONS) {
    assert.match(e.at, /^[a-z]+-s[0-3][AB]\/\d+\/\d+$/, e.at);
    assert.ok(e.why.length > 30, `이유가 너무 짧다: ${e.at}`);
  }
});
