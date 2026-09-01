import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { framesFor, KO_FRAMES } from "./companionChatFrames.ts";
import { EN_FRAMES } from "./companionChatFramesEn.ts";

const EN_SRC = "supabase/functions/_shared/prompts/companionChatFramesEn.ts";

/**
 * 🔴 이 프로젝트에서 «영어 경로가 조사를 안 탄다»를 지키는 방법은 규율이 아니라 **의존성**이다.
 * 영어 프레임 파일이 `koreanJosa.ts`를 import 하지 않으면, 실수로도 부를 수 없다.
 */
test("영어 프레임은 koreanJosa를 import 하지 않는다 (못 부르게 막는 유일한 방법)", () => {
  const src = readFileSync(EN_SRC, "utf8");
  const imports = src.split("\n").filter((l) => /^\s*import\b/.test(l));
  for (const line of imports) {
    assert.ok(!/koreanJosa/.test(line), `영어 프레임이 조사 모듈을 끌어왔다: ${line.trim()}`);
  }
  // 함수 본문에서 이름으로 부르는 것도 막는다(동적 import 포함)
  assert.ok(!/\bjosa\s*\(|kiToNikka|endingToLkka/.test(src), "영어 프레임 안에서 조사 함수를 부른다");
});

test("영어 프레임이 짓는 문장에 한글이 없다", () => {
  const made = [
    EN_FRAMES.resultIdle(),
    EN_FRAMES.resultCausal("tiptoed past the sofa"),
    EN_FRAMES.exploreQuestion("pebble", "feather"),
    EN_FRAMES.goalQuestion("look under the pillow", "peek behind the door"),
    EN_FRAMES.helperArrival("Mom", "the puppy", EN_FRAMES.helperTail()),
    EN_FRAMES.helperLead(),
    EN_FRAMES.midQuestion("The hill is just ahead.", "walk slowly", "run fast"),
    EN_FRAMES.advanceQuestion(),
    EN_FRAMES.celebrateLead(),
    `${EN_FRAMES.restLead()} ${EN_FRAMES.restTail()}`,
    EN_FRAMES.farewellQuestion(),
    EN_FRAMES.greetingFallback("the living room sofa"),
    EN_FRAMES.qFragFallback({ value: "look under the pillow", label: "pillow" }),
  ];
  for (const s of made) {
    assert.ok(!/[가-힣]/.test(s), `영어 프레임에 한글이 남았다: ${s}`);
    assert.ok(s.trim().length > 0);
  }
});

/**
 * 저작 계약 고정 — P2·P3의 영어 팔레트가 이 «모양»을 지켜야 문장이 성립한다.
 * 여기가 깨지면 저작 가이드(`companionChatFramesEn.ts` 머리말 표)도 함께 고쳐야 한다.
 */
test("저작 계약: 조각이 문장 한가운데 꽂혀도 비문이 안 된다", () => {
  /**
   * value = 과거형 동사구.
   * 🔴 주어가 **`I`**다(편집장 판정 2026-09-01) — 서술은 밀리가 «일어난 일»을 알려 주는 자리라
   *    화자가 하나여야 한다. 바로 아래 질문이 `Should we …?`인 것과 대비된다:
   *    **묻는 자리는 we, 알려 주는 자리는 I.** 이 대비가 이 두 줄의 요점이다.
   */
  assert.equal(EN_FRAMES.resultCausal("tiptoed past the sofa"),
    "I tiptoed past the sofa! Our story took one more step!");
  // qFrag = 동사원형구 — 여기는 «같이 정하자»라 we가 맞다
  assert.equal(EN_FRAMES.goalQuestion("look under the pillow", "peek behind the door"),
    "Should we look under the pillow, or peek behind the door?");
  // label = 명사구
  assert.equal(EN_FRAMES.helperArrival("Mom", "the puppy", "They both want to help us!"),
    "Just then, Mom and the puppy came over! They both want to help us!");
  // 배경 = 명사구
  assert.equal(EN_FRAMES.greetingFallback("the living room sofa"),
    "Hi! I am Milli. This is the living room sofa. Let's have a fun adventure here today!");
});

test("영어는 이름에 조사를 붙이지 않는다 — 토큰은 이름으로만 바뀐다", () => {
  const tmpl = "{이름:호격}, {주인공:이가} 왔어! {주인공:과와} {이름} {주인공}";
  const out = EN_FRAMES.subNames(tmpl, "Byeoli", "Ruby");
  assert.equal(out, "Byeoli, Ruby 왔어! Ruby Byeoli Ruby");
  assert.ok(!/\{[^}]*\}/.test(out), "미치환 토큰이 남았다");
});

test("한국어 프레임은 조사를 그대로 쓴다 (원문 보존)", () => {
  assert.equal(KO_FRAMES.helperArrival("엄마", "강아지", "둘 다 우리를 돕고 싶대!"),
    "바로 그때, 엄마와 강아지가 다가왔어! 둘 다 우리를 돕고 싶대!");
  assert.equal(KO_FRAMES.subNames("{이름:호격}!", "하나", "별이"), "하나야!");
});

test("framesFor — 모르는 언어·미지정은 한국어(오늘의 동작)", () => {
  assert.equal(framesFor("en"), EN_FRAMES);
  assert.equal(framesFor("ko"), KO_FRAMES);
  assert.equal(framesFor(undefined), KO_FRAMES);
  assert.equal(framesFor("ja"), KO_FRAMES);
});
