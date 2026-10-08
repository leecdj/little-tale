import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, globSync } from "node:fs";
import { backMatterParen, backMatterItems, backMatterTail, backMatterHeadline, TALK_LABEL, TALK_LABEL_EN } from "./backMatterCopy.ts";
import { STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK, TALK_SLOTS } from "./storyConstants.ts";
import { APPENDIX_WORD_BANNED_PHRASES } from "./checkoutProduct.ts";

const NB = " ";

/**
 * OFF 증거 — 이 리터럴은 Task 9 **변경 전** `checkoutProduct.ts`·`ProductInfo.tsx`에
 * 실제로 있던 문구를 그대로 옮긴 것이다(git diff로 대조). 셋 다 지금 이 값과
 * byte-identical이어야 "OFF는 오늘과 한 글자도 안 다르다"가 증명된다.
 */
const OFF_PAREN = `(본문${NB}${STORYBOOK_PAGE_COUNT}장${NB}+${NB}낱말놀이${NB}${APPENDIX_PAGE_COUNT}장)`;
const OFF_ITEMS = [`교육 부록 낱말놀이 ${APPENDIX_PAGE_COUNT}장 — 이 책 전용`];
const OFF_TAIL = `낱말놀이 부록 ${APPENDIX_PAGE_COUNT}장`;

test("backMatterParen: OFF는 오늘과 byte-identical", () => {
  assert.equal(backMatterParen(false), OFF_PAREN);
});

/** 뒤장 두 몫의 합은 **언제나** 총 장수다 — 셋(문구·리프·시연)이 한 상수에서 읽는 근거. */
test("뒤장 구성 상수: 낱말놀이 + 속마음 질문 = APPENDIX_PAGE_COUNT", () => {
  assert.equal(WORDPLAY_SLOTS_WITH_TALK + TALK_SLOTS, APPENDIX_PAGE_COUNT);
  assert.ok(WORDPLAY_SLOTS_WITH_TALK >= 1 && TALK_SLOTS >= 1);
});

/** §12 — ON 경로는 낱말놀이 2장 + 속마음 질문 2장이다(합은 `APPENDIX_PAGE_COUNT` 그대로). */
test("backMatterParen: ON = 낱말놀이 2장 + 속마음 질문 2장, 본문 수는 그대로", () => {
  const on = backMatterParen(true);
  assert.equal(
    on,
    `(본문${NB}${STORYBOOK_PAGE_COUNT}장${NB}+${NB}낱말놀이${NB}2장${NB}+${NB}속마음${NB}질문${NB}2장)`,
  );
  assert.match(on, new RegExp(`낱말놀이.2장`));
  assert.match(on, new RegExp(`속마음.질문.2장`));
  assert.ok(on.startsWith("(") && on.endsWith(")"), "괄호 꼴이 깨지면 이름 뒤 항목과 다시 안 섞인다");
  /* 🔒 괄호 안은 **전부 NBSP** — 일반 공백이 섞이면 390px에서 이름이 두 줄로 쪼개진다
     (`backMatterCopy.ts`의 `NB` 주석이 기록한 2026-08-05 사고). 이름 **안쪽**도 포함이다. */
  assert.ok(!/ /.test(on.split(NB).join("")), `괄호 안에 일반 공백이 섞였다: ${JSON.stringify(on)}`);
});

test("backMatterItems: OFF는 오늘과 byte-identical(한 줄)", () => {
  assert.deepEqual(backMatterItems(false), OFF_ITEMS);
});

/**
 * 🔴 **「교육 부록」은 ON에서도 선다**(fix round 1 — 편집장 지적). 장수만 4 → 2로 줄 뿐
 * 그 낱말은 OFF 줄과 같은 자리에 같은 말로 남는다. 두 줄의 문법도 평행해야 한다
 * (둘 다 「… N장 — <짧은 값>」) — 한 줄만 꼴이 다르면 등급이 내려간 것처럼 읽힌다.
 */
