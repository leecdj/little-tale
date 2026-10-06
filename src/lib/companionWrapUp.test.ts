import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { companionWrapUpText, WRAP_UP_THEMES, WRAP_UP_THEMES_EN } from "./companionWrapUp.ts";

test("6개 저작 테마 전부 서로 다른 마무리 문구 (전 테마 '모험' 획일 회귀 방지)", () => {
  const texts = WRAP_UP_THEMES.map((t) => companionWrapUpText(t, "민준"));
  assert.equal(texts.length, 6, "저작 테마는 6개");
  assert.equal(new Set(texts).size, 6, `중복 발생: ${texts.join(" | ")}`);
});

test("테마 정합 — 집 이야기에 '모험', 도전 이야기에 '산책' 같은 어긋남 없음", () => {
  assert.match(companionWrapUpText("adventure", "민준"), /모험/);
  assert.match(companionWrapUpText("family", "민준"), /오늘 하루/);
  assert.match(companionWrapUpText("growth", "민준"), /도전/);
  assert.match(companionWrapUpText("nature", "민준"), /산책/);
  assert.doesNotMatch(companionWrapUpText("family", "민준"), /모험/);
  assert.doesNotMatch(companionWrapUpText("growth", "민준"), /모험/);
});

/**
 * 🔴 [뒤집힘 2026-10-07] **이름을 부르지 않는다** (편집장 「이름이 절대로 챗 안에 안 들어가게」).
 *
 * 이 줄이 챗에 남아 있던 **유일한 이름 호명**이었다(ADR-0048 이 Q1~Q10 만 걷었다). 그 잔존이
 * ⑴아이 실명이 든 문장의 해시를 공개 TTS 버킷에 남기고(q9 membership oracle) ⑵문장이 아이마다
 * 달라 씨딩이 불가해 **늘 콜드 → 늘 무음**이 되게 했다. 둘 다 이름을 빼면 사라진다.
 *
 * 이 테스트가 지키는 것: **어떤 이름을 줘도 출력이 같다.** 호명이 되살아나면 여기가 빨개진다.
 */
test("🔴 [뒤집힘] 아이 이름을 부르지 않는다 — 어떤 이름을 줘도 같은 문장", () => {
  const base = "너와 함께한 모험 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!";
  assert.equal(companionWrapUpText("adventure", "민준"), base);
  assert.equal(companionWrapUpText("adventure"), base);
  assert.equal(companionWrapUpText("adventure", "   "), base);
  // 이름이 길든 짧든·한글이든 영문이든 **한 글자도 안 바뀐다** = 씨딩 가능 = 캐시 히트.
  for (const n of ["하늘", "서윤", "Ella", "체가", "아주아주긴이름"]) {
    assert.equal(companionWrapUpText("adventure", n), base, `"${n}" 에서 문장이 갈렸다`);
  }
});

test("미지 테마·undefined는 중립 폴백 (크래시 없음)", () => {
  for (const t of [undefined, "", "unknown-theme"]) {
    const s = companionWrapUpText(t, "민준");
    assert.match(s, /최고였어!/);
    assert.match(s, /그림책으로 만들자!/);
  }
});

test("문장 뼈대는 전 테마 공통 (보이스바이블 C1 — 형식 반복은 자산)", () => {
  for (const t of WRAP_UP_THEMES) {
    assert.match(companionWrapUpText(t, "민준"), /^너와 함께.+ 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!$/);
  }
});

/* ────────────────────────── 영어 (영어 챗 P5) ────────────────────────── */

test("[마무리·EN] 두 언어가 같은 테마를 덮는다 — 한쪽만 늘리면 그 테마가 바닥값으로 떨어진다", () => {
  assert.deepEqual([...WRAP_UP_THEMES_EN].sort(), [...WRAP_UP_THEMES].sort());
});

test("[마무리·EN] 아이가 보는 마지막 문장에 한글이 없다", () => {
  for (const theme of WRAP_UP_THEMES_EN) {
    const line = companionWrapUpText(theme, "Minjun", "en");
    assert.ok(!/[가-힣]/.test(line), `${theme}: 한글이 남았다 — "${line}"`);
    // 🔴 이름 호명은 폐지됐다 — 대신 **문장이 대문자로 시작**해야 한다(접두가 빠지며 생긴 계약).
    assert.ok(/^[A-Z]/.test(line), `${theme}: 첫 글자가 대문자가 아니다 — "${line}"`);
    assert.ok(!line.includes("Minjun"), `${theme}: 아이 이름이 남았다 — "${line}"`);
    assert.ok(line.endsWith("picture book!"), `${theme}: 마무리 형식이 갈렸다 — "${line}"`);
  }
});

test("[마무리·EN] 언어로 갈린다 — en만 영어, 나머지는 전부 한국어", () => {
  assert.ok(/[가-힣]/.test(companionWrapUpText("family", "민준")));
  assert.ok(/[가-힣]/.test(companionWrapUpText("family", "민준", "ko")));
  assert.ok(/[가-힣]/.test(companionWrapUpText("family", "민준", "ja")));
  assert.ok(!/[가-힣]/.test(companionWrapUpText("family", "Minjun", "en")));
  // 🔴 호명이 폐지됐으므로 **이름을 줘도** 쉼표(호격)가 없다 — 두 언어 같은 규칙.
  assert.ok(!companionWrapUpText("family", undefined, "en").includes(","));
  assert.ok(!companionWrapUpText("family", "Minjun", "en").includes(","));
  assert.ok(!companionWrapUpText("family", "민준", "ko").includes(","));
});

test("[마무리·EN] 모르는 테마는 영어 바닥값 — 빈 문장이 뜨지 않는다", () => {
  const line = companionWrapUpText("no-such-theme", "Minjun", "en");
  // 접두 호명이 빠지며 바닥값도 문장 머리에 선다 → 첫 글자가 대문자가 된다.
  assert.ok(line.startsWith("The time with you"), line);
});

test("[마무리] 호출부가 **서버 판정 언어**를 넘긴다 — `storyLanguage`로 되돌리면 플래그 OFF에서 갈린다", () => {
  // 🔴 `gameOfferTextFor`엔 이 가드가 있었는데 여기만 없었다(검수 지적 2026-09-01).
  //    프런트는 `EN_CHAT`을 모른다 — 아이가 고른 값으로 갈리면 플래그 OFF일 때
  //    서버는 한국어 마무리를 기대하는데 프런트만 영어를 말한다.
  const studio = readFileSync("src/pages/StoryStudio.tsx", "utf8");
  assert.match(
    studio,
    /companionWrapUpText\(storyTheme, wrapChildName, chatLanguageRef\.current\)/,
    "챗 마지막 문장이 서버 판정 언어를 안 쓴다",
  );
});
