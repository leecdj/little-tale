/**
 * backlog_verify — BACKLOG의 `[확인법]`을 자동으로 돌려 **좀비**를 잡는다.
 *
 * ## 왜 있나 (2026-08-13 백로그 3회차 감사, `docs/audits/2026-08-13-backlog.md` §J1)
 *
 * 그 감사에서 좀비 11건(이미 라이브인데 열려 있던 항목)을 찾았는데, **그중 7건이 자기
 * `[확인법]`으로 잡혔다.** 확인법 규칙은 1회차 감사(2026-07-30)부터 있었다 — 없던 것은
 * 규칙이 아니라 **실행**이었다. 사람이 82개 항목의 grep을 손으로 돌릴 리 없다.
 *
 * 그래서 이 스크립트가 대신 돌린다. `npm run verify` 끝에 붙어 **머지할 때마다** 보인다.
 *
 * ## 판정 방향이 거꾸로다 — 통과가 나쁜 신호다
 *
 * 백로그 항목의 `[확인법]`은 "이 일이 끝났는지 보는 법"이다. 그러니 **통과 = 그 항목은
 * 이미 끝났는데 아직 열려 있다 = 좀비**다. 실패가 정상이다. 이 뒤집힌 방향을 놓치면
 * 출력을 정반대로 읽는다.
 *
 * ## 차단하지 않는다 (의도)
 *
 * 오탐이 구조적으로 존재한다 — 확인법이 항목의 **일부만** 재는 경우(묶음 항목), 확인법이
 * 대상을 잘못 가리키는 경우. 차단 게이트로 만들면 오탐 하나가 머지를 막고, 그러면 다음
 * 사람이 이 검사를 통째로 꺼 버린다. **보고만 하고 판정은 사람이 한다.**
 *
 * ## 안전 (읽기 전용 강제)
 *
 * BACKLOG는 사람이 자유롭게 쓰는 문서다. 거기 적힌 문자열을 셸에 그대로 넘기는 것이므로
 * 화이트리스트가 이 파일의 핵심이다 — 읽기 전용 바이너리만, 파이프 각 구간마다 재검사,
 * 셸 메타문자 전면 금지. 새 바이너리를 추가할 때는 **부작용이 0인지** 먼저 따진다.
 */

// 읽기 전용으로 확정된 것만. 부작용이 있는 바이너리는 절대 넣지 않는다.
const ALLOWED_BINS = new Set(["grep", "rg", "wc", "ls", "find", "sort", "uniq", "head", "tail", "cut"]);
// git은 서브커맨드까지 봐야 안전하다 — `git push`·`git reset`이 섞이면 안 된다.
const ALLOWED_GIT_SUBS = new Set(["branch", "log", "rev-parse", "ls-files", "diff", "cherry", "for-each-ref", "status"]);
export type Expectation = { op: "==" | ">=" | "<=" | ">" | "<"; n: number };

/**
 * 인용을 존중해 파이프 구간으로 자른다. 위험 문자도 여기서 같이 판정한다.
 *
 * 🔴 **순진하게 `cmd.split("|")`을 쓰면 안 된다** — 실제 BACKLOG에 `grep -cE "audio|play|낭독"`이
 * 있다. 정규식 안의 `|`를 파이프로 읽으면 `play`가 바이너리로 보여 멀쩡한 확인법이 통째로
 * 버려진다(테스트가 이걸 잡았다).
 *
 * 인용 구간별 위험도가 다르다:
 * - 홑따옴표 안 = 셸이 전부 문자 그대로 본다 → 무해
 * - **겹따옴표 안 = `$(...)`·백틱 치환이 살아 있다** → 그 둘은 여기서도 막는다
 * - 밖 = 메타문자 전면 금지
 *
 * 닫히지 않은 따옴표는 거절한다 — 셸이 어떻게 읽을지 우리가 모르는 상태다.
 */