test("backMatterItems: ON = 두 줄(교육 부록 낱말놀이 2장 · 속마음 질문 2장)", () => {
  const items = backMatterItems(true);
  assert.equal(items.length, 2);
  assert.equal(items[0], `교육 부록 낱말놀이 ${WORDPLAY_SLOTS_WITH_TALK}장 — 이 책 전용`);
  assert.equal(items[1], `${TALK_LABEL} ${TALK_SLOTS}장 — 아이가 들려주는 이야기`);
  assert.ok(items[0].startsWith("교육 부록"), `ON에서 「교육 부록」이 빠졌다: ${items[0]}`);
  /* 한 줄 안에서 같은 낱말을 두 번 말하지 않는다 — 「속마음 질문 … 속마음을 묻는 질문」 회귀. */
  for (const word of ["속마음", "질문", "낱말놀이"]) {
    const n = items.filter((l) => l.includes(word)).flatMap((l) => l.split(word).length - 1);
    for (const c of n) assert.ok(c <= 1, `한 줄에 「${word}」이 ${c}번 — 중복 어휘`);
  }
  // F3 교훈 — 낱말 출처를 "책에 나온"으로 말하지 않는다. 금지어는 checkoutProduct.ts의
  // APPENDIX_WORD_BANNED_PHRASES를 **import해서** 쓴다 — 여기 따로 리터럴로 옮겨 적으면
  // 그쪽이 늘어도 여기는 모르는 드리프트가 생긴다(편집장 판정이 사는 곳은 한 곳뿐).
  for (const item of items) {
    for (const banned of APPENDIX_WORD_BANNED_PHRASES) {
      assert.ok(!item.includes(banned), `ON 항목 "${item}"에 허위 출처 표현 "${banned}"`);
    }
  }
});

test("backMatterTail(ProductInfo 전자상거래 고지): OFF는 오늘과 byte-identical", () => {
  assert.equal(backMatterTail(false), OFF_TAIL);
});

test("backMatterTail: ON = 낱말놀이 부록 2장 + 속마음 질문 2장", () => {
  assert.equal(backMatterTail(true), `낱말놀이 부록 ${WORDPLAY_SLOTS_WITH_TALK}장 + ${TALK_LABEL} ${TALK_SLOTS}장`);
});

/**
 * 랜딩 섹션 제목(`HomePage.tsx`) — Task 10. 숫자는 없지만 **이름**이 걸린 자리라
 * 같은 단일 소스에 둔다(위 세 함수와 같은 이유 — R13 단일 이름).
 */
test("backMatterHeadline: OFF는 오늘과 byte-identical(「책을 덮어도, 낱말놀이가 남아요.」)", () => {
  assert.deepEqual(backMatterHeadline(false), ["책을 덮어도,", "낱말놀이가 남아요."]);
});

/**
 * ON 제목 = 편집장 확정 문구(Task 17 · 2026-10-01). **글자 그대로** 잠근다 —
 * 종전 ON 문구(「낱말놀이와 속마음 질문이 남아요.」)는 장 이름을 제목에서 세고 있었는데,
 * 지금 제목이 파는 것은 장의 수가 아니라 아이의 이야기가 이어진다는 약속이다(함수 주석).
 * 그래서 이 한 자리만 `TALK_LABEL`을 안 쓰고, 그 사실을 아래 단언이 명시한다.
 */
test("backMatterHeadline: ON = 「책이 끝나도, 아이의 이야기는 계속돼요.」", () => {
  const on = backMatterHeadline(true);
  assert.deepEqual(on, ["책이 끝나도,", "아이의 이야기는 계속돼요."]);
  assert.ok(
    !on.join(" ").includes(TALK_LABEL),
    `제목은 장 이름을 세지 않는다 — 수를 세는 자리는 backMatterParen·Items·Tail이다: ${on.join(" ")}`,
  );
});

/**
 * 하나의 이름 — Task 7 Ruling R13(스펙 §12로 갱신, 편집장 확정 2026-10-01): 제품에 이 장의
 * 이름은 「속마음 질문」 하나다(§11의 옛 이름은 폐기). `PageStrip.tsx`의 진행 바 칸 라벨이
 * 같은 이름을 쓰므로(`talkLabel = "속마음 질문"`), 소비자 문구는 **같은 글자**를 읽어야 한다.
 *
 * 이 테스트는 `TALK_LABEL`을 PageStrip.tsx로 리팩터하는 대신(그 파일은 이미 검수를
 * 통과했고 Task 9은 소비자 문구만 다룬다) **소스를 읽어 드리프트를 잠근다** — 둘 중
 * 하나가 이름을 바꾸면 다른 쪽을 안 고쳐도 여기서 빨개진다.
 */
