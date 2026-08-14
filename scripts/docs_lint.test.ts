// scripts/docs_lint.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkKernelSize, checkKernelNoStatus, checkBacklogMergedBranches,
  checkRelativeLinks, checkAdrIntegrity, checkDeletedDocRefs, parseFrontmatter,
  checkKernelDocRefs, checkDocPathRefs, isAuthoritativeDoc, runLint,
  checkAuditBudget, AUDIT_BUDGET,
} from "./docs_lint.ts";
import { collectDocs, ACTIVE_CHECKS_PHASE1, stripCodeFences, collectAdrs } from "./docs_lint.ts";

test("checkAuditBudget: 예산 초과 위반 — 런칭 전 감사 동결을 CI가 막는다", () => {
  const files = (n: number) => Array.from({ length: n }, (_, i) => `docs/audits/2026-08-0${i % 9}-x${i}.md`);
  assert.equal(checkAuditBudget(files(3), 3).length, 0, "예산과 같으면 통과");
  assert.equal(checkAuditBudget(files(4), 3).length, 1, "하나만 늘어도 막힌다");
  assert.match(checkAuditBudget(files(4), 3)[0], /감사 동결/, "왜 막혔는지가 메시지에 있어야 다음 사람이 안다");
});

test("checkAuditBudget: 현재 리포지토리가 예산 안에 있다 — 기본값이 실제와 어긋나면 즉시 깨진다", () => {
  // 기본값(AUDIT_BUDGET)이 동결 시점 실개수와 맞는지 고정한다. 누가 감사를 몰래 늘리면
  // 이 테스트가 아니라 runLint()가 먼저 울리지만, 반대로 **예산만 올려두고 감사는 안 늘린**
  // 경우(=게이트 무력화)를 여기서 잡는다.
  const actual = collectDocs("docs").filter((d) => /^docs\/audits\/[^/]+\.md$/.test(d.path));
  assert.ok(actual.length <= AUDIT_BUDGET, `감사 ${actual.length}건 > 예산 ${AUDIT_BUDGET}`);
  assert.ok(AUDIT_BUDGET - actual.length <= 2, `예산 ${AUDIT_BUDGET}이 실개수 ${actual.length}보다 과하게 크다 — 게이트가 헐거워졌다`);
});

test("checkKernelSize: 300줄 초과 위반", () => {
  const over = Array.from({ length: 301 }, () => "x").join("\n");
  assert.equal(checkKernelSize(over).length, 1);
  assert.equal(checkKernelSize("a\nb").length, 0);
});

test("checkKernelNoStatus: 상태 문구 위반 — 인용 예시·증거 날짜는 제외", () => {
  assert.equal(checkKernelNoStatus("브랜치 feat/x 미머지").length >= 1, true);   // bare 상태어 → 위반
  assert.equal(checkKernelNoStatus("현재 진행 중인 작업").length, 1);             // bare → 위반
  assert.equal(checkKernelNoStatus('"미머지/진행 중" 같은 상태 문구는 금지').length, 0); // 따옴표 인용 예시 → 제외
  assert.equal(checkKernelNoStatus("`진행 중` 금지").length, 0);                  // 백틱 인용 예시 → 제외
  assert.equal(checkKernelNoStatus("2026-07-01 사고(typecheck)").length, 0);      // 날짜 단독 = 증거 인용 → 허용
  assert.equal(checkKernelNoStatus("계약을 따른다").length, 0);
});

test("checkBacklogMergedBranches: 머지된 브랜치를 미머지로 표기하면 위반", () => {
  const backlog = "- 잔여(머지 전) = `feat/companion-full-authored` 배포";
  assert.equal(checkBacklogMergedBranches(backlog, ["feat/companion-full-authored"]).length, 1);
  assert.equal(checkBacklogMergedBranches(backlog, ["feat/other"]).length, 0);
  const clean = "- 머지 완료 `feat/companion-full-authored`";
  assert.equal(checkBacklogMergedBranches(clean, ["feat/companion-full-authored"]).length, 0);
});

test("checkRelativeLinks: 없는 대상 링크 위반", () => {
  const docs = [{ path: "docs/A.md", content: "see [x](./B.md)" }];
  assert.equal(checkRelativeLinks(docs, new Set(["docs/A.md"])).length, 1);
  assert.equal(checkRelativeLinks(docs, new Set(["docs/A.md", "docs/B.md"])).length, 0);
});

test("checkRelativeLinks: `./` 없는 형제 링크도 검사한다 (ADR 관행)", () => {
  // 옛 패턴은 `\.`로 시작하는 링크만 봤다 → ADR들이 쓰는 `0012-foo.md` 형태가 그물 밖이었고
  // 실제로 깨진 ADR 링크가 통과했다(2026-07-31, 사람이 발견).
  const docs = [{ path: "docs/decisions/README.md", content: "see [x](0012-gone.md)" }];
  assert.equal(checkRelativeLinks(docs, new Set(["docs/decisions/README.md"])).length, 1);
  assert.equal(
    checkRelativeLinks(docs, new Set(["docs/decisions/README.md", "docs/decisions/0012-gone.md"])).length,
    0,
  );
});

