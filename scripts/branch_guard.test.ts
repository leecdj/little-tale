import { test } from "node:test";
import assert from "node:assert/strict";
import { branchVerdict, fixHint } from "./branch_guard.ts";

test("main 미러를 막는다 — 이름이 아니라 **업스트림**으로 판정한다", () => {
  // 2026-08-04 실사고: `main-sync`에 커밋했고, 그 브랜치는 reset --hard로 갱신된다.
  const v = branchVerdict({ branch: "main-sync", upstream: "origin/main" });
  assert.equal(v.ok, false);
  assert.match(v.reason!, /main 미러/);
});

test("이름이 달라도 origin/main을 따라가면 막는다 — 미러 이름은 세션마다 다르다", () => {
  assert.equal(branchVerdict({ branch: "sync", upstream: "origin/main" }).ok, false);
  assert.equal(branchVerdict({ branch: "mymain", upstream: "origin/main" }).ok, false);
});

test("main·master는 이름만으로 막는다 (절대룰 #9)", () => {
  assert.equal(branchVerdict({ branch: "main", upstream: null }).ok, false);
  assert.equal(branchVerdict({ branch: "master", upstream: null }).ok, false);
});

test("detached HEAD를 막는다 — 커밋이 어느 브랜치에도 안 달린다", () => {
  const v = branchVerdict({ branch: "HEAD", upstream: null });
  assert.equal(v.ok, false);
  assert.match(v.reason!, /detached/);
});

test("보통 기능 브랜치는 통과한다", () => {
  assert.equal(branchVerdict({ branch: "feat/appendix-slot3-game", upstream: null }).ok, true);
  assert.equal(branchVerdict({ branch: "fix/x", upstream: "origin/fix/x" }).ok, true);
});

/**
 * 🔴 **과잉 차단 금지.** 이미 머지된 기능 브랜치는 여기서 막지 않는다 —
 * 그건 M1의 push 훅 몫이고, 여기서 막으면 정상 작업까지 걸려 사람이 `--no-verify`를
 * 습관화한다. 가드가 무력해지는 가장 흔한 경로가 그것이다.
 */
test("음성 대조 — 머지된 기능 브랜치는 커밋을 막지 않는다", () => {
  assert.equal(branchVerdict({ branch: "feat/already-merged", upstream: "origin/feat/already-merged" }).ok, true);
});

test("막을 때는 따라 할 수 있는 복구 절차를 같이 낸다", () => {
  const hint = fixHint("main-sync");
  assert.match(hint, /git checkout -b/);
  assert.match(hint, /git branch <new-branch> HEAD/);
  assert.match(hint, /main-sync/);
});
