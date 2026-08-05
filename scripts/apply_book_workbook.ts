/**
 * apply_book_workbook.ts — 편집한 책 워크북 → 저작 원본 역적용.
 * 사용: node scripts/apply_book_workbook.ts <파일.xlsx> [--dry]
 *
 * 고치는 곳은 하나다: `docs/content/book-prose-candidates/*.json`.
 * 엔진이 읽는 `companionBookProse.ts`는 **생성물**이라 손대지 않고 `gen_book_prose.ts`로 다시 만든다.
 *
 * 안전 원칙:
 *  1) 행키로만 짝을 맞춘다 (행 추가/삭제/정렬은 즉시 중단).
 *  2) **3자 대조** — 기준(워크북 생성 시점)·편집장(시트)·리포(지금 저작)를 비교한다.
 *     편집장이 안 고친 칸은 리포가 바뀌었어도 **쓰지 않는다**(2026-08-05 조용한 되돌림 실사고).
 *  3) **권 단위 격리** (편집장 판정 2026-08-05) — 게이트에 걸린 권만 보류하고 나머지는 반영한다.
 *  4) 토큰(`{주인공:…}` · `%…%`)이 사라지면 그 권을 보류한다 — 아이 선택이 책에서 증발한다.
 *  5) 공유 쪽은 대표칸 수정을 짝에 전파한다 — 안 하면 A만 새 문장이 되고 B가 옛 문장으로 남는다.
 *
 * 게이트 권위 = `check_book_prose.checkProse` / `checkCorpus` (그 자체가 원본).
 */
import ExcelJS from "exceljs";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { dirname, basename, join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  SHEET, bodyRows, bodyMasters, loadCandidate, candPath, pageKey,
  fingerprint, normalizeCell, type Branch, type Candidate,
} from "./book_workbook_map.ts";
import { cellText } from "./xlsx_cell.ts";
import { checkProse, checkCorpus, type Finding } from "./check_book_prose.ts";
import { PAGE_COUNT_15 } from "../supabase/functions/_shared/pageMap15.ts";

/** 한 권에 모인 변경. 판정도 반영도 이 단위로 한다. */
type BookEdit = {
  key: string;
  theme: string;
  seed: number;
  branch: Branch;
  pages: Map<number, string>;   // 1-based 쪽 → 새 산문
  where: string[];              // 사람이 읽는 변경 위치
};

const tokensOf = (s: string): string[] =>
  [...(s.match(/\{[^}]+\}/g) ?? []), ...(s.match(/%[A-Z0-9_가-힣]+%/g) ?? [])].sort();

/** 토큰 보존 — 지우면 아이 이름/선택이 들어갈 자리가 사라진다. */
function lostTokens(from: string, to: string): string[] {
  const counted = tokensOf(to);
  return tokensOf(from).filter((t) => {
    const i = counted.indexOf(t);
    if (i >= 0) { counted.splice(i, 1); return false; }
    return true;
  });
}

// ── 읽기 ────────────────────────────────────────────────────────────────────

const file = process.argv[2];
const dry = process.argv.includes("--dry");
if (!file) {
  console.error("사용: node scripts/apply_book_workbook.ts <파일.xlsx> [--dry]");
  process.exit(1);
}

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);

const bodySheet = wb.getWorksheet(SHEET.body);
if (!bodySheet) {
  console.error(`❌ '${SHEET.body}' 시트가 없다 — 이 워크북은 gen_book_workbook.ts가 만든 파일이 아니다`);
  process.exit(1);
}

// 테마는 첫 행키에서 읽는다 (파일 이름을 믿지 않는다 — 이름은 사람이 바꾼다).
const theme = String(bodySheet.getRow(2).getCell(1).value ?? "").split(".")[0];
if (!theme) { console.error("❌ 본문 시트가 비었다"); process.exit(1); }

// ── 기준값(3자 대조의 축) ───────────────────────────────────────────────────
const baseSheet = wb.getWorksheet(SHEET.baseline);
if (!baseSheet) {
  console.error("❌ 기준값 시트가 없다 — 이 워크북은 3자 대조를 못 한다(옛 판본)");
  console.error("   고친 내용이 있으면 손으로 옮기고, 워크북을 다시 뽑아 주세요:");
  console.error(`     node scripts/gen_book_workbook.ts ${theme} <폴더> --force`);
  process.exit(1);
}
const baseline = new Map<string, string>();
baseSheet.eachRow((r, i) => {
  if (i === 1) return;
  baseline.set(String(r.getCell(1).value ?? "").trim(), String(r.getCell(3).value ?? "").trim());
});

