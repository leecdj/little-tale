import test from "node:test";
// [10장 전환 Phase 2 · ADR-0047] 테스트가 장수를 따라간다 — 15를 박아 두면 컷오버 때
// 이 파일이 통째로 붉어지고, 그때 «테스트를 고치는» 작업이 진짜 결함까지 덮는다.
import { STORYBOOK_PAGE_COUNT as N } from "../storyPageCount.ts";
import { PAGE_ANCHORS } from "../pipeline/storyStructure.ts";
import { pageWithRole } from "../pageMap10.ts";
import { SCENE_TABLES } from "./companionSceneSpec.ts";

const A = PAGE_ANCHORS[N]!;
/** 역할로 짚는 쪽 — 앵커가 아닌 역할은 쪽 번호가 장수마다 다르다. */
const P = (re: RegExp) => pageWithRole(re, N);
/** 현행 장수의 조력자·조연 등장 쪽 (표가 진실). */
const HELPER_PAGES_NOW = [...SCENE_TABLES[N].helperPages].sort((a, b) => a - b);
const ALL_PAGES = Array.from({ length: N }, (_, i) => i + 1);
/** 조연 «동작»이 저작 안 된 쪽 — «동작이 안 붙는다»를 확인할 자리(장수마다 다르다). */
const NO_HELPEE_ACTION = ALL_PAGES.find((pg) => !SCENE_TABLES[N].helpeeAction[pg])!;
/** 조연 «표정»도 저작 안 된 쪽 — 페이지 무드로 떨어지는 자리. */
const NO_HELPEE_EXPR = ALL_PAGES.find((pg) => !SCENE_TABLES[N].helpeeExpression[pg])!;
/** 저작된 군중 쪽(테마·시드별) — 표가 진실. */
const crowdPagesOf = (theme: string, seed: number) =>
  Object.keys(SCENE_TABLES[N].crowdPages[theme]?.[seed] ?? {}).map(Number).sort((a, b) => a - b);

import { remapPagesFor } from "../pageMap10.ts";
import { sceneExtrasFor } from "./companionSceneExtras.ts";
import assert from "node:assert/strict";
import { sceneSafe, buildSceneSpecForPage, isValidSceneSpec, isNonVisualLine, SCENE_SHOTS, OBJECT_SHOT, SUBJECT_LOCK_NOTE } from "./companionSceneSpec.ts";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { goalPairForSeed } from "./companionPalette.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

/**
 * [Step7② 가드 2026-07-18] **저작 경로는 cast를 단일 소스로 쓴다**는 계약을 고정한다.
 *
 * 프론트(PreviewStory)의 등장판정은 `cast`가 있으면 그것만 보고, 없으면 이름 포함 판정으로 떨어진다.
 * 이 가드가 성립하는 동안에만 **저작 경로에서 폴백이 죽은 코드**이고, 그래서 pages 힌트 폴백을
 * 걷어낼 수 있었다(dead 확인 후 제거). 신규 테마가 v2가 아니면(`isV2 = !!ep.obstaclePlay`)
 * sceneSpec이 통째로 안 나오고, 그러면 helpee 판정이 이름 포함만 남아 **QA①(위기 구간 미커버)이 재발**한다.
 * → 그 순간 이 테스트가 CI에서 먼저 깨지게 둔다. 깨지면 폴백을 되살리거나 새 테마를 v2로 맞출 것.
 */
const GUARD_THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
function buildBook(theme: string, seed: number, pick: 0 | 1) {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName: "민준", heroName: "별이" });
}

test("전수 가드: 6테마 × 시드 0-3 × A/B — 저작 책은 전 페이지 sceneSpec을 방출한다(폴백 미사용 전제)", () => {
  for (const theme of GUARD_THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const ol = buildBook(theme, seed, pick).outline20 as Array<{ page: number; sceneSpec?: unknown }>;
    const missing = ol.filter((o) => !o.sceneSpec).map((o) => o.page);
    assert.equal(missing.length, 0, `${theme}/s${seed}/${pick ? "B" : "A"}: sceneSpec 없는 페이지 ${missing} — 폴백 경로로 떨어진다`);
  }
});

test("전수 가드: helpee가 있는 책은 cast의 helpee 등장 페이지가 팔레트 pages와 정확히 일치한다", () => {
  // pages는 **구 판정이 아니라 cast 구성의 입력**(buildSceneSpecForPage). 이 동치가 깨지면
  // 팔레트 pages를 고쳐도 실제 등장이 안 따라온다는 뜻이라, 데이터-렌더 역동기화 신호다.
  let checked = 0;
  for (const theme of GUARD_THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const book = buildBook(theme, seed, pick);
    const kc = (book.factPack as { keyCharacters?: Array<{ role?: string; name?: string }> }).keyCharacters ?? [];
    const helpee = kc.find((c) => c.role === "helpee");
    if (!helpee) continue;
    const ol = book.outline20 as Array<{ page: number; sceneSpec?: { cast?: Array<{ ref: string }> } }>;
    const castPages = ol.filter((o) => o.sceneSpec?.cast?.some((c) => c.ref === "helpee")).map((o) => o.page);
    assert.ok(castPages.length > 0, `${theme}/s${seed}: helpee(${helpee.name})가 cast에 한 번도 안 뜬다`);
    // [강화 2026-07-30 검수 반영] 팔레트가 pages를 명시한 goal은 **배열 완전 일치**까지 검증 —
    // 기존 length>0 만으로는 pages 오기입(1차 p9 누락류)을 못 잡는다(설명 "정확히 일치"와 구현 불일치였음).
    const goalOpt = goalPairForSeed(theme, seed)[pick];
    if (goalOpt.helpee?.pages?.length) {
      // 팔레트 pages는 **옛 20장 번호**다. 조립부와 **같은 함수**로 통과시켜 비교한다 —
      // `remapPages`(pageMap15 고정)를 쓰면 컷오버 때 조립부는 10장으로 가는데 테스트만 15장에
      // 남아, 「조립부가 틀렸다」로 읽히는 실패가 난다(원인은 테스트다).
      assert.deepEqual(castPages, remapPagesFor(goalOpt.helpee.pages, N),
        `${theme}/s${seed}/${pick}: cast 등장 페이지 ≠ 팔레트 pages(현행 장수 재매핑)`);
    }
    checked++;
  }
  assert.ok(checked > 0, "helpee 보유 조합이 하나도 없으면 이 가드는 무의미 — 팔레트 회귀 의심");
});

