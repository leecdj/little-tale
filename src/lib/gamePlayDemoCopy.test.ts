import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  GAME_DEMO_COPY,
  GAME_DEMO_CLIPS,
  GAME_DEMO_MORE_COUNT,
  GAME_MORE_TILE_COPY,
  GAME_STAGE_TOTAL,
  clipSrc,
} from "./gamePlayDemoCopy.ts";
import { GAME_SLOTS } from "./gameSlots.ts";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * 소스에서 **사람이 화면에서 읽는 한글 문장**만 뽑는다 — 주석은 뺀다.
 * 주석에는 금지어가 나와야 한다("이렇게 쓰지 말 것"을 설명해야 하므로).
 * `appendixDemoBeats.test.ts`의 같은 함수를 그대로 따른다(백틱까지 훑는다 — 안 훑으면
 * 카피를 템플릿 리터럴로 옮기는 것만으로 가드를 조용히 피해간다).
 */
function literalsIn(file: string): string[] {
  const src = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:'"])\/\/[^\n]*/g, "$1 ");
  const out: string[] = [];
  for (const m of src.matchAll(
    /'([^'\n]*[가-힣][^'\n]*)'|"([^"\n]*[가-힣][^"\n]*)"|`([^`]*[가-힣][^`]*)`|>([^<>{}]*[가-힣][^<>{}]*)</g,
  )) {
    out.push((m[1] ?? m[2] ?? m[3] ?? m[4]).trim());
  }
  return out;
}

/**
 * 금칙 검사 대상 = 카피 모듈의 값 **+ 화면에 그 문장이 실제로 뜨는 소스의 한글 리터럴**.
 *
 * 🔴 값만 검사하면 가드가 아니다(reviewer 지적 2026-08-29). 누군가 `GamePlayDemo.tsx`나
 *    `HomePage.tsx`에 `GAME_DEMO_COPY`를 거치지 않고 문구를 직접 박아 넣으면 손으로 나열한
 *    배열은 그걸 못 본다. `appendixDemoBeats.test.ts`가 같은 사고를 겪고 소스 스캔으로 갔다.
 */
const RENDERED = [
  GAME_DEMO_COPY.title,
  ...GAME_DEMO_COPY.titleParts,
  ...GAME_DEMO_CLIPS.flatMap((c) => [c.label, c.alt]),
  /* 「+N」 타일 — 눈에 보이는 한 마디와 **소리로만 읽히는 문장** 둘 다 금칙 대상이다.
     sr 전용이라고 빼면 «화면에 안 뜨니까»로 과장이 새는 옆문이 된다. */
  GAME_MORE_TILE_COPY.caption,
  GAME_MORE_TILE_COPY.srLabel,
  ...literalsIn(resolve(ROOT, "src/components/GamePlayDemo.tsx")),
  ...literalsIn(resolve(ROOT, "src/pages/HomePage.tsx")),
];
const ALL = RENDERED.join(" ");

/**
 * 🔴 어간이 아니라 **활용형까지** 잡는다(reviewer 지적 2026-08-29).
 * `고르다`는 르-불규칙이라 «골라요·골랐어요·골라볼까»에서 어간 `고르`가 사라지고,
 * `정하다`도 «정해요»로 축약된다 — 문자열 나열로는 정확히 이 카피가 지어내려는
 * 허위 주장("아이가 배경을 골라요")을 통과시킨다.
 */
const BACKGROUND_CLAIM = /배경.{0,6}(고르|골라|고를|골랐|정하|정해|정할|정했|선택|고름)/;

