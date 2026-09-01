/**
 * check_book_prose.test.ts — 게이트 자체의 회귀 테스트.
 *
 * ⚠️ 이 테스트는 **게이트 로직**을 검사한다. 리포의 저작 산문을 검사하지 않는다 —
 *   현행 48경로 중 45경로가 이 게이트에 걸리고(2026-08-04 실측), 그 해소는
 *   15p 재저작의 몫이다. 재저작이 끝나면 `--all` 전수를 CI 게이트로 승격한다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkProse, endingForm, linesOf, ALLOWED_TOKENS, checkCorpus } from "./check_book_prose.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import { anchorsFor } from "../supabase/functions/_shared/pipeline/storyStructure.ts";
import { pageWithRole } from "../supabase/functions/_shared/pageMap10.ts";
import { declaredPageCountOf } from "./bookProseFiles.ts";

// 🔴 코퍼스 픽스처는 **현행 장수 길이**로 짓는다 — 길이가 계약과 다르면 `sized` 필터가 그 권을
//    «장수» BLOCK으로 걷어내서, 정작 재려던 중복 게이트가 한 권도 안 보게 된다.
//    회수 쪽은 장수마다 다르고 10장엔 아예 없으므로(ADR-0047) 인자로 **명시**한다.
const N = STORYBOOK_PAGE_COUNT;
const CB = anchorsFor().circleBack ?? N - 1;   // 회수 쪽이 없는 장수에서도 «어느 쪽» 중복인지는 재야 한다
/**
 * n쪽짜리 책. `at`에 준 쪽만 지정 문장, 나머지는 자리표.
 * `salt`는 **책마다 자리표를 다르게** 만든다 — 안 넣으면 두 책의 회수 쪽이 우연히 같아져
 * 재려던 게이트 말고 다른 게이트가 함께 터진다(실제로 그렇게 2건이 났다).
 */
const book = (at: Record<number, string>, salt = "") =>
  Array.from({ length: N }, (_, i) => at[i + 1] ?? `x${i + 1}${salt}`);

/** 모든 차단 게이트를 통과하는 최소 산문 — nature/시냇가 20 표제어를 전부 담는다. */
const CLEAN_PAGES = [
  `졸졸졸.\n시냇물이 돌 사이로 흘렀어요.\n"와! 반짝반짝해."\n돌다리가 놓여 있었지요.`,
  `{주인공:이는} %PLAY_ACT%.\n찰방찰방!\n"간지러워!"\n{주인공:이는} 깔깔 웃었답니다.`,
  `풀숲에서 초록빛이 반짝였어요.\n"저건 뭐지?"\n{주인공:이는} %APPROACH_ACT%.\n둥지가 아슬아슬 흔들렸지요.`,
  `{주인공:이는} 잎을 하나씩 세었어요.\n"세 잎이네."\n네잎클로버는 없었답니다.`,
  `"꼭 찾을 거야!"\n%HELPER_가% 나타났어요.\n둘은 씩씩하게 일어섰지요.`,
  `길은 진흙탕이었어요.\n발이 질퍽질퍽 빠졌답니다.\n{주인공:이는} %OBSTACLE_ACT%.\n"으악!"`,
  `{주인공:이는} %MID_ACT%.\n가슴이 쿵쾅쿵쾅 뛰었어요.\n"무서워?"\n두근두근했지요.`,
  `{주인공:이는} %HELPER_와% 힘을 모았어요.\n%SOL1_ACT%\n"휴, 다행이야!"\n풀이 갈라졌답니다.`,
  `{주인공:이는} 잎을 살며시 들었어요.\n"넷!"\n"우리가 해냈다!"\n{주인공:이는} %CELEBRATE_ACT%.`,
  `"고마워!"\n마음이 뿌듯하게 차올랐어요.\n"잘 자!"`,
];
// 🔴 이 픽스처는 **게이트 로직용**이지 완본이 아니다(현행 계약보다 짧다). 그래서 장수 게이트를
//    명시로 끈다 — 끄지 않으면 모든 로직 테스트가 «장수» 차단 하나로 뭉개진다. 라이브 경로
//    (CLI --file/--all/--corpus·저작·번역)는 이 값을 넘기지 않으므로 봉인은 그대로다.
const base = {
  theme: "nature", background: "시냇가", pages: CLEAN_PAGES,
  expectedPageCount: CLEAN_PAGES.length,
};
const gatesOf = (f: ReturnType<typeof checkProse>, lvl: "BLOCK" | "WARN") =>
  f.filter((x) => x.level === lvl).map((x) => x.gate);

