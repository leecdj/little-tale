/**
 * index.sceneSpecGuard.test.ts — safeSceneSpec 와이어 경계 검증 회귀 가드.
 *
 * generate-images/index.ts는 `serve()`를 모듈 최상단에서 즉시 호출하고
 * https:// 원격 스펙 import(deno.land/std, esm.sh)를 쓴다 — Node에서 이 파일을
 * 통째로 import하면 `ERR_UNSUPPORTED_ESM_URL_SCHEME`로 즉시 죽는다(직접 실측 확인),
 * `deno test`로 돌려도 top-level serve()가 실제 HTTP 리스너를 여는 부작용이 있어
 * 안전하지 않다 — 그래서 index.order.test.ts도 이 파일을 import하지 않고
 * 소스 텍스트만 정적으로 검사하는 방식을 쓴다.
 *
 * 이 테스트는 그보다 한 걸음 더 나아가 "재서술이 아닌 실동작"을 검증하기 위해:
 *   1. index.ts 소스에서 SceneSpec 가드 블록(상수 + isValidSceneCastMember +
 *      isValidSceneSpec, import도 serve()도 없는 순수 함수 구간)을 정확한 시작/끝
 *      마커로 **바이트 그대로** 잘라내고,
 *   2. 그 텍스트에 테스트 전용 `export { isValidSceneSpec }` 한 줄만 덧붙여
 *      임시 .ts 파일에 쓴 뒤 동적 import로 실행한다.
 * index.ts 안의 원본 코드는 한 글자도 재입력하지 않으므로, 여기서 통과하는 assert는
 * "내가 생각하는 로직"이 아니라 "실제로 배포되는 로직"에 대한 것이다.
 *
 * 마커(START_MARKER/END_MARKER)가 사라지면(리네이밍·재배치) 이 테스트는 즉시,
 * 명확한 사유와 함께 실패한다 — 조용한 그린은 없다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { tmpdir } from "os";

const INDEX_PATH = join(dirname(fileURLToPath(import.meta.url)), "index.ts");
const src = readFileSync(INDEX_PATH, "utf8");

const START_MARKER =
  "// [SceneSpec] wire-boundary guard — validates untrusted browser JSON before it reaches the image prompt.";
const END_MARKER = "serve(async (req) => {";

const startIdx = src.indexOf(START_MARKER);
const endIdx = src.indexOf(END_MARKER);

assert.ok(
  startIdx >= 0 && endIdx > startIdx,
  "SceneSpec 가드 블록 마커를 찾지 못함 — index.ts에서 이름/위치가 바뀌면 이 테스트도 갱신 필요",
);

// 배선 확인: safeSceneSpec 할당이 실제로 isValidSceneSpec을 게이트로 쓰는지 (정의만 하고 안 쓰는 orphan 방지).
assert.ok(
  src.includes("const safeSceneSpec = isValidSceneSpec(sceneSpec)"),
  "safeSceneSpec 할당부가 isValidSceneSpec을 호출하지 않음 — 가드가 정의만 되고 실제 배선에서 빠졌을 수 있음",
);

const guardBlockSrc = src.slice(startIdx, endIdx);

// 가드 블록 자체가 import/네트워크 부작용이 없는 순수 함수 구간인지 확인(추출 안전성 전제 검증).
assert.ok(!guardBlockSrc.includes("import "), "가드 블록에 import가 섞여 들어감 — 추출 경계가 잘못됨");
assert.ok(!guardBlockSrc.includes("Deno.env"), "가드 블록에 Deno 전용 API가 섞여 들어감 — 추출 경계가 잘못됨");

const tmpDir = mkdtempSync(join(tmpdir(), "scene-spec-guard-"));
const tmpFile = join(tmpDir, "extracted-guard.ts");
// 원본 텍스트는 손대지 않고, 테스트에서만 쓰는 export 한 줄만 덧붙인다.
writeFileSync(tmpFile, `${guardBlockSrc}\nexport { isValidSceneSpec };\n`, "utf8");

const { isValidSceneSpec } = (await import(`file://${tmpFile}`)) as {
  isValidSceneSpec: (input: unknown) => boolean;
};

rmSync(tmpDir, { recursive: true, force: true });

// ── 실동작 검증 ──────────────────────────────────────────────────────────

// 필드 하나만 깨뜨려 isValidSceneSpec에 넣는 테스트들의 공통 베이스 — 그 자체는 항상 유효해야
// "override한 필드 하나"만 실패 원인임이 보장된다(여러 위반이 섞여 어떤 게 걸렸는지 불명확해지는 것 방지).
const wellFormed = {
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

test("sanity: 공통 베이스(wellFormed) 자체는 항상 유효하다 — 아래 override 테스트들의 전제", () => {
  assert.equal(isValidSceneSpec(wellFormed), true);
});

test("happy path: 정상 SceneSpec은 그대로 통과한다", () => {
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

test("happy path: place 없이도, distant-few crowd도 통과한다", () => {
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

test("리뷰에서 실측된 오염 케이스: cast 멤버 name 누락 → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormed,
      cast: [{ ref: "hero", expression: "joyful" }],
    }),
    false,
  );
});

test("리뷰에서 실측된 오염 케이스: cast 멤버 name이 숫자(123) → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormed,
      cast: [{ ref: "sidekick", name: 123, expression: "cheerful" }],
    }),
    false,
  );
});

test("리뷰에서 실측된 오염 케이스: cast 멤버 expression이 null → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormed,
      cast: [{ ref: "hero", name: "나무", expression: null }],
    }),
    false,
  );
});

test("cast 멤버 action이 문자열이 아니면 거부 (선택 필드지만 있으면 string이어야 함)", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormed,
      cast: [{ ref: "hero", name: "나무", expression: "joyful", action: 42 }],
    }),
    false,
  );
});

test("실제 SceneCastRef가 아닌 ref(예: 'sidekick') → 거부", () => {
  assert.equal(
    isValidSceneSpec({
      ...wellFormed,
      cast: [{ ref: "sidekick", name: "곰돌이", expression: "cheerful" }],
    }),
    false,
  );
});

test("리뷰에서 실측된 오염 케이스: cast: [] (빈 캐스트) → 거부 — '0인분 그려라' 방지", () => {
  assert.equal(
    isValidSceneSpec({ ...wellFormed, cast: [] }),
    false,
  );
});

test("실제 SceneCrowd가 아닌 값(예: 'many') → 거부", () => {
  assert.equal(
    isValidSceneSpec({ ...wellFormed, crowd: "many" }),
    false,
  );
});

test("version이 1이 아니면(미래 shape 포함) 조용히 통과시키지 않는다", () => {
  assert.equal(isValidSceneSpec({ ...wellFormed, version: 2 }), false);
  assert.equal(isValidSceneSpec({ ...wellFormed, version: "1" }), false);
  assert.equal(isValidSceneSpec({ ...wellFormed, version: undefined }), false);
});

test("최상위 action/emotion이 문자열이 아니면 거부", () => {
  assert.equal(isValidSceneSpec({ ...wellFormed, action: 123 }), false);
  assert.equal(isValidSceneSpec({ ...wellFormed, emotion: null }), false);
});

test("place가 있는데 문자열이 아니면 거부", () => {
  assert.equal(isValidSceneSpec({ ...wellFormed, place: 42 }), false);
});

test("최상위가 배열/null/문자열/undefined이면 거부 (object 아님)", () => {
  assert.equal(isValidSceneSpec(null), false);
  assert.equal(isValidSceneSpec(undefined), false);
  assert.equal(isValidSceneSpec([]), false);
  assert.equal(isValidSceneSpec("sceneSpec"), false);
  assert.equal(isValidSceneSpec(42), false);
});

test("cast가 배열이 아니면 거부", () => {
  assert.equal(isValidSceneSpec({ ...wellFormed, cast: "hero" }), false);
  assert.equal(isValidSceneSpec({ ...wellFormed, cast: { ref: "hero" } }), false);
});