function splitSafely(cmd: string): string[] | null {
  const segments: string[] = [];
  let cur = "";
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    // 백슬래시 이스케이프. 홑따옴표 안에서만 셸이 이걸 문자 그대로 본다.
    // ⚠️ 이게 없으면 절대룰 #2의 실제 명령 `grep -rEn "['\"]gpt-" …`이 "안 닫힌 따옴표"로 오판된다.
    if (c === "\\" && quote !== "'") { cur += c + (cmd[i + 1] ?? ""); i++; continue; }
    if (quote) {
      if (quote === '"' && (c === "`" || c === "$")) return null; // 겹따옴표 안에서도 치환은 산다
      if (c === quote) quote = null;
      cur += c;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; cur += c; continue; }
    if (c === "|") {
      if (cmd[i + 1] === "|") return null; // ||는 명령 연결이다
      segments.push(cur); cur = ""; continue;
    }
    if (";&><`$(){}".includes(c)) return null;
    cur += c;
  }
  if (quote) return null; // 안 닫힌 따옴표
  segments.push(cur);
  return segments.map((s) => s.trim()).filter(Boolean);
}

/**
 * 명령이 읽기 전용 화이트리스트를 통과하는가.
 * 파이프로 이어진 각 구간을 **따로** 검사한다 — 앞이 안전해도 뒤가 위험하면 전체가 위험하다.
 */
export function isSafeCommand(cmd: string): boolean {
  const segments = splitSafely(cmd);
  if (!segments || segments.length === 0) return false;
  return segments.every((seg) => {
    // 인용 안의 공백은 토큰을 가르지 않지만, 바이너리 이름은 항상 맨 앞의 인용 밖 토큰이다.
    const tokens = seg.split(/\s+/);
    const bin = tokens[0];
    if (bin === "git") return ALLOWED_GIT_SUBS.has(tokens[1] ?? "");
    return ALLOWED_BINS.has(bin);
  });
}

/**
 * 명령 뒤에 붙은 기대값을 읽는다. `→ 0건` · `가 0` · `≥1` · `≤10` · `0건` 등.
 * 앞에서부터 30자만 본다 — 그 뒤는 다음 문장이라 남의 숫자를 주워 온다.
 */
export function parseExpectation(trailing: string): Expectation | null {
  const window = trailing.slice(0, 30);
  const m = window.match(/(≥|≤|>=|<=|>|<)?\s*(\d+)\s*건?/);
  if (!m) return null;
  const n = Number(m[2]);
  switch (m[1]) {
    case "≥": case ">=": return { op: ">=", n };
    case "≤": case "<=": return { op: "<=", n };
    case ">": return { op: ">", n };
    case "<": return { op: "<", n };
    default: return { op: "==", n };
  }
}

/**
 * 명령 출력에서 숫자를 뽑는다. 형태가 셋이다:
 *
 * 1. 숫자 한 줄 (`grep -c file` · `wc -l`) → 그 값
 * 2. 🔴 `경로:개수` 여러 줄 (`grep -rc pattern dir/`) → **개수의 합**.
 *    grep -rc는 매치가 0인 파일도 `경로:0`으로 전부 찍는다. 줄 수를 세면 **파일 수**가 나와,
 *    실제로는 0건인데 547건으로 읽힌다(첫 실행에서 실제로 낸 오탐이다).
 * 3. 그 외 매치 목록 (`grep -rn` · `rg`) → 줄 수
 */
export function outputToNumber(stdout: string): number {
  const lines = stdout.split("\n").filter((l) => l.trim() !== "");
  if (lines.length === 0) return 0;
  if (lines.length === 1 && /^\d+$/.test(lines[0].trim())) return Number(lines[0].trim());
  if (lines.every((l) => /:\d+$/.test(l.trim()))) {
    return lines.reduce((sum, l) => sum + Number(l.trim().match(/:(\d+)$/)![1]), 0);
  }
  return lines.length;
}

export function satisfies(actual: number, e: Expectation): boolean {
  switch (e.op) {
    case "==": return actual === e.n;
    case ">=": return actual >= e.n;
    case "<=": return actual <= e.n;
    case ">": return actual > e.n;
    case "<": return actual < e.n;
  }
}

export type Probe = { title: string; cmd: string; expect: Expectation };

/**
 * BACKLOG 본문에서 (항목 제목, 명령, 기대값)을 뽑는다.
 *
 * 대상은 `- [ ]`로 시작하는 최상위 항목 줄 하나다. 그 줄 안의 `` `[확인법]` `` 뒤에서
 * 백틱으로 감싼 명령을 찾고, 그 **직후** 텍스트에서 기대값을 읽는다.
 * 명령이 없거나(사람이 눈으로 보는 확인법) 기대값이 없으면 건너뛴다 — 판정 불가지 실패가 아니다.
 */
