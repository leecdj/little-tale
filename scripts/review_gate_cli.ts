/**
 * review_gate_cli.ts — `review_gate.ts`의 순수 판정에 **git 사실**을 물려주는 얇은 래퍼.
 *
 * 판정 로직은 여기 없다(테스트 가능한 순수 함수는 `review_gate.ts`). 여기서는
 * "무엇이 바뀌었나 · 커밋 메시지가 뭐라 적혀 있나"만 git에게 묻는다.
 *
 * 종료 코드: 0 = 통과, 1 = 차단(훅이 push를 멈춘다).
 *
 * ⚠️ **git이 답을 못 주면 통과시킨다(fail-open).** 이 게이트가 지키는 것은 "잊지 않게 하기"이지
 *    보안 경계가 아니다. 새 브랜치·얕은 클론·업스트림 부재 같은 상황에서 push를 못 하게
 *    막으면 사람이 `--no-verify`를 습관화하고, 그 순간 게이트 전체가 죽는다.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { needsReview, findReviewTrailer, blockMessage } from "./review_gate.ts";

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

const ZERO = "0000000000000000000000000000000000000000";

/**
 * 이 push에 실제로 담기는 커밋 범위.
 *
 * 🔴 **stdin을 먼저 읽는다** (2026-08-14 reviewer [경고] — 초판은 `HEAD`만 봤다).
 * git은 pre-push 훅에 `<local ref> <local sha> <remote ref> <remote sha>` 줄을 stdin으로 준다.
 * `HEAD`만 보면 `git push origin <체크아웃 안 된 브랜치>`에서 **엉뚱한 브랜치의 diff**를 검사한다.
 * 이 리포는 worktree를 여럿 띄우고 세션이 HEAD를 옮기기도 해서 그 전제가 실제로 안 지켜진다
 * (검수 중 다른 세션이 HEAD를 두 번 바꾸는 것이 reflog로 관측됐다).
 *
 * 새 브랜치(remote sha = 0…0)면 `origin/main`과의 공통 조상부터 본다 — 원격에 없는 커밋 전부.
 */
function rangeFromStdin(): string | null {
  let raw = "";
  try {
    raw = readFileSync(0, "utf8");
  } catch {
    return null;
  }
  for (const line of raw.split("\n")) {
    const [, localSha, , remoteSha] = line.trim().split(/\s+/);
    if (!localSha || localSha === ZERO) continue; // 브랜치 삭제 push — 검사할 것이 없다
    if (remoteSha && remoteSha !== ZERO) return `${remoteSha}..${localSha}`;
    try {
      const base = git(["merge-base", localSha, "origin/main"]);
      if (base) return `${base}..${localSha}`;
    } catch { /* 아래 폴백 */ }
    return null;
  }
  return null;
}

/** stdin이 없을 때(수동 실행·테스트)의 폴백 — HEAD 기준. */
function rangeFromHead(): string | null {
  try {
    const base = git(["merge-base", "HEAD", "origin/main"]);
    return base ? `${base}..HEAD` : null;
  } catch {
    return null; // origin/main을 모른다 = 판단 불가 → 통과
  }
}

/**
 * `--range <a..b>` — CI가 PR의 base..head를 직접 준다.
 * 서버에서는 stdin(push 프로토콜)도 HEAD도 신뢰할 수 없어 명시 인자를 받는다.
 */
function rangeFromArg(): string | null {
  const i = process.argv.indexOf("--range");
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v && v.includes("..") ? v : null;
}

function range(): string | null {
  return rangeFromArg() ?? rangeFromStdin() ?? rangeFromHead();
}

function main(): void {
  const r = range();
  if (!r) process.exit(0);

  let paths: string[] = [];
  let messages: string[] = [];
  try {
    paths = git(["diff", "--name-only", r]).split("\n").filter(Boolean);
    // %B 사이를 NUL로 갈라 본문에 빈 줄이 있어도 커밋 경계가 안 뭉개진다.
    messages = git(["log", "--format=%B%x00", r]).split("\0").map((m) => m.trim()).filter(Boolean);
  } catch {
    process.exit(0);
  }

  if (paths.length === 0) process.exit(0);

  const verdict = needsReview(paths);
  if (!verdict.required) process.exit(0);

  const trailer = findReviewTrailer(messages);
  if (trailer.kind === "reviewed") {
    console.log(`✅ 검수 기록 확인 — ${trailer.detail}`);
    process.exit(0);
  }
  if (trailer.kind === "skipped") {
    // 통과시키되 **눈에 띄게** 남긴다 — 조용한 통과는 없던 것과 같다.
    console.log(`⚠️  검수 생략(기록됨) — ${trailer.detail}`);
    process.exit(0);
  }

  console.error(blockMessage(verdict));
  process.exit(1);
}

main();
