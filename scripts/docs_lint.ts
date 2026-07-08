// scripts/docs_lint.ts — 순수 체크 함수 (러너는 하단, import 시 미실행)
export function checkKernelSize(content: string, max = 300): string[] {
  const n = content.split("\n").length;
  return n > max ? [`CLAUDE.md ${n}줄 > 상한 ${max}줄`] : [];
}

// 상태(drift) 신호만 잡는다. 날짜 단독은 증거 인용이라 허용(절대룰/DoD가 사고 날짜 인용).
// 인용된 예시 토큰(백틱·따옴표 안)은 금지어를 "명명"하는 것이라 제외 — 유지 룰이 자기 금지어를 예시로 들 수 있게.
const STATUS_PATTERNS = [/미머지/, /진행 중/, /브랜치 (feat|fix|chore|refactor|docs)\//];
function stripQuoted(line: string): string {
  return line.replace(/`[^`]*`/g, "").replace(/"[^"]*"/g, "").replace(/'[^']*'/g, "");
}
export function checkKernelNoStatus(content: string): string[] {
  const out: string[] = [];
  content.split("\n").forEach((line, i) => {
    const bare = stripQuoted(line);
    for (const re of STATUS_PATTERNS) {
      if (re.test(bare)) out.push(`CLAUDE.md:${i + 1} 상태 문구 금지: ${line.trim().slice(0, 40)}`);
    }
  });
  return out;
}

export function checkBacklogMergedBranches(backlog: string, mergedBranches: string[]): string[] {
  const out: string[] = [];
  backlog.split("\n").forEach((line, i) => {
    if (!/미머지|머지 전/.test(line)) return;
    for (const b of mergedBranches) {
      // 브랜치명을 부분문자열이 아니라 온전한 토큰으로 매칭 — feat/companion이 feat/companion-full-authored에 오탐하지 않도록.
      const esc = b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const tokenRe = new RegExp("(^|[^\\w/-])" + esc + "($|[^\\w/-])");
      if (tokenRe.test(line)) {
        out.push(`BACKLOG:${i + 1} '${b}'는 main 머지됨인데 '미머지/머지 전'으로 표기`);
      }
    }
  });
  return out;
}

const LINK_RE = /\]\((\.[^)]+\.md)[^)]*\)/g;
export function checkRelativeLinks(
  docs: { path: string; content: string }[], existingPaths: Set<string>,
): string[] {
  const out: string[] = [];
  for (const d of docs) {
    const dir = d.path.split("/").slice(0, -1).join("/");
    let m: RegExpExecArray | null;
    LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(d.content))) {
      const rel = m[1].replace(/#.*$/, "");
      const resolved = normalize(dir + "/" + rel);
      if (!existingPaths.has(resolved)) out.push(`${d.path} → 깨진 링크 ${rel}`);
    }
  }
  return out;
}
function normalize(p: string): string {
  const parts: string[] = [];
  for (const seg of p.split("/")) {
    if (seg === "." || seg === "") continue;
    if (seg === "..") parts.pop();
    else parts.push(seg);
  }
  return parts.join("/");
}

export function parseFrontmatter(content: string): Record<string, string> | null {
  const m = content.match(/^---\n([\s\S]*?)\n---/);
  if (!m) return null;
  const fm: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  return fm;
}

export function checkAdrIntegrity(
  adrs: { file: string; fm: Record<string, string> }[], readme: string,
): string[] {
  const out: string[] = [];
  const byNum = new Map(adrs.map((a) => [a.fm.adr, a]));
  for (const a of adrs) {
    // supersede 양방향 — 정방향(supersedes→target.superseded-by)
    if (a.fm.supersedes) {
      const target = byNum.get(a.fm.supersedes);
      if (target && target.fm["superseded-by"] !== a.fm.adr) {
        out.push(`ADR-${a.fm.adr} supersedes ${a.fm.supersedes} 이나 ADR-${a.fm.supersedes}.superseded-by 불일치`);
      }
    }
    // 역방향(superseded-by→successor.supersedes)
    if (a.fm["superseded-by"]) {
      const succ = byNum.get(a.fm["superseded-by"]);
      if (succ && succ.fm.supersedes !== a.fm.adr) {
        out.push(`ADR-${a.fm.adr} superseded-by ${a.fm["superseded-by"]} 이나 ADR-${a.fm["superseded-by"]}.supersedes 불일치`);
      }
    }
    // 인덱스 등재
    if (!readme.includes(a.file) && !readme.includes(`ADR-${a.fm.adr.padStart(4, "0")}`)) {
      out.push(`ADR-${a.fm.adr} README 인덱스 미등재`);
    }
  }
  return out;
}

export function checkDeletedDocRefs(
  docs: { path: string; content: string }[], deletedNames: string[],
): string[] {
  const out: string[] = [];
  for (const d of docs) {
    for (const name of deletedNames) {
      if (d.content.includes(name)) out.push(`${d.path} → 폐지 문서 참조 ${name}`);
    }
  }
  return out;
}

// ── CLI 러너 ──────────────────────────────────────────
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

export function collectDocs(root: string): { path: string; content: string }[] {
  const out: { path: string; content: string }[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".md")) out.push({ path: p, content: readFileSync(p, "utf8") });
    }
  };
  walk(root);
  return out;
}

function mergedBranches(): string[] {
  try {
    return execSync("git branch --merged main", { encoding: "utf8" })
      .split("\n").map((l) => l.replace(/^[*+ ]+/, "").trim())
      // "main"은 자기 자신에 항상 머지됨으로 나열됨 — 브랜치 상태 클레임 대상이 아니므로 후보에서 제외.
      .filter((b) => b && b !== "main");
  } catch {
    return []; // git 정보 없으면 이 체크는 스킵(false negative 허용, false positive만 차단)
  }
}

// 펜스 코드블록(``` … ```)을 제거 — 그 안의 예시 링크 문법([x](./B.md) 같은)은 실제 링크가 아니다.
// 링크 검사 입력에만 적용(다른 체크는 원문 그대로).
export function stripCodeFences(content: string): string {
  return content.replace(/^```[\s\S]*?^```/gm, "");
}

// Phase 1 활성 체크 (ADR·폐지참조는 Phase 2에서 배열에 push)
export const ACTIVE_CHECKS_PHASE1 = ["kernelSize", "kernelStatus", "backlogMerged", "links"] as const;

export function runLint(): string[] {
  const violations: string[] = [];
  const kernel = existsSync("CLAUDE.md") ? readFileSync("CLAUDE.md", "utf8") : "";
  const docs = collectDocs("docs");
  const backlog = docs.find((d) => d.path.endsWith("BACKLOG.md"))?.content ?? "";
  const paths = new Set([...docs.map((d) => d.path), "CLAUDE.md", "README.md"]);

  // 링크 검사는 펜스 코드블록 제거본으로(예시 링크 문법 오탐 방지)
  const linkDocs = [...docs, { path: "CLAUDE.md", content: kernel }]
    .map((d) => ({ path: d.path, content: stripCodeFences(d.content) }));

  violations.push(...checkKernelSize(kernel));
  violations.push(...checkKernelNoStatus(kernel));
  violations.push(...checkBacklogMergedBranches(backlog, mergedBranches()));
  violations.push(...checkRelativeLinks(linkDocs, paths));
  return violations;
}

// import 시 미실행: 직접 실행일 때만 (Node 24 ESM)
if (import.meta.url === `file://${process.argv[1]}`) {
  const v = runLint();
  if (v.length) { console.error("docs-lint 위반:\n" + v.map((s) => "  - " + s).join("\n")); process.exit(1); }
  console.log("docs-lint OK");
}
