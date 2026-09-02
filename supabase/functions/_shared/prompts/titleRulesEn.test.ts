/**
 * titleRulesEn.test.ts — **영어 제목도 계약을 지키는가.**
 *
 * ## 왜 생겼나 (검수 2026-09-03 · 근본 원인)
 *
 * `titleRules.checkTitleSet`은 있었지만 **한국어만 재고 있었다** — 소비부 셋이 전부
 * `bookTitlesFor()`(한국어 원문)만 부르고, `bookI18n(key, "en")` 오버라이드는 **아무도
 * 안 봤다.** 그래서 영어 144개에 이런 것들이 살아 있었다:
 *
 *   · **전부 대문자 12건** — `WHO WILL BE ON THE TEAM?` (우정 4권 통째로)
 *   · **제목에 주인공 이름 3건** — `Can {주인공} Ride Alone?`
 *     한국어 원본은 「혼자서 탈 수 있을까?」로 이름이 없다. 편집장이 144개를 전수 편집하며
 *     이름 토큰을 0건으로 만든 그 계약을 **번역이 되살렸다.**
 *
 * 셋 다 문체 문제가 아니라 **계약 위반**인데, 게이트가 그 방을 안 보고 있었다.
 *
 * ## 무엇을 재나 — 한국어 규칙 중 «언어 중립인 것»만
 *
 * `checkTitle`의 음절 수(6~16)는 한글 정규식이라 영어엔 못 쓴다. 언어와 무관한 것만 가져온다:
 *   ① 이름 토큰 0  ② 대시 금지(voice-bible K1)  ③ 세트마다 질문형 하나
 * 여기에 **영어에만 있는 실패**를 더한다: ④ 전부 대문자  ⑤ 길이 상한.
 *
 * ⚠️ 금칙어(선택·골라·무서…)는 영어 등가를 여기서 정하지 않는다 — 뜻이 갈리는 낱말이라
 *    기계가 판정할 자리가 아니고, 실제로 위반 0건이다(검수 확인).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookI18n } from "./companionPaletteI18n.ts";
import { bookTitlesFor } from "./companionBook.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;

/** 라이브가 실제로 내보내는 영어 제목 — 없으면 한국어로 폴백한다(그 폴백은 검사 대상이 아니다). */
function enTitles(): Array<{ key: string; en: string }> {
  const out: Array<{ key: string; en: string }> = [];
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      for (const bi of [0, 1] as const) {
        bookTitlesFor(theme, seed, bi).forEach((_ko, i) => {
          const key = `${theme}.ep${seed}.title.${bi}.${i}`;
          const en = bookI18n(key, "en")?.bookFrag;
          if (en) out.push({ key, en });
        });
      }
    }
  }
  return out;
}

test("영어 제목 144개가 다 있다 — 하나라도 비면 그 권만 한국어 제목이 나간다", () => {
  assert.equal(enTitles().length, 144);
});

test("🔴 제목에 주인공 이름이 없다 — 번역이 한국어 계약을 되살리지 못하게", () => {
  const bad = enTitles().filter((t) => t.en.includes("{주인공") || t.en.includes("{이름"));
  assert.deepEqual(bad, [],
    "영어 제목에 이름 토큰이 들어갔다 — 한국어 원본에는 없다(편집장 전수 편집 결과 0건)");
});

test("🔴 전부 대문자가 아니다 — 그림책 표지에 고함치지 않는다", () => {
  const bad = enTitles().filter((t) => t.en === t.en.toUpperCase() && /[A-Z]{3,}/.test(t.en));
  assert.deepEqual(bad, [], "영어 제목이 전부 대문자다");
});

test("대시를 쓰지 않는다 (voice-bible K1) — 한국어와 같은 규칙", () => {
  const bad = enTitles().filter((t) => t.en.includes("—") || t.en.includes("–"));
  assert.deepEqual(bad, []);
});

/**
 * 상한 44자 — 후보 칩에서 줄이 넘어가는 지점이다(한국어 16음절과 같은 취지).
 * 지금 최장이 41자라 여유 3자를 둔다. 넘기려면 팝업 레이아웃을 먼저 보고 와야 한다.
 */
test("길이 상한 44자 — 제목 후보 칩에서 줄이 안 넘어가게", () => {
  const bad = enTitles().filter((t) => t.en.length > 44).map((t) => `${t.key} (${t.en.length}자)`);
  assert.deepEqual(bad, []);
});

/**
 * 편집장이 문서로 준 3칸 작법 — ①질문형 ②일반형 ③오브젝트·모험형.
 * 그중 **①이 세트마다 반드시 하나**다(한국어 편집분 48/48 충족). 번역도 그 형을 지켜야
 * 세 후보가 서로 다른 일을 한다 — 셋 다 명사구면 아이에게 같은 카드 세 장이다.
 */