test("sceneSafe: 인용부호·연출지시 괄호·메타라벨 제거, 내용 유지", () => {
  assert.equal(
    sceneSafe(`"내 연~!" 하고 토끼가 울어. (인물의 대사는 끝까지 살릴 것)`),
    "내 연~! 하고 토끼가 울어.",
  );
  assert.equal(sceneSafe(`첫 장면. 첫 번째 위기: 곰이 나타남`), "첫 장면.");
  assert.equal(sceneSafe(`“스마트 쿼트”도 제거`), "스마트 쿼트도 제거");
  assert.ok(!/["“”„‟]/.test(sceneSafe(`"a" “b” 혼합`)), "따옴표 잔존 0");
});

test("sceneSafe: 중첩 괄호 — 안쪽부터 반복 제거해 바깥 괄호도 완전히 사라짐", () => {
  assert.equal(
    sceneSafe(`설명 (연출: 이건 (중요한) 지시임) 끝.`),
    "설명 끝.",
  );
});

test("sceneSafe: 닫히지 않은 괄호는 끝까지 제거(단어 용접 없이)", () => {
  assert.equal(
    sceneSafe(`놀이터에서 신나게 논다. (연출: 이 문장은 강조해서 표현할 것`),
    "놀이터에서 신나게 논다.",
  );
});

test("sceneSafe: 위기 라벨은 문장 경계까지만 제거 — 라벨 뒤 서사는 보존", () => {
  assert.equal(
    sceneSafe(`첫 번째 위기: 곰이 나타남. 그리고 별이는 도망쳤다.`),
    "그리고 별이는 도망쳤다.",
  );
});

test("sceneSafe: 실제 코퍼스 패턴 — 괄호 안 인용부호(느낌표 포함)에도 위기라벨 문장경계가 흔들리지 않음", () => {
  // companionBook.ts p12 실사용 패턴: 대사 → 두 번째 위기 라벨(구두점 없는 원문 crisis) → 연출지시 괄호(내부에 "느낌표!" 인용 포함)
  assert.equal(
    sceneSafe(
      `"조심해!" 강아지가 깜짝 놀라 외치며 멈춘다. 두 번째 위기: 곰이 나타남 (앞 장의 신나는 전진에서 "그런데 그때!" 하고 꺾이도록 이어 쓸 것)`,
    ),
    "조심해! 강아지가 깜짝 놀라 외치며 멈춘다.",
  );
});

test("buildSceneSpecForPage: p1은 hero 단독 — 공공장소는 배경에만 사람", () => {
  const s = buildSceneSpecForPage(1, {
    beat: "놀이터. 별이가 폴짝 들어선다 (도입)", emotion: "peaceful",
    background: "놀이터", heroName: "별이", helperName: "강아지",
    helpeeName: "새 친구",
  });
  assert.deepEqual(s.cast.map((c) => c.ref), ["hero"]);
  // [W2 2026-08-05] 놀이터는 사람이 오가는 곳이라 배경에 멀리 몇몇이 있다.
  //   캐스트는 여전히 주인공 하나 — "배경에 사람"과 "등장인물"은 다른 층이다.
  assert.equal(s.crowd, "distant-few");
  assert.equal(s.action.includes("("), false);
});

test("buildSceneSpecForPage: p9 위기 = hero+helper+helpee, 역할별 표정", () => {
  const s = buildSceneSpecForPage(A.darkest, {
    beat: `그런데 그때! 친구 발이 미끄러졌어! "조심해!" (긴장)`, emotion: "excited",
    background: "놀이터", heroName: "별이", helperName: "강아지", helpeeName: "새 친구",
  });
  assert.deepEqual(s.cast.map((c) => c.ref), ["hero", "helper", "helpee"]);
  assert.match(s.cast.find((c) => c.ref === "helpee")!.expression, /^scared/);
  assert.match(s.cast.find((c) => c.ref === "helper")!.expression, /^alarmed/);
  // p9 helpee는 위치 동작이 없다 — 주체 잠금만 실린다(파일럿 2026-07-18 수정 회귀 가드).
  assert.equal(s.cast.find((c) => c.ref === "helpee")!.action, SUBJECT_LOCK_NOTE);
});

/**
 * [A 이식 2026-08-22] **지시가 없는 배우 자리는 모델이 기본 얼굴로 채운다.**
 * 조력자가 나오는 9쪽 중 7쪽이 `"cheerful"` 상수였고, 그래서 걸림돌·절정·축하가 전부
 * 같은 웃는 얼굴로 나갔다. 그 자리가 다시 비면 이 테스트가 붉어진다.
 */
test("조력자: 등장하는 모든 쪽에 표정과 동작이 저작돼 있다 (기본값 잔존 0)", () => {
  const HELPER_PAGES = HELPER_PAGES_NOW;
  const missing: string[] = [];
  for (const page of HELPER_PAGES) {
    const s = buildSceneSpecForPage(page, {
      beat: "b", emotion: "excited", background: "숲", heroName: "별이", helperName: "강아지",
    });
    const helper = s.cast.find((c) => c.ref === "helper");
    if (!helper) { missing.push(`p${page} 조력자 없음`); continue; }
    if (helper.expression === "cheerful") missing.push(`p${page} 표정=기본값`);
    if (helper.expression.split(" ").length < 3) missing.push(`p${page} 표정이 낱말 하나`);
    if (!helper.action?.trim()) missing.push(`p${page} 동작 없음`);
  }
  assert.deepEqual(missing, []);
});

/** 🔴 조력자는 사람일 수도 동물일 수도 있다(엄마·아빠·강아지·할머니 회전) — 사람 전용 신체 금지. */
test("조력자 지시에 사람 전용 신체 동작이 없다", () => {
  const HUMAN_ONLY = /\b(hand|hands|arm|arms|shoulder|shoulders|finger|fingers|palm|jaw|knee|knees)\b/i;
  const hits: string[] = [];
  for (const page of HELPER_PAGES_NOW) {
    const helper = buildSceneSpecForPage(page, {
      beat: "b", emotion: "excited", background: "숲", heroName: "별이", helperName: "강아지",
    }).cast.find((c) => c.ref === "helper")!;
    for (const field of [helper.expression, helper.action ?? ""]) {
      // "the main character's hands"는 주인공 몫이라 예외 — 조력자 신체를 가리킬 때만 잡는다.
      const own = field.replace(/the main character's [a-z]+/gi, "");
      if (HUMAN_ONLY.test(own)) hits.push(`p${page}: ${field}`);
    }
  }
  assert.deepEqual(hits, []);
});

/** 티저(표지)는 p2 — 조연 동작 표에 p2가 없어야 표지 프롬프트가 안 바뀐다(무회귀). */
test("동작이 저작 안 된 쪽의 helpee에는 action이 안 붙는다 (티저 자리)", () => {
  const s = buildSceneSpecForPage(NO_HELPEE_ACTION, {
    beat: "b", emotion: "curious", background: "숲", heroName: "별이",
    helpeeName: "무당벌레", helpeePages: [NO_HELPEE_ACTION], helpeeExpressions: { [NO_HELPEE_ACTION]: "stuck" },
  });
  const helpee = s.cast.find((c) => c.ref === "helpee")!;
  assert.equal(helpee.expression, "stuck");
  assert.equal(helpee.action, undefined);
});

test("buildSceneSpecForPage: helpee 없는 goal → helpee 행 없음, helpeePages override 우선", () => {
  const noHelpee = buildSceneSpecForPage(A.darkest, {
    beat: "b", emotion: "excited", background: "숲", heroName: "별이", helperName: "부엉이",
  });
  assert.ok(!noHelpee.cast.some((c) => c.ref === "helpee"));
  const overridden = buildSceneSpecForPage(A.climax, {
    beat: "b", emotion: "excited", background: "숲", heroName: "별이",
    helperName: "부엉이", helpeeName: "고슴도치", helpeePages: [2, 3],
  });
  assert.ok(!overridden.cast.some((c) => c.ref === "helpee"), "override 밖 페이지는 미등장");
});

test("buildSceneSpecForPage: 축하 쪽만 distant-few", () => {
  const p17 = buildSceneSpecForPage(12, { beat: "b", emotion: "proud", background: "놀이터", heroName: "별이" });
  assert.equal(p17.crowd, "distant-few");
});

// ────────────────────────────────────────────────────────────────────────────
// isValidSceneSpec — wire-boundary 검증 (전신: generate-images/index.sceneSpecGuard.test.ts).
// index.ts가 top-level serve() + https:// import 때문에 Node에서 통째로 import 불가능해서
// 소스 텍스트를 마커로 잘라내 임시파일에 써서 동적 import하는 우회를 썼었다. 검증기가
// 이 순수 모듈로 이사한 뒤로는 그 우회가 불필요해져 여기로 케이스를 그대로 옮긴다.
// 마이그레이션 시 케이스 하나도 잃지 않도록 원본 15개 test() 블록의 모든 assert를 보존하고,
// Finding 1(공백뿐인 name 통과 버그)의 회귀 테스트 두 개(빈 문자열·공백뿐)와
// "여분 필드 허용" 케이스를 추가했다 — 전체 인벤토리는 task-4-report.md 참조.
// ────────────────────────────────────────────────────────────────────────────

// 필드 하나만 깨뜨려 isValidSceneSpec에 넣는 테스트들의 공통 베이스 — 그 자체는 항상 유효해야
// "override한 필드 하나"만 실패 원인임이 보장된다(여러 위반이 섞여 어떤 게 걸렸는지 불명확해지는 것 방지).
const wellFormedScene = {
  version: 1,
  cast: [
    { ref: "hero", name: "나무", expression: "joyful" },
    { ref: "helper", name: "곰돌이", expression: "cheerful", action: "손을 흔든다" },
  ],
  action: "숲 속을 함께 걷는다",
  place: "이끼 낀 오솔길",
  crowd: "none",
  emotion: "joyful",
};

test("isValidSceneSpec sanity: 공통 베이스(wellFormedScene) 자체는 항상 유효하다 — 아래 override 테스트들의 전제", () => {
  assert.equal(isValidSceneSpec(wellFormedScene), true);
});

test("isValidSceneSpec happy path: 정상 SceneSpec은 그대로 통과한다", () => {
  const validSpec = {
    version: 1,
    cast: [
      { ref: "hero", name: "나무", expression: "joyful" },
      { ref: "helper", name: "곰돌이", expression: "cheerful", action: "손을 흔든다" },
    ],
    action: "숲 속을 함께 걷는다",
    place: "이끼 낀 오솔길",
    crowd: "none",
    emotion: "joyful",
  };
  assert.equal(isValidSceneSpec(validSpec), true);
});

test("isValidSceneSpec happy path: place 없이도, distant-few crowd도 통과한다", () => {
  assert.equal(
    isValidSceneSpec({
      version: 1,
      cast: [{ ref: "hero", name: "나무", expression: "brave" }],
      action: "언덕을 오른다",
      crowd: "distant-few",
      emotion: "brave",
    }),
    true,
  );
});

test("isValidSceneSpec 리뷰에서 실측된 오염 케이스: cast 멤버 name 누락 → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormedScene,
      cast: [{ ref: "hero", expression: "joyful" }],
    }),
    false,
  );
});

