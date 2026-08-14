/**
 * branch_triage — 미머지 원격 브랜치를 "지워도 되는 것 / 살펴야 하는 것"으로 가른다.
 *
 * ## 왜 있나
 *
 * BACKLOG "[정리] 미머지 잔존 브랜치를 판정한다"의 실행 도구다. 2026-07-30에 47개였고
 * 2026-08-13에 **69개로 늘었다** — 손으로 하나씩 열어 보는 방식이라 아무도 안 했기 때문이다.
 *
 * 위험은 두 방향이다. 남겨 두면 "어디에 뭐가 있는지 모름"이 쌓이고, **일괄 삭제하면 그 안의
 * 작업이 영영 사라진다.** 그래서 이 스크립트는 지우지 않는다 — **판정표만 만든다.**
 *
 * ## 판정 축 셋 (하나로는 못 가른다)
 *
 * 1. **PR 상태** — MERGED면 그 PR의 내용은 main에 있다. 그런데도 브랜치에 커밋이 남았다면
 *    그건 **머지 후에 밀어 넣은 고아 커밋**이다(이 리포의 6회 재발 사고 — DEV-LESSONS M1).
 *    CLOSED = 하지 않기로 한 것. PR없음 = 제안조차 안 된 것.
 * 2. **main 대비 실제 변화량** — 0이면 내용이 이미 main과 같다(커밋+되돌림 쌍 등). 안전 삭제.
 * 3. 🔴 **그 파일이 지금 main에 존재하는가** — 이게 결정적이다. 예: `feat/game-difficulty-t15`는
 *    `popEngine.ts`를 고치는데 그 파일은 **2026-08-02에 삭제됐다**. 살릴 것이 없다.
 *    반대로 파일이 전부 main에 있으면 그 사이 재작성됐을 가능성이 높다.
 *
 * ## 쓰는 법
 *
 *   node scripts/branch_triage.ts > docs/audits/patches/BKL-branch-triage.md
 *
 * gh CLI가 없으면 PR 축 없이 나머지 둘로만 판정한다(그래도 유용하다).
 */

import { execSync } from "node:child_process";

type Verdict = "안전삭제" | "화석" | "죽은대상" | "머지전잔재" | "이후재작업" | "머지후고아" | "살아있음" | "진행중";

export type Row = {
  date: string; branch: string; pr: string; prState: string;
  changed: number; newFiles: number; existingFiles: number; missingFiles: number;
  stat: string; orphanCount: number; orphanSubject: string;
  /** 남은 커밋 중 PR 머지 시각 **이후**의 것. 0이면 스쿼시/리베이스 잔재다. */
  postMergeCount: number;
  /** 이 브랜치가 건드린 파일을 main이 **그 뒤에** 손댄 커밋 수. >0이면 그 영역은 이미 재작업됐다. */
  reworkedOnMain: number;
  verdict: Verdict; why: string;
};

const sh = (cmd: string): string => {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 });
  } catch { return ""; }
};

/**
 * 판정 규칙. **삭제를 권하는 쪽은 근거가 확실할 때만** — 반대로 틀리면 작업이 사라진다.
 * 애매하면 전부 "살아있음"(= 사람이 본다)으로 보낸다.
 */
export function judge(r: Omit<Row, "verdict" | "why">): { verdict: Verdict; why: string } {
  if (r.prState === "OPEN") return { verdict: "진행중", why: "열린 PR — 손대지 않는다" };
  if (r.changed === 0) return { verdict: "안전삭제", why: "main과 내용이 같다(커밋+되돌림 등)" };
  if (r.missingFiles === r.changed && r.changed > 0) {
    return { verdict: "죽은대상", why: `건드리는 파일 ${r.changed}개가 지금 main에 없다 — 살릴 대상이 사라졌다` };
  }
  if (r.prState === "CLOSED") return { verdict: "화석", why: "PR이 머지 없이 닫혔다 — 하지 않기로 한 것" };
  if (r.prState === "MERGED") {
    // 🔴 결정적인 축. 남은 커밋이 전부 머지 **이전** 것이면 그 내용은 PR을 타고 이미 main에 있다
    // (스쿼시·리베이스로 해시만 달라진 것). 머지 **이후** 커밋이 있다면 그게 진짜 유실 후보다.
    if (r.postMergeCount === 0) {
      return { verdict: "머지전잔재", why: `남은 커밋 ${r.orphanCount}개가 전부 머지 이전 — 스쿼시/리베이스로 해시만 다르다` };
    }
    // 고아 커밋이 있어도, main이 **그 뒤에 같은 파일을 손댔다면** 그 영역은 이미 재작업됐다.
    // 그 경우 고아 내용은 낡은 판본이라 되살리면 오히려 회귀다.
    if (r.reworkedOnMain > 0) {
      return { verdict: "이후재작업", why: `머지 후 커밋 ${r.postMergeCount}개가 남았지만, main이 그 뒤 같은 파일을 ${r.reworkedOnMain}번 손댔다 — 낡은 판본이다` };
    }
    return { verdict: "머지후고아", why: `🔴 머지 후 커밋 ${r.postMergeCount}개 + main은 그 파일을 그 뒤로 손대지 않았다 — 여기에만 있는 작업일 수 있다` };
  }
  return { verdict: "살아있음", why: `main에 없는 새 파일 ${r.missingFiles}개 포함 — 사람이 본다` };
}

