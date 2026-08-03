/**
 * gen_workbook.ts — 팔레트 → 편집용 엑셀 워크북.
 * 사용: node scripts/gen_workbook.ts [theme=adventure] [출력경로]
 *
 * 팔레트가 단일 진실 · 워크북은 생성물. 사용자가 노란/주황 칸만 고치고
 * `node scripts/apply_workbook.ts <파일>` 로 되돌려 넣는다.
 */
import ExcelJS from "exceljs";
import { buildRows, isBookShared, masterPositions, WORKBOOK_COLUMNS as COLUMNS, EDITABLE_SLOTS, COL_OF, type Cell, type Row } from "./workbook_map.ts";
import { PALETTES_V2 } from "./workbook_palette_bridge.ts";

const EDITABLE_KEYS = new Set<string>(EDITABLE_SLOTS);

// ── 챗 필드 ↔ 책 원문 필드 대응 (ADR-0010) ──────────────────────────────────
// 불규칙 복수형이라 표로 명시한다 (glimpseChat↔glimpses, echoChat↔echoes …).
const CHAT_TO_BOOK: Array<[RegExp, string]> = [
  [/\.senseChat$/, ".sense"],
  [/\.situationChatByExplore\[\d\]$/, ".situation"],
  [/\.situationChat$/, ".situation"],
  [/\.goalResultsChat\[(\d)\]$/, ".goalResults[$1]"],
  [/\.glimpseChat\[(\d)\]$/, ".glimpses[$1]"],
  [/\.climaxChat\[(\d)\]$/, ".climaxes[$1]"],
  [/\.echoChat\[(\d)\]$/, ".echoes[$1]"],
  [/\.bubbleChat$/, ".bubble"],
  [/\.crisisIntroChat$/, ".crisisIntro"],
  [/\.greetingsChat\[(\d)\]$/, ".greetings[$1]"],
  [/\.inviteChat$/, ".invite.bubble"],
  [/\.farewellSignalChat$/, ".farewellSignal"],
];

/** 이 챗 필드에 대응하는 책 원문 필드 경로 (없으면 undefined). */
export function bookCounterpartRef(ref: string): string | undefined {
  for (const [re, rep] of CHAT_TO_BOOK) {
    if (re.test(ref)) {
      // inviteChat은 형제가 아니라 invite.bubble — 접두(테마)만 남기고 교체.
      if (rep === ".invite.bubble" || rep === ".farewellSignal") return ref.replace(re, rep);
      return ref.replace(re, rep);
    }
  }
  return undefined;
}

/** 구조 경로로 팔레트 값을 읽는다. */
export function readByPath(path: string): string | undefined {
  const parts = path.split(/\.|\[(\d+)\]/).filter((s) => s !== undefined && s !== "");
  let cur: unknown = PALETTES_V2 as unknown;
  for (const p of parts) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[p];
  }
  return typeof cur === "string" ? cur : undefined;
}

// ── 스타일 ──────────────────────────────────────────────────────────────────
const FILL = (argb: string): ExcelJS.FillPattern => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const YELLOW = FILL("FFFFF2CC");   // 🟡 챗 전용 — 고쳐도 책 불변
const ORANGE = FILL("FFFAD4B4");   // 🟠 챗·책 공용 — 고치면 책도 바뀐다
const GRAY = FILL("FFF0F0F0");     // ⬜ 읽기전용
const LINKED = FILL("FFE2F0D9");   // 🟢 자동연결 — 대표칸을 따라간다(수식)
const BOOKCOL = FILL("FFEAF1F8");  // 📖 책 원문 참고
const OVERLEN = FILL("FFFFC7CE");  // 🔴 길이 초과 경고(조건부 서식) — 게이트와 같은 숫자를 쓴다
const HEAD = FILL("FF44546A");
const THIN: ExcelJS.Border = { style: "thin", color: { argb: "FFBFBFBF" } };
const GREEN_EDGE: ExcelJS.Border = { style: "medium", color: { argb: "FF3C8C40" } };