type Cmp = "unchanged" | "edited" | "conflict";

/**
 * 3자 대조 — 기준(워크북 생성 시점) · 편집장(시트) · 리포(지금 저작).
 *
 * "리포 현재값과 다르면 편집" 으로 판정하면 안 된다. 워크북을 뽑아 둔 사이 다른 작업이
 * 저작을 바꿨을 때, 편집장이 **건드리지도 않은 칸**을 옛 값으로 되돌려 쓰기 때문이다.
 */
function compare(rowKey: string, sheetValue: string, repoValue: string): Cmp {
  const base = baseline.get(rowKey);
  if (base === undefined) return "conflict";            // 기준에 없는 칸 — 알 수 없으면 막는다
  if (fingerprint(sheetValue) === base) return "unchanged";
  return fingerprint(repoValue) === base ? "edited" : "conflict";
}

const edits = new Map<string, BookEdit>();
const bookOf = (key: string): BookEdit => {
  let e = edits.get(key);
  if (!e) {
    const m = /^(\w+)\.s(\d)([AB])$/.exec(key);
    if (!m) { console.error(`❌ 알 수 없는 권 키: ${key}`); process.exit(1); }
    e = { key, theme: m[1], seed: Number(m[2]), branch: (m[3] === "B" ? 1 : 0) as Branch, pages: new Map(), where: [] };
    edits.set(key, e);
  }
  return e;
};

/** 충돌 칸 — 권 단위 보류 사유로 올린다. */
const conflicts = new Map<string, string[]>();

// 행키 대조 — 다르면 짝이 어긋나므로 즉시 중단.
const body = bodyRows(theme);
{
  const expected = body.map((r) => r.rowKey);
  const got: string[] = [];
  bodySheet.eachRow((r, i) => { if (i > 1) got.push(String(r.getCell(1).value ?? "").trim()); });
  const missing = expected.filter((k) => !got.includes(k));
  const extra = got.filter((k) => !expected.includes(k));
  const seen = new Map<string, number>();
  for (const k of got) seen.set(k, (seen.get(k) ?? 0) + 1);
  const dups = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
  if (missing.length || extra.length || dups.length) {
    console.error("❌ 행이 바뀌었다 (행 추가·삭제·복제·행키 수정 금지)");
    if (missing.length) console.error(`   없어진 행: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? ` 외 ${missing.length - 5}` : ""}`);
    if (extra.length) console.error(`   모르는 행: ${extra.slice(0, 5).join(", ")}${extra.length > 5 ? ` 외 ${extra.length - 5}` : ""}`);
    if (dups.length) console.error(`   중복된 행: ${dups.slice(0, 5).join(", ")}`);
    process.exit(1);
  }
}

const PROSE_COL = 7;
const byRowKey = new Map(body.map((r) => [r.rowKey, r]));
bodySheet.eachRow((xl, i) => {
  if (i === 1) return;
  const src = byRowKey.get(String(xl.getCell(1).value ?? "").trim())!;
  const got = cellText(xl.getCell(PROSE_COL).value);
  if (got === null) return;                              // 🟢 자동연결(수식) — 대표칸이 담당
  const norm = normalizeCell(got);
  const verdict = compare(src.rowKey, norm, src.prose);
  if (verdict === "unchanged") return;
  if (verdict === "conflict") {
    conflicts.set(src.key, [...(conflicts.get(src.key) ?? []), `p${src.page}`]);
    return;
  }
  const e = bookOf(src.key);
  e.pages.set(src.page, norm);
  e.where.push(`p${src.page}`);
});

// ── 공유 쪽 전파 ────────────────────────────────────────────────────────────
// 대표칸(★)을 고치면 그 문장을 함께 쓰는 짝 쪽도 같이 바꾼다. 안 하면 A분기만 새 문장이 되고
// B분기는 옛 문장으로 남아 **워크북에서는 하나로 보이던 것이 리포에서 갈라진다**.
{
  const masters = bodyMasters(theme);
  for (const e of [...edits.values()]) {
    for (const [page, text] of [...e.pages]) {
      const info = masters.get(pageKey(e.theme, e.seed, e.branch, page));
      if (!info?.followers.length) continue;
      for (const fk of info.followers) {
        const f = byRowKey.get(fk);
        if (!f) continue;
        const fe = bookOf(f.key);
        fe.pages.set(f.page, text);
        fe.where.push(`p${f.page} (대표칸 ${e.key} p${page} 따라감)`);
      }
    }
  }
}