test("단일 이름 가드: TALK_LABEL이 PageStrip.tsx의 talkLabel 기본값과 글자 하나까지 같다", () => {
  const src = readFileSync(new URL("../components/book/PageStrip.tsx", import.meta.url), "utf8");
  assert.match(
    src,
    new RegExp(`talkLabel\\s*=\\s*"${TALK_LABEL}"`),
    `PageStrip.tsx의 talkLabel 기본값이 "${TALK_LABEL}"이 아니다 — 두 번째 이름이 생겼다`,
  );
});

/**
 * 같은 규율의 **영어판**(2026-10-07). 한국어 쪽(`PageStrip`)은 리터럴을 **대조**해 드리프트를
 * 막지만, 영어 쪽은 한 걸음 더 갔다 — `TalkPage.tsx`가 `TALK_LABEL_EN`을 **직접 import해서
 * 쓴다**(랜딩 시연의 영어 레일이 같은 상수를 읽으므로 두 자리가 구조적으로 한 값이다).
 * 그래서 이 가드가 재는 것은 「글자가 같은가」가 아니라 **「리터럴로 되돌아가지 않았는가」**다.
 * 🔴 `mark: "Heart talk"`처럼 다시 박으면 영어 이름이 둘이 된다 — 그 순간 빨개진다.
 */
test("단일 이름 가드(영어): TalkPage.tsx가 TALK_LABEL_EN을 쓴다 — 리터럴로 되돌아가지 않는다", () => {
  const src = readFileSync(new URL("../components/talk/TalkPage.tsx", import.meta.url), "utf8");
  assert.match(src, /mark:\s*TALK_LABEL_EN\b/,
    "TalkPage.tsx의 영어 mark가 TALK_LABEL_EN이 아니다 — 영어 이름이 둘이 됐다");
  assert.ok(!new RegExp(`mark:\\s*"${TALK_LABEL_EN}"`).test(src),
    `TalkPage.tsx가 "${TALK_LABEL_EN}"을 리터럴로 되돌려 박았다`);
  // 상수 자체도 비어 있지 않아야 한다(위 가드가 빈 문자열로 무의미해지는 것을 막는다).
  assert.equal(TALK_LABEL_EN, "Heart talk");
});

/** `check_child_korean.ts`의 `stripComments`와 같은 규칙 — 주석 속 역사적 예문("…15장…")은
 * 코드가 아니라서 이 가드의 관심사가 아니다. 안 걷어내면 그 주석 자체가 오탐을 낸다
 * (실측: PaywallGate.tsx·checkoutProduct.ts에 "(본문 15장 + 낱말놀이 4장)" 식 예문이 Task 9
 * 이전부터 docblock에 있었다 — 주석까지 스캔하면 바뀐 게 없는 줄에서도 거짓 적발이 난다). */
function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/(?<!:)\/\/(?!\/)[^\n]*$/gm, "");
}

/**
 * 소스 가드 — 플래그 ON일 때 소비자가 보는 세 화면(페이월 게이트·결제 시트가 읽는
 * checkoutProduct.ts·상품 안내)의 **코드**(주석 제외)에 "낱말놀이 4장"이 하드코딩돼
 * 있지 않다. Task 9 전에는 셋 다 이 패턴을 직접 템플릿 리터럴에 박고 있었다.
 *
 * ⚠️ 한계: 이건 소스 텍스트 스캔이다. `isBookTalkEnabled()`는 Vite 빌드 시점에
 *    `import.meta.env.VITE_BOOK_TALK`로 치환되므로, 이 node 프로세스 안에서는 ON 상태의
 *    **렌더값**을 직접 재현할 수 없다(`checkoutProduct.test.ts`의 OFF 동결 테스트와 같은
 *    구조적 제약). 그래서 "ON이어도 4장이 안 남는다"는 위 `backMatterParen(true)` 등
 *    **함수를 직접 부르는 테스트**가 수치를 보증하고, 이 테스트는 "그 값을 읽지 않고
 *    문자 그대로 박아 둔 퇴행"만 잡는다 — 둘이 한 쌍이어야 전체가 증명된다.
 */