test("checkRelativeLinks: 루트 기준 경로는 오탐하지 않는다", () => {
  // `docs/x.md`처럼 리포 루트 기준으로 쓴 링크를 문서 폴더 기준으로만 풀면 전부 깨진 것이 된다.
  const docs = [{ path: "docs/BACKLOG.md", content: "see [x](docs/audits/y.md)" }];
  assert.equal(checkRelativeLinks(docs, new Set(["docs/audits/y.md"])).length, 0);
});

test("checkRelativeLinks: 외부 URL·앵커·절대경로는 대상이 아니다", () => {
  const docs = [{
    path: "docs/A.md",
    content: "[a](https://x.com/y.md) [b](#anchor) [c](/abs/z.md)",
  }];
  assert.equal(checkRelativeLinks(docs, new Set(["docs/A.md"])).length, 0);
});

test("parseFrontmatter: YAML 헤더 파싱, 없으면 null", () => {
  assert.equal(parseFrontmatter("no fm here"), null);
  const fm = parseFrontmatter("---\nadr: 1\nstatus: accepted\n---\nbody");
  assert.equal(fm?.status, "accepted");
});

test("checkAdrIntegrity: supersede 단방향·인덱스 누락 위반", () => {
  const adrs = [
    { file: "0001-x.md", fm: { adr: "1", status: "accepted", "superseded-by": "" } },
    { file: "0002-y.md", fm: { adr: "2", status: "accepted", supersedes: "1" } },
  ];
  // 0002 supersedes 1 인데 0001 superseded-by 비어있음 → 위반 1
  const readme = "[ADR-0001](0001-x.md) [ADR-0002](0002-y.md)";
  assert.equal(checkAdrIntegrity(adrs, readme).length >= 1, true);
});

test("checkAdrIntegrity: 정상 체인·전수 등재 → 0", () => {
  const adrs = [
    { file: "0001-x.md", fm: { adr: "1", status: "superseded", "superseded-by": "2" } },
    { file: "0002-y.md", fm: { adr: "2", status: "accepted", supersedes: "1" } },
  ];
  const readme = "[ADR-0001](0001-x.md) [ADR-0002](0002-y.md)";
  assert.equal(checkAdrIntegrity(adrs, readme).length, 0);
});

test("checkAdrIntegrity: 번호 중복 검출 — 실사고 재현(두 브랜치가 각각 ADR-0030)", () => {
  const adrs = [
    { file: "0030-book-lifecycle.md", fm: { adr: "30", status: "accepted" } },
    { file: "0030-anonymous-removed.md", fm: { adr: "30", status: "accepted" } },
  ];
  // README에 번호가 **한 번만** 있어도 둘 다 인덱스 검사를 통과한다 — 그래서 통과했었다.
  const readme = "[ADR-0030](0030-book-lifecycle.md) [ADR-0030](0030-anonymous-removed.md)";
  const out = checkAdrIntegrity(adrs, readme);
  assert.equal(out.some((v) => v.includes("번호 중복")), true);
  // 두 파일 이름이 모두 메시지에 있어야 어느 것을 고칠지 안다
  assert.equal(out.some((v) => v.includes("0030-anonymous-removed.md") && v.includes("0030-book-lifecycle.md")), true);
});

test("checkAdrIntegrity: 음성 대조 — 번호가 다르면 중복 위반 0", () => {
  const adrs = [
    { file: "0030-book-lifecycle.md", fm: { adr: "30", status: "accepted" } },
    { file: "0031-anonymous-removed.md", fm: { adr: "31", status: "accepted" } },
  ];
  const readme = "[ADR-0030](0030-book-lifecycle.md) [ADR-0031](0031-anonymous-removed.md)";
  assert.equal(checkAdrIntegrity(adrs, readme).filter((v) => v.includes("번호 중복")).length, 0);
});

test("isAuthoritativeDoc: superpowers 이력은 제외, 최상위/decisions는 포함", () => {
  assert.equal(isAuthoritativeDoc("docs/BACKLOG.md"), true);
  assert.equal(isAuthoritativeDoc("docs/decisions/0001-x.md"), true);
  assert.equal(isAuthoritativeDoc("docs/superpowers/specs/foo.md"), false);
  assert.equal(isAuthoritativeDoc("docs/superpowers/archive/plans/bar.md"), false);
});

test("checkDeletedDocRefs: 폐지 문서 참조 위반", () => {
  const docs = [{ path: "docs/BACKLOG.md", content: "see UI-CONSISTENCY-AUDIT.md" }];
  assert.equal(checkDeletedDocRefs(docs, ["UI-CONSISTENCY-AUDIT.md"]).length, 1);
  assert.equal(checkDeletedDocRefs(docs, ["OTHER.md"]).length, 0);
});

test("checkBacklogMergedBranches: 접두사 충돌 오탐 방지", () => {
  const backlog = "- 잔여(머지 전) = `feat/companion-full-authored` 배포";
  assert.equal(checkBacklogMergedBranches(backlog, ["feat/companion"]).length, 0);
  assert.equal(checkBacklogMergedBranches(backlog, ["feat/companion-full-authored"]).length, 1);
});