test("🔴 세트마다 질문형이 하나 있다 — 3칸 작법(편집장)이 번역에서도 살아 있는가", () => {
  const bad: string[] = [];
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      for (const bi of [0, 1] as const) {
        const set = [0, 1, 2]
          .map((i) => bookI18n(`${theme}.ep${seed}.title.${bi}.${i}`, "en")?.bookFrag)
          .filter((x): x is string => !!x);
        if (set.length === 3 && !set.some((t) => t.trimEnd().endsWith("?"))) {
          bad.push(`${theme}-s${seed}${bi === 0 ? "A" : "B"}: ${set.join(" / ")}`);
        }
      }
    }
  }
  assert.deepEqual(bad, [], "질문형 없는 세트 — 세 후보가 전부 명사구면 고를 이유가 없다");
});

/**
 * 🔴 **한 세트 안에서 같은 것을 두 이름으로 부르지 않는다** (검수 2026-09-03이 잡은 회귀).
 *
 * 제목 셋은 **같은 책의 표지 후보**다. 그런데 낱말을 고치다 한 세트 안에서 같은 물건이
 * 「Drawing」과 「Picture」로, 「Clay Friend」와 「Clay Doll」로 갈렸다.
 * 원인은 코퍼스 **합산 카운트**로 낱말을 골랐기 때문이다 — 전체로는 `toy`(35)가 `doll`(24)보다
 * 많은데, **그 책은 `doll`을 12번 쓰고 `toy`는 0번** 쓴다. 합산은 항목별 반전을 가린다.
 */
/**
 * 🔴 **명사로 쓰였을 때만 센다.** 첫 판은 낱말이 있기만 하면 잡았는데,
 * 「Can I Finish **Drawing** My **Picture**?」를 «두 이름»으로 오판했다 — `Drawing`은 여기서
 * 물건 이름이 아니라 **동사**다. 그래서 문구를 자에 맞춰 비트는 대신 자를 고쳤다:
 * 관형어(a/the/my/whose…)가 앞에 오는 자리만 이름으로 본다.
 * (뒤에 오는 형용사 하나까지 건너뛴다 — 「the Tiger Doll」·「the Picnic Blanket」.)
 *
 * ⚠️ **정직한 한계**(검수 2026-09-03 스트레스 테스트): 형용사가 **둘 이상**이거나 하이픈
 *    복합어면 못 잡는다 — 「The Shiny Star **Piece** Under the Pillow」·「The Secret of the
 *    Lost Picnic **Blanket**」·「A One-of-a-Kind **Picture**」 셋이 실제로 그렇다.
 *    지금 세트 판정이 안전한 것은 **같은 세트의 다른 제목이 그 낱말을 관형어 0~1개로 다시
 *    말해 주기 때문**이고, 그건 지금 코퍼스의 우연이지 정규식의 보장이 아니다.
 *    ⇒ 관형어 둘 뒤에만 나오는 낱말이 그 세트의 **유일한** 실마리가 되면 재발한다.
 *    그때 자를 또 넓히기 전에 이 줄을 읽을 것 — 나는 이 규칙을 이미 네 번 잘못 넓혔고,
 *    **네 번 다 «놓치는» 방향**이었다.
 */
const DET = "(?:a|an|the|my|our|your|his|her|their|its|this|that|one|whose|which|what)";
const asNoun = (w: string) => new RegExp(`\\b${DET}\\s+(?:\\w+\\s+)?${w}s?\\b`, "i");

const SYNONYMS: ReadonlyArray<readonly string[]> = [
  ["doll", "toy"],
  ["picture", "drawing"],
  ["blanket", "mat"],
  ["bike", "bicycle"],
  ["piece", "fragment"],
];

test("🔴 한 세트가 같은 것을 두 이름으로 부르지 않는다 — 합산 카운트가 가리는 자리", () => {
  const bad: string[] = [];
  for (const theme of THEMES) {
    for (let seed = 0; seed < 4; seed++) {
      for (const bi of [0, 1] as const) {
        const set = [0, 1, 2]
          .map((i) => bookI18n(`${theme}.ep${seed}.title.${bi}.${i}`, "en")?.bookFrag ?? "")
          .join(" ")
          .toLowerCase();
        for (const group of SYNONYMS) {
          const used = group.filter((w) => asNoun(w).test(set));
          if (used.length > 1) {
            bad.push(`${theme}-s${seed}${bi === 0 ? "A" : "B"}: ${used.join(" ↔ ")}`);
          }
        }
      }
    }
  }
  assert.deepEqual(bad, [], "한 책의 표지 후보 셋이 같은 물건을 다르게 부른다");
});
