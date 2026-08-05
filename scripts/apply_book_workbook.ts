/**
 * apply_book_workbook.ts — 편집한 책 워크북 → 저작 원본 역적용.
 * 사용: node scripts/apply_book_workbook.ts <파일.xlsx> [--dry]
 *
 * 안전 원칙:
 *  1) 행키로만 짝을 맞춘다 (행 추가/삭제/정렬은 즉시 중단).
 *  2) **권 단위 격리** (편집장 판정 2026-08-05, 결정 3-B) — 게이트에 걸린 권만 보류하고
 *     나머지 권은 반영한다. 한 권 때문에 전량이 멈추지 않고, 무엇이 보류됐는지 표로 남긴다.
 *  3) 토큰(`{주인공:…}` · `%…%`)이 사라지면 그 권을 보류한다 — 아이 선택이 책에서 증발한다.
 *  4) TS 테이블 치환은 **AST**로 문자열 리터럴 위치를 특정해서만 한다 (정규식 치환 금지).
 *  5) 본문을 고치면 `gen_book_prose.ts`를 자동으로 다시 돌린다 — 손으로 두 곳을 고치지 않는다.
 *
 * 게이트 권위: 본문 = check_book_prose.checkProse(그 자체가 원본) · 제목 = titleRules(테스트와 같은 원본).
 * 표지·티저는 여기서 **흔한 실수만** 미리 잡고, 최종 판정은 기존 테스트가 한다(마지막에 안내).
 */
import ExcelJS from "exceljs";
import ts from "typescript";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { dirname, basename, join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  SHEET, SOURCES, THEMES, bodyRows, titleRows, coverRows, teaserRows,
  loadCandidate, candPath, previewOf, fingerprint, normalizeCell, bodyMasters, pageKey,
  type Branch, type Candidate,
} from "./book_workbook_map.ts";
import { findConstObject, resolveStringNode, literalFor, applySplices, type Splice } from "./ts_string_edit.ts";
import { cellText } from "./xlsx_cell.ts";
import { checkProse, checkCorpus, type Finding } from "./check_book_prose.ts";
import { checkTitleSet } from "../supabase/functions/_shared/prompts/titleRules.ts";
import { PAGE_COUNT_15 } from "../supabase/functions/_shared/pageMap15.ts";

type Kind = "body" | "title" | "cover" | "teaser";

/** 한 권에 모인 변경. 판정도 반영도 이 단위로 한다. */
type BookEdit = {
  key: string;
  theme: string;
  seed: number;
  branch: Branch;
  pages: Map<number, string>;                 // 1-based 쪽 → 새 산문
  titles: Map<number, string>;                // 0..2 → 새 제목
  cover?: string;
  teaser?: string;
  where: string[];                            // 사람이 읽는 변경 위치
  kinds: Set<Kind>;
};

const tokensOf = (s: string): string[] =>
  [...(s.match(/\{[^}]+\}/g) ?? []), ...(s.match(/%[A-Z0-9_가-힣]+%/g) ?? [])].sort();

/** 토큰 보존 — 지우면 아이 이름/선택이 들어갈 자리가 사라진다. */
function lostTokens(from: string, to: string): string[] {
  const after = tokensOf(to);
  const counted = [...after];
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

const sheetOf = (name: string): ExcelJS.Worksheet => {
  const ws = wb.getWorksheet(name);
  if (!ws) { console.error(`❌ '${name}' 시트가 없다 — 이 워크북은 gen_book_workbook.ts가 만든 파일이 아니다`); process.exit(1); }
  return ws;
};

// 테마는 본문 시트 첫 행키에서 읽는다 (파일 이름을 믿지 않는다 — 이름은 사람이 바꾼다).
const bodySheet = sheetOf(SHEET.body);
const firstKey = String(bodySheet.getRow(2).getCell(1).value ?? "");
const theme = firstKey.split(".")[0];
if (!theme) { console.error("❌ 본문 시트가 비었다"); process.exit(1); }

// ── 기준값(3자 대조의 축) ───────────────────────────────────────────────────
// 없으면 반영하지 않는다. 기준이 없으면 "편집장이 고친 것"과 "그 사이 저작이 바뀐 것"을
// 구별할 수 없고, 그 상태로 쓰면 머지된 변경이 조용히 되돌아간다(2026-08-05 실사고).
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
  baseline.set(`${String(r.getCell(1).value ?? "").trim()}::${String(r.getCell(2).value ?? "").trim()}`,
    String(r.getCell(3).value ?? "").trim());
});