function cellOf(row: Row, slot: string): Cell | undefined {
  return row.cells.find((c) => c.slot === slot);
}

/** 열 번호 → 엑셀 열 문자 (A, B, … M). */
const colLetter = (n: number): string => String.fromCharCode(64 + n);

export async function buildWorkbook(theme: string, outPath: string): Promise<{ rows: number; editable: number; linked: number }> {
  const rows = buildRows(theme);

  // 같은 필드를 여러 행이 공유하는지 — 대표칸 1곳만 편집 가능하게 하고 나머지는 수식으로 잇는다.
  const refCount = new Map<string, number>();
  for (const r of rows) for (const c of r.cells) if (c.ref) refCount.set(c.ref, (refCount.get(c.ref) ?? 0) + 1);

  // 각 ref의 **대표칸**(첫 등장 위치) — 나머지 행은 여기를 =수식으로 가리킨다. (apply와 공유 소스)
  const master = new Map<string, { row: number; col: number; key: string }>();
  for (const [ref, m] of masterPositions(theme)) master.set(ref, { row: m.rowIndex + 2, col: COL_OF[m.slot], key: m.rowKey });

  const wb = new ExcelJS.Workbook();
  wb.creator = "gen_workbook.ts";

  // ── README ──
  const readme = wb.addWorksheet("README");
  readme.columns = [{ width: 22 }, { width: 110 }];
  const lines: Array<[string, string]> = [
    ["이 파일", `companion 챗 편집 워크북 — 테마 ${theme} (4시드 × 목표A/B × 동료a/b × Q1~Q10 = 160행)`],
    ["", ""],
    ["🟡 노랑", "챗 전용. 마음껏 고치세요 — 동화책 20페이지는 바뀌지 않습니다."],
    ["🟠 주황", "챗과 동화책이 같은 문장을 씁니다. 고치면 책도 함께 바뀝니다(의도한 거면 OK)."],
    ["⬜ 회색", "읽기 전용. 여러 문장이 자동 조립된 칸이라 여기서는 못 고칩니다(메모에 어디서 고치는지 적어둠)."],
    ["🟢 연두", "자동연결 칸. 대표칸을 그대로 따라갑니다(수식) — 대표칸을 고치면 여기가 즉시 같이 바뀝니다."],
    ["★대표칸", "같은 문장이 여러 곳에 쓰일 때 **고칠 수 있는 단 한 곳**. 메모에 몇 곳이 따라오는지 적혀 있습니다."],
    ["🔴 빨강", "길이 초과 경고. 타이핑하는 동안 켜집니다 — 버블·질문·결과문은 공백 빼고 50자, 카드는 이모지 뺀 뒤 18자."],
    ["", "   빨간 채로 넘기면 반영할 때 테스트가 막습니다. 일부러 길게 쓰신 거면 그렇다고 말씀만 주세요(예외로 기록합니다)."],
    ["📖 책 원문 열", "기본 숨김. 챗 검수에는 필요 없어서 감춰 뒀습니다(열 머리글 우클릭 → 숨기기 취소로 볼 수 있음)."],
    ["", "⚠️ 챗을 고쳐도 동화책 문장이 따라 바뀌지는 않습니다 — 둘은 일부러 따로 씁니다(챗은 짧게, 책은 풍부하게)."],
    ["", "   책이 같이 바뀌는 경우는 🟠 주황 칸뿐입니다. 책 본문 다듬기는 별도 라운드로 진행합니다."],
    ["", ""],
    ["고칠 때 규칙", "① 행을 추가·삭제·정렬하지 마세요(행키가 짝을 찾는 열쇠입니다)"],
    ["", "② {이름}·{주인공} 같은 중괄호 토큰은 지우지 마세요 — 아이 이름이 들어가는 자리입니다"],
    ["", "③ 카드 문구는 이모지 1개 + 18자 이내가 기준입니다"],
    ["", "④ 질문 칸은 물음표로 끝나야 합니다"],
    ["", "⑤ 조사(을/를·이/가)·맞춤법 자동결합은 신경 쓰지 마세요 — 코드가 처리합니다"],
    ["", ""],
    ["다 고친 뒤", `AI에게 파일을 주고 "반영해줘"라고 하면 됩니다 (node scripts/apply_workbook.ts <파일>)`],
    ["", "반영 시 자동 검사: 행키 일치 · 공유 문장 충돌 · 토큰 보존 · 책 불변 · 전체 테스트"],
  ];
  lines.forEach(([a, b]) => readme.addRow([a, b]));
  readme.getRow(1).font = { bold: true, size: 13 };
  readme.eachRow((r) => { r.getCell(2).alignment = { wrapText: true, vertical: "top" }; });

  // ── 턴 시트 ──
  const ws = wb.addWorksheet(theme, { views: [{ state: "frozen", xSplit: 6, ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = HEAD;
  head.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  head.height = 28;

  let editable = 0, linked = 0;
  rows.forEach((row, rowIdx) => {
    const excelRow = rowIdx + 2;
    const notes: string[] = [];
    const get = (slot: string) => cellOf(row, slot);
    const bookOf = (slot: string): string => {
      const c = get(slot);
      if (!c?.ref) return "";
      if (isBookShared(c.ref)) return "⚠️ 챗과 같은 문장을 책도 사용";
      const bref = bookCounterpartRef(c.ref);
      if (!bref) return "— (챗 전용)";
      return readByPath(bref) ?? "— (책 원문 없음)";
    };

    const xl = ws.addRow({
      key: row.key, seed: row.seed, branch: row.branch, helper: row.helper, q: row.q, role: row.role,
      bubble1: get("bubble1")?.raw ?? "", bubble1_book: bookOf("bubble1"),
      bubble2: get("bubble2")?.raw ?? "", bubble2_book: bookOf("bubble2"),
      question: get("question")?.raw ?? "",
      cardA: get("cardA")?.raw ?? "", cardAResult: get("cardAResult")?.raw ?? "",
      cardB: get("cardB")?.raw ?? "", cardBResult: get("cardBResult")?.raw ?? "",
      note: "",
    });
    xl.alignment = { wrapText: true, vertical: "top" };

    COLUMNS.forEach((col, i) => {
      const xc = xl.getCell(i + 1);
      xc.border = { top: THIN, left: THIN, bottom: THIN, right: THIN };
      if (!EDITABLE_KEYS.has(col.key)) {
        xc.protection = { locked: true };
        if (col.key.endsWith("_book")) xc.fill = BOOKCOL;
        else if (col.key !== "note") xc.fill = GRAY;
        return;
      }
      const c = get(col.key)!;
      if (c.grade === "ro") {
        xc.fill = GRAY;
        xc.protection = { locked: true };
        if (c.note) notes.push(`${col.header}: ${c.note}`);
        return;
      }
      const n = c.ref ? refCount.get(c.ref) ?? 1 : 1;
      const m = c.ref ? master.get(c.ref) : undefined;
      const isFollower = !!m && !(m.row === excelRow && m.col === i + 1);

      if (isFollower) {
        // 🟢 자동연결 — 대표칸을 가리키는 수식. 여기 직접 입력하면 링크가 끊기므로 잠근다.
        xc.value = { formula: `${colLetter(m!.col)}${m!.row}`, result: c.raw };
        xc.fill = LINKED;
        xc.protection = { locked: true };
        xc.border = { ...xc.border, left: GREEN_EDGE, right: GREEN_EDGE };
        notes.push(`${col.header}: 🟢 자동연결 ← ${m!.key}`);
        linked++;
        return;
      }

      xc.fill = c.grade === "editBook" ? ORANGE : YELLOW;
      xc.protection = { locked: false };
      editable++;
      if (n > 1) {
        xc.border = { ...xc.border, left: GREEN_EDGE, right: GREEN_EDGE };
        notes.push(`${col.header}: ★대표칸 — 고치면 ${n - 1}곳이 따라 바뀐다`);
      }
      if (c.note) notes.push(`${col.header}: ${c.note}`);
    });
    xl.getCell(COLUMNS.length).value = notes.join(" · ");
    xl.getCell(COLUMNS.length).protection = { locked: true };
    xl.getCell(COLUMNS.length).fill = GRAY;
  });

  // ── 길이 초과 경고 (조건부 서식) ────────────────────────────────────────
  // [왜 2026-08-03] 게이트가 길이를 보는 건 **적용한 뒤**다. 편집장은 다 쓰고 넘긴 다음에야
  //   "40자 넘었다"는 말을 들었고, 그때는 이미 문장을 되돌리거나 기준선을 올리는 선택뿐이었다.
  //   실제로 워크북 v7 라운드에서 26문장이 그렇게 걸렸다. 원인은 "길다"가 아니라 **늦게 안다**이다.
  //   → 쓰는 순간 셀이 빨개지면, 남는 건 "보고도 길게 쓴다"는 의식적 결정뿐이다(그건 막을 게 아니다).
  //   숫자는 companionAuthoredRun.test.ts의 BUBBLE_MAX(50) · companionPalette.test.ts의 display 18자와
  //   같아야 한다. 한쪽만 바꾸면 엑셀이 거짓말을 한다.
  const last = rows.length + 1;
  const warn = (cols: number[], f: (a: string) => string) => {
    for (const col of cols) {
      const L = colLetter(col);
      ws.addConditionalFormatting({
        ref: `${L}2:${L}${last}`,
        rules: [{
          type: "expression", priority: col, formulae: [f(`${L}2`)],
          style: { fill: OVERLEN, font: { color: { argb: "FF9C0006" }, bold: true } },
        }],
      });
    }
  };
  // 버블·질문·결과문 — 공백 제외 50자 (결과문은 다음 턴의 첫 버블이 된다)
  warn([7, 9, 11, 13, 15], (a) => `LEN(SUBSTITUTE(${a}," ",""))>50`);
  // 카드 — 선두 이모지를 뗀 뒤 18자 (빈 칸·공백 없는 값은 IFERROR로 무시)
  warn([12, 14], (a) => `IFERROR(LEN(MID(${a},FIND(" ",${a})+1,999))>18,FALSE)`);

  // 📖 책 원문 열은 **숨긴다**(삭제 아님 — 지우면 열 번호가 밀려 apply가 엉뚱한 칸을 읽는다).
  //   챗 카피 검수 라운드에서는 소음이고, 🟠(챗·책 공용) 경고는 셀 주황색이 이미 담당한다.
  //   필요하면 엑셀에서 열 머리글 우클릭 → 숨기기 취소로 언제든 다시 볼 수 있다.
  for (const key of ["bubble1_book", "bubble2_book"]) ws.getColumn(COL_OF[key]).hidden = true;

  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLUMNS.length } };
  // 수식(자동연결) 칸이 파일을 열자마자 계산되게 — 엑셀이 캐시 결과를 믿고 넘어가지 않도록.
  wb.calcProperties.fullCalcOnLoad = true;
  // 시트 보호 — 잠금 해제한 노랑/주황 칸만 편집 가능. 비밀번호 없음(해제 자유, 실수 방지용).
  await ws.protect("", { selectLockedCells: true, selectUnlockedCells: true, autoFilter: true });

  await wb.xlsx.writeFile(outPath);
  return { rows: rows.length, editable, linked };
}

const theme = process.argv[2] ?? "adventure";
const out = process.argv[3] ?? `companion-workbook-${theme}.xlsx`;
if (!(theme in PALETTES_V2)) {
  console.error(`알 수 없는 테마: ${theme} (가능: ${Object.keys(PALETTES_V2).join(", ")})`);
  process.exit(1);
}
const stat = await buildWorkbook(theme, out);
console.log(`${out} written — ${stat.rows}행 · 편집 ${stat.editable}칸 · 자동연결 ${stat.linked}칸`);