test("깨끗한 산문은 차단 0건", () => {
  assert.deepEqual(gatesOf(checkProse(base), "BLOCK"), []);
});

/**
 * 🔴 **경고에서 차단으로 되돌렸다** (2026-09-01 · 부록 개편 A′ 이관, 편집장 회신).
 *
 * 2026-08-07에 「부록은 재저작 후 개편」이라며 WARN으로 내렸다. 그 3주 동안 아무도 경고를
 * 읽지 않았고, 라이브에서 아이가 받는 5낱말 중 **24%가 그 책에 없는 상태**로 굳었다
 * (240개 중 58개 · 36/48권). 경고는 읽히지 않는다 — 저작이 부록을 깨면 멈춰야 한다.
 */
test("부록 표제어가 산문에서 사라지면 차단한다 — 「네 책에서 나온 낱말」이 거짓이 된다", () => {
  const failing = base.pages.map((p) => p.replace("찰방찰방!", "첨벙!"));
  const fs = checkProse({ ...base, pages: failing });
  assert.ok(gatesOf(fs, "BLOCK").includes("부록 낱말(뽑힌 5)"), "소실이 경고로 흘러가면 안 된다 — 차단 필수");
});

// ── 무음 봉인 (10장 전환 Phase 1 · ADR-0047) ──────────────────────────────────
// 이 게이트가 없던 동안 장수가 몇이든 «차단 0건»이 떴다 — 쪽 번호로 집는 검사(p13 회수·p15 작별·
// 조력자 p5)가 없는 쪽을 undefined로 읽고 조용히 건너뛰기 때문. «좋다»가 아니라 «안 봤다»였다.
test("무음 봉인: 장수가 계약과 다르면 차단한다 (기본값 = 라이브 계약)", () => {
  // expectedPageCount를 안 넘기면 라이브 계약과 대조한다 — CLEAN_PAGES는 그보다 짧다.
  // 계약보다 **한 쪽 짧게** 만든다 — CLEAN_PAGES 길이를 그대로 쓰면 장수에 따라 우연히 계약과
  // 같아져(10장에서 실제로 그랬다) 이 테스트가 «봉인이 없다»고 오독한다.
  const short = Array.from({ length: STORYBOOK_PAGE_COUNT - 1 }, (_, i) => CLEAN_PAGES[i] ?? "시냇물이 반짝였어요.");
  const gates = gatesOf(checkProse({ theme: "nature", background: "시냇가", pages: short }), "BLOCK");
  assert.ok(gates.includes("장수"), `짧은 책이 무음 통과하면 안 된다 (계약 ${STORYBOOK_PAGE_COUNT}장)`);
});

test("무음 봉인: 장수가 맞으면 장수 게이트는 안 뜬다", () => {
  assert.ok(!gatesOf(checkProse(base), "BLOCK").includes("장수"), "명시한 장수와 같으면 통과");
});

test("따옴표 0 책은 차단한다 — 대사 표기 소실 (family-s2B 실사고 2026-08-07)", () => {
  const noQuotes = base.pages.map((p) => p.replace(/[""]/g, ""));
  assert.ok(gatesOf(checkProse({ ...base, pages: noQuotes }), "BLOCK").includes("따옴표 실재"));
  assert.ok(!gatesOf(checkProse(base), "BLOCK").includes("따옴표 실재"), "따옴표 있는 책은 통과");
});

test("아이 선택 슬롯이 빠지면 차단한다 — 읽어서는 못 잡는 손실", () => {
  const pages = base.pages.map((p) => p.replace("{주인공:이는} %MID_ACT%.\n", ""));
  assert.ok(gatesOf(checkProse({ ...base, pages }), "BLOCK").includes("선택 슬롯"));
});

