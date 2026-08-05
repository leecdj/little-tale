/**
 * reset_schema_guard.test.ts — 리셋 목록이 낡았는지 잡는 가드 잠금.
 *
 * 이 가드의 실패 모드는 "경고가 안 뜨는 것"이 아니라 **"전부 지웠다고 믿는 것"**이다.
 * 사용자 데이터를 지웠다고 생각했는데 한 테이블이 남아 있으면, 그 사실을 알게 되는 시점은
 * 대개 "왜 계정을 지웠는데 이게 남아 있지"라는 훨씬 나중의 혼란이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { tablesFromOpenApi, unknownTables } from "./reset_schema_guard.ts";

const spec = (...paths: string[]) => ({
  paths: Object.fromEntries(paths.map((p) => [p, {}])),
});

// ── OpenAPI 파싱 ─────────────────────────────────────────────────────────────

test("테이블 경로만 남기고 루트와 함수는 뺀다", () => {
  const got = tablesFromOpenApi(spec("/", "/stories", "/profiles", "/rpc/merge_story_pages"));
  assert.deepEqual(got, ["profiles", "stories"]);
});

test("이름은 정렬해서 돌려준다 — 출력 순서가 실행마다 흔들리면 눈으로 대조를 못 한다", () => {
  assert.deepEqual(tablesFromOpenApi(spec("/zebra", "/apple", "/mango")), ["apple", "mango", "zebra"]);
});

test("함수가 아무리 많아도 테이블로 세지 않는다", () => {
  const got = tablesFromOpenApi(spec("/rpc/a", "/rpc/b", "/rpc/c", "/stories"));
  assert.deepEqual(got, ["stories"]);
});

test("스펙을 못 읽으면 null — 빈 배열(테이블 없음)과 반드시 구분한다", () => {
  // 이 구분이 무너지면 조회 실패가 "모르는 테이블 0개 = 전부 알고 있다"로 둔갑한다.
  assert.equal(tablesFromOpenApi(null), null);
  assert.equal(tablesFromOpenApi(undefined), null);
  assert.equal(tablesFromOpenApi({}), null);
  assert.deepEqual(tablesFromOpenApi(spec()), []);
});

// ── 누락 판정 ────────────────────────────────────────────────────────────────

const TO_DELETE = ["stories", "profiles", "funnel_events"];

test("목록이 최신이면 아무것도 안 나온다", () => {
  assert.deepEqual(unknownTables(["funnel_events", "profiles", "stories"], TO_DELETE), []);
});

test("목록에 없는 테이블을 잡아낸다 — emotion_journals가 살아남던 그 상황", () => {
  const exposed = ["emotion_journals", "funnel_events", "profiles", "stories"];
  assert.deepEqual(unknownTables(exposed, TO_DELETE), ["emotion_journals"]);
});

test("일부러 남기기로 한 테이블은 경고하지 않는다", () => {
  const exposed = ["seed_corpus", "stories", "profiles", "funnel_events"];
  assert.deepEqual(unknownTables(exposed, TO_DELETE, ["seed_corpus"]), []);
});

test("목록에만 있고 DB엔 없는 이름은 문제 삼지 않는다 — 지울 게 없을 뿐이다", () => {
  assert.deepEqual(unknownTables(["stories"], TO_DELETE), []);
});

test("여러 개가 빠져도 전부 보고한다 — 하나만 고치고 끝내면 다음 실행에서 또 막힌다", () => {
  const exposed = ["a_new", "stories", "z_new"];
  assert.deepEqual(unknownTables(exposed, TO_DELETE), ["a_new", "z_new"]);
});