/**
 * 같은 뿌리의 다른 얼굴 — «어느 **게임**이 나올지 아이가 정한다».
 * 슬롯은 `테마 × seed`가 고르는데 seed는 랜덤이라(`qaSeed.ts:3`) 아이가 정하는 건 테마(6)까지다.
 *
 * ⚠️ **지금 보증 줄은 이 형태이고, 편집장이 알고 확정했다**(2026-08-29 «내가 준 문구 그대로»).
 *    그래서 가드를 **지우지 않고 그 한 문장만 예외**로 둔다 — 다음에 들어올 다른 «N종…아이 선택»
 *    과장은 계속 잡아야 하기 때문이다. 기각 기록은 `gamePlayDemoCopy.ts`의 `guarantee` 주석.
 * 🔴 예외는 `GAME_DEMO_COPY.guarantee`가 아니라 **리터럴**로 박는다. 필드를 참조하면 문구를
 *    다른 위반 형태로 바꿔도 예외가 따라가서 가드가 조용히 무력해진다.
 */
const GAME_PICK_CLAIM = /(\d+\s*종|\d+\s*가지|게임).{0,12}(아이|네)\s*선택|(아이|네)\s*(선택|고른 것|고름)에?\s*(따라|맞춰).{0,8}게임/;


test("금칙 ① 아이가 배경을 고른다는 서술 — seed는 랜덤이다(qaSeed.ts:3)", () => {
  const hit = RENDERED.find((s) => BACKGROUND_CLAIM.test(s));
  assert.equal(hit, undefined, `배경 선택 주장: ${hit}`);
});

/**
 * 🔴 **예외가 사라졌다**(2026-09-20). 2026-08-29부터 편집장 확정 보증 줄 한 문장만 리터럴로
 *    뚫려 있었는데, **편집장이 그 문장을 직접 거두면서** 예외도 같이 없앴다. 이제 무조건 잡는다.
 *    되살릴 일이 생기면 그때의 리터럴 예외 방식을 git 이력에서 가져올 것(필드 참조 금지 —
 *    문구를 다른 위반 형태로 바꿔도 예외가 따라가서 가드가 조용히 무력해진다).
 */
test("금칙 ①-b 어느 게임이 나올지 아이가 정한다는 서술 — 예외 없음", () => {
  const hit = RENDERED.find((x) => GAME_PICK_CLAIM.test(x));
  assert.equal(hit, undefined, `게임 선택 주장: ${hit}`);
});

test("금칙 ①-b 가드가 같은 클래스의 변형을 계속 잡는다", () => {
  for (const bad of ["아이 선택에 따라 게임이 달라져요", "24가지 게임이 아이 선택에 맞춰 나와요",
                     "딱 한번, 24종 게임이 아이 선택에 따라 나와요."]) {
    assert.equal(GAME_PICK_CLAIM.test(bad), true, `못 잡는다: ${bad}`);
  }
});

test("금칙 ①의 가드가 활용형을 실제로 잡는다 — 구멍이 있으면 가드가 아니다", () => {
  for (const bad of ["아이가 배경을 골라요", "배경을 정해요", "배경을 골랐어요", "배경을 선택해요"]) {
    assert.equal(BACKGROUND_CLAIM.test(bad), true, `못 잡는다: ${bad}`);
  }
  // 반대 방향 — 정상 문장을 오탐하지 않는다
  for (const ok of ["이야기가 막힌 순간, 아이가 직접 해요", "한 판은 45초를 넘지 않아요"]) {
    assert.equal(BACKGROUND_CLAIM.test(ok), false, `오탐: ${ok}`);
  }
});

test("가드가 훑는 리터럴 종류에 백틱이 포함된다 — 템플릿 리터럴로 피해갈 수 없다", () => {
  const self = literalsIn(resolve(ROOT, "src/lib/gamePlayDemoCopy.test.ts"));
  assert.ok(self.some((s) => s.includes("아이가 배경을 골라요")), "따옴표 리터럴을 놓쳤다");
});

test("금칙 ② 학습 효과 주장 — 근거를 요구하는 표시광고 리스크(마케팅 감사 F1)", () => {
  for (const bad of ["학습", "교육 효과", "실력이 늘", "머리가 좋아", "발달에 도움", "두뇌"]) {
    assert.equal(ALL.includes(bad), false, `금칙어: ${bad}`);
  }
});