test("화이트리스트 밖 토큰은 차단한다 — 원시 %TOKEN%이 책에 샌다", () => {
  const pages = [...base.pages]; pages[0] += "\n%ITEM1% 들었어요.";
  assert.ok(gatesOf(checkProse({ ...base, pages }), "BLOCK").includes("미허용 토큰"));
});

test("문어체·직유·대시를 차단한다", () => {
  const mk = (extra: string) => { const p = [...base.pages]; p[0] += extra; return checkProse({ ...base, pages: p }); };
  assert.ok(gatesOf(mk("\n살포시 앉았어요."), "BLOCK").includes("문어체"));
  assert.ok(gatesOf(mk("\n구름처럼 떠올랐어요."), "BLOCK").includes("직유·추측"));
  assert.ok(gatesOf(mk("\n바람이 불었어요 — 시원하게."), "BLOCK").includes("대시"));
});

test("페이지 끝 어미가 3쪽 연속이면 차단한다 (R11)", () => {
  const pages = base.pages.map((p) => p.replace(/(지요|답니다)\.$/, "어요."));
  assert.ok(gatesOf(checkProse({ ...base, pages }), "BLOCK").includes("끝 어미 3연속"));
});

test("부록 표제어인 부사는 경고하지 않는다 — 두 게이트가 서로를 막지 않게 하는 예외", () => {
  const advWarn = checkProse(base).filter((f) => f.gate === "부사류");
  assert.deepEqual(advWarn, [], "씩씩하게·뿌듯하게는 표제어라 면제여야 한다");
  const pages = [...base.pages]; pages[0] += "\n조심스레 걸었어요.";
  assert.ok(gatesOf(checkProse({ ...base, pages }), "WARN").includes("부사류"));
});

test("endingForm — 대사와 서술을 가른다", () => {
  assert.equal(endingForm('"잘 자!"'), "대사");
  assert.equal(endingForm("흘렀어요."), "어요");
  assert.equal(endingForm("놓여 있었지요."), "지요");
  assert.equal(endingForm("웃었답니다."), "답니다");
  assert.equal(endingForm("뽁."), "기타");
});

test("endingForm — 곡선 따옴표 대사도 대사다 (2026-08-07 신판 40권 오분류 실사고)", () => {
  assert.equal(endingForm("“거기 누구 있어요?”"), "대사");
  assert.equal(endingForm("‘꼭 도와줄 거야!’"), "대사");
  assert.equal(endingForm("소리가 났어요.”"), "어요", "끝에 붙은 곡선 닫는따옴표는 어미 판정을 막지 않는다");
});

test("따옴표 모양(곡선/직선)이 판정을 바꾸지 않는다 — 대사 없는 쪽 동일", () => {
  const toCurly = (p: string) => p.replace(/"([^"]*)"/g, "“$1”");
  const straight = checkProse(base).filter((f) => f.gate === "대사 없는 쪽");
  const curly = checkProse({ ...base, pages: base.pages.map(toCurly) }).filter((f) => f.gate === "대사 없는 쪽");
  assert.deepEqual(curly, straight, "곡선 따옴표 대사를 침묵으로 오판하면 안 된다");
});

test("linesOf — 저작된 줄바꿈이 호흡의 단위다", () => {
  assert.deepEqual(linesOf("사각.\n사각.\n가까워졌어요."), ["사각.", "사각.", "가까워졌어요."]);
  assert.equal(linesOf("한 줄. 두 줄.").length, 2, "줄바꿈이 없으면 문장부호로 나눈다");
});

test("허용 토큰 목록이 companionBook.ts 치환과 같다", () => {
  // [번역 2026-08-22] 9번째 = `%HELPER%`. 조사가 없는 언어의 산문이 쓰는 형태이고,
  // companionBook의 fillSlots도 같은 토큰을 치환한다(한국어 산문엔 없어서 무해).
  assert.equal(ALLOWED_TOKENS.length, 9);
  assert.ok(ALLOWED_TOKENS.includes("%SOL1_ACT%"));
  assert.ok(ALLOWED_TOKENS.includes("%HELPER%"));
});

