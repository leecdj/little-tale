import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * [2026-08-23] 이 게이트는 **자**다. 자가 헐거워지면 화면이 나빠져도 통과한다.
 * 그래서 잰다는 것보다 **어떻게 세는가**를 고정한다.
 *
 * 실제로 초판이 «두 조각이 목록 안이면 합성어»라는 부분문자열 탐색이었고,
 * `person`을 `per+son`으로, `soon`을 `so+on`으로 크레딧했다(검수 지적).
 * 그 판정이 85% 문턱을 넘기는 데 실제로 기여하고 있었다 — 유닛테스트가 있었으면 먼저 잡혔다.
 */
const SRC = readFileSync("scripts/check_en_word_level.ts", "utf8");
const VOCAB = JSON.parse(readFileSync("docs/content/en-level/moe-basic-vocab.json", "utf8")) as {
  elem: string[]; mid: string[];
};

/** 소스에서 집합 리터럴을 읽어 온다 — 두 벌 관리하면 테스트가 거짓말을 한다. */
function setFromSource(name: string): Set<string> {
  const m = SRC.match(new RegExp(`const ${name} = new Set\\(\\[([\\s\\S]*?)\\]\\);`));
  assert.ok(m, `${name} 리터럴을 못 찾음 — 이름이 바뀌면 이 테스트도 갱신할 것`);
  return new Set([...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
}

test("합성어는 **손으로 검증한 목록**이다 — 부분문자열 탐색이 아니다", () => {
  assert.ok(
    !/for \(let i = \d+; i <= w\.length/.test(SRC),
    "부분문자열 분할로 합성어를 판정하면 person=per+son, soon=so+on을 크레딧한다(2026-08-23 실측). " +
      "COMPOUNDS 목록으로만 판정할 것.",
  );
  const C = setFromSource("COMPOUNDS");
  assert.ok(C.has("moonlight") && C.has("everything"), "실제 본문이 쓰는 합성어가 들어 있어야 한다");
  for (const bogus of ["person", "soon", "asking", "grabbed", "stirred"]) {
    assert.ok(!C.has(bogus), `${bogus}는 합성어가 아니다 — 우연한 분할로 들어오면 안 된다`);
  }
});

test("합성어 목록의 조각은 **둘 다 기본 어휘 안**이어야 한다 — 그게 등재 근거다", () => {
  const C = setFromSource("COMPOUNDS");
  const all = new Set([...VOCAB.elem, ...VOCAB.mid]);
  // 조각이 목록 밖이면 "아이가 두 조각을 안다"는 전제가 깨진다. 알려진 예외만 눈감아 준다.
  const KNOWN = new Set(["maybe", "cannot", "butterfly", "rainbow", "tiptoe", "fingernail",
    "doorbell", "snowman", "playground", "bathroom", "bedroom", "upstairs", "downstairs",
    "grandmother", "grandfather", "weekend", "someday", "sometime", "anybody", "everybody",
    "somebody", "upside", "anyway"]);
  const broken: string[] = [];
  for (const w of C) {
    if (KNOWN.has(w)) continue;
    const inList = (x: string) => all.has(x) || (x.endsWith("s") && all.has(x.slice(0, -1)));
    let ok = false;
    for (let i = 2; i <= w.length - 2 && !ok; i++) {
      if (inList(w.slice(0, i)) && inList(w.slice(i))) ok = true;   // sometimes = some + time(s)
    }
    if (!ok) broken.push(w);
  }
  assert.deepEqual(broken, [], "조각이 기본 어휘 밖인 합성어 — 등재 근거를 다시 볼 것");
});

test("사물 예외는 **그림이 말해 주는 것**만 — 추상어·부사가 들어오면 도피처가 된다", () => {
  const S = setFromSource("STORY_OBJECTS");
  for (const abstract of ["thankfully", "obstacle", "gently", "peacefully", "frantically",
                          "scary", "yummy", "blurry", "suddenly"]) {
    assert.ok(!S.has(abstract), `${abstract}는 삽화가 대신 말해 주지 못한다 — 예외가 될 수 없다`);
  }
  /**
   * `-ly`는 부사의 표지이지만 **사물 이름에도 붙는다** — `firefly`·`jelly`·`butterfly`.
   * 2026-09-01에 반딧불이와 젤리를 등재하다 이 가드에 걸렸다. 가드의 뜻(«부사를 도피처로 쓰지 마라»)은
   * 옳으므로 **목록을 늘리는 대신 판정을 제대로 만든다**: 부사는 `-ly`를 떼면 **형용사가 남는다.**
   *   gently → gentle ✓ · suddenly → sudden ✓ · happily → happy ✓   (전부 기본 어휘 안 → 부사다)
   *   firefly → firef ✗ · jelly → jel ✗ · butterfly → butterf ✗      (남는 게 없다 → 사물이다)
   * 🔴 허용 목록으로 열지 말 것 — 그러면 다음 낱말마다 목록이 늘고 가드가 도피처가 된다.
   */
  const VOCAB = JSON.parse(readFileSync("docs/content/en-level/moe-basic-vocab.json", "utf8")) as { elem: string[]; mid: string[] };
  const WORDS = new Set([...VOCAB.elem, ...VOCAB.mid]);
  const stemOfAdverb = (w: string): string | undefined => {
    if (!w.endsWith("ly")) return undefined;
    for (const cand of [w.slice(0, -2), w.slice(0, -2) + "e", w.slice(0, -3) + "y"]) {
      if (cand.length >= 3 && WORDS.has(cand)) return cand;
    }
    return undefined;
  };
  for (const w of S) {
    const stem = stemOfAdverb(w);
    assert.ok(!stem, `${w}: -ly를 떼면 «${stem}»가 남는다 — 부사는 사물이 아니다`);
  }
});

test("기준선은 내리는 것이 아니라 올리는 것이다", () => {
  const m = SRC.match(/const BASELINE = ([\d.]+);/);
  assert.ok(m, "BASELINE 상수를 못 찾음");
  assert.ok(Number(m[1]) >= 85, `기준선이 ${m[1]}로 내려가 있다 — 편집장 확정값은 85다. ` +
    "미달을 통과시키려고 자를 고치는 것은 헌장 판례 #4가 반증한 그 실수다.");
});

test("명세가 정한 제외가 빠지지 않았는가 — 감탄사·수사·고유명", () => {
  for (const name of ["INTERJECTIONS", "NUMERALS", "PROPER"]) {
    assert.ok(setFromSource(name).size > 0, `${name}이 비었다`);
  }
  // 소리말은 그림책이 그림을 그리는 도구다. 이게 어휘로 세어지면 좋은 문장이 벌점을 받는다.
  const I = setFromSource("INTERJECTIONS");
  for (const s of ["whoosh", "thump", "plop", "shh", "wow"]) {
    assert.ok(I.has(s), `${s}가 제외에서 빠졌다 — 명세 5항(감탄사)이 근거다`);
  }
});

test("어휘 목록 원본은 출처와 **추출 오차**를 함께 적어 둔다", () => {
  const raw = JSON.parse(readFileSync("docs/content/en-level/moe-basic-vocab.json", "utf8")) as Record<string, unknown>;
  assert.ok(String(raw["_출처"]).includes("교육부"), "출처가 없으면 다음 사람이 이 목록을 믿을 근거가 없다");
  assert.ok(String(raw["_주의"]).length > 10, "기계 추출 오차를 적어 두지 않으면 숫자를 과신하게 된다");
  assert.ok(VOCAB.elem.length > 700 && VOCAB.elem.length < 900, `초등 목록 크기가 이상하다: ${VOCAB.elem.length}`);
});