type Cmp = "unchanged" | "edited" | "conflict";

/**
 * 3자 대조 — 기준(워크북 생성 시점) · 편집장(시트) · 리포(지금 저작).
 *
 * "리포 현재값과 다르면 편집" 으로 판정하면 안 된다. 워크북을 뽑아 둔 사이 다른 작업이
 * 저작을 바꿨을 때, 편집장이 **건드리지도 않은 칸**을 옛 값으로 되돌려 쓰기 때문이다.
 */
function compare(rowKey: string, slot: string, sheetValue: string, repoValue: string): Cmp {
  const base = baseline.get(`${rowKey}::${slot}`);
  if (base === undefined) return "conflict";              // 기준에 없는 칸 — 알 수 없으면 막는다
  const sheetSame = fingerprint(sheetValue) === base;
  const repoSame = fingerprint(repoValue) === base;
  if (sheetSame) return "unchanged";                      // 편집장이 안 고쳤다 → 손대지 않는다
  return repoSame ? "edited" : "conflict";                // 고쳤는데 리포도 움직였으면 충돌
}

/** 충돌 칸 — 권 단위 보류 사유로 올린다. */
const conflicts = new Map<string, string[]>();
const noteConflict = (bookKey: string, what: string): void => {
  conflicts.set(bookKey, [...(conflicts.get(bookKey) ?? []), what]);
};

const edits = new Map<string, BookEdit>();
const bookOf = (key: string): BookEdit => {
  let e = edits.get(key);
  if (!e) {
    const m = /^(\w+)\.s(\d)([AB])$/.exec(key);
    if (!m) { console.error(`❌ 알 수 없는 권 키: ${key}`); process.exit(1); }
    e = {
      key, theme: m[1], seed: Number(m[2]), branch: (m[3] === "B" ? 1 : 0) as Branch,
      pages: new Map(), titles: new Map(), where: [], kinds: new Set(),
    };
    edits.set(key, e);
  }
  return e;
};

/** 시트의 행키 목록이 생성 시점과 같은지 — 다르면 짝이 어긋나므로 즉시 중단. */
function assertRowKeys(ws: ExcelJS.Worksheet, expected: string[], label: string): void {
  const got: string[] = [];
  ws.eachRow((r, i) => { if (i > 1) got.push(String(r.getCell(1).value ?? "").trim()); });
  const missing = expected.filter((k) => !got.includes(k));
  const extra = got.filter((k) => !expected.includes(k));
  const seen = new Map<string, number>();
  for (const k of got) seen.set(k, (seen.get(k) ?? 0) + 1);
  const dups = [...seen].filter(([, n]) => n > 1).map(([k]) => k);
  if (missing.length || extra.length || dups.length) {
    console.error(`❌ [${label}] 행이 바뀌었다 (행 추가·삭제·복제·행키 수정 금지)`);
    if (missing.length) console.error(`   없어진 행: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? ` 외 ${missing.length - 5}` : ""}`);
    if (extra.length) console.error(`   모르는 행: ${extra.slice(0, 5).join(", ")}${extra.length > 5 ? ` 외 ${extra.length - 5}` : ""}`);
    if (dups.length) console.error(`   중복된 행: ${dups.slice(0, 5).join(", ")}`);
    process.exit(1);
  }
}

