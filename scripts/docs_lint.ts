// scripts/docs_lint.ts — 순수 체크 함수 (러너는 하단, import 시 미실행)
export function checkKernelSize(content: string, max = 300): string[] {
  const n = content.split("\n").length;
  return n > max ? [`CLAUDE.md ${n}줄 > 상한 ${max}줄`] : [];
}

// 상태(drift) 신호만 잡는다. 날짜 단독은 증거 인용이라 허용(절대룰/DoD가 사고 날짜 인용).
// 인용된 예시 토큰(백틱·따옴표 안)은 금지어를 "명명"하는 것이라 제외 — 유지 룰이 자기 금지어를 예시로 들 수 있게.
// 주의: 이 패턴은 알려진 상태 문구만 잡는다(프록시). 새 표현("배포 대기" 등)은 놓칠 수 있고, 재비대의 실질 backstop은 ≤300줄 크기 상한(checkKernelSize)이다.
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

/**
 * 마크다운 링크 중 **로컬 .md 대상**을 전부 잡는다.
 *
 * 옛 패턴은 `\.`로 시작하는 것(`./x.md`·`../x.md`)만 봤다. 그래서 ADR들이 쓰는
 * 형제 링크(`0012-foo.md`)는 검사 그물 밖이었고, 실제로 **깨진 ADR 링크가 통과했다**
 * (2026-07-31 검수에서 사람이 발견 — 게이트가 못 잡았다). 스킴(http:)·절대경로(/)·
 * 앵커(#)만 제외하고 나머지 상대 링크를 전부 본다.
 */
