/**
 * branch_guard.ts — **커밋하기 전에 "지금 어디 있나"를 기계가 묻는다.**
 *
 * ## 왜 있나 (2026-08-04 실사고 — M1의 8번째, 그러나 종류가 다르다)
 *
 * M1의 기존 방어 둘은 **머지된 브랜치에 push**를 막는다:
 *   ① `delete_branch_on_merge` ② `block-merged-branch-push.sh`
 *
 * 그런데 그날의 사고는 그게 아니었다 — **로컬 main 미러(`main-sync`)에 커밋**했다.
 * 이건 훅의 대상이 아니고 **더 위험하다**: main 미러는 `git reset --hard origin/main`으로
 * 계속 갱신되므로, 거기 얹은 커밋은 **다음 리셋 한 번이면 사라진다.**
 * (그날은 리셋 직전에 발견해 새 브랜치로 옮겼다. 못 봤으면 유실이었다.)
 *
 * ## 무엇을 막나
 *
 * - `main` · `master` — 절대룰 #9(본인 머지·직접 커밋 금지)
 * - **업스트림이 `origin/main`인 아무 브랜치** — 이름이 뭐든 그건 main 미러다(`main-sync` 등)
 * - detached HEAD — 커밋이 어느 브랜치에도 안 달린다
 *
 * ## 무엇을 안 막나
 *
 * 이미 머지된 **기능 브랜치**는 여기서 막지 않는다. 그건 M1의 push 훅 몫이고,
 * `delete_branch_on_merge` 덕에 push가 새 원격 브랜치를 만들어 새 PR을 열 수 있어
 * 커밋이 유실되지도 않는다. **가드는 유실이 실제로 일어나는 자리에만 둔다** —
 * 안 그러면 정상 작업이 막혀서 사람이 `--no-verify`를 습관화한다.
 */

export interface BranchInput {
  /** `git rev-parse --abbrev-ref HEAD`. detached면 "HEAD". */
  branch: string;
  /** `git rev-parse --abbrev-ref --symbolic-full-name @{u}`. 없으면 null. */
  upstream: string | null;
}

export interface Verdict {
  ok: boolean;
  /** 막았을 때만 — 왜 막았는지 한 줄. */
  reason?: string;
}

export function branchVerdict({ branch, upstream }: BranchInput): Verdict {
  if (branch === "HEAD") {
    return { ok: false, reason: "detached HEAD — 커밋이 어느 브랜치에도 안 달린다" };
  }
  if (branch === "main" || branch === "master") {
    return { ok: false, reason: `'${branch}'는 보호 브랜치다 (절대룰 #9)` };
  }
  if (upstream === "origin/main") {
    return {
      ok: false,
      reason: `'${branch}'는 origin/main을 따라가는 **main 미러**다 — 다음 reset --hard에 커밋이 사라진다`,
    };
  }
  return { ok: true };
}

/** 사람이 그대로 따라 할 수 있는 복구 절차. 막을 때는 항상 이걸 같이 낸다. */
export function fixHint(branch: string): string {
  return [
    "",
    "  고침 — 변경은 그대로 남아 있다:",
    "    git checkout -b <type>/<desc>     # 예: feat/appendix-slot3-game",
    "    git commit ...                    # 다시 커밋",
    "",
    `  이미 '${branch}'에 커밋했다면:`,
    "    git branch <new-branch> HEAD      # 커밋을 새 브랜치로 옮기고",
    `    git checkout ${branch} && git reset --hard origin/main`,
    "",
  ].join("\n");
}

// ── CLI ──────────────────────────────────────────────────────────────────
// husky pre-commit에서 부른다. import될 때는 아무것도 하지 않는다(테스트가 순수 함수만 본다).
if (process.argv[1]?.endsWith("branch_guard.ts")) {
  const { execSync } = await import("node:child_process");
  const sh = (cmd: string) => {
    try { return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
    catch { return null; }
  };
  const branch = sh("git rev-parse --abbrev-ref HEAD") ?? "HEAD";
  const upstream = sh("git rev-parse --abbrev-ref --symbolic-full-name @{u}");
  const v = branchVerdict({ branch, upstream });
  if (!v.ok) {
    console.error(`\n⛔ 커밋을 멈춘다 — ${v.reason}`);
    console.error(fixHint(branch));
    process.exit(1);
  }
}
