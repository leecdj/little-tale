import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { LANDING_TALK_THEME, LANDING_TALK_QUESTIONS } from "./landingTalkDemo.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

test("🔴 [랜딩] 첫 화면 질문과 Step 3 시연이 **같은 테마**를 본다", () => {
  /**
   * 다른 테마를 섞으면 질문은 좋아도 **아래 시연과 다른 세계**를 말하게 된다.
   * `AppendixDemo`를 리팩터하지 않는 대신(검수 통과한 무거운 파일) 이 가드가 드리프트를 잡는다.
   */
  const demo = readFileSync(join(repoRoot, "src", "components", "AppendixDemo.tsx"), "utf8");
  const m = demo.match(/sampleBookById\('([a-z]+)-/);
  assert.ok(m, "AppendixDemo에서 샘플북 테마를 못 찾았다 — 가드가 무의미해졌으니 이 테스트를 고쳐라");
  assert.equal(LANDING_TALK_THEME, m[1], "첫 화면 질문과 Step 3 시연이 다른 테마를 본다");
});

test("🔴 [랜딩] 질문이 **장면 없이 혼자 선다** — 첫 화면엔 그 책을 읽은 사람이 없다", () => {
  /**
   * 장면을 뗀 것이 편집장 2차 지시(「한 줄로만」)이고, 그래서 질문이 **아무 맥락 없이도**
   * 뜻이 통해야 한다. 「이런 사탕 성이 있으면 좋겠어?」류(`wish`)가 정확히 그게 안 되는 갈래다.
   */
  assert.ok(LANDING_TALK_QUESTIONS.length >= 2,
    `질문이 ${LANDING_TALK_QUESTIONS.length}개다 — 도는 데모가 성립하지 않는다`);
  for (const q of LANDING_TALK_QUESTIONS) {
    assert.ok(q.trim().length > 0);
    assert.equal((q.match(/\?/g) ?? []).length, 1, `질문에 물음표가 둘 이상이다: ${q}`);
    // 이름 치환이 남으면 첫 화면에 «{주인공}»이 그대로 뜬다.
    assert.ok(!q.includes("{"), `치환이 남았다: ${q}`);
    // 🔴 그 책의 물건을 가리키는 갈래를 배제했는지 — 장면 없이는 뜻이 없다.
    assert.ok(!/있으면 좋겠어\?$/.test(q), `장면이 필요한 wish 갈래가 섞였다: ${q}`);
    // 아이 자신에 대한 물음이다 — 전부 「너도 …」로 시작한다(저작 규율).
    assert.match(q, /^너도 /, `아이에게 묻는 형태가 아니다: ${q}`);
  }
  assert.equal(new Set(LANDING_TALK_QUESTIONS).size, LANDING_TALK_QUESTIONS.length, "중복이 있다");
});

test("🔴 [랜딩] 문구를 옮겨 적지 않았다 — 저작이 원본이다", () => {
  const lib = readFileSync(join(repoRoot, "src", "lib", "talk", "landingTalkDemo.ts"), "utf8");
  const body = lib.split("export const LANDING_TALK_QUESTIONS")[1] ?? "";
  assert.ok(!/["'][^"']*\?["']/.test(body), "생성부에 물음표가 든 리터럴이 있다 — 옮겨 적었다는 신호");
  assert.match(lib, /TALK_BOOKS/, "저작 묶음을 읽지 않고 다른 길로 문구를 얻는다");
});

test("🔴 [랜딩] 두 뷰포트 모두에 그린다 — 한쪽만 숨기지 않는다 (편집장 4차·2026-10-09)", () => {
  /**
   * 2차에 모바일에서 숨겼다가 4차에 되돌렸다. 2026-10-09 편집장이 «데스크탑은 인용 두 줄(A안),
   * 모바일은 덜어낸 카드(3안)»로 **모양만** 갈랐다 — 그래서 분기 자체는 허용하되,
   * 🔴 분기가 있으면 반드시 **짝**(`lg:hidden` 하나 + `hidden lg:block` 하나)이어야 한다.
   *    한쪽만 남으면 그 뷰포트에서 속마음 예시가 조용히 사라진다.
   */
  const card = readFileSync(join(repoRoot, "src", "components", "HeroTalkCard.tsx"), "utf8");
  const root = card.slice(card.indexOf("export const HeroTalkCard"));
  const mobile = (root.match(/"lg:hidden"/g) ?? []).length;
  const desktop = (root.match(/"hidden lg:block"/g) ?? []).length;
  assert.equal(mobile, desktop,
    `뷰포트 분기가 짝이 안 맞는다(모바일 ${mobile} · 데스크탑 ${desktop}) — 한쪽에서 카드가 사라진다`);
});

test("🔴 [랜딩] 큰 글씨 아래 「이야기를 만들고 나면…」 한 줄이 없다 (편집장 4차)", () => {
  /** 카드가 같은 말을 증거로 하고 있어 겹쳤다. 되살리려면 카드를 먼저 치워야 한다. */
  const home = readFileSync(join(repoRoot, "src", "pages", "HomePage.tsx"), "utf8");
  const jsxOnly = home.split("\n").filter((l) => !l.trim().startsWith("*") && !l.includes("//")).join("\n");
  assert.ok(!/이야기를 만들고 나면/.test(jsxOnly.replace(/\{\/\*[\s\S]*?\*\/\}/g, "")),
    "걷어낸 한 줄이 되살아났다 — 카드와 같은 말을 두 번 한다");
});