test("isValidSceneSpec 리뷰에서 실측된 오염 케이스: cast 멤버 name이 숫자(123) → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormedScene,
      cast: [{ ref: "sidekick", name: 123, expression: "cheerful" }],
    }),
    false,
  );
});

test("isValidSceneSpec 리뷰에서 실측된 오염 케이스: cast 멤버 expression이 null → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormedScene,
      cast: [{ ref: "hero", name: "나무", expression: null }],
    }),
    false,
  );
});

test("isValidSceneSpec: cast 멤버 action이 문자열이 아니면 거부 (선택 필드지만 있으면 string이어야 함)", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormedScene,
      cast: [{ ref: "hero", name: "나무", expression: "joyful", action: 42 }],
    }),
    false,
  );
});

test("isValidSceneSpec: 실제 SceneCastRef가 아닌 ref(예: 'sidekick') → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormedScene,
      cast: [{ ref: "sidekick", name: "곰돌이", expression: "cheerful" }],
    }),
    false,
  );
});

test("isValidSceneSpec 리뷰에서 실측된 오염 케이스: cast: [] (빈 캐스트) → 거부 — '0인분 그려라' 방지", () => {
  assert.equal(
    isValidSceneSpec({ ...wellFormedScene, cast: [] }),
    false,
  );
});

test("isValidSceneSpec: 실제 SceneCrowd가 아닌 값(예: 'many') → 거부", () => {
  assert.equal(
    isValidSceneSpec({ ...wellFormedScene, crowd: "many" }),
    false,
  );
});

test("isValidSceneSpec: version이 1이 아니면(미래 shape 포함) 조용히 통과시키지 않는다", () => {
  assert.equal(isValidSceneSpec({ ...wellFormedScene, version: 2 }), false);
  assert.equal(isValidSceneSpec({ ...wellFormedScene, version: "1" }), false);
  assert.equal(isValidSceneSpec({ ...wellFormedScene, version: undefined }), false);
});

test("isValidSceneSpec: 최상위 action/emotion이 문자열이 아니면 거부", () => {
  assert.equal(isValidSceneSpec({ ...wellFormedScene, action: 123 }), false);
  assert.equal(isValidSceneSpec({ ...wellFormedScene, emotion: null }), false);
});

test("isValidSceneSpec: place가 있는데 문자열이 아니면 거부", () => {
  assert.equal(isValidSceneSpec({ ...wellFormedScene, place: 42 }), false);
});

test("isValidSceneSpec: 최상위가 배열/null/문자열/undefined이면 거부 (object 아님)", () => {
  assert.equal(isValidSceneSpec(null), false);
  assert.equal(isValidSceneSpec(undefined), false);
  assert.equal(isValidSceneSpec([]), false);
  assert.equal(isValidSceneSpec("sceneSpec"), false);
  assert.equal(isValidSceneSpec(42), false);
});

test("isValidSceneSpec: cast가 배열이 아니면 거부", () => {
  assert.equal(isValidSceneSpec({ ...wellFormedScene, cast: "hero" }), false);
  assert.equal(isValidSceneSpec({ ...wellFormedScene, cast: { ref: "hero" } }), false);
});

// ── 신규 커버리지 (이번 변경분) ──

test("isValidSceneSpec Finding 1 회귀: cast 멤버 name이 빈 문자열('') → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormedScene,
      cast: [{ ref: "hero", name: "", expression: "joyful" }],
    }),
    false,
  );
});

test("isValidSceneSpec Finding 1 회귀: cast 멤버 name이 공백뿐('  ') → 거부 (수정 전엔 length>0만 봐서 통과했던 케이스)", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormedScene,
      cast: [{ ref: "hero", name: "  ", expression: "joyful" }],
    }),
    false,
  );
});

test("isValidSceneSpec: 스펙에 없는 여분 필드는 허용(관대) — 타입에 정의된 필드만 형태 검사", () => {
  assert.equal(
    isValidSceneSpec({ ...wellFormedScene, extraTopLevelField: "not in the type" }),
    true,
  );
});