// ① 본문 — 7번째 열이 산문
const body = bodyRows(theme);
assertRowKeys(bodySheet, body.map((r) => r.rowKey), SHEET.body);
const bodyByKey = new Map(body.map((r) => [r.rowKey, r]));
bodySheet.eachRow((xl, i) => {
  if (i === 1) return;
  const key = String(xl.getCell(1).value ?? "").trim();
  const src = bodyByKey.get(key)!;
  const got = cellText(xl.getCell(7).value);
  if (got === null) return;
  const norm = normalizeCell(got);
  const verdict = compare(src.rowKey, "prose", norm, src.prose);
  if (verdict === "unchanged") return;
  if (verdict === "conflict") { noteConflict(src.key, `본문 p${src.page}`); return; }
  const e = bookOf(src.key);
  e.pages.set(src.page, norm);
  e.where.push(`본문 p${src.page}`);
  e.kinds.add("body");
});

// ② 제목 — 4~6열
const titleSheet = sheetOf(SHEET.title);
const titles = titleRows(theme);
assertRowKeys(titleSheet, titles.map((r) => r.key), SHEET.title);
const titleByKey = new Map(titles.map((r) => [r.key, r]));
titleSheet.eachRow((xl, i) => {
  if (i === 1) return;
  const key = String(xl.getCell(1).value ?? "").trim();
  const src = titleByKey.get(key)!;
  for (let t = 0; t < 3; t++) {
    const got = cellText(xl.getCell(4 + t).value);
    if (got === null) continue;
    const verdict = compare(key, `t${t}`, got.trim(), src.titles[t]);
    if (verdict === "unchanged") continue;
    if (verdict === "conflict") { noteConflict(key, `제목 ${t + 1}`); continue; }
    const e = bookOf(key);
    e.titles.set(t, got.trim());
    e.where.push(`제목 ${t + 1}`);
    e.kinds.add("title");
  }
});

// ③ 표지 — 4열(한국어)
const coverSheet = sheetOf(SHEET.cover);
const covers = coverRows(theme);
assertRowKeys(coverSheet, covers.map((r) => r.key), SHEET.cover);
const coverByKey = new Map(covers.map((r) => [r.key, r]));
coverSheet.eachRow((xl, i) => {
  if (i === 1) return;
  const key = String(xl.getCell(1).value ?? "").trim();
  const src = coverByKey.get(key)!;
  const got = cellText(xl.getCell(4).value);
  if (got === null) return;
  const verdict = compare(key, "action", got.trim(), src.action);
  if (verdict === "unchanged") return;
  if (verdict === "conflict") { noteConflict(key, "표지"); return; }
  const e = bookOf(key);
  e.cover = got.trim();
  e.where.push("표지");
  e.kinds.add("cover");
});

// ④ 티저 — 4열
const teaserSheet = sheetOf(SHEET.teaser);
const teasers = teaserRows(theme);
assertRowKeys(teaserSheet, teasers.map((r) => r.key), SHEET.teaser);
const teaserByKey = new Map(teasers.map((r) => [r.key, r]));
teaserSheet.eachRow((xl, i) => {
  if (i === 1) return;
  const key = String(xl.getCell(1).value ?? "").trim();
  const src = teaserByKey.get(key)!;
  const got = cellText(xl.getCell(4).value);
  if (got === null) return;
  const verdict = compare(key, "text", got.trim(), src.text);
  if (verdict === "unchanged") return;
  if (verdict === "conflict") { noteConflict(key, "티저"); return; }
  const e = bookOf(key);
  e.teaser = got.trim();
  e.where.push("티저");
  e.kinds.add("teaser");
});

// ── 공유 쪽 전파 ────────────────────────────────────────────────────────────
// 대표칸(★)을 고치면 그 문장을 함께 쓰는 짝 쪽도 같이 바꾼다. 안 하면 A분기만 새 문장이 되고
// B분기는 옛 문장으로 남아 **워크북에서는 하나로 보이던 것이 리포에서 갈라진다**.
{
  const masters = bodyMasters(theme);
  const rowOf = new Map(body.map((r) => [r.rowKey, r]));
  for (const e of [...edits.values()]) {
    for (const [page, text] of [...e.pages]) {
      const info = masters.get(pageKey(e.theme, e.seed, e.branch, page));
      if (!info?.followers.length) continue;
      for (const fk of info.followers) {
        const f = rowOf.get(fk);
        if (!f) continue;
        const fe = bookOf(f.key);
        fe.pages.set(f.page, text);
        fe.where.push(`본문 p${f.page} (대표칸 ${e.key} p${page} 따라감)`);
        fe.kinds.add("body");
      }
    }
  }
}