for (const key of conflicts.keys()) bookOf(key);   // 충돌 권도 판정 대상에 올려 사유를 보여 준다

if (!edits.size) { console.log("변경 없음."); process.exit(0); }

// ── 권 단위 판정 ────────────────────────────────────────────────────────────

type Verdict = { key: string; ok: boolean; reasons: string[]; warns: string[] };
const verdicts: Verdict[] = [];

/** 이 권을 반영했을 때의 15쪽 (안 고친 쪽은 원본 그대로). */
function pagesAfter(e: BookEdit): string[] {
  const cand = loadCandidate(e.theme, e.seed, e.branch);
  if (!cand) return [];
  return cand.pages.map((p, i) => e.pages.get(i + 1) ?? p);
}

for (const e of [...edits.values()].sort((a, b) => a.key.localeCompare(b.key))) {
  const reasons: string[] = [];
  const warns: string[] = [];

  // 3자 대조 충돌 — 워크북을 뽑아 둔 사이 저작이 바뀐 자리를 편집장도 고쳤다.
  // 둘 중 무엇이 옳은지는 기계가 못 정한다(둘 다 의도된 변경이다) → 사람에게 돌린다.
  const clash = conflicts.get(e.key);
  if (clash?.length) {
    reasons.push(
      `${[...new Set(clash)].join(", ")}: 워크북을 만든 뒤 그 쪽의 저작이 바뀌었다 — 다른 작업과 충돌한다. ` +
      `워크북을 다시 뽑아(--force) 고친 내용을 옮겨 주세요`,
    );
  }

  const cand = loadCandidate(e.theme, e.seed, e.branch);
  for (const [page, to] of e.pages) {
    const from = cand?.pages[page - 1] ?? "";
    const lost = lostTokens(from, to);
    if (lost.length) reasons.push(`p${page}: 토큰 ${lost.join(", ")} 소실 — 아이 선택이 책에서 사라진다`);
    if (!to.trim()) reasons.push(`p${page}: 빈 쪽 (삭제는 이 도구로 못 한다)`);
  }

  if (e.pages.size) {
    const pages = pagesAfter(e);
    if (pages.length !== PAGE_COUNT_15) {
      reasons.push(`쪽 수 ${pages.length} (${PAGE_COUNT_15} 아님)`);
    } else {
      const findings: Finding[] = checkProse({
        theme: e.theme,
        background: cand?.background ?? "",
        branch: e.branch,
        pages,
      });
      for (const f of findings) {
        if (f.level === "BLOCK") reasons.push(`[${f.gate}] ${f.detail}`);
        else warns.push(`[${f.gate}] ${f.detail}`);
      }
    }
  }

  verdicts.push({ key: e.key, ok: reasons.length === 0, reasons, warns });
}

// 권 사이 규칙 — 13장 첫 줄이 다른 권과 겹치면 그 권을 보류(반영 후 전권 기준으로 본다).
{
  const applied = new Set(verdicts.filter((v) => v.ok).map((v) => v.key));
  const corpus = [...new Set(body.map((r) => r.key))].map((key) => {
    const e = edits.get(key);
    const m = /^(\w+)\.s(\d)([AB])$/.exec(key)!;
    const branch = (m[3] === "B" ? 1 : 0) as Branch;
    const cand = loadCandidate(theme, Number(m[2]), branch);
    return { label: key, pages: e && applied.has(key) ? pagesAfter(e) : (cand?.pages ?? []) };
  });
  for (const f of checkCorpus(corpus)) {
    // 겹친 권 중 **이번에 고친 권**만 보류한다 — 안 건드린 권을 벌하지 않는다.
    for (const v of verdicts) {
      if (v.ok && f.detail.includes(v.key)) v.reasons.push(`[${f.gate}] ${f.detail}`);
    }
  }
  for (const v of verdicts) v.ok = v.reasons.length === 0;
}

// ── 반영 ────────────────────────────────────────────────────────────────────

const applied = verdicts.filter((v) => v.ok).map((v) => edits.get(v.key)!);
const held = verdicts.filter((v) => !v.ok);

console.log(`\n📚 ${theme} — 고친 권 ${verdicts.length} · 반영 ${applied.length} · 보류 ${held.length}`);
for (const v of verdicts) {
  const e = edits.get(v.key)!;
  console.log(`\n${v.ok ? "✅" : "⛔"} ${v.key}  (${[...new Set(e.where)].join(", ") || "—"})`);
  for (const r of v.reasons) console.log(`     ⛔ ${r}`);
  for (const w of v.warns) console.log(`     ⚠️  ${w}`);
}