// ── 파일럿 육안 게이트(2026-07-18 friendship s0 40장)에서 확인된 결함의 회귀 가드 ──

test("sceneSafe: 의성어 제거 — 무생물 소리가 그림 속 글자로 새는 경로 차단", () => {
  // 실측 유출 3건이 전부 이 문장형에서 나왔다(A권 p3/p4 · B권 p18).
  assert.equal(
    sceneSafe("저만치 그네는 텅 빈 채 끼익끼익 흔들려."),
    "저만치 그네는 텅 빈 채 흔들려.",
  );
  assert.equal(sceneSafe("강아지가 멍멍! 달려왔어."), "강아지가 달려왔어.");
  // 의태어(시각 정보)는 유지 — 지우면 그림이 빈약해진다.
  assert.equal(
    sceneSafe("별이가 폴짝폴짝 뛰고 눈이 반짝반짝 빛나."),
    "별이가 폴짝폴짝 뛰고 눈이 반짝반짝 빛나.",
  );
  // 정상 어휘가 반복형이라는 이유로 잘려나가지 않는다.
  assert.equal(sceneSafe("씩씩하게 천천히 걸었다."), "씩씩하게 천천히 걸었다.");
});

test("buildSceneSpecForPage: 주체 잠금 — 위기(p9)는 helpee에게 사건이 걸린다", () => {
  const opts = {
    beat: "정글짐 중간에서 친구 발이 미끄러졌어!",
    emotion: "surprised",
    background: "놀이터",
    heroName: "별이",
    helperName: "강아지",
    helpeeName: "새 친구",
  };
  const p11 = buildSceneSpecForPage(A.darkest, opts);
  const helpee = p11.cast.find((c) => c.ref === "helpee");
  const hero = p11.cast.find((c) => c.ref === "hero");
  assert.equal(helpee?.action, SUBJECT_LOCK_NOTE, "위기 쪽 helpee에 주체 잠금이 실려야 한다");
  assert.equal(hero?.action, undefined, "주인공에는 잠금을 달지 않는다(사건 주체가 아님)");

  // [A 이식 2026-08-22] 다른 페이지에도 이제 조연 **위치 동작**이 붙는다 — 다만 잠금은 위기 쪽뿐이다.
  const p13 = buildSceneSpecForPage(N, opts);
  assert.ok(p13.cast.every((c) => !c.action?.includes(SUBJECT_LOCK_NOTE)), "잠금 대상 아닌 페이지엔 잠금 문구 없음");
  assert.equal(p13.cast.find((c) => c.ref === "hero")?.action, undefined, "주인공은 SCENE ACTION이 지시한다");
});

test("buildSceneSpecForPage: 주체 잠금은 그 멤버가 실제 cast에 있을 때만 단다", () => {
  // helpee 없는 책(helpeeName 미지정)이면 p11에도 잠금이 생기지 않아야 한다.
  const spec = buildSceneSpecForPage(A.climax, {
    beat: "위기가 닥쳤다.", emotion: "surprised", background: "놀이터",
    heroName: "별이", helperName: "강아지",
  });
  assert.ok(spec.cast.every((c) => !c.action?.includes(SUBJECT_LOCK_NOTE)), "helpee가 없으면 잠금도 없다");
  assert.equal(spec.cast.find((c) => c.ref === "hero")?.action, undefined);
  assert.ok(isValidSceneSpec(spec));
});

// ── [T7 이미지 결정론] scenery/props 컬럼 ──

test("T7 validator: scenery/props 유효 조합 통과, 오염 멤버는 전체 기각(all-or-nothing 유지)", () => {
  const base = {
    version: 1, cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "논다", crowd: "none", emotion: "joyful",
  };
  assert.ok(isValidSceneSpec({ ...base, scenery: "a cozy kitchen", props: ["the fridge — mint-green"] }));
  assert.ok(isValidSceneSpec({ ...base, props: [] }), "빈 배열 = 없음과 동치(조립기가 무시)");
  assert.ok(isValidSceneSpec(base), "컬럼 부재 = 현행 스펙 그대로 유효");
  assert.ok(!isValidSceneSpec({ ...base, scenery: 3 }), "scenery 비문자열 기각");
  assert.ok(!isValidSceneSpec({ ...base, props: ["ok", "  "] }), "공백뿐인 prop = 저작 오류 → 전체 기각");
  assert.ok(!isValidSceneSpec({ ...base, props: "the fridge" }), "props 비배열 기각");
});

test("T7 builder: 컬럼 전달 시 탑재, 미전달 시 키 자체가 없다(미저작 에피소드 wire 페이로드 불변)", () => {
  const opts = { beat: "논다.", emotion: "joyful", background: "고소한 부엌", heroName: "별이" };
  const withCols = buildSceneSpecForPage(3, { ...opts, scenery: "a cozy kitchen", props: ["the fridge — mint-green"] });
  assert.equal(withCols.scenery, "a cozy kitchen");
  assert.deepEqual(withCols.props, ["the fridge — mint-green"]);
  assert.ok(isValidSceneSpec(withCols));
  const without = buildSceneSpecForPage(3, opts);
  assert.ok(!("scenery" in without) && !("props" in without), "컬럼 부재 시 키 미탑재");
  const emptyProps = buildSceneSpecForPage(3, { ...opts, props: [] });
  assert.ok(!("props" in emptyProps), "빈 배열도 키 미탑재");
});

