import { test } from "node:test";
import assert from "node:assert/strict";
import { checkBranchUniqueness, checkTalkBook, proseAt } from "./check_talk_content.ts";
import { TALK_BOOKS } from "../src/content/talk/index.ts";
import { MAGIC_TALK } from "../src/content/talk/magic.ts";
import { readFileSync } from "node:fs";
import { STORYBOOK_PAGE_COUNT } from "../src/lib/storyConstants.ts";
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

/**
 * 🔴 **규칙 D(말투)는 기계가 센다**(§13.6). 1차 적용이 마법 8권을 건너뛰어 랜딩 시연이 여는
 * 책만 옛 말투로 남았고, 게이트가 아니라 **시연 화면에서** 드러났다(2026-10-07). 닫힌 규칙은
 * 눈이 아니라 자로 지킨다.
 */
test("장면 줄이 「-어.」로 끝나면 막는다 · 인용 줄은 「외쳤어」 그대로 둔다", () => {
  const bad = clone();
  bad.items[0].say = [["별가루가 손등에 톡톡 붙었어."], ["그래서 ", { q: "“내 손, 마법 손!”" }, " 하고 외쳤어."]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("장면 줄은 「-대」")), "장면 줄 미탐지: " + v.join(" | "));
  assert.ok(v.some((m) => m.includes("인용 줄 머리는 「그러곤」")), "연결어 미탐지: " + v.join(" | "));

  const ok = clone();
  ok.items[0].say = [["별가루가 손등에 톡톡 붙었대."], ["그러곤 ", { q: "“내 손, 마법 손!”" }, " 하고 외쳤어."]];
  assert.deepEqual(checkTalkBook(ok, prose).filter((m) => m.includes("규칙 D")), []);
});

/** 🔴 음성 대조 — 질문은 아이에게 묻는 말이라 「-대」가 아니다. `ask`에 규칙 D를 걸면 48권이 통째로 빨개진다. */
test("질문 줄에는 규칙 D를 걸지 않는다", () => {
  assert.deepEqual(checkTalkBook(s0A, prose).filter((m) => m.includes("규칙 D")), []);
});

/**
 * 🔴 **계약은 「예·아니오로 답할 수 있는 첫 줄」이고, 종결어미는 그 프록시다**(2026-10-06).
 * 종전 자는 「있어?·좋겠어?」 둘만 알아서, 편집장이 돌려준 멀쩡한 두 문장을 걷어냈다.
 * 넓히되 느슨해지지 않게 — 의문사가 든 첫 줄은 이제 이름을 불러 막는다.
 */
test("예·아니오로 답할 수 있으면 통과한다 — ‘가보고 싶어?’·‘적 있었어?’", () => {
  for (const line of ["너도 이런 마법사 탑에 가보고 싶어?", "너도 마법사가 되고 싶었던 적 있었어?"]) {
    const ok = clone();
    ok.items[0].ask = [[line], ["제일 먼저 하고 싶은 게 뭐야?"]];
    const v = checkTalkBook(ok, prose);
    assert.ok(!v.some((m) => m.includes("ask 첫 줄")), line + " → " + v.join(" | "));
  }
});

test("‘싶어?’로 끝나면서 의문사가 들면 막는다 — 넓힌 자가 느슨해지지 않는다", () => {
  const bad = clone();
  bad.items[0].ask = [["제일 먼저 뭘 하고 싶어?"], ["그걸 누구한테 보여 줄래?"]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("의문사")), v.join(" | "));
});

/** 🔴 음성 대조 — 안긴 절의 의문사는 결함이 아니다(전면 금지로 걸렸던 실제 두 문장). */
test("‘적 있어?’ 꼴은 안긴 의문사를 허용한다", () => {
  for (const line of ["너도 누구를 도와주고 기분이 좋았던 적 있어?", "너도 내가 뭘 잘못했나 싶어 미안한 적 있어?"]) {
    const ok = clone();
    ok.items[0].ask = [[line], ["그때 어떻게 했어?"]];
    assert.ok(!checkTalkBook(ok, prose).some((m) => m.includes("ask 첫 줄")), line);
  }
});

/**
 * 🔴 **「나도 ~」 다리 요구는 폐지됐다**(규칙 A · 편집장 2026-10-02 · 스펙 §13.4) — 다리가
 * 뒤따르는 질문을 미리 말해 버렸다. 종전에는 그 다리를 **요구하는** 테스트가 여기 있었다.
 * 지금은 그 반대를 잠근다: 다리 없는 두 줄 ①이 **위반을 내지 않아야** 한다(규칙이 조용히
 * 되살아나면 48권 저작이 통째로 붉어진다).
 */