test("checkAdrIntegrity: 역방향 비대칭 검출", () => {
  const adrs = [
    { file: "0001-x.md", fm: { adr: "1", status: "superseded", "superseded-by": "2" } },
    { file: "0002-y.md", fm: { adr: "2", status: "accepted" } }, // supersedes 없음 → 역방향 위반
  ];
  const readme = "[ADR-0001](0001-x.md) [ADR-0002](0002-y.md)";
  assert.equal(checkAdrIntegrity(adrs, readme).length >= 1, true);
});

test("collectDocs: docs/*.md 경로·내용 수집", () => {
  const docs = collectDocs("docs");
  assert.equal(docs.some((d) => d.path.endsWith("PRINCIPLES.md")), true);
  assert.equal(typeof docs[0].content, "string");
});

// 리포에 없는 로컬 백업(`_versions/`)을 걷어 오면, 문서를 한 줄 고칠 때마다 그 스냅샷의
// 깨진 상대 링크로 pre-commit이 막힌다 — 자기 백업에 발이 걸리는 사고(2026-08-13).
test("collectDocs: 로컬 전용 폴더(_versions)는 안 걷는다", () => {
  const docs = collectDocs("docs");
  assert.equal(docs.some((d) => d.path.includes("/_versions/")), false);
});

test("ACTIVE_CHECKS_PHASE1: 4개 (ADR·폐지참조 제외)", () => {
  assert.equal(ACTIVE_CHECKS_PHASE1.length, 4);
});

test("stripCodeFences: 펜스 블록 안 예시 링크는 제거되어 링크검사에서 무시", () => {
  const md = "real [a](./X.md)\n```\nexample [b](./B.md)\n```\ntail";
  const stripped = stripCodeFences(md);
  assert.equal(stripped.includes("./B.md"), false);   // 펜스 안 예시 링크 사라짐
  assert.equal(stripped.includes("./X.md"), true);    // 펜스 밖 실제 링크 유지
});

test("checkBacklogMergedBranches: 'main'이 후보에서 빠지면 'main 머지 전' 문장 오탐 없음", () => {
  // mergedBranches()가 main을 제외하므로, 실제 게이트엔 main이 후보로 안 들어온다.
  const line = "- 이 작업은 아직 main 머지 전 단계다.";
  assert.equal(checkBacklogMergedBranches(line, ["feat/x"]).length, 0);
});

test("checkKernelDocRefs: 백틱/베어-상대 docs 포인터 실존 검사", () => {
  const kernel = "see `docs/BACKLOG.md` and [x](docs/WORKFLOW.md) and `docs/GONE.md`";
  const paths = new Set(["docs/BACKLOG.md", "docs/WORKFLOW.md"]);
  const v = checkKernelDocRefs(kernel, paths);
  assert.equal(v.length, 1);
  assert.equal(v[0].includes("docs/GONE.md"), true);
});

test("checkDocPathRefs: 권위문서 docs/….md 경로참조 실존검사, 펜스 예시 제외", () => {
  const docs = [
    { path: "docs/history/SPRINT-LOG.md", content: "see `docs/superpowers/archive/plans/x.md` and docs/GONE.md" },
    { path: "docs/BACKLOG.md", content: "```\nexample docs/IN-FENCE.md\n```" },
  ];
  const paths = new Set(["docs/superpowers/archive/plans/x.md"]);
  const v = checkDocPathRefs(docs, paths);
  assert.equal(v.some((x) => x.includes("docs/GONE.md")), true);   // 실제 없는 참조 잡힘
  assert.equal(v.some((x) => x.includes("IN-FENCE")), false);      // 펜스 안 예시 제외
  assert.equal(v.some((x) => x.includes("archive/plans/x.md")), false); // 실존 통과
});

test("runLint: 폐지문서 UI-AUDIT 경로참조 권위문서에 0건", () => {
  assert.equal(runLint().filter((v) => v.includes("UI-CONSISTENCY-AUDIT")).length, 0);
});

test("collectAdrs: decisions/NNNN-*.md frontmatter 수집", () => {
  const adrs = collectAdrs("docs/decisions");
  assert.equal(adrs.length >= 6, true);
  assert.equal(adrs.every((a) => a.fm.adr), true);
});

test("collectDocs: _versions/ 백업은 수집하지 않는다 — 검사 대상이 아니라 대상의 스냅샷이다", async () => {
  const { mkdirSync, writeFileSync, rmSync } = await import("node:fs");
  mkdirSync("docs/_versions", { recursive: true });
  writeFileSync("docs/_versions/BACKLOG_lint-test.md", "[형제 링크](BACKLOG.md)\n");
  try {
    // 한 단계 깊은 자리라 원본의 형제 링크가 전부 깨진 링크로 잡힌다.
    // gitignore돼 CI는 통과하는데 로컬 verify만 실패해 오진하기 딱 좋았다(2026-08-13).
    assert.equal(collectDocs("docs").some((d) => d.path.includes("_versions")), false);
  } finally {
    rmSync("docs/_versions", { recursive: true, force: true });
  }
});