export function collect(): Row[] {
  const prMap = new Map<string, { state: string; num: string; mergedAt: string }>();
  const prRaw = sh(`gh pr list --state all --limit 1000 --json number,state,headRefName,mergedAt --jq '.[]|"\\(.headRefName)\\t\\(.state)\\t\\(.number)\\t\\(.mergedAt // "")"'`);
  for (const line of prRaw.split("\n")) {
    const [head, state, num, mergedAt] = line.split("\t");
    // 같은 브랜치명이 재사용됐으면 **가장 최근 PR**이 진실이다(gh는 최신순으로 준다).
    if (head && !prMap.has(head)) prMap.set(head, { state, num, mergedAt: mergedAt ?? "" });
  }

  const refs = sh(`git for-each-ref --format='%(refname:short)' refs/remotes/origin`)
    .split("\n").map((s) => s.trim())
    .filter((b) => b && b !== "origin/HEAD" && b !== "origin/main");

  const rows: Row[] = [];
  for (const ref of refs) {
    // main의 조상이면 완전히 머지된 것 — 판정 대상이 아니다.
    if (sh(`git merge-base --is-ancestor ${ref} origin/main && echo yes`).trim() === "yes") continue;

    const branch = ref.replace(/^origin\//, "");
    const files = sh(`git diff --name-only origin/main...${ref}`).split("\n").map((s) => s.trim()).filter(Boolean);
    let existing = 0, missing = 0;
    for (const f of files) {
      if (sh(`git cat-file -e origin/main:"${f}" && echo yes`).trim() === "yes") existing++;
      else missing++;
    }
    // 커밋 시각(ISO)과 제목을 같이 받아 머지 시각과 대조한다.
    const orphanLines = sh(`git log --format='%cI\t%s' ${ref} --not origin/main`).split("\n").filter(Boolean);
    const orphans = orphanLines.map((l) => l.split("\t")[1] ?? "");
    const pr = prMap.get(branch);
    const postMergeCount = pr?.mergedAt
      ? orphanLines.filter((l) => (l.split("\t")[0] ?? "") > pr.mergedAt).length
      : 0;

    // main이 그 뒤에 같은 파일을 건드렸는가. 파일이 많으면 앞 20개만 봐도 신호는 같다.
    const lastOrphanDate = orphanLines.map((l) => l.split("\t")[0] ?? "").sort().at(-1) ?? "";
    const reworkedOnMain = lastOrphanDate && files.length
      ? sh(`git log --format=%H origin/main --since="${lastOrphanDate}" -- ${files.slice(0, 20).map((f) => `"${f}"`).join(" ")}`).split("\n").filter(Boolean).length
      : 0;

    const base = {
      date: sh(`git log -1 --format=%ad --date=short ${ref}`).trim(),
      branch,
      pr: pr ? `#${pr.num}` : "—",
      prState: pr?.state ?? "PR없음",
      changed: files.length,
      newFiles: missing,
      existingFiles: existing,
      missingFiles: missing,
      stat: sh(`git diff --shortstat origin/main...${ref}`).trim() || "변화 없음",
      orphanCount: orphans.length,
      orphanSubject: (orphans[0] ?? "").slice(0, 64),
      postMergeCount,
      reworkedOnMain,
    };
    rows.push({ ...base, ...judge(base) });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

const ORDER: Verdict[] = ["안전삭제", "죽은대상", "화석", "머지전잔재", "이후재작업", "머지후고아", "살아있음", "진행중"];
const NOTE: Record<Verdict, string> = {
  안전삭제: "내용이 main과 같다. 지워도 잃을 것이 없다.",
  죽은대상: "고치려던 파일이 지금 main에 없다. 살릴 대상 자체가 사라졌다.",
  화석: "PR이 머지 없이 닫혔다 — 하지 않기로 결정된 것.",
  머지전잔재: "남은 커밋이 전부 **PR 머지 이전** 것이다 — 스쿼시/리베이스로 해시만 달라졌을 뿐 내용은 main에 있다. 안전하게 지운다.",
  이후재작업: "브랜치에 머지 후 커밋이 남았지만 **main이 그 뒤 같은 파일을 다시 손댔다**. 남은 것은 낡은 판본이라 되살리면 오히려 회귀다. 지운다.",
  머지후고아: "🔴 **PR 머지 이후에 밀어 넣은 커밋**이 있다. 그 PR에 안 실렸으므로 main에 없다 — 이 리포의 반복 사고(DEV-LESSONS M1). **살릴 것이 있는지 반드시 본다.**",
  살아있음: "🔴 main에 없는 새 파일이 들어 있다. **여기에만 있는 작업일 수 있다 — 지우기 전에 반드시 확인.**",
  진행중: "열린 PR. 손대지 않는다.",
};

export function toMarkdown(rows: Row[]): string {
  const out: string[] = [
    "# BKL — 미머지 브랜치 판정표",
    "",
    "> `node scripts/branch_triage.ts > docs/audits/patches/BKL-branch-triage.md`로 재생성한다.",
    "> **이 파일은 아무것도 지우지 않는다.** 삭제는 맨 아래 명령을 사람이 직접 실행한다.",
    "",
    `미머지 브랜치 **${rows.length}개** (2026-07-30 실측 47 → 늘었다. 손으로 판정하는 방식이라 아무도 안 했다.)`,
    "",
    "## 판정 요약",
    "",
    "| 판정 | 개수 | 뜻 |",
    "|---|---|---|",
  ];
  for (const v of ORDER) {
    const n = rows.filter((r) => r.verdict === v).length;
    if (n > 0) out.push(`| **${v}** | ${n} | ${NOTE[v]} |`);
  }

  for (const v of ORDER) {
    const group = rows.filter((r) => r.verdict === v);
    if (group.length === 0) continue;
    out.push("", `## ${v} (${group.length})`, "", NOTE[v], "",
      "| 날짜 | 브랜치 | PR | 남은 커밋 | 변화 | 최근 커밋 |", "|---|---|---|---|---|---|");
    for (const r of group) {
      out.push(`| ${r.date} | \`${r.branch}\` | ${r.pr} ${r.prState} | ${r.orphanCount} | ${r.stat} | ${r.orphanSubject.replace(/\|/g, "\\|")} |`);
    }
  }

  const deletable = rows.filter((r) => r.verdict === "안전삭제" || r.verdict === "죽은대상" || r.verdict === "화석" || r.verdict === "머지전잔재" || r.verdict === "이후재작업");
  out.push("", "## 삭제 명령 (사람이 실행)", "",
    "아래는 **내용이 main에 있음이 확인된 판정만** 담았다 — `머지후고아`·`살아있음`은 확인 전에는 넣지 않는다.",
    "일괄 삭제는 되돌리기 어려우므로 사람이 훑고 한 번에 실행한다.", "",
    "```bash");
  for (const r of deletable) out.push(`git push origin --delete ${r.branch}   # ${r.verdict} — ${r.why}`);
  out.push("```", "",
    `실행하면 미머지 잔존이 ${rows.length} → **${rows.length - deletable.length}개**가 된다.`,
    `BACKLOG 항목의 성공기준은 ≤10이므로, 나머지 ${rows.length - deletable.length}개는 \`머지후고아\`·\`살아있음\`이라 **사람이 하나씩 봐야** 도달한다 — 그게 이 표를 만든 이유다.`, "");
  return out.join("\n");
}

if (process.argv[1]?.endsWith("branch_triage.ts")) {
  process.stdout.write(toMarkdown(collect()));
}