test("T7 전수 가드: 6테마 × 시드 0-3 × A/B 전 48 에피소드 — 전 페이지 scenery + 에피소드당 props ≥1페이지", () => {
  // props는 페이지 필수가 아니다 — 무대가 희소한 에피소드(숲·사탕성 등)는 프로즈 고정물이 없는
  // 페이지에 억지 소품을 발명하지 않는다(발명 소품 = 장면 충돌 위험). scenery는 전 페이지 필수.
  let totalPropsPages = 0;
  /* [샷 배치 2026-09-02] **사물 샷 쪽은 이 셈에서 뺀다.** 그 쪽은 props를 «잃은» 것이 아니라
     계약상 안 싣는다 — `focus`가 그 사물의 유일한 서술이기 때문이다(둘 다 실으면 props가 이긴다).
     빼기만 하면 그 쪽이 감사 밖으로 사라지므로, **focus가 있는지를 대신 확인**해 셈을 닫는다.
     분모도 같이 줄인다 — 안 그러면 하한이 «저작이 늘수록 붉어지는» 자가 된다. */
  let objectPages = 0;
  for (const theme of GUARD_THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const book = buildBook(theme, seed, pick);
    let pagesWithProps = 0;
    for (const row of book.outline20) {
      const spec = row.sceneSpec as { scenery?: string; props?: string[]; shot?: string; focus?: string } | undefined;
      assert.ok(spec, `${theme}/${seed}/${pick} p${row.page}: sceneSpec 존재`);
      assert.ok(spec!.scenery && spec!.scenery.length > 0, `${theme}/${seed}/${pick} p${row.page}: scenery 저작`);
      if (spec!.shot === "object") {
        objectPages++;
        assert.ok(spec!.focus && spec!.focus.length > 10,
          `${theme}/${seed}/${pick} p${row.page}: props를 안 싣는 쪽인데 focus도 없다 — 그리라는 것이 없다`);
        assert.ok(!spec!.props?.length,
          `${theme}/${seed}/${pick} p${row.page}: 사물 샷에 props가 남았다 — FIXED PROPS가 focus를 이긴다`);
        continue;
      }
      if (spec!.props?.length) pagesWithProps++;
    }
    assert.ok(pagesWithProps >= 1, `${theme}/${seed}/${pick}: props 저작 페이지 0 — 배선 누락 의심`);
    totalPropsPages += pagesWithProps;
  }
  // [검수 권고 반영] 에피소드당 ≥1은 프록시 게이트라, 리팩터가 대량의 props를 조용히 날려도 통과한다.
  // 전수 합계 하한으로 대량 소실 트립와이어를 건다 — 의도적 감축이면 CEO 검수 표 재확인 후 갱신할 것.
  //
  // 🔴 **하한을 장수에서 파생시킨다**(10장 컷오버 2026-09-01). 종전엔 `580`을 박아 뒀는데 그건
  //    48권 × 15쪽의 약 80%다 — 컷오버로 총 쪽이 720 → 480이 되자 «대량 소실»로 오진했다.
  //    실제 밀도는 그대로였다(15장 80% → 10장 85%). 옛 장수의 자를 새 장수에 들이대면
  //    없는 결함이 만들어진다(DEV-LESSONS 같은 제목의 항목).
  const PROPS_DENSITY_FLOOR = 0.8;
  const floor = Math.floor((48 * N - objectPages) * PROPS_DENSITY_FLOOR);
  assert.ok(totalPropsPages >= floor,
    `props 저작 페이지 전수 합계 ${totalPropsPages} < ${floor}((48권 × ${N}쪽 − 사물 샷 ${objectPages}) × ${PROPS_DENSITY_FLOOR}) — 대량 소실 의심`);
});

test("uncast 2차: helpee 표정 우선순위 — 팔레트 override > 프리셋 > 페이지 무드", () => {
  const base = { beat: "장면.", emotion: "joyful", background: "무대", heroName: "별이", helpeeName: "댕댕이" };
  // override가 프리셋(p11=scared)을 이긴다
  const o = buildSceneSpecForPage(A.darkest, { ...base, helpeePages: [A.darkest], helpeeExpressions: { [A.darkest]: "sound asleep" } });
  assert.equal(o.cast.find((c) => c.ref === "helpee")!.expression, "sound asleep");
  // override 없으면 프리셋
  const p = buildSceneSpecForPage(A.darkest, { ...base, helpeePages: [A.darkest] });
  assert.match(p.cast.find((c) => c.ref === "helpee")!.expression, /^scared/);
  // 프리셋도 없는 쪽은 페이지 무드로 떨어진다(그 쪽은 장수마다 다르다).
  const m = buildSceneSpecForPage(NO_HELPEE_EXPR, { ...base, helpeePages: [NO_HELPEE_EXPR] });
  assert.equal(m.cast.find((c) => c.ref === "helpee")!.expression, "joyful");
});

// ── [D19 2026-08-04] 그림이 보는 글 = 아이가 읽는 글 ──
test("storyText가 있으면 action은 storyText다 — beat가 아니다", () => {
  const spec = buildSceneSpecForPage(5, {
    beat: "그 모습을 본 별이는 마음먹고 큰 소리로 외친다. 풀숲을 조심조심 뒤져 보자!",
    storyText: "별이는 풀밭 앞에 쪼그려 앉았어요. \"꼭 찾아낼 거야!\"",
    emotion: "determined", background: "시냇가", heroName: "별이",
  });
  assert.match(spec.action, /쪼그려 앉았어요/);
  assert.doesNotMatch(spec.action, /뒤져 보자/, "beat의 다른 동작이 그림에 새면 안 된다");
});

test("storyText가 없으면 beat로 폴백한다 — 미저작 경로 무회귀", () => {
  const spec = buildSceneSpecForPage(5, {
    beat: "별이가 큰 소리로 외친다.",
    emotion: "determined", background: "시냇가", heroName: "별이",
  });
  assert.match(spec.action, /큰 소리로 외친다/);
});

test("빈 storyText는 없는 것으로 본다 — 공백만 저작된 칸이 그림을 비우지 않게", () => {
  const spec = buildSceneSpecForPage(5, {
    beat: "별이가 외친다.", storyText: "   ",
    emotion: "determined", background: "시냇가", heroName: "별이",
  });
  assert.match(spec.action, /외친다/);
});

// ── [글자 오염 2026-08-04] 편집장 실관측: 생성 이미지에 "knock knock" 타이포 ──
test("sceneSafe: 소리 한 줄은 통째로 뺀다 — 15장 산문은 줄바꿈으로 소리를 저작한다", () => {
  const out = sceneSafe("건너편 길은 진흙탕이었어요.\n뽁.\n뽁.\n발이 질퍽질퍽 빠졌어요.");
  assert.doesNotMatch(out, /뽁/, "소리 줄이 남으면 모델이 글자로 그린다");
  assert.match(out, /진흙탕/);
  assert.match(out, /질퍽질퍽/, "문장 안 의태어는 시각 정보라 남는다");
});

test("sceneSafe: 대사 줄은 통째로 뺀다 — 인용부호만 지우면 내용이 남아 글자가 된다", () => {
  const out = sceneSafe('고개를 돌렸어요.\n"어디로 가야 하지?"\n가슴이 쿵쾅쿵쾅 뛰었어요.');
  assert.doesNotMatch(out, /어디로 가야/, "대사 내용이 남으면 말풍선 글자가 된다");
  assert.match(out, /쿵쾅쿵쾅/);
});

test("sceneSafe: 종결어미가 있는 한 어절 줄은 소리가 아니다", () => {
  assert.match(sceneSafe("별이가 왔어요.\n웃었어요."), /웃었어요/);
});

test("isNonVisualLine — 형태로 판정한다", () => {
  for (const s of ['"잘 자!"', "사각.", "훅!", "슥슥.", "휘잉."]) assert.ok(isNonVisualLine(s), s);
  for (const s of ["웃었어요.", "바람이 불었지요.", "오늘은 할 일이 많은 날이에요."]) assert.ok(!isNonVisualLine(s), s);
});

// ── [S3] wire 검증 — 사물샷은 cast 0이 정상 ──
const VALID_BASE = {
  version: 1 as const, cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
  action: "웃었어요.", crowd: "none", emotion: "joyful",
};

test("사물샷일 때만 cast 0을 통과시킨다 — '실수로 빔'과 '인물 없는 장면'을 구분한다", () => {
  assert.equal(isValidSceneSpec({ ...VALID_BASE, cast: [], shot: "object" }), true);
  assert.equal(isValidSceneSpec({ ...VALID_BASE, cast: [] }), false, "샷 없이 cast 0은 여전히 부정한 페이로드");
  assert.equal(isValidSceneSpec({ ...VALID_BASE, cast: [], shot: "close" }), false);
});

test("사물샷인데 인물이 있으면 기각한다", () => {
  assert.equal(isValidSceneSpec({ ...VALID_BASE, shot: "object" }), false);
});