export function extractProbes(markdown: string): Probe[] {
  const out: Probe[] = [];
  for (const line of markdown.split("\n")) {
    if (!line.trimStart().startsWith("- [ ]")) continue;
    const idx = line.indexOf("`[확인법]`");
    if (idx < 0) continue;

    const title = (line.match(/\*\*(.+?)\*\*/)?.[1] ?? line.slice(0, 60)).trim();
    const tail = line.slice(idx + "`[확인법]`".length);

    const re = /`([^`]+)`/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(tail)) !== null) {
      const cmd = m[1].trim();
      if (!isSafeCommand(cmd)) continue;
      const expect = parseExpectation(tail.slice(m.index + m[0].length));
      if (!expect) continue;
      out.push({ title, cmd, expect });
    }
  }
  return out;
}

export type Verdict = { probe: Probe; actual: number | null; passing: boolean; error?: string };

export function runProbes(probes: Probe[], exec: (cmd: string) => string): Verdict[] {
  return probes.map((probe) => {
    try {
      const actual = outputToNumber(exec(probe.cmd));
      return { probe, actual, passing: satisfies(actual, probe.expect) };
    } catch (e) {
      return { probe, actual: null, passing: false, error: e instanceof Error ? e.message : String(e) };
    }
  });
}

export function formatReport(verdicts: Verdict[], totalItems: number): string {
  const zombies = verdicts.filter((v) => v.passing);
  const open = verdicts.filter((v) => !v.passing && !v.error);
  const failed = verdicts.filter((v) => v.error);
  const opSign = { "==": "=", ">=": "≥", "<=": "≤", ">": ">", "<": "<" } as const;

  const lines = [
    "",
    `📋 backlog-verify — 항목 ${totalItems}개 중 ${verdicts.length}개의 확인법을 실행했다`,
    "",
  ];

  if (zombies.length > 0) {
    lines.push(`🔴 이미 통과하는 항목 ${zombies.length}건 — 끝났는데 열려 있을 수 있다(좀비 후보)`);
    for (const v of zombies) {
      lines.push(`   · ${v.probe.title}`);
      lines.push(`     ${v.probe.cmd}  →  ${v.actual} (기대 ${opSign[v.probe.expect.op]}${v.probe.expect.n})`);
    }
    lines.push("");
    lines.push("   확인 후 정말 끝났으면 BACKLOG에서 지우고 docs/history/sprint-log/에 조각 1개.");
    lines.push("   확인법이 항목의 일부만 재고 있으면 확인법 쪽을 고친다.");
  } else {
    lines.push("✅ 좀비 후보 0건 — 실행된 확인법이 전부 아직 미완이다(정상)");
  }

  lines.push("");
  lines.push(`   (아직 남음 ${open.length} · 실행 실패 ${failed.length} · 판정 불가 ${totalItems - verdicts.length})`);
  if (failed.length > 0) for (const v of failed) lines.push(`   ⚠️ 실행 실패: ${v.probe.cmd}`);
  lines.push("");
  return lines.join("\n");
}

// ── 러너 ──────────────────────────────────────────────────────────────────
// import.meta.main이 없는 런타임이 있어 argv로 판정한다(docs_lint.ts와 같은 방식).
if (process.argv[1]?.endsWith("backlog_verify.ts")) {
  const { readFileSync } = await import("node:fs");
  const { execSync } = await import("node:child_process");

  const md = readFileSync("docs/BACKLOG.md", "utf8");
  const totalItems = md.split("\n").filter((l) => l.trimStart().startsWith("- [ ]")).length;
  const probes = extractProbes(md);

  const verdicts = runProbes(probes, (cmd) => {
    try {
      return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 15_000 });
    } catch (e) {
      // grep·rg는 **0건일 때 exit 1**이다. 그건 오류가 아니라 답이 0이라는 뜻이다.
      const err = e as { status?: number; stdout?: string };
      if (err.status === 1 && typeof err.stdout === "string") return err.stdout;
      throw e;
    }
  });

  process.stdout.write(formatReport(verdicts, totalItems));
  // 차단하지 않는다 — 위 주석 "차단하지 않는다(의도)" 참조.
  process.exit(0);
}