// 충돌한 권은 편집분이 있어도 반영하지 않는다 — 판정 대상에 올려 사유를 보여 준다.
for (const key of conflicts.keys()) bookOf(key);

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
      `${[...new Set(clash)].join(", ")}: 워크북을 만든 뒤 그 자리의 저작이 바뀌었다 — ` +
      `다른 작업과 충돌한다. 워크북을 다시 뽑아(--force) 고친 내용을 옮겨 주세요`,
    );
  }

  // 토큰 보존 — 네 갈래 공통. 사라지면 그 권 보류.
  const cand = loadCandidate(e.theme, e.seed, e.branch);
  for (const [page, to] of e.pages) {
    const from = cand?.pages[page - 1] ?? "";
    const lost = lostTokens(from, to);
    if (lost.length) reasons.push(`p${page}: 토큰 ${lost.join(", ")} 소실 — 아이 선택이 책에서 사라진다`);
    if (!to.trim()) reasons.push(`p${page}: 빈 쪽 (삭제는 이 도구로 못 한다)`);
  }
  const coverSrc = coverByKey.get(e.key);
  if (e.cover !== undefined) {
    const lost = lostTokens(coverSrc?.action ?? "", e.cover);
    if (lost.length) reasons.push(`표지: 토큰 ${lost.join(", ")} 소실`);
    if (!e.cover) reasons.push("표지: 빈 칸");
    // companionCoverCrisis.test.ts "글자 오염원 0" 과 같은 금칙 — 그림에 글자로 샌다.
    if (/["“”„‟]/.test(e.cover)) reasons.push("표지: 인용부호 — 이미지에 글자로 샌다");
    if (/\?/.test(e.cover)) reasons.push("표지: 물음표 — 장면이 아니라 카피가 그려진다");
    if (/[()]/.test(e.cover)) reasons.push("표지: 연출지시 괄호 금지");
    if (/무서|공포|피가|상처/.test(e.cover)) reasons.push("표지: 공포·상처 어휘 (곤경 정면 ≠ 무서움)");
    warns.push("표지 한국어를 고쳤다 — 옆 영어 그림 지시는 그대로다(재작성 필요 여부 확인)");
  }
  if (e.teaser !== undefined) {
    const lost = lostTokens(teaserByKey.get(e.key)?.text ?? "", e.teaser);
    if (lost.length) reasons.push(`티저: 토큰 ${lost.join(", ")} 소실`);
    // previewTeaserProse.test.ts와 같은 숫자·형식.
    const rendered = previewOf(e.teaser);
    if (rendered.length > 56) reasons.push(`티저: ${rendered.length}자 > 56자`);
    if (!e.teaser.trim().endsWith("까요?")) reasons.push("티저: '…까요?' 질문 종결이 아니다");
    if ((e.teaser.match(/\?/g) || []).length !== 1) reasons.push("티저: 물음표(훅)가 1개가 아니다");
    if ((e.teaser.match(/["'“”‘’]/g) || []).length) reasons.push("티저: 대사·인용부호 유입");
  }
  if (e.titles.size) {
    const src = titleByKey.get(e.key);
    const after = (src?.titles ?? []).map((t, i) => e.titles.get(i) ?? t);
    for (const err of checkTitleSet(after)) reasons.push(`제목: ${err}`);
  }

  // 본문 — check_book_prose가 그대로 권위(BLOCK만 보류 사유, WARN은 알림).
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
        if (f.level === "BLOCK") reasons.push(`본문 [${f.gate}] ${f.detail}`);
        else warns.push(`본문 [${f.gate}] ${f.detail}`);
      }
    }
  }

  verdicts.push({ key: e.key, ok: reasons.length === 0, reasons, warns });
}

// 권 사이 규칙 ① 제목 — 세트 안(checkTitleSet)에서는 못 보는 것들.
//   테마 안 첫 어절 재사용 · 144개 완전중복(K7). 둘 다 companionPalette.test.ts가 최종 판정하지만,
//   여기서 미리 잡아야 "권 단위로 보류"가 성립한다(테스트는 파일 전체를 붉힐 뿐 권을 못 가린다).
{
  const titlesAfter = (key: string): string[] => {
    const src = titleByKey.get(key);
    if (!src) return [];
    const e = edits.get(key);
    return src.titles.map((t, i) => e?.titles.get(i) ?? t);
  };

  // 테마 안 첫 어절 (이름 토큰으로 시작하는 제목은 테스트도 세지 않는다)
  const heads = new Map<string, string[]>();
  for (const r of titleRows(theme)) {
    for (const t of titlesAfter(r.key)) {
      const head = t.split(/\s+/)[0];
      if (head.startsWith("{주인공")) continue;
      const h = head.replace(/[!?,]/g, "");
      heads.set(h, [...(heads.get(h) ?? []), r.key]);
    }
  }
  for (const [head, keys] of heads) {
    if (keys.length < 2) continue;
    for (const v of verdicts) {
      if (keys.includes(v.key) && edits.get(v.key)?.titles.size) {
        v.reasons.push(`제목: 테마 안 첫 어절 중복 "${head}" (${[...new Set(keys)].join(", ")})`);
      }
    }
  }

  // 144개 완전중복 — 이 테마는 편집본, 나머지 5테마는 현행 저작으로 본다.
  const seen = new Map<string, string>();
  for (const th of THEMES) {
    for (const r of titleRows(th)) {
      const list = th === theme ? titlesAfter(r.key) : r.titles;
      for (const t of list) {
        const prev = seen.get(t);
        if (prev && prev !== r.key) {
          for (const v of verdicts) {
            if ((v.key === r.key || v.key === prev) && edits.get(v.key)?.titles.size) {
              v.reasons.push(`제목: K7 완전중복 "${t}" — ${prev} ↔ ${r.key}`);
            }
          }
        } else seen.set(t, r.key);
      }
    }
  }
  for (const v of verdicts) v.ok = v.reasons.length === 0;
}

// 권 사이 규칙 ② 13장 첫 줄이 다른 권과 겹치면 그 권을 보류(반영 후 전권 기준으로 본다).
{
  const applied = new Set(verdicts.filter((v) => v.ok).map((v) => v.key));
  const corpus = bodyRows(theme).length
    ? [...new Set(bodyRows(theme).map((r) => r.key))].map((key) => {
        const e = edits.get(key);
        const m = /^(\w+)\.s(\d)([AB])$/.exec(key)!;
        const seed = Number(m[2]);
        const branch = (m[3] === "B" ? 1 : 0) as Branch;
        const cand = loadCandidate(theme, seed, branch);
        const pages = e && applied.has(key) ? pagesAfter(e) : (cand?.pages ?? []);
        return { label: key, pages };
      })
    : [];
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
  console.log(`\n${v.ok ? "✅" : "⛔"} ${v.key}  (${[...new Set(e.where)].join(", ")})`);
  for (const r of v.reasons) console.log(`     ⛔ ${r}`);
  for (const w of v.warns) console.log(`     ⚠️  ${w}`);
}

if (!applied.length) {
  console.log("\n반영할 권이 없다 — 위 사유를 고쳐 워크북을 다시 주세요(파일은 쓰지 않았다).");
  process.exit(1);
}

// TS 테이블 3종 — 반영 대상 권의 변경만 모아 AST 치환.
type Pending = { path: string; constName: string; splices: Splice[]; count: number };
const pending: Record<"palette" | "cover" | "teaser", Pending> = {
  palette: { path: SOURCES.palette, constName: "PALETTES_V2", splices: [], count: 0 },
  cover: { path: SOURCES.cover, constName: "CRISIS", splices: [], count: 0 },
  teaser: { path: SOURCES.teaser, constName: "TEASERS", splices: [], count: 0 },
};
const sources: Record<string, { src: string; sf: ts.SourceFile; root: ts.ObjectLiteralExpression }> = {};
const sourceOf = (p: Pending) => {
  if (!sources[p.path]) {
    const src = readFileSync(p.path, "utf8");
    const sf = ts.createSourceFile(p.path, src, ts.ScriptTarget.Latest, true);
    sources[p.path] = { src, sf, root: findConstObject(sf, p.constName) };
  }
  return sources[p.path];
};

/** 워크북 생성 시점의 원문과 지금 파일이 같은지 확인하고 치환 위치를 잡는다. */
function stage(p: Pending, ref: string, from: string, to: string): void {
  const { sf, root } = sourceOf(p);
  const node = resolveStringNode(sf, root, ref);
  if (node.text !== from) {
    console.error(`❌ ${ref}: 저작 원본이 워크북 생성 시점과 다르다 (그 사이 코드가 바뀐 듯)`);
    console.error(`   현재: "${node.text}"\n   워크북 기준: "${from}"`);
    console.error("   → 워크북을 다시 생성한 뒤 수정해 주세요.");
    process.exit(1);
  }
  p.splices.push({ start: node.getStart(sf), end: node.getEnd(), text: literalFor(node, to) });
  p.count++;
}

const bodyTouched: string[] = [];
for (const e of applied) {
  for (const [i, to] of e.titles) {
    stage(pending.palette, titleByKey.get(e.key)!.refs[i], titleByKey.get(e.key)!.titles[i], to);
  }
  if (e.cover !== undefined) stage(pending.cover, coverByKey.get(e.key)!.ref, coverByKey.get(e.key)!.action, e.cover);
  if (e.teaser !== undefined) stage(pending.teaser, teaserByKey.get(e.key)!.ref, teaserByKey.get(e.key)!.text, e.teaser);
  if (e.pages.size) bodyTouched.push(e.key);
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
    // 원 스타일(들여쓰기·끝 개행)을 유지한 재직렬화.
    const indent = /^\{\n( +)"/.exec(raw)?.[1].length ?? 1;
    out = JSON.stringify(expected, null, indent) + (raw.endsWith("\n") ? "\n" : "");
  }
  writeFileSync(path, out);
}

// ① 본문 — 후보 JSON을 고치고 생성기를 다시 돌린다.
for (const e of applied) {
  if (!e.pages.size) continue;
  const path = candPath(e.theme, e.seed, e.branch);
  const cand = loadCandidate(e.theme, e.seed, e.branch)!;
  writeCandidatePages(path, cand.pages, pagesAfter(e));
  console.log(`  ✍️  ${path} (${e.pages.size}쪽)`);
}

// ②③④ TS 테이블
for (const p of Object.values(pending)) {
  if (!p.splices.length) continue;
  writeFileSync(p.path, applySplices(sourceOf(p).src, p.splices));
  console.log(`  ✍️  ${p.path} (${p.count}곳)`);
}

if (bodyTouched.length) {
  console.log("\n🔁 companionBookProse.ts 재생성 (엔진이 읽는 테이블은 생성물이다)");
  execFileSync("npx", ["tsx", "scripts/gen_book_prose.ts"], { stdio: "inherit" });
}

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
  console.log(`\n   보류분 워크북 재생성: node scripts/gen_book_workbook.ts ${theme} <파일>`);
}

console.log("\n다음을 반드시 실행해 확인하세요:");
console.log("  npm test           # 제목·티저·표지의 최종 판정은 기존 테스트가 한다");
console.log("  npm run typecheck");

// ⚠️ 절대룰 #3: 저작 테이블은 Edge Function 번들에 들어간다 — 로컬 수정만으론 프로덕션 미반영.
console.log("\n🚀 프로덕션 반영 — main 머지 후 배포해야 실제로 바뀝니다(WORKFLOW §8.0):");
console.log(`  node scripts/edge_deps.ts ${[...new Set(applied.flatMap((e) => [
  e.pages.size ? "supabase/functions/_shared/prompts/companionBookProse.ts" : "",
  e.titles.size ? SOURCES.palette : "",
  e.cover !== undefined ? SOURCES.cover : "",
  e.teaser !== undefined ? SOURCES.teaser : "",
].filter(Boolean)))].join(" ")}`);
console.log("  (배포 후 실제 앱/curl로 반영 실측 — CLI 성공은 증거가 아님)");