test("알 수 없는 샷 값은 기각한다 — 오타가 통과하면 CAMERA 블록이 조용히 안 실린다", () => {
  assert.equal(isValidSceneSpec({ ...VALID_BASE, shot: "zoom" }), false);
  assert.equal(isValidSceneSpec({ ...VALID_BASE, shot: 3 }), false);
});

test("샷이 없는 페이로드는 그대로 통과한다 — 무회귀", () => {
  assert.equal(isValidSceneSpec(VALID_BASE), true);
});

test("SCENE_SHOTS는 7종이고 object를 포함한다", () => {
  assert.equal(SCENE_SHOTS.size, 7);
  assert.ok(SCENE_SHOTS.has(OBJECT_SHOT));
});

// ── 쪽별 카메라 (2026-08-05) ──
// 샷 값만 있고 배치가 없어 전 페이지가 같은 기본 샷으로 나가던 것을 표로 못박았다.
test("SHOT_BY_PAGE: 전 쪽에 샷이 있고, 같은 샷이 세 쪽 연속되지 않는다", () => {
  /* 🔴 [샷 배치 2026-09-02] **focus를 함께 넘긴다.** 사물 샷 쪽은 focus가 없으면 카메라 지시를
     통째로 빼는 것이 설계다(「무엇인지 모르는 사물 클로즈업」보다 현행 샷이 낫다). 저작이 끝난
     권의 상태를 재려면 focus가 있어야 한다 — 안 넘기면 이 표가 «미지정»으로 보인다. */
  const shots = Array.from({ length: N }, (_, i) =>
    buildSceneSpecForPage(i + 1, { beat: "b", emotion: "joyful", background: "시냇가", heroName: "별이",
      focus: "a small grey pebble with a tree carved on it" }).shot);
  assert.equal(shots.filter(Boolean).length, N, "샷 미지정 쪽이 있다");
  for (const sh of shots) assert.ok(SCENE_SHOTS.has(sh!), `허용 밖 샷: ${sh}`);

  let run = 1;
  for (let i = 1; i < shots.length; i++) {
    run = shots[i] === shots[i - 1] ? run + 1 : 1;
    assert.ok(run <= 2, `p${i + 1}에서 "${shots[i]}"가 3쪽 연속 — 리듬이 죽는다`);
  }
});

/**
 * 🔴 사물 샷은 **focus가 있을 때만 승격**된다(2026-09-02). 없으면 표의 **기본 샷 그대로**다.
 *
 * ⚠️ 처음엔 표 자체를 `"object"`로 바꿨는데, 그러면 focus를 아직 안 적은 권이 **카메라 지시를
 *    통째로 잃는다**(파일럿 실측: p8이 medium을 잃고 지시 없음이 됐다 — 승격 전보다 나빠졌다).
 *    그래서 표는 기본 샷을 지키고 `OBJECT_PAGES_BY_COUNT`가 «승격 가능한 쪽»만 표시한다.
 *    48권 focus 저작이 끝날 때까지 «반쯤 사물 샷»인 책이 나가지 않게 하는 안전장치이기도 하다.
 */
test("사물 샷은 focus가 있을 때만 승격된다 — 없으면 기본 샷 그대로(무회귀)", () => {
  const noFocus = buildSceneSpecForPage(2, { beat: "b", emotion: "joyful", background: "시냇가", heroName: "별이" });
  assert.ok(noFocus.shot && noFocus.shot !== "object", `focus 없이 사물 샷이 켜졌다(${noFocus.shot})`);
  assert.equal(noFocus.cast.length, 1, "focus도 없는데 인물이 사라졌다");
  const withFocus = buildSceneSpecForPage(2, { beat: "b", emotion: "joyful", background: "시냇가", heroName: "별이",
    focus: "a small grey pebble with a tree carved on it" });
  assert.equal(withFocus.shot, "object");
  assert.equal(withFocus.cast.length, 0);
});

test("SHOT_BY_PAGE: 역할이 요구하는 거리 — 무대는 넓게, 마음은 가깝게", () => {
  const shotAt = (p: number) =>
    buildSceneSpecForPage(p, { beat: "b", emotion: "joyful", background: "시냇가", heroName: "별이" }).shot;
  assert.equal(shotAt(1), "establishing", "p1 무대 도착 = 세상을 먼저 보여준다");
  assert.equal(shotAt(P(/본무대|고비/)), "establishing", "본무대 = 새 장소를 다시 넓게");
  // [R4 2026-08-22] 거리와 각도를 갈랐다 — 위기는 «가까이서 + 올려다보며»다(전에는 각도만 있어 거리 지시가 없었다).
  assert.equal(shotAt(A.darkest), "close", "위기 쪽 = 표정이 사건이다");
  // 회수 쪽은 10장 골격에서 폐지됐다(새 p10이 흡수) — 마지막 쪽으로 짚는다.
  assert.equal(shotAt(N), "establishing", "마지막 쪽 = 장소를 넓게 되돌아본다");
  // 마지막 쪽 검사는 위 «마지막 쪽 = 장소를 넓게 되돌아본다」와 같은 자리다(N으로 짚는다).
});

// ── 무대 4단계 (2026-08-05) ──
// 배경이 2개뿐이면 같은 곳을 15번 그린다 — 편집장 렌더 검수에서 확인된 "이미지가 비슷하다"의 원인.
// 저작이 끝난 테마는 **4단계 이상**이고, 전환 자리가 규격(p1-5 / p6-7 / p8-12 / p13-15)을 따른다.
test("무대 4단계 — 저작 완료 테마는 15장이 네 곳을 지난다", async () => {
  const { sceneColumnsFor } = await import("./companionSceneColumns.ts");
  for (const theme of ["nature", "growth"]) {
    for (let seed = 0; seed < 4; seed++) for (const br of [0, 1]) {
      // 🔴 장수를 **명시**한다 — 이 테스트는 이름 그대로 «15장 표»의 모양을 재는 것이라
      //    라이브 상수를 따라가면 안 된다(N=10 예행에서 뒤 다섯 쪽이 undefined가 됐다).
      const cols = sceneColumnsFor(theme, seed, br, 15)!;
      const seq = Array.from({ length: 15 }, (_, i) => cols[i + 1]?.scenery);
      const tag = `${theme} s${seed}${br ? "B" : "A"}`;
      assert.equal(new Set(seq).size, 4, `${tag}: 무대 ${new Set(seq).size}개 (4 기대)`);
      // 전환 자리 — 이동(p6)과 본 무대(p8)와 돌아옴(p13)에서만 바뀐다.
      assert.notEqual(seq[5], seq[4], `${tag}: p6에서 무대가 안 바뀐다(이동)`);
      assert.notEqual(seq[7], seq[6], `${tag}: p8에서 무대가 안 바뀐다(본 무대)`);
      assert.notEqual(seq[12], seq[11], `${tag}: p13에서 무대가 안 바뀐다(돌아옴)`);
      // 그 밖의 쪽에서는 안 바뀐다 — 한 장면 안에서 배경이 튀면 같은 책으로 안 읽힌다.
      for (const i of [1, 2, 3, 4, 6, 8, 9, 10, 11, 13, 14]) {
        assert.equal(seq[i], seq[i - 1], `${tag}: p${i + 1}에서 무대가 튄다`);
      }
    }
  }
});