// ── 책 사이 검사 (2026-08-04 편집장 지적) ──
// 한 권씩 보면 전부 통과하는데, 32권이 죄다 "이제 갈 시간이었어요."로 13장을 열고 있었다.
test("checkCorpus — 회수 쪽 첫 줄이 겹치는 책이 있으면 차단한다", () => {
  const dup = checkCorpus([
    { label: "자연 s0A", pages: book({ [CB]: "집으로 돌아가는 길이었어요.\n뒷줄", [N]: "z1" }) },
    { label: "모험 s0A", pages: book({ [CB]: "집으로 돌아가는 길이었어요.\n다른 뒷줄", [N]: "z2" }) },
  ], { circleBack: CB });
  assert.equal(dup.length, 1);
  assert.equal(dup[0].gate, `${CB}장 첫 줄 중복`);
  assert.match(dup[0].detail, /자연 s0A, 모험 s0A/);

  // 음성 대조 — 첫 줄이 다르면 뒷줄이 같아도 통과한다
  assert.deepEqual(
    checkCorpus([
      { label: "A s0A", pages: book({ [CB]: "집으로 돌아가는 길이었어요.\n같은 뒷줄", [N]: "z1" }) },
      { label: "B s0A", pages: book({ [CB]: "언덕을 내려가는 길이었어요.\n같은 뒷줄", [N]: "z2" }) },
    ], { circleBack: CB }),
    [],
  );
});

test("checkCorpus — 마지막 쪽 첫 줄은 테마가 다르면 차단, 같은 테마 안은 허용 (구조 기준 §3-③)", () => {
  // 다른 테마가 같은 클로징으로 열림 = 공용 틀이 새는 것 → 차단
  const cross = checkCorpus([
    { label: "adventure s2A", pages: book({ [N]: "언덕에 저녁빛이 내려앉았어요.\n잘 자!" }, "-a") },
    { label: "friendship s3A", pages: book({ [N]: "언덕에 저녁빛이 내려앉았어요.\n잘 가!" }, "-f") },
  ], { circleBack: CB });
  assert.equal(cross.length, 1);
  assert.equal(cross[0].gate, `${N}장 첫 줄 테마 간 중복`);

  // 같은 테마 안(같은 시드 A/B 공유)은 저작 재량 → 통과
  assert.deepEqual(
    checkCorpus([
      { label: "adventure s0A", pages: book({ [N]: "산책길에 저녁빛이 내려앉았어요." }, "-a") },
      { label: "adventure s0B", pages: book({ [N]: "산책길에 저녁빛이 내려앉았어요." }, "-b") },
    ], { circleBack: CB }),
    [],
  );
});

test("checkCorpus 무음 봉인: 장수가 다른 책은 조용히 빠지지 않고 차단된다", () => {
  // 옛 동작: pages[12]가 undefined → `continue` → «중복 0건». 한 권도 안 본 결과였다.
  const short = checkCorpus([
    { label: "자연 s0A", pages: Array(N - 1).fill("x") },
    { label: "모험 s0A", pages: Array(N - 1).fill("x") },
  ]);
  assert.equal(short.filter((f) => f.gate === "장수").length, 2, "두 권 다 명시 실패로 나와야 한다");
});

test("저작된 후보 전권은 회수 쪽 첫 줄이 겹치지 않는다 — 실제 파일 대조", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const { BOOK_PROSE_DIR, listProseFiles } = await import("./bookProseFiles.ts");
  const dir = BOOK_PROSE_DIR;
  if (!existsSync(dir)) return; // 후보가 아직 없으면 건너뛴다
  const books = listProseFiles(dir).map((f) => {
    const d = JSON.parse(readFileSync(`${dir}/${f}`, "utf8")) as { label?: string; pages: string[] };
    return { label: d.label ?? f, pages: d.pages };
  });
  /**
   * 🔴 **차단만 0이어야 한다**(10장 컷오버 2026-09-01). 10장 골격엔 회수 쪽이 없어서
   * `checkCorpus`가 «대상이 없어 건너뛴다»를 **WARN으로 말한다** — 그건 Phase 1이 봉인한
   * 무음 통과를 막으려고 일부러 넣은 소리다. 빈 배열을 기대하면 그 설계를 결함으로 오진한다.
   */
  const found = checkCorpus(books);
  assert.deepEqual(found.filter((f) => f.level === "BLOCK"), [], "회수 쪽 첫 줄 중복");
  const noTarget = found.filter((f) => f.gate === "회수 쪽 첫 줄 중복" && f.level === "WARN");
  if (N === 10) {
    assert.equal(noTarget.length, 1, "10장은 «대상 없음»을 한 번 말해야 한다 — 조용히 통과하면 안 된다");
  } else {
    assert.equal(noTarget.length, 0, `${N}장엔 회수 쪽이 있으므로 «대상 없음»이 나오면 안 된다`);
  }
});