const LINK_RE = /\]\(([^)\s#/][^)\s]*\.md)(?:#[^)]*)?\)/g;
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
      if (rel.includes("://")) continue; // 외부 URL
      // 문서 기준(형제·상대)과 리포 루트 기준 **둘 다** 시도하고, 둘 다 없을 때만 깨진 것으로 본다.
      // 루트 기준을 함께 보지 않으면 `docs/x.md` 스타일 링크가 전부 오탐이 된다.
      const asSibling = normalize(dir + "/" + rel);
      if (existingPaths.has(asSibling) || existingPaths.has(normalize(rel))) continue;
      out.push(`${d.path} → 깨진 링크 ${rel}`);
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

  // 🔴 번호 중복 — 실사고(2026-08-02): 두 브랜치가 각각 ADR-0030을 만들어 둘 다 머지됐는데
  // lint가 통과했다. 아래 `byNum` Map이 같은 키를 **조용히 덮어써서** 중복이 1건으로 접히고,
  // 인덱스 검사도 번호 문자열만 보므로 README에 "ADR-0030"이 한 번만 있어도 둘 다 통과한다.
  // 번호는 supersede 참조의 유일 식별자라, 중복이 남으면 그 체인이 어느 쪽을 가리키는지 모른다.
  const numSeen = new Map<string, string[]>();
  for (const a of adrs) {
    const files = numSeen.get(a.fm.adr) ?? [];
    files.push(a.file);
    numSeen.set(a.fm.adr, files);
  }
  for (const [num, files] of numSeen) {
    if (files.length > 1) {
      out.push(`ADR-${num} 번호 중복 — ${files.sort().join(" · ")} (번호는 유일해야 한다)`);
    }
  }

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

// 커널의 라우팅 포인터(백틱 `docs/x.md` 스팬 + 마크다운 링크)는 항상 로드되는 핵심 —
// Phase 2가 문서를 옮길 때 끊긴 포인터를 조용히 통과시키지 않도록 전수 검사. 커널은 repo 루트 기준.
export function checkKernelDocRefs(kernel: string, existingPaths: Set<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const RE = /docs\/[\w./-]+\.md/g;
  let m: RegExpExecArray | null;
  while ((m = RE.exec(kernel))) {
    const p = m[0];
    if (seen.has(p)) continue;
    seen.add(p);
    if (!existingPaths.has(p)) out.push(`CLAUDE.md → 라우팅/링크 대상 없음 ${p}`);
  }
  return out;
}

// 권위 문서 = 최상위 docs/*.md + docs/decisions/*.md (+ CLAUDE.md·README.md은 러너에서 별도 추가).
// docs/superpowers/**는 ephemeral/이력이라 링크·폐지참조 검사 대상에서 제외(그 안의 참조는 "그때의 기록").
export function isAuthoritativeDoc(path: string): boolean {
  return !path.startsWith("docs/superpowers/");
}

// 권위 문서 산문/백틱 안의 docs/….md 경로참조 실존 검사(루트 기준). 마크다운 링크(./ ../)는 checkRelativeLinks 담당.
// checkKernelDocRefs를 모든 권위 문서로 일반화 — 아카이브/이동 후 새 경로참조가 조용히 깨지지 않게. 펜스 코드블록 예시는 제외.
export function checkDocPathRefs(
  docs: { path: string; content: string }[], existingPaths: Set<string>,
): string[] {
  const out: string[] = [];
  for (const d of docs) {
    const seen = new Set<string>();
    const RE = /docs\/[\w./-]+\.md/g;
    const body = stripCodeFences(d.content);
    let m: RegExpExecArray | null;
    while ((m = RE.exec(body))) {
      const p = m[0];
      if (seen.has(p)) continue;
      seen.add(p);
      if (!existingPaths.has(p)) out.push(`${d.path} → 경로참조 대상 없음 ${p}`);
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

export function collectAdrs(dir: string): { file: string; fm: Record<string, string> }[] {
  return readdirSync(dir)
    .filter((f) => /^\d{4}-.*\.md$/.test(f))
    .map((f) => ({ file: f, fm: parseFrontmatter(readFileSync(`${dir}/${f}`, "utf8")) ?? {} }));
}

/**
 * 리포에 **없는** 로컬 산출물 — 린터가 이걸 보면 안 된다.
 *
 * 문서 편집 훅이 원본 옆에 `docs/_versions/BACKLOG_20260813-223342.md` 같은 백업을 남긴다.
 * 한 단계 깊은 자리에 **옮겨 담은 사본**이라 원본의 형제 링크(`[BACKLOG.md](BACKLOG.md)`)가
 * 전부 깨진 링크로 잡힌다. gitignore돼 있어 **CI는 통과하는데 로컬만 실패**했고, 문서를
 * 한 줄만 고쳐도 pre-commit이 **자기 백업 때문에** 막혔다(2026-08-13 실사고 — 두 세션이
 * 각자 밟았다). 그 모양이 "내 변경이 링크를 깨뜨렸다"로 읽혀 오진하기 딱 좋다.
 * 백업의 링크는 그때의 기록이지 지금 고칠 대상이 아니다 — 린터의 대상은 리포지토리지
 * 작업 폴더가 아니다.
 */
const LOCAL_ONLY_DIRS = new Set(["_versions", "node_modules", ".git"]);

export function collectDocs(root: string): { path: string; content: string }[] {
  const out: { path: string; content: string }[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${e.name}`;
      if (e.isDirectory()) {
        if (LOCAL_ONLY_DIRS.has(e.name)) continue;
        walk(p);
      } else if (e.name.endsWith(".md")) out.push({ path: p, content: readFileSync(p, "utf8") });
    }
  };
  walk(root);
  return out;
}

function resolveMainRef(): string | null {
  for (const ref of ["main", "origin/main"]) {
    try {
      execSync(`git rev-parse --verify --quiet ${ref}`, { stdio: ["ignore", "pipe", "ignore"] });
      return ref;
    } catch { /* try next */ }
  }
  return null;
}

// 브랜치-머지 체크는 로컬 피처 브랜치가 존재하는 환경(로컬/pre-commit)에서 실효 —
// CI PR(detached HEAD)엔 로컬 피처 브랜치가 없어 사실상 no-op. 그래서 pre-commit에서도 돌린다(.husky/pre-commit).
function mergedBranches(): string[] {
  const ref = resolveMainRef();
  if (!ref) return [];
  try {
    return execSync(`git branch --merged ${ref}`, { encoding: "utf8" })
      .split("\n").map((l) => l.replace(/^[*+ ]+/, "").trim())
      .filter((b) => b && b !== "main");
  } catch {
    return [];
  }
}

// 펜스 코드블록(``` … ```)을 제거 — 그 안의 예시 링크 문법([x](./B.md) 같은)은 실제 링크가 아니다.
// 링크 검사 입력에만 적용(다른 체크는 원문 그대로).
export function stripCodeFences(content: string): string {
  return content.replace(/^```[\s\S]*?^```/gm, "");
}

/**
 * **감사 예산.** BACKLOG에는 층별 상한(NOW 5·NEXT 15·LATER 30)이 있는데 **감사 생산에는
 * 상한이 없었다.** 그래서 압력이 전부 한쪽으로 흘렀다 — 2026-07-27~08-03 8일 동안 감사
 * 리포트가 20건 생산됐고(총 24건), 그 산출물이 BACKLOG를 66항목까지 밀어 LATER가
 * 30/30 포화에 이르렀다. 제품은 그 사이 런칭하지 않았다.
 *
 * 감사는 "해야 할 일"을 **늘리기만** 하고 줄이지 않는다. 그래서 편집장이 2026-08-03에
 * **런칭 전 신규 감사 0(동결)**을 승인했다. 이 체크는 그 결정을 산문이 아니라
 * **CI 차단**으로 만든다 — `checkKernelSize`가 커널 비대를 막는 것과 같은 모양이다.
 *
 * **계약이지 프록시가 아니다**(커널 §객관성 분류): 목표가 "감사 총량을 늘리지 않는다"이고
 * 세는 값이 곧 그 총량이라 Goodhart 여지가 없다. 품질을 세지 않으므로 우회 유인도 없다.
 *
 * ⚠️ **막는 게 목적이지 영원히 금지하는 게 아니다.** 런칭 후 새 감사가 필요하면
 * `max`를 올리는 커밋을 명시적으로 남긴다 — 그 한 줄이 "지금 감사를 하나 더 늘린다"는
 * 의식적 결정의 기록이 된다. 몰래 늘어나는 것만 막는다.
 */
export function checkAuditBudget(auditFiles: string[], max = AUDIT_BUDGET): string[] {
  const n = auditFiles.length;
  return n > max
    ? [`docs/audits 리포트 ${n}건 > 예산 ${max}건 — 런칭 전 감사 동결(편집장 2026-08-03). 새 감사가 필요하면 checkAuditBudget의 max를 올리는 커밋을 남긴다`]
    : [];
}

/**
 * 2026-08-03 동결 시점의 실제 개수 24. 올리려면 의식적 커밋이 필요하다(위 주석).
 *
 * 24 → 25 (2026-08-06): **편집장 지시로 부록 전 경로 감사 1건**
 * (`docs/audits/2026-08-06-appendix-flow.md`). 동결을 푸는 게 아니라 **한 건만** 늘린다 —
 * 그 감사가 P0 셋을 찾았고(두 번째 책 부록 잠김 · 낱말↔책 분기 불일치 · 계측 0),
 * 그중 둘은 같은 브랜치에서 고쳤다. 다음 감사는 다시 이 줄을 올려야 한다.
 *
 * 25 → 26 (2026-08-07): **편집장 지시로 관측(observability) 감사 1건**
 * (`docs/audits/2026-08-07-observability.md`) — 런칭 전 감사 4종 제안 중 편집장이 직접
 * 선택("4번"). P0 다섯을 찾았고(결제 승인 실패 무음 · 외부 감시 0 · 프런트 크래시 수집 0 ·
 * 상관 ID 0 · 인시던트 절차 0), 그중 둘+P1 하나를 같은 브랜치에서 고쳤다.
 *
 * 26 → 27 (2026-08-07): **편집장 지시로 부모 신뢰(parent-trust) 감사 1건**
 * (`docs/audits/2026-08-07-parent-trust.md`) — 런칭 전 감사 3종을 순서까지 직접 지정
 * ("3번 → 2번 → 1번")한 그 첫 건. P0 다섯(신고 경로 0 · 안전 필터 비가시 · 아동용 방침 부재 ·
 * 근거 없는 교육 주장 · 신뢰 신호 위치), 그중 둘을 같은 브랜치에서 고쳤다.
 *
 * 27 → 28 (2026-08-07): **편집장 지시로 아동용 처리방침 법률 검토 1건**
 * (`docs/audits/2026-08-07-child-privacy-legal-review.md`). 감사가 아니라 **초안 1건에 대한
 * 검토**라 성격이 다르지만 `docs/audits/` 아래에 사는 이상 같은 게이트를 탄다.
 * 결과가 컸다 — 초안이 배포 불가 판정을 받았고, 부수적으로 parent-trust 감사의 강점 1건
 * ("자유 텍스트 입력이 없다")을 반증해 **라이브 랜딩 문구 정정까지 낳았다**.
 *
 * 28 → 29 (2026-08-07): **편집장 지시 런칭 전 감사 3종의 마지막 전 단계 — production 2회차**
 * (`docs/audits/2026-08-07-production-2.md`). 1회차(08-01) 이후 교체된 표면만 봤다
 * (부록 신설 · 15장 전환 · 비동기 미리보기). **P0 0건** — 새 표면에 복구 경로가 이미
 * 깔려 있었다. 남은 것은 15장 전환의 죽은 상수 1건(P1).
 *
 * 29 → 30 (2026-08-08): **편집장 지시 런칭 전 감사 3종의 마지막 — child-safety**
 * (`docs/audits/2026-08-08-child-safety.md`). 31개 감사 중 유일하게 한 번도 안 돌린 것이었다.
 * P0 8건 — moderation 6계층 중 3개 부재 · 안전 차단을 최대 24회 재시도 · 차단 사실이
 * 아무 데도 도달 안 함 · BACKLOG의 "안전 judge 실행만 남음"이 사실이 아님(채점 기준 부재).
 *
 * 30 → 31 (2026-08-13): **편집장 지시로 모바일 여정(mobile-flow) 감사 1건 — 커맨드 자체가 신설**
 * (`docs/audits/2026-08-13-mobile-flow.md`). 기존 31개 커맨드 중 모바일을 정면으로 다루는 것이
 * 0개였다는 실측이 근거다(`grep -c "모바일\|mobile\|iOS" .claude/commands/audit/*.md` → 최대 4,
 * `experience.md`는 0). 즉 **감사 지도에 구멍이 있었다** — 예산을 쓰는 게 아니라 지도를 메운다.
 * 실측 조건은 기기 3종(375/393/360) × 전 여정 + CPU 4x·Slow 4G 재측정.
 *
 * 31 → 32 (2026-08-13): **편집장 지시 백로그 3회차 전수 판정** (`docs/audits/2026-08-13-backlog.md`).
 * 감사 동결의 취지는 "새 일을 만드는 감사를 멈춘다"인데 이건 **일을 줄이는 감사**다 — 실제로
 * 열린 항목 82 → 76(좀비 11건 닫음), 사람 대기줄 34 → 13(묶음 + AI 회수 10)로 끝났다.
 * 근거: 8/13 하루에 PR 21건이 머지되는 동안 BACKLOG가 못 따라가 이미 라이브인 항목이 13%였다.
 *
 * 32 → 33 (2026-09-03): **편집장 질의로 ai-cost 1회차** (`docs/audits/2026-09-03-ai-cost.md`).
 * 33개 커맨드 중 **한 번도 안 돌린 것이 ai-cost 하나 남아 있었다**(child-safety가 그랬듯이).
 * 동결 취지("새 일을 만드는 감사를 멈춘다")에 걸리지 않는 이유 = 질의 자체가 **비용을 줄이는
 * 결정**을 위한 것이었고, 결과도 새 일이 아니라 **틀린 근거 하나를 걷어낸 것**이다 —
 * `docs/BACKLOG.md:66`이 책 낭독 전역 캐시의 근거로 적어 둔 "본문에 이름 슬롯 없음"이
 * 반증됐다(주인공 이름 593건 · 480쪽 중 447쪽). 대신 «줄 단위» 경로를 숫자와 함께 냈다.
 */
export const AUDIT_BUDGET = 33;

// Phase 1 활성 체크 (ADR·폐지참조는 Phase 2에서 배열에 push)
export const ACTIVE_CHECKS_PHASE1 = ["kernelSize", "kernelStatus", "backlogMerged", "links"] as const;

export function runLint(): string[] {
  const violations: string[] = [];
  const kernel = existsSync("CLAUDE.md") ? readFileSync("CLAUDE.md", "utf8") : "";
  const docs = collectDocs("docs");
  const backlog = docs.find((d) => d.path.endsWith("BACKLOG.md"))?.content ?? "";
  const paths = new Set([...docs.map((d) => d.path), "CLAUDE.md", "README.md"]);

  const authoritative = docs.filter((d) => isAuthoritativeDoc(d.path));
  // 링크 검사: 권위 문서(+커널)만 source, 대상 해석은 전체 paths. 펜스 코드블록 제거.
  const linkDocs = [...authoritative, { path: "CLAUDE.md", content: kernel }]
    .map((d) => ({ path: d.path, content: stripCodeFences(d.content) }));

  violations.push(...checkKernelSize(kernel));
  violations.push(...checkKernelNoStatus(kernel));
  violations.push(...checkBacklogMergedBranches(backlog, mergedBranches()));
  violations.push(...checkRelativeLinks(linkDocs, paths));
  violations.push(...checkDocPathRefs(
    [...authoritative, { path: "CLAUDE.md", content: kernel }], paths)); // 권위문서+커널 전수 — 펜스 코드블록 예시 경로 오탐 방지

  const DELETED_DOCS = ["UI-CONSISTENCY-AUDIT.md"];
  violations.push(...checkDeletedDocRefs(
    [...authoritative, { path: "CLAUDE.md", content: kernel }], DELETED_DOCS));

  const adrs = collectAdrs("docs/decisions");
  const readme = readFileSync("docs/decisions/README.md", "utf8");
  violations.push(...checkAdrIntegrity(adrs, readme));

  // 감사 예산 — `docs/audits/*.md` 최상위만 센다(patches/ 하위는 감사가 아니라 적용 스크립트).
  violations.push(...checkAuditBudget(
    docs.filter((d) => /^docs\/audits\/[^/]+\.md$/.test(d.path)).map((d) => d.path)));

  return violations;
}

// import 시 미실행: 직접 실행일 때만 (Node 24 ESM)
if (import.meta.url === `file://${process.argv[1]}`) {
  const v = runLint();
  if (v.length) { console.error("docs-lint 위반:\n" + v.map((s) => "  - " + s).join("\n")); process.exit(1); }
  console.log("docs-lint OK");
}