test("금칙 ③ 후기 형식 — 별점·이름·나이·'후기' 라벨", () => {
  for (const bad of ["후기", "별점", "만족도", "추천해요", "리뷰"]) {
    assert.equal(ALL.includes(bad), false, `금칙어: ${bad}`);
  }
});

/** 게임 낱말과 시간이 같은 문장 20자 안에 붙은 주장 — 금칙 ④의 대상. */
const GAME_TIME_CLAIM = /(게임|놀이|한 판)[^.·\n]{0,20}(45초|1분|\d+초)|(45초|1분|\d+초)[^.·\n]{0,20}(게임|놀이)/;

test("금칙 ④ 무조건적 종료 약속 — 「한 번 더」는 횟수 제한이 없다(GameStage.tsx:302)", () => {
  assert.equal(/45초\s*안에\s*끝나/.test(ALL), false, "'45초 안에 끝나요'는 거짓이다");
  // 시간을 아예 말하지 않으면 이 금칙은 자동으로 지켜진다. **말한다면** 반드시 "한 판" 한정이
  // 붙어야 한다 — PLAY_MAX_MS는 한 판 상한이고 「한 번 더」에 횟수 제한이 없기 때문이다.
  // [2026-10-09 ADR-0067] 「1분이면 동화가 나와요」처럼 **게임이 아닌** 시간(책 준비)은 이 금칙의 대상이 아니다 —
  // 게임 낱말 곁(같은 문장 20자 안)의 시간만 본다. 종전엔 페이지 어디든 「1분」이 있으면 걸렸다.
  if (GAME_TIME_CLAIM.test(ALL)) {
    assert.match(ALL, /한 판/, "게임 시간을 말했으면 '한 판' 한정이 있어야 참이 된다");
  }
});

test("금칙 ④의 가드는 게임 시간만 본다 — 책 준비 시간(1분)은 오탐하지 않는다", () => {
  for (const bad of ["게임은 45초 안에 끝나요", "놀이는 1분이면 끝나요", "1분짜리 게임"]) {
    assert.equal(GAME_TIME_CLAIM.test(bad), true, `못 잡는다: ${bad}`);
  }
  for (const ok of ["1분이면 동화가 나와요 · 아이와 함께 만들 수도 있어요", "1분이면 준비"]) {
    assert.equal(GAME_TIME_CLAIM.test(ok), false, `오탐: ${ok}`);
  }
});

/**
 * 🔴 주인공은 **절반에서만** 화면에 선다 — 실측 13/24(54%, 2026-08-29).
 * `characterSrc`를 실제로 렌더하는 엔진은 8개 중 `dodge`(8슬롯)·`rhythm`(4)·`slide`(1)
 * 셋뿐이고, `sparkle`·`catch`·`echo`·`leaf`·`lure`는 prop만 받고 쓰지 않는다.
 * 그래서 "아이가 만든 주인공이 게임에 나와요"는 11개 이야기에서 거짓이 된다 —
 * 시연 3편 중에서도 «가을 큰 나무»(leaf)가 그 반례다.
 */
const HERO_CLAIM = /(주인공|내 캐릭터|만든 캐릭터).{0,10}(나와|나온|등장|뛰어|뛴다|나타)/;

test("금칙 ⑤ 주인공이 게임에 나온다는 무조건적 서술 — 24슬롯 중 13개만 참이다", () => {
  const hit = RENDERED.find((x) => HERO_CLAIM.test(x));
  assert.equal(hit, undefined, `주인공 등장 주장: ${hit}`);
});

test("금칙 ⑤의 가드가 실제로 잡는다", () => {
  for (const bad of ["아이가 만든 주인공이 나와요", "내 캐릭터가 게임에 등장해요", "주인공이 직접 뛰어요"]) {
    assert.equal(HERO_CLAIM.test(bad), true, `못 잡는다: ${bad}`);
  }
  assert.equal(HERO_CLAIM.test("이야기가 막힌 순간, 아이가 직접 해요"), false, "오탐");
});

