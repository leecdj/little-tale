/**
 * gen_book_workbook.ts — 책 본문 저작 → 편집용 엑셀 워크북.
 * 사용: node scripts/gen_book_workbook.ts [theme=nature | all] [출력경로 또는 폴더] [--force]
 *
 * 저작 원본이 단일 진실 · 워크북은 생성물. 편집장이 노란 칸만 고치고
 * `node scripts/apply_book_workbook.ts <파일>` 로 되돌려 넣는다.
 *
 * ## 어디에 두나 — `~/dev/wonder-words-ai-workbooks-book/`
 *
 * **리포 안에 넣지 않는다.** 워크북은 바이너리 생성물이라 diff가 안 되고, 저작 원본과 어긋난
 * 사본이 돌아다닌다. 실제로 한 번 커밋됐다가 "무관 워크북 파일 오커밋 제거(브랜치 오염)"로
 * 지워졌다(`fa2fa7c3`). 챗 워크북도 리포 밖 형제 폴더(`~/dev/wonder-words-ai-workbooks-v7/`)에
 * 살고 `_applied-YYYYMMDD/` 로 판본을 관리한다 — 책도 같은 자리에 같은 모양으로 둔다.
 *
 * ## 시트는 하나다 (편집장 판정 2026-08-05)
 *
 * 제목·표지 곤경·티저까지 4시트로 냈다가 **"동화책 페이지만 남겨라"** 로 정정됐다.
 * 남는 것은 본문 120행(8권 × 15쪽) + README + 숨김 기준값.
 */
import ExcelJS from "exceljs";
import { mkdirSync, statSync, existsSync } from "node:fs";
import {
  THEMES, THEME_KO, SHEET, PREVIEW_HERO,
  bodyRows, bodyMasters, editableCells, fingerprint,
} from "./book_workbook_map.ts";
import { paletteV2For } from "../supabase/functions/_shared/prompts/companionPalette.ts";

// ── 스타일 (챗 워크북과 같은 색 언어) ───────────────────────────────────────
const FILL = (argb: string): ExcelJS.FillPattern => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const YELLOW = FILL("FFFFF2CC");   // 🟡 편집 가능
const GRAY = FILL("FFF0F0F0");     // ⬜ 읽기전용
const CTX = FILL("FFEAF1F8");      // 📖 맥락(읽기전용)
const HEAD = FILL("FF44546A");
const LINKED = FILL("FFE2F0D9");   // 🟢 자동연결 — 대표칸을 따라간다(수식)
const THIN: ExcelJS.Border = { style: "thin", color: { argb: "FFBFBFBF" } };
const GREEN_EDGE: ExcelJS.Border = { style: "medium", color: { argb: "FF3C8C40" } };
const TOPRULE: ExcelJS.Border = { style: "medium", color: { argb: "FF44546A" } };

/** 열 번호 → 엑셀 열 문자. */
const colLetter = (n: number): string => String.fromCharCode(64 + n);

type ColDef = { header: string; key: string; width: number; edit?: boolean };

const COLS: ColDef[] = [
  { header: "행키", key: "rowKey", width: 18 },
  { header: "시드", key: "seed", width: 5 },
  { header: "무대", key: "background", width: 10 },
  { header: "목표", key: "goal", width: 16 },
  { header: "쪽", key: "page", width: 4 },
  { header: "역할", key: "role", width: 12 },
  { header: "쪽 산문 (여기를 고칩니다)", key: "prose", width: 78, edit: true },
  { header: "📖 이름 넣어 본 모습", key: "preview", width: 62 },
];

