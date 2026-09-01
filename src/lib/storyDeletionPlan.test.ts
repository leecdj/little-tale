import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStoryDeletionPlan,
  isSafeToDelete,
  type StorageDeletionTarget,
} from "./storyDeletionPlan.ts";

const UID = "2be3c43e-1b92-4345-9856-9654bdf065c5";
const SID = "30c31a0e-9cfa-4ca2-bfce-8ae483fab7ca";

// ── 최우선 불변식: 전역 공유 TTS 캐시는 어떤 경우에도 삭제 대상이 아니다 ──
// 한 유저의 삭제가 씨딩 코퍼스 1,372건을 파괴하는 것을 막는다.

test("[불변식] 계획에 q9/ 전역 TTS 캐시가 절대 포함되지 않는다", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: SID, userId: UID, localStoryId: "story_1_a" });
  for (const t of plan.storage) {
    assert.ok(!t.prefix.startsWith("q9"), `q9 프리픽스가 계획에 들어감: ${t.prefix}`);
  }
  // story-tts는 반드시 storyId 프리픽스여야 한다
  const tts = plan.storage.find((t) => t.bucket === "story-tts");
  assert.equal(tts?.prefix, `${SID}/`);
});

test("[불변식] isSafeToDelete가 전역 캐시 프리픽스를 전부 거부한다", () => {
  const globals = ["q9/", "q9/abc/", "q2/", "q3/", "q-old/"];
  for (const prefix of globals) {
    assert.equal(
      isSafeToDelete({ bucket: "story-tts", prefix, executor: "server" }),
      false,
      `전역 캐시가 통과됨: ${prefix}`,
    );
  }
});

test("[불변식] isSafeToDelete가 위험한 프리픽스를 거부한다", () => {
  const bad: StorageDeletionTarget[] = [
    { bucket: "story-images", prefix: "/", executor: "client" },
    { bucket: "story-images", prefix: "", executor: "client" },
    { bucket: "story-images", prefix: "   ", executor: "client" },
    { bucket: "story-images", prefix: `${UID}/../other/`, executor: "client" }, // 경로 탈출
    { bucket: "story-images", prefix: `${UID}/${SID}`, executor: "client" }, // 슬래시 없음
  ];
  for (const t of bad) {
    assert.equal(isSafeToDelete(t), false, `위험 프리픽스가 통과됨: "${t.prefix}"`);
  }
});

test("[RLS 제약] story-tts는 server, story-images는 client 실행자로 표시된다", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: SID, userId: UID });
  const tts = plan.storage.find((t) => t.bucket === "story-tts");
  const img = plan.storage.find((t) => t.bucket === "story-images");
  // story-tts는 storage.objects 정책이 0건이라 브라우저에서 list/delete가 안 된다.
  assert.equal(tts?.executor, "server");
  // story-images는 소유자 범위 정책이 있어 브라우저에서 가능하다.
  assert.equal(img?.executor, "client");
});

test("정상 계획: story-tts는 {storyId}/, story-images는 {userId}/{storyId}/", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: SID, userId: UID, localStoryId: "story_1_a" });
  assert.equal(plan.dbStoryId, SID);
  assert.equal(plan.localStoryId, "story_1_a");
  assert.deepEqual(
    plan.storage.map((t) => `${t.bucket}:${t.prefix}:${t.executor}`).sort(),
    [`story-images:${UID}/${SID}/:client`, `story-tts:${SID}/:server`].sort(),
  );
  for (const t of plan.storage) assert.equal(isSafeToDelete(t), true);
});

// ── fail-closed: 정보가 불완전하면 지우지 않는다 ──

test("userId가 없으면 story-images를 지우지 않는다 (다른 유저 폴더 오삭제 방지)", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: SID, localStoryId: "story_1_a" });
  assert.equal(plan.storage.some((t) => t.bucket === "story-images"), false);
  // story-tts는 storyId만으로 프리픽스가 완성되므로 유지된다
  assert.equal(plan.storage.some((t) => t.bucket === "story-tts"), true);
});

test("dbStoryId가 없으면 스토리지를 전혀 지우지 않는다 (로컬 기록만)", () => {
  const plan = buildStoryDeletionPlan({ localStoryId: "story_1_a", userId: UID });
  assert.equal(plan.dbStoryId, null);
  assert.deepEqual(plan.storage, []);
  assert.equal(plan.localStoryId, "story_1_a");
});

test("id에 경로 조작 문자가 있으면 대상에서 제외한다", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: "../../etc", userId: UID });
  assert.equal(plan.dbStoryId, null);
  assert.deepEqual(plan.storage, []);
});

test("빈 문자열·공백 id는 없는 것으로 취급한다", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: "   ", localStoryId: "", userId: UID });
  assert.equal(plan.dbStoryId, null);
  assert.equal(plan.localStoryId, null);
  assert.deepEqual(plan.storage, []);
});

test("DB 전용 항목(완성책)은 localStoryId 없이도 계획이 선다", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: SID, userId: UID });
  assert.equal(plan.localStoryId, null);
  assert.equal(plan.dbStoryId, SID);
  assert.equal(plan.storage.length, 2);
});

test("character-portraits는 계획에 포함되지 않는다 (storyId 매핑 부재 — 범위 밖)", () => {
  const plan = buildStoryDeletionPlan({ dbStoryId: SID, userId: UID });
  assert.equal(
    plan.storage.some((t) => (t.bucket as string) === "character-portraits"),
    false,
  );
});

test("[ADR-0041] 턴 원테이크 전역 캐시는 **버전 무관**으로 삭제 금지 — 범프가 가드를 뚫었다", () => {
  // 목소리를 바꾸면 TURN_VER가 오른다. 그때마다 이 목록을 고쳐야 한다면 언젠가 잊는다.
  for (const v of ["t1/", "t2/", "t9/", "t10/"]) {
    assert.equal(
      isSafeToDelete({ bucket: "story-tts", prefix: v, executor: "server" }),
      false,
      `${v} 가 삭제 가능하다 — 유저 간 공유 코퍼스가 남의 스토리 삭제로 사라진다`,
    );
  }
  // 이름 든 턴은 스토리와 함께 지워지는 게 맞다 — 패턴에 걸리면 안 된다.
  assert.equal(
    isSafeToDelete({ bucket: "story-tts", prefix: "11111111-2222-3333-4444-555555555555/", executor: "server" }),
    true,
  );
});

test("[ADR-0041] 턴 원테이크 전역 캐시 t1/ 도 삭제 금지 — 유저 간 공유 자산", () => {
  assert.equal(
    isSafeToDelete({ bucket: "story-tts", prefix: "t1/", executor: "server" }),
    false,
  );
  assert.equal(
    isSafeToDelete({ bucket: "story-tts", prefix: "t1/abc/", executor: "server" }),
    false,
  );
  // 대조: 이름이 든 턴은 스토리 프리픽스라 정상 삭제 대상이다
  assert.equal(
    isSafeToDelete({ bucket: "story-tts", prefix: "11111111-2222-3333-4444-555555555555/", executor: "server" }),
    true,
  );
});
