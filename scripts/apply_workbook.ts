/**
 * apply_workbook.ts — 편집한 엑셀 워크북 → 팔레트 역적용.
 * 사용: node scripts/apply_workbook.ts <파일.xlsx> [--dry]
 *
 * 안전 원칙:
 *  1) 행키로만 짝을 맞춘다 (행 추가/삭제/정렬은 즉시 중단).
 *  2) 같은 문장을 공유하는 칸을 서로 다르게 고쳤으면 중단 (조용한 덮어쓰기 금지).
 *  3) `{이름}` 류 토큰이 사라지면 중단 (조사 자동결합이 깨진다).
 *  4) 치환은 **TypeScript AST**로 문자열 리터럴 위치를 특정해서만 한다 (정규식 치환 금지).
 *  5) 적용 후 `npm test` 를 돌려야 완료 — 이 스크립트는 파일만 고치고 검증을 안내한다.
 */
import ExcelJS from "exceljs";
import ts from "typescript";
import { readFileSync, writeFileSync } from "node:fs";
import { buildRows, isBookShared, masterPositions, EDITABLE_SLOTS, COL_OF as COL, type Cell } from "./workbook_map.ts";

const PALETTE = "supabase/functions/_shared/prompts/companionPalette.ts";


type Edit = { ref: string; from: string; to: string; where: string[]; bookShared: boolean };

// ── AST: 구조 경로 → 문자열 리터럴 노드 ─────────────────────────────────────

/** 팔레트 팩토리 함수의 인자 위치 (companionPalette.ts 상단 정의와 동기).
 *  ⚠️ 현재 PALETTES_V2 안에 g()/h()/sol() 호출부는 **0건**(전부 object literal 저작)이라 미행사 경로다.
 *     인자 위치가 틀리면 조용한 오기록이 아니라 resolveNode가 throw한다(fail-closed). */
const FACTORY_ARGS: Record<string, Record<string, number>> = {
  g: { label: 2, display: 3, value: 4 },
  h: { label: 2, display: 3, value: 4 },
  sol: { display: 3, value: 4, item: 5 },
};

function findPalettesV2(sf: ts.SourceFile): ts.ObjectLiteralExpression {
  let found: ts.ObjectLiteralExpression | undefined;
  const visit = (n: ts.Node) => {
    if (found) return;
    if (ts.isVariableDeclaration(n) && n.name.getText(sf) === "PALETTES_V2" && n.initializer) {
      let init: ts.Expression = n.initializer;
      if (ts.isAsExpression(init) || ts.isSatisfiesExpression(init)) init = init.expression;
      if (ts.isObjectLiteralExpression(init)) found = init;
    }
    ts.forEachChild(n, visit);
  };
  ts.forEachChild(sf, visit);
  if (!found) throw new Error("PALETTES_V2 객체 리터럴을 찾지 못했다");
  return found;
}

/** `adventure.episodes[0].senseChat` → 그 값을 담은 문자열 리터럴 노드. */
function resolveNode(sf: ts.SourceFile, root: ts.ObjectLiteralExpression, ref: string): ts.StringLiteralLike {
  const segs = ref.split(/\.|\[(\d+)\]/).filter((s) => s !== undefined && s !== "");
  let cur: ts.Node = root;
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    let next: ts.Node | undefined;

    if (ts.isObjectLiteralExpression(cur)) {
      for (const prop of cur.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        const name = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : undefined;
        if (name === seg) { next = prop.initializer; break; }
      }
    } else if (ts.isArrayLiteralExpression(cur)) {
      const idx = Number(seg);
      if (!Number.isNaN(idx)) next = cur.elements[idx];
    } else if (ts.isCallExpression(cur)) {
      const fn = cur.expression.getText(sf);
      const argIdx = FACTORY_ARGS[fn]?.[seg];
      if (argIdx === undefined) {
        throw new Error(`${ref}: 팩토리 ${fn}() 의 '${seg}' 인자 위치를 모른다 (FACTORY_ARGS 갱신 필요)`);
      }
      next = cur.arguments[argIdx];
    }

    if (!next) throw new Error(`${ref}: '${seg}' 지점에서 경로가 끊겼다`);
    cur = next;
  }
  if (!ts.isStringLiteral(cur) && !ts.isNoSubstitutionTemplateLiteral(cur)) {
    throw new Error(`${ref}: 단순 문자열 리터럴이 아니다(${ts.SyntaxKind[cur.kind]}) — 여기서는 자동 수정 불가`);
  }
  return cur as ts.StringLiteralLike;
}

/** TS 소스에 넣을 문자열 리터럴 (원본 따옴표 스타일 유지). */
function literalFor(node: ts.StringLiteralLike, value: string): string {
  const body = value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "");
  if (ts.isNoSubstitutionTemplateLiteral(node)) return "`" + body.replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + "`";
  return '"' + body.replace(/"/g, '\\"') + '"';
}

// ── 검증 ────────────────────────────────────────────────────────────────────

const tokensOf = (s: string): string[] => [...(s.match(/\{[^}]+\}/g) ?? [])].sort();

