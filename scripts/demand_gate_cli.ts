/**
 * demand_gate_cli.ts — `demand_gate.ts`의 순수 판정에 **git 사실 + 원장**을 물려주는 얇은 래퍼.
 *
 * 구조는 `review_gate_cli.ts`와 같다(같은 훅에서 같은 범위를 봐야 하므로 한 벌로 맞춘다).
 * 종료 코드: 0 = 통과, 1 = 차단(훅이 push를 멈춘다).
 *
 * ⚠️ **git이 답을 못 주면 통과시킨다(fail-open).** 새 브랜치·얕은 클론·업스트림 부재에서
 *    push를 못 하게 막으면 사람이 `--no-verify`를 습관화하고, 그 순간 게이트가 죽는다.
 *
 * 🔴 **원장을 못 읽으면 막는다(fail-closed).** 위 fail-open과 방향이 반대인 이유:
 *    `docs/DEMAND-TESTS.md`는 리포에 커밋된 파일이라 "없다"는 것은 환경 문제가 아니라
 *    **원장이 지워졌다**는 뜻이고, 그건 이 게이트가 막아야 하는 바로 그 상태다.
 *    그리고 이 분기는 기능 폴더를 건드린 push에서만 도달한다 — 평상시 작업은 안 막힌다.
 *
 * ⚠️ **stdin은 한 번만 읽힌다.** pre-push 훅은 stdin을 한 벌만 받으므로, 훅에서 그 내용을
 *    변수에 담아 두 게이트에 각각 파이프로 넘긴다(`.husky/pre-push` 참조). 안 그러면
 *    두 번째 게이트는 빈 stdin을 받아 HEAD 폴백으로 **다른 범위**를 검사한다.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  needsDemandProof,
  parseLedger,
  findDemandTrailer,
  unprovenHypos,
  blockMessage,
} from "./demand_gate.ts";

const LEDGER_PATH = "docs/DEMAND-TESTS.md";

function git(args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

const ZERO = "0000000000000000000000000000000000000000";

/** 이 push에 실제로 담기는 커밋 범위 — `review_gate_cli`와 같은 규칙. */
function rangeFromStdin(): string | null {
  let raw = "";
  try {
    raw = readFileSync(0, "utf8");
  } catch {
    return null;
  }
  for (const line of raw.split("\n")) {
    const [, localSha, , remoteSha] = line.trim().split(/\s+/);
    if (!localSha || localSha === ZERO) continue; // 브랜치 삭제 push
    if (remoteSha && remoteSha !== ZERO) return `${remoteSha}..${localSha}`;
    try {
      const base = git(["merge-base", localSha, "origin/main"]);
      if (base) return `${base}..${localSha}`;
    } catch { /* 아래 폴백 */ }
    return null;
  }
  return null;
}

function rangeFromHead(): string | null {
  try {
    const base = git(["merge-base", "HEAD", "origin/main"]);
    return base ? `${base}..HEAD` : null;
  } catch {
    return null;
  }
}

/** `--range <a..b>` — CI가 PR의 base..head를 직접 준다. */
function rangeFromArg(): string | null {
  const i = process.argv.indexOf("--range");
  const v = i >= 0 ? process.argv[i + 1] : undefined;
  return v && v.includes("..") ? v : null;
}

function range(): string | null {
  return rangeFromArg() ?? rangeFromStdin() ?? rangeFromHead();
}

/** 원장은 **작업본**에서 읽는다 — 지금 push에 담긴 판정이 곧 근거여야 한다. */
function readLedger(): string | null {
  try {
    const root = git(["rev-parse", "--show-toplevel"]);
    return readFileSync(join(root || ".", LEDGER_PATH), "utf8");
  } catch {
    return null;
  }
}

function main(): void {
  const r = range();
  if (!r) process.exit(0);

  let paths: string[] = [];
  let messages: string[] = [];
  try {
    paths = git(["diff", "--name-only", r]).split("\n").filter(Boolean);
    messages = git(["log", "--format=%B%x00", r]).split("\0").map((m) => m.trim()).filter(Boolean);
  } catch {
    process.exit(0);
  }

  if (paths.length === 0) process.exit(0);

  const verdict = needsDemandProof(paths);
  if (!verdict.required) process.exit(0);

  const trailer = findDemandTrailer(messages);
  if (trailer.kind === "skipped") {
    // 통과시키되 **눈에 띄게** 남긴다 — 조용한 통과는 없던 것과 같다.
    console.log(`⚠️  수요 게이트 생략(기록됨) — ${trailer.detail}`);
    process.exit(0);
  }

  const md = readLedger();
  if (md === null) {
    console.error(
      [
        `⛔ push를 멈춘다 — 수요 원장(${LEDGER_PATH})을 읽을 수 없다.`,
        "",
        "  이 게이트는 그 파일의 「판정: PASS」를 근거로만 통과시킨다.",
        "  파일이 지워졌거나 이름이 바뀌었다면 되돌리고, 의도한 폐지라면",
        "  scripts/demand_gate.ts 의 DEMAND_RULES 도 같이 비워야 한다.",
      ].join("\n"),
    );
    process.exit(1);
  }

  const unproven = unprovenHypos(verdict, parseLedger(md));
  if (unproven.length === 0) {
    console.log(`✅ 수요 확인 — ${verdict.hits.map((h) => h.hypo).join(", ")} PASS (${LEDGER_PATH})`);
    process.exit(0);
  }

  console.error(blockMessage(verdict, unproven));
  process.exit(1);
}

main();
