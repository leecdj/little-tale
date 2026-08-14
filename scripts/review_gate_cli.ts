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
import { needsReview, findReviewTrailer, blockMessage } from "./review_gate.ts";

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

/** 이 push에 담길 커밋 범위 — origin/main과의 공통 조상부터. */
function range(): string | null {
  try {
    const base = git(["merge-base", "HEAD", "origin/main"]);
    return base ? `${base}..HEAD` : null;
  } catch {
    return null; // origin/main을 모른다 = 판단 불가 → 통과
  }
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