/**
 * 셀의 텍스트. 엑셀 셀 값은 문자열만이 아니다:
 *  - 자동연결 칸 = `{ formula, result }` → **대표칸이 진실**이므로 편집분으로 세지 않는다(null 반환).
 *  - 서식 붙여넣기 = `{ richText: [...] }` → 조각을 이어 붙인다.
 * 이 처리를 빠뜨리면 수식 칸이 "[object Object]"로 읽혀 전 칸이 수정된 것처럼 보인다.
 */
function cellText(v: ExcelJS.CellValue): string | null {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "object") {
    if ("formula" in v || "sharedFormula" in v) return null;   // 자동연결 — 대표칸이 담당
    if ("richText" in v) return (v.richText as Array<{ text: string }>).map((t) => t.text).join("");
    if ("text" in v) return String((v as { text: unknown }).text);
  }
  return String(v);
}

function validate(edits: Edit[], slotOf: Map<string, string>): string[] {
  const errs: string[] = [];
  for (const e of edits) {
    const before = tokensOf(e.from), after = tokensOf(e.to);
    const lost = before.filter((t) => !after.includes(t));
    if (lost.length) errs.push(`${e.where[0]}: 토큰 ${lost.join(", ")} 이(가) 사라졌다 — 아이 이름이 들어갈 자리라 지우면 안 된다`);
    if (!e.to.trim()) errs.push(`${e.where[0]}: 빈 칸으로 지웠다 (삭제는 이 도구로 못 한다)`);
    if (slotOf.get(e.ref) === "question" && !/[?？]\s*$/.test(e.to.trim())) {
      errs.push(`${e.where[0]}: 질문은 물음표로 끝나야 한다 → "${e.to.slice(-20)}"`);
    }
  }
  return errs;
}

// ── 메인 ────────────────────────────────────────────────────────────────────

const file = process.argv[2];
const dry = process.argv.includes("--dry");
if (!file) { console.error("사용: node scripts/apply_workbook.ts <파일.xlsx> [--dry]"); process.exit(1); }

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const sheet = wb.worksheets.find((w) => w.name !== "README");
if (!sheet) { console.error("테마 시트를 찾지 못했다"); process.exit(1); }
const theme = sheet.name;

const rows = buildRows(theme);
const byKey = new Map(rows.map((r) => [r.key, r]));

// 1) 행키 대조
const sheetKeys: string[] = [];
sheet.eachRow((r, i) => { if (i > 1) sheetKeys.push(String(r.getCell(COL.key).value ?? "").trim()); });
const missing = [...byKey.keys()].filter((k) => !sheetKeys.includes(k));
const extra = sheetKeys.filter((k) => !byKey.has(k));
// 중복 삽입(같은 행키가 2번) 검출 — .includes/.has는 개수를 안 세므로 별도 확인.
const seenKey = new Map<string, number>();
for (const k of sheetKeys) seenKey.set(k, (seenKey.get(k) ?? 0) + 1);
const dups = [...seenKey].filter(([, n]) => n > 1).map(([k]) => k);
if (missing.length || extra.length || dups.length) {
  console.error("❌ 행이 바뀌었다 (행 추가·삭제·복제·행키 수정 금지)");
  if (missing.length) console.error(`   없어진 행: ${missing.slice(0, 5).join(", ")}${missing.length > 5 ? ` 외 ${missing.length - 5}` : ""}`);
  if (extra.length) console.error(`   모르는 행: ${extra.slice(0, 5).join(", ")}${extra.length > 5 ? ` 외 ${extra.length - 5}` : ""}`);
  if (dups.length) console.error(`   중복된 행: ${dups.slice(0, 5).join(", ")}${dups.length > 5 ? ` 외 ${dups.length - 5}` : ""}`);
  process.exit(1);
}

// 2) 변경 수집 + 공유 충돌 검사
const byRef = new Map<string, Edit>();
const slotOf = new Map<string, string>();
const conflicts: string[] = [];
const skipped: string[] = [];

sheet.eachRow((xlRow, i) => {
  if (i === 1) return;
  const key = String(xlRow.getCell(COL.key).value ?? "").trim();
  const row = byKey.get(key)!;
  for (const slot of EDITABLE_SLOTS) {
    const cell: Cell | undefined = row.cells.find((c) => c.slot === slot);
    if (!cell) continue;
    const raw = cellText(xlRow.getCell(COL[slot]).value);
    if (raw === null) continue;                 // 자동연결(수식) 칸 — 대표칸에서 이미 읽었다
    if (cell.grade === "ro") {
      if (raw !== cell.raw) skipped.push(`${key} ${slot}(읽기전용)`);
      continue;
    }
    if (raw === cell.raw) continue;
    const where = `${key} ${slot}`;
    slotOf.set(cell.ref!, slot);
    const prev = byRef.get(cell.ref!);
    if (prev) {
      if (prev.to !== raw) conflicts.push(`${cell.ref}: "${prev.to}" (${prev.where[0]}) vs "${raw}" (${where})`);
      else prev.where.push(where);
    } else {
      byRef.set(cell.ref!, { ref: cell.ref!, from: cell.raw, to: raw, where: [where], bookShared: isBookShared(cell.ref!) });
    }
  }
});