test("critterFor — 24시드 전부 곁가지 생물이 있고, 배역과 종이 겹치지 않는다", async () => {
  const { critterFor } = await import("./companionSceneColumns.ts");
  const seen = new Set<string>();
  for (const theme of ["nature", "adventure", "magic", "family", "friendship", "growth"]) {
    for (let seed = 0; seed < 4; seed++) {
      const c = critterFor(theme, seed);
      assert.ok(c, `${theme} s${seed}: 곁가지 생물 없음`);
      assert.ok(!seen.has(c!), `중복: ${c}`);
      seen.add(c!);
      // 조력자·조연으로 이미 쓰는 종은 배경에 두지 않는다 — 아이가 헷갈린다.
      assert.doesNotMatch(c!, /squirrel|butterfly.*helper|baby rabbit|ladybug|owl|duckling/,
        `${theme} s${seed}: 배역과 겹치는 종 — ${c}`);
    }
  }
  assert.equal(seen.size, 24);
});

// ── 군중 (2026-08-05) — W1·W2 ──
// 실측: 군중이 켜진 쪽이 책당 1쪽(p12)뿐이었고, 기본값 none의 프롬프트가 "일부러 비워라"라고
// 세게 못박아 **산문이 부른 사람들을 그림이 지웠다**(48권 전수 14쪽).
test("W1 — 산문이 사람 무리를 부른 쪽은 장면에 참여하는 군중이다", () => {
  const at = (theme: string, seed: number, page: number, background: string) =>
    buildSceneSpecForPage(page, { beat: "b", emotion: "joyful", background, heroName: "별이", theme, seed }).crowd;
  // "아이들이 이름을 크게 불러 줬지요" — 멀리 흐릿하면 그 문장이 거짓이 된다.
  // 저작된 군중 쪽은 표가 진실이다(장수마다 쪽 번호가 다르다). 그 쪽 전부가 참여 군중이어야 한다.
  for (const pg of crowdPagesOf("friendship", 2)) {
    assert.equal(at("friendship", 2, pg, "잔디 운동장"), "nearby-group", `friendship s2 p${pg}`);
  }
  // "관객석에서 우레 같은 손뼉이 터졌답니다" — 절정인데 빈 객석이었다.
  for (const pg of crowdPagesOf("growth", 1)) {
    assert.equal(at("growth", 1, pg, "작은 무대"), "nearby-group", `growth s1 p${pg}`);
  }
  assert.ok(crowdPagesOf("friendship", 2).length >= 2, "저작된 군중 쪽이 사라졌다");
});

test("W2 — 공공장소는 배경에 사람이 산다, 집·야생은 그대로 비어 있다", () => {
  const at = (theme: string, seed: number, page: number, background: string) =>
    buildSceneSpecForPage(page, { beat: "b", emotion: "joyful", background, heroName: "별이", theme, seed }).crowd;
  assert.equal(at("growth", 0, 3, "도서관"), "distant-few", "도서관은 사람이 오간다");
  assert.equal(at("friendship", 0, 3, "놀이터"), "distant-few", "놀이터도");
  // 집·야생·마법 공간은 대상이 아니다 — 여기까지 채우면 "둘만의 모험"이 사라진다.
  assert.equal(at("family", 0, 3, "거실 소파"), "none", "집은 비어 있다");
  assert.equal(at("nature", 0, 3, "시냇가"), "none", "야생도");
  assert.equal(at("magic", 0, 3, "마법 숲"), "none");
});

// ── [R1·R2 2026-08-22] 주인공 얼굴 지시 · 앞 쪽 대비 ──

/**
 * 편집장 판정 「표정도 다 너무 비슷하네」의 기계 가드.
 * 감정 낱말(brave·content·proud)은 얼굴 근육을 지시하지 않아 모델이 전부 웃는 얼굴로 수렴시킨다.
 * 캐스트 줄은 **구(句)** 여야 하고, 감정 낱말은 PAGE MOOD 쪽에 그대로 남아 있어야 한다(둘은 다른 층).
 */
// ⚠️ N=10 예행에서 이 테스트가 붉어진다 — **테스트가 아니라 조립부의 배선 공백** 때문이다.
//    `companionBook.ts`의 `beats`가 장수와 무관하게 `PAGE_15_FROM_20`을 쓰고 있어(슬라이스 1이
//    만든 `PAGE_10_FROM_20`이 안 꽂혔다) 컷오버해도 본문이 15장 비트로 조립된다.
//    테스트를 약하게 만들지 않고 그대로 둔다 — 그 배선이 끝나면 자동으로 초록이 된다.
test("R1: 저작 책의 주인공 표정은 전 쪽 얼굴 지시다 — 낱말 잔존 0", () => {
  const ol = buildBook("family", 2, 1).outline20 as Array<{
    page: number; emotion?: string; sceneSpec?: { cast?: Array<{ ref: string; expression: string }>; emotion?: string };
  }>;
  const bad: string[] = [];
  for (const o of ol) {
    const hero = o.sceneSpec?.cast?.find((c) => c.ref === "hero");
    /* [샷 배치 2026-09-02] 사물 샷 쪽은 **주인공이 없는 것이 정답**이다(cast 0 = 계약).
       그렇다고 «hero 없음»을 통째로 눈감아 주면, 배선이 깨져 cast가 빈 쪽도 같이 통과한다 —
       그래서 «사물 샷이어서 없다»는 것까지 확인하고 넘어간다. */
    if (!hero) {
      if ((o.sceneSpec as { shot?: string } | undefined)?.shot !== "object") bad.push(`p${o.page} hero 없음`);
      continue;
    }
    if (hero.expression.split(/[\s,]+/).length < 4) bad.push(`p${o.page} 표정이 낱말급: ${hero.expression}`);
    // 감정 낱말은 무드 층에 그대로 — 아웃라인 표·TTS가 이 낱말을 쓴다.
    if (!o.sceneSpec?.emotion || o.sceneSpec.emotion.includes(" ")) bad.push(`p${o.page} emotion이 낱말이 아니다`);
  }
  assert.deepEqual(bad, []);
});

test("R2: 앞 쪽 본문이 실려 온다 — p1은 없고 p2~p15는 앞 쪽과 같다", () => {
  const ol = buildBook("family", 2, 1).outline20 as Array<{
    page: number; storyText?: string; sceneSpec?: { prevAction?: string; action?: string };
  }>;
  assert.equal(ol[0].sceneSpec?.prevAction, undefined, "p1엔 앞 쪽이 없다");
  const bad: string[] = [];
  for (let i = 1; i < ol.length; i++) {
    const prev = ol[i].sceneSpec?.prevAction;
    if (!prev?.trim()) { bad.push(`p${ol[i].page} prevAction 없음`); continue; }
    // 앞 쪽의 장면 텍스트와 같아야 한다(둘 다 sceneSafe를 통과한 값).
    if (prev !== ol[i - 1].sceneSpec?.action) bad.push(`p${ol[i].page} prevAction ≠ 앞 쪽 action`);
  }
  assert.deepEqual(bad, []);
});