// ── 회수 앵커가 없는 장수 (10장 골격 · ADR-0047) ──────────────────────────────
// 10장은 회수 쪽이 폐지됐다. 그러면 `pages[circleBack - 1]`이 undefined라 이 게이트가
// **한 권도 안 보고 통과**한다 — Phase 1이 봉인한 바로 그 무음이다. 대상이 없다는 사실을
// 말하게 했고, 그 «말함»을 여기서 지킨다(상수를 안 뒤집고 분기만 밟는다).
test("checkCorpus — 회수 쪽이 없는 장수는 조용히 통과하지 않고 «대상 없음»을 말한다", () => {
  const books = [
    { label: "a", pages: Array.from({ length: STORYBOOK_PAGE_COUNT }, () => "같은 첫 줄.\n둘째 줄.") },
    { label: "b", pages: Array.from({ length: STORYBOOK_PAGE_COUNT }, () => "같은 첫 줄.\n둘째 줄.") },
  ];
  // 대조군도 앵커를 **명시**한다 — 라이브 상수에 매어 두면 이 테스트가 장수를 따라가지 못한다.
  const withAnchor = checkCorpus(books, { circleBack: 2 });
  assert.ok(withAnchor.some((f) => f.level === "BLOCK" && /첫 줄 중복/.test(f.gate)),
    "회수 앵커가 있으면 중복을 BLOCK으로 잡아야 한다(대조군)");

  const noAnchor = checkCorpus(books, { circleBack: null });
  assert.equal(noAnchor.filter((f) => f.level === "BLOCK" && /첫 줄 중복/.test(f.gate)).length, 0);
  const said = noAnchor.filter((f) => /회수 쪽 첫 줄 중복/.test(f.gate));
  assert.equal(said.length, 1, "대상 없음을 한 번은 말해야 한다 — 조용히 빠지면 무음이다");
  assert.equal(said[0].level, "WARN");
  assert.match(said[0].detail, /대상이 없어 건너뛴다/);
});

// ── 조력자 합류 쪽은 «결심» 역할에서 파생한다 (10장 전환 슬라이스 10 · ADR-0047) ─────────
// 🔴 이 게이트는 `i < 4` · `firstHelper !== 5` **리터럴**이었다. 문서만 「p1~3 차단·p4 합류」로
//    고쳤더니 코드는 여전히 p5를 요구해서, **10쪽 정상 저작이 «조기 등장»으로 차단**될 뻔했다
//    (검수가 잡았다). 자리는 역할표가 말한다 — 15장 p5 · 10장 p4.
const helperBook = (join: number, count: number) =>
  Array.from({ length: count }, (_, i) =>
    i + 1 >= join ? `별이는 %HELPER_와% 함께 걸었어요.\n둘은 웃었어요.` : "별이는 혼자 걸었어요.\n바람이 불었어요.");

test("조력자 게이트: 계약 쪽부터의 등장은 통과, 그 앞은 차단 — 15장·10장 둘 다", () => {
  for (const [count, join] of [[15, 5], [10, 4]] as const) {
    assert.equal(pageWithRole(/결심/, count), join, `${count}장 결심 쪽`);

    const ok = gatesOf(checkProse({ theme: "nature", background: "시냇가", pages: helperBook(join, count), expectedPageCount: count }), "BLOCK");
    assert.ok(!ok.includes("조력자 조기 등장"), `${count}장: p${join} 합류가 차단됐다`);

    const early = checkProse({ theme: "nature", background: "시냇가", pages: helperBook(join - 1, count), expectedPageCount: count });
    const hit = early.filter((f) => f.gate === "조력자 조기 등장");
    assert.equal(hit.length, 1, `${count}장: p${join - 1} 조기 등장을 못 잡았다`);
    assert.match(hit[0].detail, new RegExp(`p${join - 1}에 %HELPER%`));
    assert.match(hit[0].detail, new RegExp(`p${join}\\(결심\\)부터`));
  }
});