export async function buildBookWorkbook(theme: string, outPath: string): Promise<Record<string, number>> {
  const body = bodyRows(theme);
  let linked = 0;

  const wb = new ExcelJS.Workbook();
  wb.creator = "gen_book_workbook.ts";

  // ── README ──
  const readme = wb.addWorksheet(SHEET.readme);
  readme.columns = [{ width: 20 }, { width: 108 }];
  const lines: Array<[string, string]> = [
    ["이 파일", `${THEME_KO[theme] ?? theme} 동화책 본문 — 8권(4시드 × 목표A/B) × 15쪽`],
    ["", ""],
    ["🟡 노랑", "여기만 고칩니다. 이야기에 맞게 마음껏 고쳐도 됩니다."],
    ["🟢 연두", "자동연결 칸. 같은 시드의 A/B 두 권이 **같은 문장**을 씁니다(놀이·걸림돌·되짚기·작별 쪽)."],
    ["", "   초록 테두리 대표칸 한 곳만 고치면 짝이 함께 바뀝니다 — 같은 문장을 두 번 고치지 않습니다."],
    ["", "   두 권을 서로 다르게 쓰고 싶으시면 말씀만 주세요(연결을 끊고 따로 열어 드립니다)."],
    ["⬜ 회색", "읽기 전용(권 정보·쪽 역할)."],
    ["📖 파랑", "이름을 넣어 본 모습 — 읽기 전용."],
    ["", ""],
    ["고칠 때 규칙", "① 한 칸이 한 쪽입니다. 칸 안에서 줄바꿈은 Alt+Enter(맥: Option+Enter)"],
    ["", "② 줄을 더하거나 지워도 됩니다 — 쪽 안에서는 자유입니다"],
    ["", "③ 행을 추가·삭제·정렬하지 마세요(행키가 짝을 찾는 열쇠입니다)"],
    ["", "④ {주인공:이가} 중괄호와 %PLAY_ACT% 퍼센트 토큰은 지우지 마세요"],
    ["", "   중괄호 = 아이가 지은 주인공 이름 자리 · 퍼센트 = 아이가 고른 말이 들어가는 자리입니다"],
    ["", "   퍼센트 토큰을 지우면 '아이 선택이 책에 반영되지 않는다'로 반려됩니다"],
    ["", "⑤ 대사는 큰따옴표로 씁니다. 대시(—)는 금지입니다"],
    ["", ""],
    ["쪽 역할", "1 무대도착 · 2 놀이 · 3 발견 · 4 곤경 · 5 결심조력자 · 6 이동 · 7 걸림돌 · 8 본무대"],
    ["", "9 위기 · 10 착지 · 11 절정 · 12 축하 · 13 회수 · 14 되짚기 · 15 작별"],
    ["", ""],
    ["다 고친 뒤", `AI에게 "반영해줘"라고 하면 됩니다 (node scripts/apply_book_workbook.ts <파일>)`],
    ["", "권 단위로 검사합니다 — 규칙에 걸린 권만 보류하고 나머지는 그대로 반영됩니다"],
    ["", ""],
    ["미리보기 이름", `${PREVIEW_HERO} (실제로는 아이가 지은 주인공 이름이 들어갑니다)`],
    ["제목·표지·티저", "이 파일에 없습니다. 본문에서 **사건 자체**를 바꾸셨으면 말씀해 주세요 — 그 셋도 함께 손봅니다."],
  ];
  lines.forEach(([a, b]) => readme.addRow([a, b]));
  readme.getRow(1).font = { bold: true, size: 13 };
  readme.eachRow((r) => { r.getCell(2).alignment = { wrapText: true, vertical: "top" }; });

  // ── 본문 ──
  const ws = wb.addWorksheet(SHEET.body, { views: [{ state: "frozen", xSplit: 6, ySplit: 1 }] });
  ws.columns = COLS.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = HEAD;
  head.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  head.height = 28;

  const masters = bodyMasters(theme);
  const rowIndexOf = new Map(body.map((r, i) => [r.rowKey, i + 2]));
  const PROSE_COL = COLS.findIndex((c) => c.key === "prose") + 1;

  body.forEach((r, i) => {
    const excelRow = i + 2;
    ws.addRow({
      rowKey: r.rowKey, seed: r.seed, background: r.background, goal: r.goal,
      page: r.page, role: r.role, prose: r.prose, preview: r.preview,
    });

    const row = ws.getRow(excelRow);
    row.alignment = { wrapText: true, vertical: "top" };
    COLS.forEach((c, ci) => {
      const xc = row.getCell(ci + 1);
      xc.border = { top: r.page === 1 ? TOPRULE : THIN, left: THIN, bottom: THIN, right: THIN };
      if (c.edit) {
        xc.fill = YELLOW;
        xc.protection = { locked: false };
      } else {
        xc.fill = c.key === "preview" ? CTX : GRAY;
        xc.protection = { locked: true };
      }
    });

    const m = masters.get(r.rowKey)!;
    const cell = row.getCell(PROSE_COL);
    if (m.masterKey !== r.rowKey) {
      // 🟢 자동연결 — 대표칸을 가리키는 수식. 직접 입력하면 링크가 끊기므로 잠근다.
      cell.value = { formula: `${colLetter(PROSE_COL)}${rowIndexOf.get(m.masterKey)!}`, result: r.prose };
      cell.fill = LINKED;
      cell.protection = { locked: true };
      cell.border = { ...cell.border, left: GREEN_EDGE, right: GREEN_EDGE };
      linked++;
    } else if (m.followers.length) {
      // ★대표칸 — 고치면 짝이 함께 바뀐다.
      cell.border = { ...cell.border, left: GREEN_EDGE, right: GREEN_EDGE };
    }
  });

  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: COLS.length } };
  await ws.protect("", { selectLockedCells: true, selectUnlockedCells: true, autoFilter: true, formatColumns: true });

  // ── 기준값 지문 (숨김) ──
  //   "편집장이 고친 것"과 "그 사이 저작이 바뀐 것"을 구별하는 유일한 근거다.
  //   이 시트가 없으면 apply는 반영을 거부한다(fail-closed).
  const wbase = wb.addWorksheet(SHEET.baseline);
  wbase.columns = [{ header: "행키", width: 20 }, { header: "칸", width: 8 }, { header: "지문", width: 20 }];
  for (const c of editableCells(theme)) wbase.addRow([c.rowKey, c.slot, fingerprint(c.value)]);
  wbase.state = "veryHidden";
  await wbase.protect("", { selectLockedCells: false });

  wb.calcProperties.fullCalcOnLoad = true;
  await wb.xlsx.writeFile(outPath);
  return { 본문: body.length, 고칠칸: body.length - linked, 자동연결: linked };
}

