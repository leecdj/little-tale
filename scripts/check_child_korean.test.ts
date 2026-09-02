/**
 * check_child_korean.test.ts — **게이트가 진짜를 재는가.**
 *
 * 이 리포에서 가장 자주 난 사고는 «게이트가 자기가 잰다고 말하는 것과 다른 것을 재는 것»이다.
 * 그래서 자를 자로 잰다: 실제 실패 모양(한글 한 줄이 남았다)을 넣어 **잡히는지**,
 * 그리고 안 잡아야 할 넷(두 말이 한 줄에 · a11y · 로그 · 등재된 부모 문구)을 넣어
 * **안 잡히는지**를 본다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { scanSource, scanAll, ratchetDrift, RATCHET } from "./check_child_korean.ts";

const one = (src: string) => scanSource("t.tsx", src);

test("한글 한 줄이 남으면 잡는다 — 이게 이 게이트의 존재 이유다", () => {
  assert.deepEqual(one(`<Label>제목을 골라주세요</Label>`).map((h) => h.text), ["제목을 골라주세요"]);
  assert.deepEqual(one(`playLabel="읽어줄게"`).map((h) => h.text), ["읽어줄게"]);
});

test("두 말이 한 줄에 있으면 안 잡는다 — 막으려는 실패가 아니다", () => {
  assert.equal(one(`{lang === "en" ? "Next" : "다음"}`).length, 0);
  assert.equal(one(`{copy.readAloud /* 표를 거친다 */}  {"준비 중…"}`).length, 0);
  assert.equal(one(`<X label={wordLanguage === "en" ? "Word play" : "낱말놀이"} />`).length, 0);
});

test("🔴 조건문의 로마자 문자열을 «영어 문구»로 오인하지 않는다 — 놓치는 방향의 오판", () => {
  // 실사고: `"gloss"`가 있다는 이유로 이 줄이 두 말을 갖춘 것으로 통과했다(2026-09-02).
  const hits = one(`label={effClue === "gloss" ? "뜻 다시 듣기" : "낱말 다시 듣기"}`);
  assert.equal(hits.length, 2, "이 줄은 한국어 전용이다 — 조건은 아이가 읽는 글자가 아니다");
  // 반대로 진짜 두 말이면 통과한다.
  assert.equal(one(`{isEn ? "Listen again" : "다시 듣기"}`).length, 0);
});

test("🔴 조건부 className이 그 줄의 한국어를 면제시키지 않는다 — 흔한 JSX 한 줄이 게이트를 뚫었다", () => {
  // 검수 재현(2026-09-02): 「진행 중」이 통째로 안 잡혔다. 로마자는 삼항 안에 있지만
  // **문구가 아니라 클래스 이름**이다. 우회가 아니라 흔한 패턴이라 더 나쁘다.
  const hits = one(`<span className={isActive ? "text-primary font-bold" : "text-muted"}>진행 중</span>`);
  assert.deepEqual(hits.map((h) => h.text), ["진행 중"]);
});

test("두 말이 **같은 삼항의 두 가지**일 때만 통과한다", () => {
  assert.equal(one(`return isEn ? "Try again?" : "다시 해볼까?";`).length, 0);
  assert.equal(one(`return isEn ? '다시 해볼까?' : "Try again?";`).length, 0);
  // 한글 둘 = 통과 아님. 로마자가 조건에만 있는 것도 통과 아님(위 테스트).
  assert.equal(one(`return isEn ? "다시" : "또";`).length, 2);
});

test("🔴 면제는 «줄»이 아니라 «조각» — 진짜 삼항 옆의 무관한 한글까지 묻히지 않는다", () => {
  // 검수 재현(2026-09-02, 3차): 같은 규칙을 세 번 고쳤는데 앞의 둘은 조건만 좁히고
  // **판정 단위는 줄 그대로**였다. 그래서 옆에 있다는 이유만으로 면제됐다.
  const hits = one(`<div>{en(l) ? "Ready" : "준비됨"} <span>다른 관계없는 한글문구</span></div>`);
  assert.deepEqual(hits.map((h) => h.text), ["다른 관계없는 한글문구"],
    "「준비됨」은 짝이 있어 면제, 옆의 한글은 짝이 없어 잡혀야 한다");
});

test("🔴 열거값을 영어 «문구»로 세지 않는다 — `? \"big\" : \"작음\"`", () => {
  // 소문자 한 덩어리는 코드 값이다. 아이가 읽는 문구는 띄어쓰기가 있거나 대문자로 시작한다.
  assert.deepEqual(one(`size={isBig ? "big" : "작음"}`).map((h) => h.text), ["작음"]);
  assert.equal(one(`{isEn ? "Word play" : "낱말놀이"}`).length, 0, "띄어쓰기 있는 문구는 통과");
  assert.equal(one(`{isEn ? "Next" : "다음"}`).length, 0, "대문자로 시작하는 문구는 통과");
});