// ── 한 권 검사는 파일 이름이 밝힌 규격을 쓴다 ────────────────────────────────
// 🔴 없으면 전환기에 10쪽 후보가 내용과 무관하게 «장수» BLOCK을 받아 «차단 0»에 못 닿는다 —
//    Phase 3의 첫 명령(`--file …-10p.json`)이 곧바로 막힌다.
test("declaredPageCountOf: 파일 이름이 규격을 밝힌다", () => {
  assert.equal(declaredPageCountOf("family-s0A-10p.json"), 10);
  assert.equal(declaredPageCountOf("family-s0A-15p.json"), 15);
  assert.equal(declaredPageCountOf("docs/content/book-prose-candidates/adventure-s3B-10p.json"), 10);
  assert.equal(declaredPageCountOf("nature-s0A-v5.json"), undefined, "규격을 안 밝히면 undefined — 호출부가 라이브 계약으로 떨어진다");
});

test("무음 봉인 유지: 이름이 밝힌 규격과 내용이 다르면 여전히 차단된다", () => {
  // 이름 기반 판정이 «우회로»가 아님을 못박는다 — 10쪽이라 이름 붙이고 9쪽을 넣으면 잡힌다.
  const gates = gatesOf(checkProse({
    theme: "nature", background: "시냇가",
    pages: Array.from({ length: 9 }, () => "시냇물이 반짝였어요.\n별이가 웃었어요."),
    expectedPageCount: declaredPageCountOf("nature-s0A-10p.json"),
  }), "BLOCK");
  assert.ok(gates.includes("장수"), "이름과 내용이 어긋나면 장수 게이트가 잡아야 한다");
});

// [주인공 대명사 2026-08-31] 영어 판 — 주인공에게 they를 쓰면 차단, 두 이름이 같은 줄에 있으면 통과.
import { test as _t2 } from "node:test";
import _a2 from "node:assert/strict";
import { checkProse as _cbp } from "./check_book_prose.ts";
_t2("영어: 주인공에게 대명사를 붙이면 차단한다 — 성별을 모르는 인물이다", () => {
  const f = _cbp({ theme: "family", background: "거실 소파", pages: ["No matter how hard {주인공} looked, they could not read it.\n{주인공} %PLAY_ACT%.", ...Array(9).fill("{주인공} walked on.")], language: "en", expectedPageCount: 10 } as never);
  _a2.ok(f.some((x) => x.gate === "주인공 대명사" && x.level === "BLOCK"), JSON.stringify(f.map((x) => x.gate)));
});
_t2("영어: 「They stacked cushions」 — 그 쪽에서 아무도 이름으로 안 불렸으면 차단한다", () => {
  const f = _cbp({ theme: "family", background: "거실 소파", pages: ["The living room was cozy.\nThey stacked cushions to build a castle.\n{주인공} %PLAY_ACT%.", ...Array(9).fill("{주인공} walked on.")], language: "en", expectedPageCount: 10 } as never);
  _a2.ok(f.some((x) => x.gate === "주인 없는 They" && x.level === "BLOCK"), JSON.stringify(f.map((x) => x.gate)));
});
_t2("영어: 앞줄이 둘을 이름으로 불렀으면 뒤의 They는 통과한다", () => {
  const f = _cbp({ theme: "family", background: "거실 소파", pages: ["{주인공} and Mom tiptoed down the hall.\nThey almost went thump!\n{주인공} %PLAY_ACT%.", ...Array(9).fill("{주인공} walked on.")], language: "en", expectedPageCount: 10 } as never);
  _a2.ok(!f.some((x) => x.gate === "주인공 대명사" || x.gate === "주인 없는 They"), JSON.stringify(f.map((x) => x.gate)));
});