// ── CLI ─────────────────────────────────────────────────────────────────────
const arg = process.argv[2] ?? "nature";
const dest = process.argv[3] && !process.argv[3].startsWith("--") ? process.argv[3] : undefined;
const force = process.argv.includes("--force");
const themes = arg === "all" ? [...THEMES] : [arg];

for (const theme of themes) {
  if (!paletteV2For(theme)) {
    console.error(`알 수 없는 테마: ${theme} (가능: ${THEMES.join(", ")})`);
    process.exit(1);
  }
}

const isDir = dest ? (existsSync(dest) && statSync(dest).isDirectory()) || themes.length > 1 : false;
if (isDir && dest) mkdirSync(dest, { recursive: true });

// 🔴 **덮어쓰기 차단** — 워크북은 리포 밖이라 git이 못 되살린다.
//   저작 원본은 언제든 `git checkout`으로 복구되지만, 편집장이 몇 시간 고친 xlsx를
//   재생성이 덮으면 그 노동은 사라진다.
const targets = themes.map((theme) => ({
  theme,
  // 파일명은 챗 워크북과 같은 순서(테마 먼저) — 한 폴더에서 섞여도 정렬이 맞는다.
  out: !dest ? `${theme}-book.xlsx`
    : isDir ? `${dest.replace(/\/$/, "")}/${theme}-book.xlsx`
    : dest,
}));

const existing = targets.filter((t) => existsSync(t.out));
if (existing.length && !force) {
  console.error(`❌ 이미 있는 워크북을 덮어쓰지 않는다 (${existing.length}개) — 편집장이 고치는 중일 수 있다`);
  for (const t of existing) console.error(`   ${t.out}`);
  console.error("\n   고친 게 있으면 먼저 반영:  node scripts/apply_book_workbook.ts <파일.xlsx>");
  console.error("   고친 게 없으면 다시 뽑기:  같은 명령에 --force");
  process.exit(1);
}

for (const { theme, out } of targets) {
  const stat = await buildBookWorkbook(theme, out);
  console.log(`${out} — ${Object.entries(stat).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
}