test("🔴 `${변수}`를 영어 문구로 오인하지 않는다 — 네 번째 변종", () => {
  // 검수 재현(4차): `count`가 3자 이상 로마자라 순수 한글 분기가 «영어»로 오인되고,
  // 반대쪽 한글이 조용히 면제됐다. 자리에 들어가는 것은 값이지 낱말이 아니다.
  const hits = one("cond ? \"완전히 새로운 한글 문장입니다\" : `또 다른 한글 문장 ${count}개`");
  assert.equal(hits.length, 2, "두 가지가 다 한글이면 둘 다 잡혀야 한다");
});

test("짝인 `_EN` 상수가 같은 파일에 있으면 통과 — 없으면 잡힌다", () => {
  const withPair = [
    `const RETRY_TEXT = '앗! 다시 골라줄래?';`,
    `const RETRY_TEXT_EN = "Oops! Pick again?";`,
  ].join("\n");
  assert.equal(scanSource("t.ts", withPair).length, 0);
  // 짝이 없으면 그대로 결함이다 — 이름만 흉내 내서는 못 빠져나간다.
  assert.equal(scanSource("t.ts", `const RETRY_TEXT = '앗! 다시 골라줄래?';`).length, 1);
});

test("🔴 짝은 «이름»이 아니라 «내용»이다 — 껍데기 _EN으로 못 빠져나간다", () => {
  // 돌연변이로 잡은 실사고(2026-09-03): `const BODY_EN = BODY;`가 「로마자가 있다」로 통과했다.
  // 값이 다른 이름을 가리키기만 하면 영어는 한 글자도 없다.
  const shell = ["const GREET = '앗! 다시 골라줄래?';", "const GREET_EN = GREET;"].join("\n");
  assert.equal(scanSource("t.ts", shell).length, 1, "껍데기 짝은 면제가 아니다");
  const real = ["const GREET = '앗! 다시 골라줄래?';", `const GREET_EN = "Oops! Pick again?";`].join("\n");
  assert.equal(scanSource("t.ts", real).length, 0);
  // 영어 표에 한글이 섞이면 그것도 짝이 아니다.
  const dirty = ["const GREET = '앗! 다시 골라줄래?';", "const GREET_EN = '앗! 다시 골라줄래?';"].join("\n");
  assert.ok(scanSource("t.ts", dirty).length >= 1, "한글이 섞인 _EN은 짝이 아니다");
});

test("🔴 여러 줄짜리 짝 표 — 안쪽 줄도 면제된다(단, 진짜 영어일 때만)", () => {
  const paired = [
    "const BODY = {", "  a: ['무서운 일은 누구나 무서워요.'],", "};",
    "const BODY_EN = {", `  a: ["Everyone feels scared sometimes."],`, "};",
  ].join("\n");
  assert.equal(scanSource("t.ts", paired).length, 0, "표 안쪽 줄이 짝을 못 찾았다");
  const unpaired = ["const BODY = {", "  a: ['무서운 일은 누구나 무서워요.'],", "};"].join("\n");
  assert.ok(scanSource("t.ts", unpaired).length >= 1, "짝이 없으면 잡혀야 한다");
});