test("소비자 문구 세 화면 코드(주석 제외) 어디에도 「낱말놀이 4장」이 하드코딩돼 있지 않다", () => {
  const files = [
    "../components/PaywallGate.tsx",
    "../pages/ProductInfo.tsx",
    "./checkoutProduct.ts",
  ];
  for (const f of files) {
    const src = stripComments(readFileSync(new URL(f, import.meta.url), "utf8"));
    assert.ok(!/낱말놀이\s*4장/.test(src), `${f}: 하드코딩 「낱말놀이 4장」이 남아 있다`);
  }
});

/**
 * HomePage.tsx 가드(Task 10) — 섹션 제목이 `backMatterHeadline()`을 거치지 않고
 * "낱말놀이가 남아요"를 코드에 직접 박아 두면 ON에서도 그 문구가 그대로 남는다
 * (과거 상태 — `git log -- src/pages/HomePage.tsx`로 확인, 3e591678 이후 그 파일이
 * 한 번도 안 바뀌었었다). 함수 호출로 돌아가면 이 패턴은 사라진다.
 */
test("HomePage.tsx 가드: 섹션 제목 두 절 어느 쪽도 직접 박아 두지 않는다", () => {
  const src = stripComments(readFileSync(new URL("../pages/HomePage.tsx", import.meta.url), "utf8"));
  assert.ok(
    !/>\s*낱말놀이가 남아요\.?\s*</.test(src),
    "HomePage.tsx 코드에 「낱말놀이가 남아요」가 리터럴로 박혀 있다 — backMatterHeadline()을 거치지 않는다",
  );
  /* Task 17 — **첫 절도** 플래그를 탄다. 종전엔 「책을 덮어도,」가 리터럴로 서 있었고,
     ON 제목이 문장째 바뀌면서 그 리터럴이 남으면 ON에서 앞뒤 절이 서로 다른 세대로 붙는다. */
  assert.ok(
    !/>\s*책을 덮어도,?\s*</.test(src),
    "HomePage.tsx 코드에 「책을 덮어도,」가 리터럴로 박혀 있다 — 제목 두 절 전부 backMatterHeadline()을 거쳐야 한다",
  );
  /* [2026-10-08] 랜딩에서 책 뒤 시연 섹션이 빠져 HomePage는 더 이상 이 제목을 쓰지 않는다 — «쓴다면 함수를 거친다»만 남긴다(위 리터럴 금지 두 줄). */
});

/**
 * 폐기된 이름 래칫(§12) — §11이 쓰던 옛 이름은 그 절과 함께 **폐기**됐다. 한 곳이라도 남으면
 * 제품에 이름이 둘이 된다(R13 위반). 이름 교체는 grep 한 번으로 끝나지 않는 종류의 일이라
 * (라벨·주석·테스트 단언·스크립트 허용 목록까지 흩어져 있었다 — 실측 12파일 48곳) 자를 둔다.
 *
 * ⚠️ 바늘을 리터럴로 적지 않는다 — 적으면 **이 파일이 스스로 걸린다**(그리고 예외 목록을
 *    만들게 되는데, 그 목록이 곧 래칫을 무르게 한다).
 */
test("폐기 이름 래칫: src/·scripts/ 어디에도 옛 이름(「이야기」+「나누기」)이 없다", () => {
  const RETIRED = ["이야기", "나누기"].join(" ");
  const files = [...globSync("src/**/*.{ts,tsx}"), ...globSync("scripts/**/*.{ts,tsx,mjs}")];
  assert.ok(files.length > 100, `스캔 대상이 ${files.length}개뿐이다 — glob이 깨졌다(초록이 거짓이 된다)`);
  const hits = files.filter((f) => readFileSync(f, "utf8").includes(RETIRED));
  assert.deepEqual(hits, [], `폐기된 이름이 남은 파일: ${hits.join(", ")}`);
});
