import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTalkBook } from "./check_talk_content.ts";
import { MAGIC_TALK } from "../src/content/talk/magic.ts";
import { readFileSync } from "node:fs";
import type { TalkBook } from "../src/lib/talk/talkTypes.ts";

const s0A = MAGIC_TALK[0];
const prose = (JSON.parse(readFileSync("docs/content/book-prose-candidates/magic-s0A-10p.json", "utf8")).pages as string[]).join("\n");
const clone = () => structuredClone(s0A) as TalkBook;

test("기준형 s0A는 0 위반", () => { assert.deepEqual(checkTalkBook(s0A, prose), []); });

test("‘왜’·«»·9어절·도움말 ‘요’ 종결을 잡는다", () => {
  const bad = clone();
  bad.items[0].ask = [["왜 그걸 골랐어?"], ["«이거» 하나 둘 셋 넷 다섯 여섯 일곱 어절이야"]];
  bad.items[0].help.why = "이렇게 하면 좋아요";
  const v = checkTalkBook(bad, prose);
  for (const key of ["왜", "«»", "8어절", "요 종결"]) assert.ok(v.some((m) => m.includes(key)), key + " 미탐지: " + v.join(" | "));
});

test("쪽 번호가 안 늘면 위반 · 인용문이 산문에 없으면 위반", () => {
  const bad = clone();
  bad.items[1].scene.page = 1;
  bad.items[0].say = [[{ q: "“없는 말”" }]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("쪽 순서")));
  assert.ok(v.some((m) => m.includes("인용문")));
});

/** §12 — 속마음 질문은 **2문항**이다. 셋이면 리프가 한 쌍 더 생겨 플립 인덱스가 밀린다. */
test("문항이 2개가 아니면 위반 — 1개", () => {
  const bad = clone();
  bad.items = bad.items.slice(0, 1) as unknown as TalkBook["items"];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("문항 수 1 ≠ 2")), v.join(" | "));
});

/** `n`은 자리 번호 — 어긋나면 리프 key(`talk-${n}`)가 겹쳐 그 쪽이 빈다(fix round 1 규칙 유지). */
test("n이 자리 번호와 다르면 위반 — 2번 자리에 n:1을 적으면 잡는다", () => {
  const bad = clone();
  bad.items[1].n = 1;
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("문항2") && m.includes("n은 자리 번호 2")), v.join(" | "));
  /* 기준형은 1·2가 제자리라 이 검사로 새 위반이 생기지 않는다. */
  assert.deepEqual(checkTalkBook(s0A, prose).filter((m) => m.includes("자리 번호")), []);
});

test("kind 유효성 — 1은 wish, 2는 self/other가 아니면 위반", () => {
  const bad = clone();
  bad.items[0].kind = "self";
  bad.items[1].kind = "wish";
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("kind는 wish")));
  assert.ok(v.some((m) => m.includes("kind는 self 또는 other")));
});

/* ── 예비 문항 풀(§12) — 같은 문장 규칙, 다른 라벨 ───────────────────────── */

test("기준형의 예비 2항목도 0 위반 — 꽂을 때 바로 쓸 수 있는 상태로 보관한다", () => {
  assert.equal(s0A.spare?.length, 2, "예비 풀이 비었다 — §12가 남기라고 한 남의 마음·함께가 사라졌다");
  assert.deepEqual(checkTalkBook(s0A, prose).filter((m) => m.includes("예비")), []);
});

test("예비가 문장 규칙을 어기면 「예비N」으로 잡는다 — 문항 규칙과 같은 자", () => {
  const bad = clone();
  bad.spare![0].ask = [["왜 그걸 골랐어?"], ["«이거» 하나 둘 셋 넷 다섯 여섯 일곱 어절이야"]];
  bad.spare![1].help.why = "이렇게 하면 좋아요.";
  const v = checkTalkBook(bad, prose);
  for (const key of ["왜", "«»", "8어절"]) {
    assert.ok(v.some((m) => m.includes("예비1") && m.includes(key)), `예비1 ${key} 미탐지: ${v.join(" | ")}`);
  }
  assert.ok(v.some((m) => m.includes("예비2") && m.includes("요 종결")), v.join(" | "));
});

test("예비엔 쪽 순서·종류 순서를 적용하지 않는다 — 자리가 없는 후보이기 때문", () => {
  const bad = clone();
  /* 예비1(p3)·예비2(p10)를 거꾸로 돌려도 «순서» 위반은 안 난다. 문장 규칙만 본다. */
  bad.spare![0].scene.page = 10;
  bad.spare![1].scene.page = 3;
  const v = checkTalkBook(bad, prose);
  assert.deepEqual(v.filter((m) => m.includes("예비")), [], v.join(" | "));
});

test("이모지 금지", () => {
  const bad = clone();
  bad.items[0].say = [["토리가 신났어 😊"]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("이모지")));
});

test("글말 연결어미 ‘~라고 말하며’ 금지", () => {
  const bad = clone();
  bad.items[0].say = [["토리가 “좋아!”라고 말하며 웃었어."]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("글말 연결어미")));
});

test("ask는 정확히 2줄 — 1줄이면 위반", () => {
  const bad = clone();
  bad.items[0].ask = [["너도 좋겠어?"]] as unknown as TalkBook["items"][0]["ask"];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("ask는 2줄")));
});