/**
 * 숫자 계약 — **같은 날 안에 사라졌다가 돌아왔다.**
 * 보증 줄이 폐지되면서 화면에 수를 말하는 자리가 0이 돼 계약도 지웠는데("숫자를 다시 쓰게
 * 되면 그때 이 계약도 같이 되살릴 것"), 편집장이 곧바로 수를 **타일**로 되돌렸다. 그래서
 * 대조 대상만 카피 → 상수로 옮겨 여기 돌아왔다.
 *
 * 🔴 이 테스트가 없으면 슬롯을 하나 늘렸을 때 **타일만 조용히 거짓이 된다** — 화면에 뜨는
 *    수라 typecheck도 lint도 못 잡는다. 붉어지면 고칠 곳은 `GAME_STAGE_TOTAL` 하나다.
 */
test("무대 총수는 GAME_SLOTS 개수와 같다 — 슬롯이 바뀌면 타일이 깨져서 알게 된다", () => {
  assert.equal(GAME_STAGE_TOTAL, Object.keys(GAME_SLOTS).length);
});

/**
 * 타일이 말하는 수는 **세어서 나온다.** 손으로 21을 박아 두면 시연을 넷으로 늘린 날
 * 합이 25가 되는데 아무도 모른다.
 */
test("「+N」 타일의 수 = 총수 − 시연 편수 · 둘을 더하면 총수다", () => {
  assert.equal(GAME_DEMO_MORE_COUNT, GAME_STAGE_TOTAL - GAME_DEMO_CLIPS.length);
  assert.equal(GAME_DEMO_MORE_COUNT + GAME_DEMO_CLIPS.length, GAME_STAGE_TOTAL);
  assert.ok(GAME_DEMO_MORE_COUNT > 0, "시연이 전부면 «더 있어요»가 거짓이다");
});

/** 소리로만 읽히는 문장도 같은 수를 말해야 한다 — 눈과 귀가 다른 수를 들으면 안 된다. */
test("타일의 sr 문장이 화면의 수와 어긋나지 않는다", () => {
  const nums = [...GAME_MORE_TILE_COPY.srLabel.matchAll(/\d+/g)].map((m) => Number(m[0]));
  assert.ok(nums.includes(GAME_STAGE_TOTAL), `총수 ${GAME_STAGE_TOTAL}이 없다: ${nums}`);
  assert.ok(nums.includes(GAME_DEMO_MORE_COUNT), `나머지 ${GAME_DEMO_MORE_COUNT}이 없다: ${nums}`);
});

test("titleParts를 이어 붙이면 title과 같다 — 화면에 뜨는 글자가 갈라지면 안 된다", () => {
  assert.equal(GAME_DEMO_COPY.titleParts.join(" "), GAME_DEMO_COPY.title);
});


test("클립 3편의 슬롯 키가 전부 실존한다 — 없는 게임을 광고하지 않는다", () => {
  assert.equal(GAME_DEMO_CLIPS.length, 3);
  for (const c of GAME_DEMO_CLIPS) {
    assert.ok(GAME_SLOTS[c.slot], `없는 슬롯: ${c.slot}`);
    assert.ok(c.alt.length > 10, `대체 텍스트가 너무 짧다: ${c.slot}`);
  }
});

test("자산 경로는 슬롯 키 + 비율을 그대로 쓴다 — 캡처 스크립트 출력과 같은 이름", () => {
  assert.equal(clipSrc("adventure.0", "tall", "webm"), "/assets/landing-game/adventure.0.tall.webm");
  assert.equal(clipSrc("adventure.0", "wide", "mp4"), "/assets/landing-game/adventure.0.wide.mp4");
  assert.equal(clipSrc("nature.2", "wide", "jpg"), "/assets/landing-game/nature.2.wide.jpg");
});