if (!applied.length) {
  console.log("\n반영할 권이 없다 — 위 사유를 고쳐 워크북을 다시 주세요(파일은 쓰지 않았다).");
  process.exit(1);
}

if (dry) {
  console.log("\n(--dry: 파일을 쓰지 않았다)");
  process.exit(0);
}

/**
 * 후보 JSON에 **고친 쪽만** 갈아 끼운다.
 *
 * 왜 통째로 다시 쓰지 않나: `JSON.stringify(…, null, 2)`로 재직렬화하면 들여쓰기가 달라져
 * 한 쪽만 고쳐도 44줄이 바뀐 것처럼 보인다(실측 2026-08-05). 8권을 고친 라운드에서는 전권이
 * 재작성으로 보여 검토가 불가능해진다. 그래서 원문 텍스트에서 그 쪽의 문자열 리터럴만 바꾸고,
 * 결과를 다시 파싱해 의도한 객체와 같은지 확인한다(실패하면 원 스타일로 재직렬화).
 */
function writeCandidatePages(path: string, before: string[], after: string[]): void {
  const raw = readFileSync(path, "utf8");
  let out = raw;
  let surgical = true;
  for (let i = 0; i < after.length; i++) {
    if (before[i] === after[i]) continue;
    const parts = out.split(JSON.stringify(before[i]));
    if (parts.length !== 2) { surgical = false; break; }   // 못 찾았거나 여러 곳 — 안전하게 포기
    out = parts[0] + JSON.stringify(after[i]) + parts[1];
  }
  const expected = { ...(JSON.parse(raw) as Candidate), pages: after };
  if (surgical) {
    try {
      if (JSON.stringify(JSON.parse(out)) !== JSON.stringify(expected)) surgical = false;
    } catch { surgical = false; }
  }
  if (!surgical) {
    const indent = /^\{\n( +)"/.exec(raw)?.[1].length ?? 1;
    out = JSON.stringify(expected, null, indent) + (raw.endsWith("\n") ? "\n" : "");
  }
  writeFileSync(path, out);
}

for (const e of applied) {
  const path = candPath(e.theme, e.seed, e.branch);
  const cand = loadCandidate(e.theme, e.seed, e.branch)!;
  writeCandidatePages(path, cand.pages, pagesAfter(e));
  console.log(`  ✍️  ${path} (${e.pages.size}쪽)`);
}

console.log("\n🔁 companionBookProse.ts 재생성 (엔진이 읽는 테이블은 생성물이다)");
execFileSync("npx", ["tsx", "scripts/gen_book_prose.ts"], { stdio: "inherit" });

// 편집장이 고친 워크북을 남긴다 — 챗 워크북의 `_applied-YYYYMMDD/` 관례와 같은 모양.
//   왜: 워크북은 리포 밖이라 git이 못 되살린다. 다음 재생성이 덮기 전에 "무엇을 반영했는지"의
//   원본을 남겨야 되돌아볼 수 있다(gen의 덮어쓰기 차단과 한 쌍).
{
  const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const dir = join(dirname(file), `_applied-${stamp}`);
  mkdirSync(dir, { recursive: true });
  const kept = join(dir, basename(file));
  copyFileSync(file, kept);
  console.log(`\n📦 반영한 워크북 보관 — ${kept}`);
}

console.log(`\n✅ 반영 완료 — ${applied.length}권`);
if (held.length) {
  console.log(`\n⛔ 보류 ${held.length}권 — 아래만 고쳐서 다시 주세요 (반영된 권은 건드리지 않아도 됩니다)`);
  for (const h of held) console.log(`   ${h.key}: ${h.reasons[0]}${h.reasons.length > 1 ? ` 외 ${h.reasons.length - 1}건` : ""}`);
  console.log(`\n   보류분 워크북 재생성: node scripts/gen_book_workbook.ts ${theme} <폴더> --force`);
}

console.log("\n다음을 반드시 실행해 확인하세요:");
console.log("  npm run verify");

// ⚠️ 절대룰 #3: 저작 테이블은 Edge Function 번들에 들어간다 — 로컬 수정만으론 프로덕션 미반영.
console.log("\n🚀 프로덕션 반영 — main 머지 후 배포해야 실제로 바뀝니다(WORKFLOW §8.0):");
console.log("  node scripts/edge_deps.ts supabase/functions/_shared/prompts/companionBookProse.ts");
console.log("  (배포 후 실제 앱/curl로 반영 실측 — CLI 성공은 증거가 아님)");