test("ask 첫 줄은 경험 확인 꼴 — ‘~볼래?’는 더 이상 허용되지 않는다", () => {
  const bad = clone();
  bad.items[0].ask = [["같이 해 볼래?"], ["뭐부터 할래?"]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("ask 첫 줄은 경험 확인 꼴")));
});

/** 「나도 ~」 다리는 wish가 아닌 문항 전부 — 라이브는 2번(self), 예비는 둘 다. */
test("2문항 say 마지막 줄은 「나도 ~」 다리 문장이어야 한다", () => {
  const bad = clone();
  bad.items[1].say = [["별이 하늘까지 못 올라가서"], ["토리 가슴이 쿵쾅쿵쾅 뛰었어."]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("문항2") && m.includes("「나도 ~」 다리")), v.join(" | "));
  /* wish(1번)는 다리 문장을 요구하지 않는다 — 그 칸은 아이가 신나서 답하는 자리다. */
  const wish = clone();
  wish.items[0].say = [["{주인공:이가} 별가루를 손에 모았어."]];
  assert.deepEqual(checkTalkBook(wish, prose).filter((m) => m.includes("「나도 ~」 다리")), []);
});

test("칩 라벨은 세 문구 고정 — 순서·문구가 다르면 위반", () => {
  const bad = clone();
  bad.items[0].follow = [
    { when: "모른다고 하면", say: "a" },
    { when: "바로 대답하면", say: "b" },
    { when: "다른 얘기를 하면", say: "그 얘기도 좋아. c" },
  ];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("칩 라벨 고정 위반")));
});

test("칩은 30자 초과 금지", () => {
  const bad = clone();
  bad.items[0].follow = [
    { when: "바로 대답하면", say: "이 칩은 삼십 자를 훌쩍 넘기도록 일부러 아주 길게 늘여서 쓴 문장입니다" },
    { when: "모른다고 하면", say: "짧다" },
    { when: "다른 얘기를 하면", say: "그 얘기도 좋아. c" },
  ];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("칩 30자 초과")));
});

test("셋째 칩은 「그 얘기도 좋아」로 시작해야 한다", () => {
  const bad = clone();
  bad.items[0].follow = [
    { when: "바로 대답하면", say: "a" },
    { when: "모른다고 하면", say: "b" },
    { when: "다른 얘기를 하면", say: "그건 다음에 얘기하자" },
  ];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("셋째 칩은 「그 얘기도 좋아」로 시작")));
});

// --- Fix 1: ‘~해 주세요’는 합니다체 안에서 허용되는 유일한 ‘요’ 종결(스펙 §3.3) ---
test("도움말 ‘~주세요’ 종결은 통과, ‘~좋아요’ 종결은 위반", () => {
  const ok = clone();
  ok.items[0].help.why = "아이가 스스로 말하도록 기다려 주세요.";
  assert.deepEqual(checkTalkBook(ok, prose), []);

  const bad = clone();
  bad.items[0].help.why = "이렇게 하면 좋아요.";
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("요 종결")));
});

// --- Fix 2: 한 권이 깨져도(say 0줄·follow 2개) 나머지 검사·진행판이 죽지 않는다 ---
test("say가 비어 있으면(0줄) 위반을 내고 — 던지지 않는다(나도 다리 검사가 인덱싱으로 크래시하지 않음)", () => {
  const bad = clone();
  bad.items[1].say = [] as unknown as TalkBook["items"][1]["say"];
  let v: string[] = [];
  assert.doesNotThrow(() => { v = checkTalkBook(bad, prose); });
  assert.ok(v.some((m) => m.includes("say는 1~3줄")));
});

test("follow.length === 2면 위반을 내고 — 던지지 않는다(셋째 칩 인덱싱으로 크래시하지 않음)", () => {
  const bad = clone();
  bad.items[0].follow = [
    { when: "바로 대답하면", say: "a" },
    { when: "모른다고 하면", say: "b" },
  ] as unknown as TalkBook["items"][0]["follow"];
  let v: string[] = [];
  assert.doesNotThrow(() => { v = checkTalkBook(bad, prose); });
  assert.ok(v.some((m) => m.includes("칩은 3개")));
});

// --- Fix 3: ‘왜’는 어절 단위로 — 부분일치(‘왜가리’) 오탐 금지 ---
test("‘왜가리’는 통과, ‘왜 그랬어?’는 위반 — 어절 단위 판정", () => {
  const ok = clone();
  ok.items[0].say = [["풀밭에서 왜가리 한 마리가 날아올랐어."]];
  assert.deepEqual(checkTalkBook(ok, prose).filter((m) => m.includes("‘왜’")), []);

  const bad = clone();
  bad.items[0].say = [["왜 그랬어?"]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("‘왜’ 금지")));
});

// --- Fix round 2: 여는 따옴표에 붙은 ‘왜(대사 시작)도 잡는다 — 끝만 떼면 놓친다 ---
test("여는 따옴표에 붙은 ‘“왜’도 잡는다 — 양 끝을 떼야 한다", () => {
  const bad = clone();
  bad.items[0].say = [["“왜 그랬어?” 하고 물었어."]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("‘왜’ 금지")));

  const ok = clone();
  ok.items[0].say = [["풀밭에서 왜가리 한 마리가 날아올랐어."]];
  assert.deepEqual(checkTalkBook(ok, prose).filter((m) => m.includes("‘왜’")), []);
});