test("🔴 문자열 안의 중괄호가 면제를 파일 끝까지 새게 하지 않는다 — 여섯 번째 같은 실수", () => {
  // 검수 재현(2026-09-03): 한글 문장에 `{` 하나가 섞이자 짝 블록이 파일 끝까지 번져
  // **무관한 함수 안의 한글까지** 통째로 면제됐다. 리터럴을 먼저 걷어내고 센다.
  const src = [
    "const BODY = {", '  a: ["여는 괄호가 있어 { 이상해"],', "};",
    "const BODY_EN = {", '  a: ["Has a normal string"],', "};",
    "function foo() {", '  return "완전히 무관한 한글";', "}",
  ].join("\n");
  assert.deepEqual(scanSource("t.ts", src).map((h) => h.text), ["완전히 무관한 한글"]);
});

test("🔴 짝 표가 안 닫히면 **아무것도 면제하지 않는다** — 안전한 쪽으로 실패한다", () => {
  const src = [
    "const BODY = {", '  a: ["한글 문장"],',          // 닫는 줄이 없다
    "const BODY_EN = {", '  a: ["English"],', "};",
    'const X = "또 다른 한글";',
  ].join("\n");
  assert.deepEqual(scanSource("t.ts", src).map((h) => h.text), ["한글 문장", "또 다른 한글"]);
});

test("a11y는 안 잡는다 — 한국어 유지가 기존 결정이다(계획서 T24)", () => {
  assert.equal(one(`<button aria-label="다음 페이지" />`).length, 0);
  assert.equal(one(`<img alt="주인공 초상" />`).length, 0);
  assert.equal(one(`<span className="sr-only">아직 잠겨 있어요</span>`).length, 0);
});

test("로그는 화면이 아니다", () => {
  assert.equal(one(`console.warn("[preview] 표지 영속 실패:", e);`).length, 0);
});

test("주석은 화면이 아니다 — 이 리포는 주석이 본문만큼 길다", () => {
  assert.equal(one(`/* 여기는 한글 설명이 잔뜩 있는 주석이다 */`).length, 0);
  assert.equal(one(`  // 줄 끝 주석도 한글이다`).length, 0);
  assert.equal(one(`const x = 1;  // 코드 뒤 한글 주석`).length, 0);
});

test("등재된 부모 문구는 안 잡는다 — 그리고 «비슷한» 것은 잡는다", () => {
  assert.equal(one(`toast({ title: "결제 완료!" })`).length, 0);
  // 한 글자만 달라도 등재된 것이 아니다 — 목록이 느슨해지면 게이트가 죽는다.
  assert.equal(one(`toast({ title: "결제 완료!!" })`).length, 1);
});

test("`${…}` 안은 값이라 문구가 아니다 — 자리표시자로 맞춘다", () => {
  // 등재된 형태: "${}개 페이지는 이미지 없이 보여요. 나머지 ${}장은 그려졌어요."
  assert.equal(one("`${failed}개 페이지는 이미지 없이 보여요. 나머지 ${succeeded}장은 그려졌어요.`").length, 0);
  assert.equal(one("`${a}개 페이지는 이미지 없이 보여요. 나머지 ${b}장은 그려졌어요.`").length, 0);
});

/**
 * 🔴 **래칫이 실제와 어긋나면 여기서 막는다.**
 *
 * 줄여 놓고 상수를 안 내리면, 다음 사람이 그만큼 되돌려도 게이트가 조용하다.
 * 반대로 늘려 놓고 상수를 올리면 «자를 바꿔 통과»다. 둘 다 여기서 붉어진다.
 * (게이트 자체는 `verify`에서도 돌지만, 이 검사는 **pre-commit**에도 걸린다.)
 */
test("래칫 == 실측 — 파일마다. 올려서 통과시키지 않는다", () => {
  const { over, under } = ratchetDrift(scanAll());
  assert.deepEqual(over, [], "래칫을 넘긴 파일이 있다 — 되돌아갔다(숫자를 올리지 말 것)");
  assert.deepEqual(under, [], "줄었는데 래칫을 안 내렸다 — 줄인 것을 못 박아야 래칫이다");
});

test("래칫에 없는 파일은 0이 기준 — 새 화면이 조용히 들어오지 못한다", () => {
  const { over } = ratchetDrift([{ file: "src/components/새화면.tsx", line: 1, text: "안녕" }]);
  assert.ok(over.some(([f]) => f === "src/components/새화면.tsx"),
    "래칫에 없는 파일에 한글이 있으면 잡혀야 한다");
  assert.ok(!Object.hasOwn(RATCHET, "src/components/새화면.tsx"));
});