test("2문항 ①이 다리 없는 두 줄이어도 위반 0 — 폐지된 「나도 ~」 규칙이 되살아나지 않는다", () => {
  const two = clone();
  /* 말투는 규칙 D(§13.6)를 따른다 — 이 테스트가 보는 것은 «다리가 필요한가»지 말투가 아니다. */
  two.items[1].say = [["별이 하늘까지 못 올라가서"], ["토리 가슴이 쿵쾅쿵쾅 뛰었대."]];
  assert.deepEqual(checkTalkBook(two, prose), [], "다리 없는 ①을 게이트가 반려했다");
  /* 예비(other·together)도 같다 — 규칙이 한 벌이므로 한쪽만 살아날 수 없다. */
  const spare = clone();
  spare.spare![0].say = [["아기 별이 잿빛이 되어 슬퍼 보여서"], ["토리는 별을 두 손으로 안아 줬대."]];
  assert.deepEqual(checkTalkBook(spare, prose).filter((m) => m.includes("예비")), [], "예비에 다리를 요구한다");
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
test("say가 비어 있으면(0줄) 위반을 내고 — 던지지 않는다(줄 검사가 인덱싱으로 크래시하지 않음)", () => {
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

/* ── 쪽 범위(최종 전수 검수 ②) — 순서만 보면 0·11·70이 통과했다 ─────────────── */

/**
 * 범위를 벗어난 쪽은 `buildTalkLeaves`에서 `pages.find(...)`가 못 찾아 **그림 없는 쪽**으로
 * 폴백한다(`talkPages.tsx`). 화면엔 자리표시자가 서는데 밀리 ①은 「그 쪽 그림에 보이는 것」을
 * 말하고 있다 — 없는 삽화를 설명하는 지면이다. 94문항 저작에서 오타 한 번이면 나는 결함이다.
 */
test("쪽 번호가 1~본문장수 밖이면 위반 — 책과 문항 번호를 함께 말한다", () => {
  for (const page of [0, -1, STORYBOOK_PAGE_COUNT + 1, 70]) {
    const bad = clone();
    bad.items[0].scene.page = page;
    const v = checkTalkBook(bad, prose);
    const hit = v.find((m) => m.includes("쪽 번호"));
    assert.ok(hit, `쪽 ${page} 미탐지: ${v.join(" | ")}`);
    /* 메시지가 **어느 책의 어느 문항**인지 말한다 — 48권 94문항에서 이게 없으면 못 찾는다. */
    assert.match(hit!, /^magic\/마법 숲\/A 문항1: /, hit!);
    assert.ok(hit!.includes(`1~${STORYBOOK_PAGE_COUNT}`), hit!);
  }
});

test("쪽 번호는 정수여야 한다 — 1.5는 그 쪽 그림이 없다", () => {
  const bad = clone();
  bad.items[0].scene.page = 1.5;
  assert.ok(checkTalkBook(bad, prose).some((m) => m.includes("쪽 번호 1.5")));
});

test("범위 검사는 예비에도 걸린다 — 꽂는 순간 같은 결함이기 때문", () => {
  const bad = clone();
  bad.spare![1].scene.page = 99;
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("예비2") && m.includes("쪽 번호 99")), v.join(" | "));
});

test("기준형의 쪽(1·7 · 예비 3·10)은 전부 범위 안 — 새 검사가 승인본을 깨지 않는다", () => {
  assert.deepEqual(checkTalkBook(s0A, prose).filter((m) => m.includes("쪽 번호")), []);
});

/* ── 분기 모호성(최종 전수 검수 ③) ──────────────────────────────────────── */

test("저작된 2권은 형제 분기 산문으로 특정되지 않는다 — 지금 0 위반", () => {
  assert.deepEqual(checkBranchUniqueness(TALK_BOOKS), []);
});

/**
 * 인용문이 형제 분기 산문에도 전부 있으면 런타임이 두 권을 구분하지 못한다 —
 * 형제도 저작돼 있으면 후보 둘 → `null`(조용한 폴백), 형제가 저작 전이면 **그 책 독자에게
 * 이 권의 문항이 뜬다**. 둘 다 결제 문구가 이미 약속한 2장을 못 주는 상태다.
 */
test("인용문이 형제 분기 산문에도 전부 있으면 위반 — 짝과 두 분기를 모두 말한다", () => {
  /* 두 분기 산문이 똑같다고 가정한 주입 — 실제 파일을 고치지 않고 규칙만 때린다. */
  const v = checkBranchUniqueness([s0A], () => prose);
  assert.equal(v.length, 1, v.join(" | "));
  assert.ok(v[0].startsWith("magic/마법 숲: "), v[0]);
  assert.ok(v[0].includes("분기 A의 인용문이 분기 B 산문에도 전부 있다"), v[0]);
  assert.ok(v[0].includes("구분하지 못한다"), v[0]);
  assert.ok(v[0].includes("걱정 마. 내가 꼭 켜 줄게!"), "어느 인용문이 문제인지 말하지 않는다: " + v[0]);
});

test("형제 분기 산문 파일이 없으면 위반 — 유일성을 «증명 못 함»도 통과시키지 않는다", () => {
  const v = checkBranchUniqueness([s0A], () => null);
  assert.equal(v.length, 1, v.join(" | "));
  assert.ok(v[0].includes("분기 B 산문 파일이 없어 A의 유일성을 증명할 수 없다"), v[0]);
});

test("인용문이 0개면 위반 — 열쇠가 없는 권은 애초에 특정될 수 없다", () => {
  const noQuote = clone();
  noQuote.items[0].say = [["{주인공:이가} 별가루를 손에 모았어."]];
  noQuote.items[1].say = [["별이 하늘까지 못 올라갔어."], ["토리 가슴이 쿵쾅쿵쾅 뛰었어."]];
  const v = checkBranchUniqueness([noQuote]);
  assert.equal(v.length, 1, v.join(" | "));
  assert.ok(v[0].includes("인용문({q})이 0개"), v[0]);
});

/**
 * 게이트가 묻는 질문이 **런타임의 질문과 같은 함수**여야 한다는 것을 산문 쪽에서 확인한다 —
 * `proseAt`은 (테마, 배경, 분기) → 그 권 산문이고, 형제 분기를 집을 수 있어야 한다.
 */
test("proseAt이 형제 분기 산문을 집는다 — 마법 숲 A의 형제는 s0B다", () => {
  const a = proseAt("magic", "마법 숲", "A");
  const b = proseAt("magic", "마법 숲", "B");
  assert.ok(a && b && a !== b, "두 분기 산문이 같거나 비었다");
  assert.ok(a!.includes("내 손, 마법 손!"), "A 산문에 A의 인용문이 없다");
  assert.ok(!b!.includes("내 손, 마법 손!"), "B 산문에 A의 인용문이 있다 — 모호성 검사의 전제가 깨졌다");
});

/* ── 영어판 ────────────────────────────────────────────────────────────────────
   🔴 자가 **두 벌이 아니라 한 벌**이라는 것을 여기서 잠근다. 영어 분기를 넣을 때 한국어 쪽에서
   `lintShared` 호출을 빠뜨려 쪽 범위·칩 라벨·인용문 검사가 통째로 죽었는데 **게이트는 초록**
   이었다(2026-10-07 — 검사가 사라지면 위반도 사라진다). 그래서 두 언어를 같은 파일에서 센다. */
import { TALK_BOOKS_EN } from "../src/content/talk/en/index.ts";

const enProse = (b: TalkBook) => proseAt(b.theme, b.background, b.branch, "en");

test("영어 저작은 영어 게이트를 통과한다 — 지금 들어온 권 전부", () => {
  assert.ok(TALK_BOOKS_EN.length > 0, "영어 저작이 비어 있다");
  for (const b of TALK_BOOKS_EN) {
    assert.deepEqual(checkTalkBook(b, enProse(b), "en"), [], `${b.theme}/${b.background}/${b.branch}`);
  }
});

/** 🔴 영어 인용문은 **영어 본문**에 있어야 한다 — 한국어 산문으로 재면 영원히 「산문에 없음」이다. */
test("영어 인용문이 영어 본문에 없으면 잡는다", () => {
  const bad = structuredClone(TALK_BOOKS_EN[0]) as TalkBook;
  bad.items[0].say = [[{ q: "“a line that is not in the book”" }]];
  assert.ok(checkTalkBook(bad, enProse(bad), "en").some((m) => m.includes("인용문이 산문에 없음")));
});

test("영어 문장 규칙 — 12단어·‘why’·「Then」·조동사 첫 줄", () => {
  const bad = structuredClone(TALK_BOOKS_EN[0]) as TalkBook;
  bad.items[0].say = [["One two three four five six seven eight nine ten eleven twelve thirteen."],
                      ["{주인공} shouted, ", { q: "“My hands are magic hands!”" }]];
  bad.items[0].ask = [["What would you like to do?"], ["Why do you think so?"]];
  const v = checkTalkBook(bad, enProse(bad), "en");
  for (const key of ["12단어 초과", "Then", "예·아니오로 답하는 꼴", "‘why’ 금지"]) {
    assert.ok(v.some((m) => m.includes(key)), key + " 미탐지: " + v.join(" | "));
  }
});

/** 🔴 음성 대조 — 안긴 의문사는 결함이 아니다(한국어에서 전면 금지가 멀쩡한 문장을 잡은 전례). */
test("조동사로 열면 안긴 의문사가 있어도 통과한다", () => {
  const ok = structuredClone(TALK_BOOKS_EN[0]) as TalkBook;
  ok.items[0].ask = [["Have you ever seen what a wizard does?"], ["What happened then?"]];
  assert.deepEqual(checkTalkBook(ok, enProse(ok), "en").filter((m) => m.includes("ask 첫 줄")), []);
});