test("R2: 티저(p2 단독 조립)에는 앞 쪽이 없다 — 표지 프롬프트 무회귀", () => {
  const s = buildSceneSpecForPage(2, {
    beat: "b", emotion: "curious", background: "숲", heroName: "별이",
  });
  assert.equal(s.prevAction, undefined);
  assert.equal(s.cast.find((c) => c.ref === "hero")!.expression, "curious", "heroFace 미전달 시 감정 낱말로 폴백");
});

test("R2: prevAction도 sceneSafe를 통과한다 — 대사·소리가 그대로 실리지 않는다", () => {
  const s = buildSceneSpecForPage(5, {
    beat: "b", emotion: "excited", background: "숲", heroName: "별이",
    prevAction: `"조심해!"\n끼익끼익.\n별이가 언덕을 올랐어요.`,
  });
  assert.equal(s.prevAction, "별이가 언덕을 올랐어요.");
});

// ── [R3 2026-08-22] 산문이 부르는 조역 ──

/**
 * 편집장 실지적 — p9 본문은 «옆집 강아지 바둑이»가 뛰어오르는 장면인데 캐스트엔 없어서
 * «다른 동물 금지»가 그리지 말라고 명령하고 있었다. 그 자리가 다시 비면 이 테스트가 붉어진다.
 */
test("R3: 가족 s2B — 산문이 부르는 조역이 그 쪽 spec에 실린다 (조역이 저작된 장수)", () => {
  // 🔴 조역 표는 **그 장수 산문** 기준이고 15장 벌만 저작돼 있다(ADR-0047 · Phase 3에서 10장 저작).
  //    저작 안 된 장수에서는 extras가 통째로 없는 것이 계약이므로, 이 케이스는 그때 아래 테스트가 본다.
  if (!sceneExtrasFor("family", 2, 1, N)) {
    assert.ok(true, `${N}장 조역 미저작 — 이 계약은 «미저작 = extras 없음» 쪽이 본다`);
    return;
  }
  const ol = buildBook("family", 2, 1).outline20 as Array<{
    page: number; sceneSpec?: { extras?: Array<{ name: string; look: string; action?: string }> };
  }>;
  const byPage = new Map(ol.map((o) => [o.page, o.sceneSpec?.extras ?? []]));
  // 쪽 번호가 아니라 **표가 말하는 쪽**을 본다 — 표와 조립부가 같은 쪽을 가리키는지가 계약이다.
  const table = sceneExtrasFor("family", 2, 1, N)!;
  const pagesWith = (who: string) =>
    Object.entries(table).filter(([, es]) => es?.some((e) => e.name === who)).map(([pg]) => Number(pg));
  for (const who of ["바둑이", "옆집 할아버지"]) {
    const expect = pagesWith(who);
    assert.ok(expect.length > 0, `${who}가 표에 없다`);
    for (const pg of expect) {
      assert.ok(byPage.get(pg)!.some((e) => e.name === who), `p${pg}에 ${who}가 서야 한다`);
    }
    const actual = ol.filter((o) => (o.sceneSpec?.extras ?? []).some((e) => e.name === who)).map((o) => o.page);
    assert.deepEqual(actual, expect, `${who}: 표와 조립부가 같은 쪽을 가리켜야 한다`);
  }
  // 표에 없는 쪽엔 아무도 없다 — 회상으로만 불리는 쪽(«바둑이를 만났던 대문»)이 여기 걸린다.
  const listed = new Set(Object.keys(table).map(Number));
  for (const o of ol) {
    if (!listed.has(o.page)) assert.deepEqual(o.sceneSpec?.extras ?? [], [], `p${o.page}는 표에 없다`);
  }
  for (const es of Object.values(table)) {
    for (const e of es ?? []) assert.ok(e.look.trim().length > 20, `${e.name}: 외형 한 줄이 있어야 초상 없이 그린다`);
  }
});

test("R3: 조역 미저작 책은 extras 키 자체가 없다 — 프롬프트 무변경", () => {
  const ol = buildBook("family", 0, 0).outline20 as Array<{ sceneSpec?: Record<string, unknown> }>;
  assert.ok(ol.every((o) => !("extras" in (o.sceneSpec ?? {}))));
});

test("R3: isValidSceneSpec — 이름·외형이 빠진 조역은 기각한다", () => {
  const base = {
    version: 1, cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "장면", crowd: "none", emotion: "joyful",
  };
  assert.equal(isValidSceneSpec({ ...base, extras: [{ name: "바둑이", look: "the neighbour's dog" }] }), true);
  assert.equal(isValidSceneSpec({ ...base, extras: [{ name: "바둑이", look: "  " }] }), false);
  assert.equal(isValidSceneSpec({ ...base, extras: [{ look: "the neighbour's dog" }] }), false);
  assert.equal(isValidSceneSpec({ ...base, extras: "바둑이" }), false);
});

// ── [R4 2026-08-22] 카메라 — 거리·각도 분리와 리듬 금지 ──

/**
 * 편집장 판정 「그림 자체가 더 다이나믹해야 해」의 기계 가드.
 * 같은 거리가 연속되면 두 쪽이 한 장처럼 보인다 — 첫 판에 full×2가 두 곳 있었다.
 */
test("R4: 전 쪽에 같은 카메라 거리가 연속되지 않는다", () => {
  const shots = Array.from({ length: N }, (_, i) =>
    buildSceneSpecForPage(i + 1, { beat: "b", emotion: "joyful", background: "숲", heroName: "별이" }).shot);
  const runs: string[] = [];
  for (let i = 1; i < shots.length; i++) if (shots[i] && shots[i] === shots[i - 1]) runs.push(`p${i}·p${i + 1}=${shots[i]}`);
  assert.deepEqual(runs, [], "연속 동일 거리");
  assert.ok(new Set(shots).size >= 4, `거리 종류 ${new Set(shots).size} — 카메라가 한두 종이면 책이 정적이다`);
});

test("R4: 각도는 거리와 별개 축이고, 특별한 쪽에만 붙는다", () => {
  const angleOf = (p: number) =>
    buildSceneSpecForPage(p, { beat: "b", emotion: "joyful", background: "숲", heroName: "별이" }).angle;
  assert.equal(angleOf(A.inciting), "high", "곤경은 내려다본다");
  assert.equal(angleOf(A.darkest), "low", "위기는 올려다본다");
  assert.equal(angleOf(A.climax), "low", "절정은 올려다본다");
  const withAngle = ALL_PAGES.map(angleOf).filter(Boolean);
  assert.equal(withAngle.length, 3, "각도가 붙은 쪽이 늘면 특별함이 사라진다 — 늘릴 땐 이 수도 함께 고친다");
  // 위기 쪽은 이제 거리와 각도를 **둘 다** 갖는다(전에는 각도만 있어 거리 지시가 없었다).
  const p9 = buildSceneSpecForPage(A.darkest, { beat: "b", emotion: "surprised", background: "숲", heroName: "별이" });
  assert.equal(p9.shot, "close");
  assert.equal(p9.angle, "low");
});

test("R4: isValidSceneSpec — 허용 밖 각도는 기각한다", () => {
  const base = {
    version: 1, cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "장면", crowd: "none", emotion: "joyful",
  };
  assert.equal(isValidSceneSpec({ ...base, angle: "low" }), true);
  assert.equal(isValidSceneSpec({ ...base, angle: "dutch" }), false);
});