if (conflicts.length) {
  console.error("❌ 공유 문장을 서로 다르게 고쳤다 (🟩 초록 테두리 칸은 한 곳만 고치면 전부 바뀐다)");
  conflicts.forEach((c) => console.error("   " + c));
  process.exit(1);
}

const edits = [...byRef.values()];
if (!edits.length) { console.log("변경 없음."); process.exit(0); }

// 자동연결(🟢) 칸을 보호 해제하고 직접 고친 경우 경고 — 대표칸이 안 바뀌고 추종칸만 바뀌면
// 그 편집은 공유 ref 전체(다른 분기 행)에 전파된다. 사용자는 "이 한 줄만"이라 오해할 수 있다.
const masters = masterPositions(theme);
for (const e of edits) {
  const m = masters.get(e.ref);
  if (!m) continue;
  const masterPos = `${m.rowKey} ${m.slot}`;
  if (!e.where.includes(masterPos) && e.where.length >= 1) {
    console.warn(`⚠️ 자동연결 칸을 직접 고쳤습니다: ${e.where[0]} — 이 문장은 대표칸(${masterPos})을 공유하는 모든 행에 함께 적용됩니다.`);
  }
}

const errs = validate(edits, slotOf);
if (errs.length) {
  console.error("❌ 고친 내용에 문제가 있다");
  errs.forEach((e) => console.error("   " + e));
  process.exit(1);
}

// 3) AST로 위치 특정 → 치환
const src = readFileSync(PALETTE, "utf8");
const sf = ts.createSourceFile(PALETTE, src, ts.ScriptTarget.Latest, true);
const root = findPalettesV2(sf);

type Splice = { start: number; end: number; text: string; ref: string };
const splices: Splice[] = [];
for (const e of edits) {
  const node = resolveNode(sf, root, e.ref);
  const current = node.text;
  if (current !== e.from) {
    console.error(`❌ ${e.ref}: 팔레트 원문이 워크북 생성 시점과 다르다 (그 사이 코드가 바뀐 듯)`);
    console.error(`   팔레트: "${current}"\n   워크북 기준: "${e.from}"`);
    console.error("   → 워크북을 다시 생성한 뒤 수정해 주세요.");
    process.exit(1);
  }
  splices.push({ start: node.getStart(sf), end: node.getEnd(), text: literalFor(node, e.to), ref: e.ref });
}

splices.sort((a, b) => b.start - a.start);
let out = src;
for (const s of splices) out = out.slice(0, s.start) + s.text + out.slice(s.end);

const bookHits = edits.filter((e) => e.bookShared);
console.log(`\n📝 ${theme} — 반영할 변경 ${edits.length}건`);
for (const e of edits) {
  console.log(`  ${e.bookShared ? "🟠" : "🟡"} ${e.ref}${e.where.length > 1 ? ` (${e.where.length}곳 공유)` : ""}`);
  console.log(`     - ${e.from}`);
  console.log(`     + ${e.to}`);
}
if (skipped.length) console.log(`\n⚠️ 읽기전용 칸 수정은 무시했다: ${skipped.join(", ")}`);

if (dry) { console.log("\n(--dry: 파일을 쓰지 않았다)"); process.exit(0); }

writeFileSync(PALETTE, out);
console.log(`\n✅ ${PALETTE} 수정 완료 (${splices.length}곳)`);
console.log("\n다음을 반드시 실행해 확인하세요:");
console.log("  npm test                                    # 전체 가드");
if (bookHits.length) {
  console.log(`  node scripts/gen_companion_book_sheet.ts ${theme}   # 🟠 ${bookHits.length}건이 책도 바꿨다 — 책 시트 재생성`);
}
console.log(`  node scripts/gen_companion_sheet.ts ${theme}         # 대본 시트 재생성`);
console.log(`  node scripts/gen_workbook.ts ${theme} <파일>          # 워크북 재생성(왕복 확인)`);

// ⚠️ 절대룰 #3: 팔레트는 Edge Function 번들에 들어간다 — 로컬 수정만으론 프로덕션 반영 안 됨.
//    배포는 main 머지 후(절대룰 #9). 여기선 '무엇을 배포해야 하는지'만 알린다.
console.log("\n🚀 프로덕션 반영 — 이 브랜치를 main에 머지한 뒤, 아래를 배포해야 카피가 실제로 바뀝니다:");
console.log("  node scripts/edge_deps.ts supabase/functions/_shared/prompts/companionPalette.ts   # 배포 대상 전수 확인");
console.log("  supabase functions deploy story-questions            # 챗 (항상 필요)");
if (bookHits.length) {
  console.log("  supabase functions deploy generate-preview-pages     # 미리보기 책 (🟠 편집이 책도 바꿈)");
  console.log("  supabase functions deploy chat-summary-titles        # 완주 요약·제목 (🟠 편집이 책도 바꿈)");
}
console.log("  (배포 후 실제 앱/curl로 반영 실측 — CLI 성공은 증거가 아님)");
