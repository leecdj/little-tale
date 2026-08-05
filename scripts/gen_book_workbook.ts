/**
 * gen_book_workbook.ts — 책 저작 → 편집용 엑셀 워크북.
 * 사용: node scripts/gen_book_workbook.ts [theme=nature | all] [출력경로 또는 폴더]
 *
 * 저작 원본이 단일 진실 · 워크북은 생성물. 편집장이 노란 칸만 고치고
 * `node scripts/apply_book_workbook.ts <파일>` 로 되돌려 넣는다.
 *
 * ## 어디에 두나 — `~/dev/wonder-words-ai-workbooks-book/`
 *
 * **리포 안에 넣지 않는다.** 워크북은 바이너리 생성물이라 diff가 안 되고, 저작 원본과 어긋난
 * 사본이 돌아다닌다. 실제로 한 번 커밋됐다가 "무관 워크북 파일 오커밋 제거(브랜치 오염)"로
 * 지워졌다(`fa2fa7c3`). 챗 워크북도 리포 밖 형제 폴더(`~/dev/wonder-words-ai-workbooks-v7/`)에
 * 살고 `_applied-YYYYMMDD/` · `_backup-…/` 로 판본을 관리한다 — 책도 같은 자리에 같은 모양으로 둔다.
 * (2026-08-05: 한 번 Desktop에 뽑았다가 "두 군데로 갈리면 어느 게 최신인지 꼬인다" — 편집장 지적으로 이관.)
 *
 * 시트 4장 = 한 권을 고칠 때 함께 어긋나는 것들을 한 파일에 둔다(결정 2-B):
 *   본문(120행 = 8권 × 15쪽) · 제목(8행 × 3) · 표지(8행) · 티저(8행)
 */
import ExcelJS from "exceljs";
import { mkdirSync, statSync, existsSync } from "node:fs";
import {
  THEMES, THEME_KO, SHEET, PREVIEW_HERO,
  bodyRows, titleRows, coverRows, teaserRows, previewOf,
  editableCells, fingerprint, bodyMasters,
} from "./book_workbook_map.ts";
import { paletteV2For } from "../supabase/functions/_shared/prompts/companionPalette.ts";

// ── 스타일 (챗 워크북과 같은 색 언어) ───────────────────────────────────────
const FILL = (argb: string): ExcelJS.FillPattern => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const YELLOW = FILL("FFFFF2CC");   // 🟡 편집 가능
const GRAY = FILL("FFF0F0F0");     // ⬜ 읽기전용
const CTX = FILL("FFEAF1F8");      // 📖 맥락(읽기전용)
const HEAD = FILL("FF44546A");
const BOOKHEAD = FILL("FFD9E2F3");  // 권이 바뀌는 첫 행 표시
const LINKED = FILL("FFE2F0D9");   // 🟢 자동연결 — 대표칸을 따라간다(수식)
const THIN: ExcelJS.Border = { style: "thin", color: { argb: "FFBFBFBF" } };
const GREEN_EDGE: ExcelJS.Border = { style: "medium", color: { argb: "FF3C8C40" } };
/** 열 번호 → 엑셀 열 문자. */
const colLetter = (n: number): string => String.fromCharCode(64 + n);
const TOPRULE: ExcelJS.Border = { style: "medium", color: { argb: "FF44546A" } };

type ColDef = { header: string; key: string; width: number; edit?: boolean };

function styleHeader(ws: ExcelJS.Worksheet): void {
  const head = ws.getRow(1);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.fill = HEAD;
  head.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  head.height = 28;
}

/** 편집 칸만 잠금 해제 + 색칠. 나머지는 잠근다(시트 보호와 한 쌍). */
function paint(ws: ExcelJS.Worksheet, cols: ColDef[], rowIdx: number, opts: { newBook: boolean }): void {
  const row = ws.getRow(rowIdx);
  row.alignment = { wrapText: true, vertical: "top" };
  cols.forEach((c, i) => {
    const xc = row.getCell(i + 1);
    xc.border = {
      top: opts.newBook ? TOPRULE : THIN, left: THIN, bottom: THIN, right: THIN,
    };
    if (c.edit) {
      xc.fill = YELLOW;
      xc.protection = { locked: false };
    } else {
      xc.fill = c.key === "preview" || c.key.startsWith("en_") ? CTX : GRAY;
      xc.protection = { locked: true };
    }
  });
}

export async function buildBookWorkbook(theme: string, outPath: string): Promise<Record<string, number>> {
  let linked = 0, masterCount = 0;
  const body = bodyRows(theme);
  const titles = titleRows(theme);
  const covers = coverRows(theme);
  const teasers = teaserRows(theme);

  const wb = new ExcelJS.Workbook();
  wb.creator = "gen_book_workbook.ts";

  // ── README ──
  const readme = wb.addWorksheet(SHEET.readme);
  readme.columns = [{ width: 20 }, { width: 108 }];
  const lines: Array<[string, string]> = [
    ["이 파일", `${THEME_KO[theme] ?? theme} 동화책 편집 워크북 — 8권(4시드 × 목표A/B) × 15쪽`],
    ["", ""],
    ["시트 4장", "본문 = 15쪽 산문 · 제목 = 완주 팝업 후보 3개 · 표지 = 미리보기 표지 장면 · 티저 = 미리보기 2문장"],
    ["", "네 시트는 같은 권을 다른 각도에서 봅니다. 본문에서 사건을 바꾸면 나머지 셋도 봐 주세요."],
    ["", ""],
    ["🟡 노랑", "여기만 고칩니다. 마음껏 고쳐도 됩니다."],
    ["⬜ 회색", "읽기 전용(권 정보·쪽 역할). 여기서는 못 고칩니다."],
    ["📖 파랑", "맥락. 이름을 넣어 본 미리보기와 표지 영어 그림 지시입니다 — 읽기 전용."],
    ["🟢 연두", "자동연결 칸. 같은 시드의 A/B 두 권이 **같은 문장**을 씁니다(놀이·걸림돌·되짚기·작별 쪽)."],
    ["", "   초록 테두리 대표칸 한 곳만 고치면 짝이 함께 바뀝니다 — 같은 문장을 두 번 고치지 않습니다."],
    ["", "   두 권을 서로 다르게 쓰고 싶으시면 말씀만 주세요(연결을 끊고 따로 열어 드립니다)."],
    ["", ""],
    ["본문 고칠 때", "① 한 칸이 한 쪽입니다. 칸 안에서 줄바꿈은 Alt+Enter(맥: Option+Enter)"],
    ["", "② 줄을 더하거나 지워도 됩니다 — 쪽 안에서는 자유입니다"],
    ["", "③ 행을 추가·삭제·정렬하지 마세요(행키가 짝을 찾는 열쇠입니다)"],
    ["", `④ {주인공:이가} 같은 중괄호와 %PLAY_ACT% 같은 퍼센트 토큰은 지우지 마세요`],
    ["", "   중괄호 = 아이가 지은 주인공 이름 자리 · 퍼센트 = 아이가 고른 말이 들어가는 자리입니다"],
    ["", "   퍼센트 토큰을 지우면 '아이 선택이 책에 반영되지 않는다'로 반려됩니다"],
    ["", "⑤ 대사는 큰따옴표로 씁니다. 대시(—)는 금지입니다"],
    ["", ""],
    ["제목", "3개가 서로 다른 순간을 가리켜야 합니다. 6~11음절 · 이름 토큰은 정확히 1개 · 느낌표 금지"],
    ["표지", "한국어 칸만 고칩니다. 인용부호·물음표·괄호는 그림에 글자로 새어 나가 금지입니다"],
    ["", "한국어를 고치면 옆의 영어 지시와 어긋납니다 — 반영할 때 '영어 재작성 필요'로 표시해 드립니다"],
    ["티저", "2문장(상황 + 과연 …까요?) · 56자 이내 · 주인공 이름은 훅에만 1회"],
    ["", ""],
    ["다 고친 뒤", `AI에게 파일을 주고 "반영해줘"라고 하면 됩니다 (node scripts/apply_book_workbook.ts <파일>)`],
    ["", "권 단위로 검사합니다 — 규칙에 걸린 권만 보류하고 나머지는 그대로 반영됩니다(보류 목록을 표로 드립니다)"],
    ["", ""],
    ["미리보기 이름", `${PREVIEW_HERO} (실제로는 아이가 지은 주인공 이름이 들어갑니다)`],
  ];
  lines.forEach(([a, b]) => readme.addRow([a, b]));
  readme.getRow(1).font = { bold: true, size: 13 };
  readme.eachRow((r) => { r.getCell(2).alignment = { wrapText: true, vertical: "top" }; });

  // ── ① 본문 ──
  const bodyCols: ColDef[] = [
    { header: "행키", key: "rowKey", width: 18 },
    { header: "시드", key: "seed", width: 5 },
    { header: "무대", key: "background", width: 10 },
    { header: "목표", key: "goal", width: 16 },
    { header: "쪽", key: "page", width: 4 },
    { header: "역할", key: "role", width: 12 },
    { header: "쪽 산문 (여기를 고칩니다)", key: "prose", width: 74, edit: true },
    { header: "📖 이름 넣어 본 모습", key: "preview", width: 60 },
  ];
  const ws = wb.addWorksheet(SHEET.body, { views: [{ state: "frozen", xSplit: 6, ySplit: 1 }] });
  ws.columns = bodyCols.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(ws);

  // 공유 쪽 — 대표칸 하나만 고치게 하고 나머지는 수식으로 따라가게 한다(두 번 고치기·조용한 갈라짐 방지).
  const masters = bodyMasters(theme);
  const rowIndexOf = new Map(body.map((r, i) => [r.rowKey, i + 2]));
  const PROSE_COL = bodyCols.findIndex((c) => c.key === "prose") + 1;

  body.forEach((r, i) => {
    const m = masters.get(r.rowKey)!;
    const isFollower = m.masterKey !== r.rowKey;
    ws.addRow({
      rowKey: r.rowKey, seed: r.seed, background: r.background, goal: r.goal,
      page: r.page, role: r.role, prose: r.prose, preview: r.preview,
    });
    const excelRow = i + 2;
    paint(ws, bodyCols, excelRow, { newBook: r.page === 1 });

    const cell = ws.getRow(excelRow).getCell(PROSE_COL);
    if (isFollower) {
      // 🟢 자동연결 — 대표칸을 가리키는 수식. 직접 입력하면 링크가 끊기므로 잠근다.
      const mRow = rowIndexOf.get(m.masterKey)!;
      cell.value = { formula: `${colLetter(PROSE_COL)}${mRow}`, result: r.prose };
      cell.fill = LINKED;
      cell.protection = { locked: true };
      cell.border = { ...cell.border, left: GREEN_EDGE, right: GREEN_EDGE };
      linked++;
    } else if (m.followers.length) {
      // ★대표칸 — 고치면 짝이 함께 바뀐다.
      cell.border = { ...cell.border, left: GREEN_EDGE, right: GREEN_EDGE };
      masterCount++;
    }
  });
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: bodyCols.length } };
  await ws.protect("", { selectLockedCells: true, selectUnlockedCells: true, autoFilter: true, formatColumns: true });

  // ── ② 제목 ──
  const titleCols: ColDef[] = [
    { header: "행키", key: "rowKey", width: 16 },
    { header: "무대", key: "background", width: 10 },
    { header: "목표", key: "goal", width: 18 },
    { header: "제목 1", key: "t0", width: 30, edit: true },
    { header: "제목 2", key: "t1", width: 30, edit: true },
    { header: "제목 3", key: "t2", width: 30, edit: true },
    { header: "📖 이름 넣어 본 모습", key: "preview", width: 52 },
  ];
  const wt = wb.addWorksheet(SHEET.title, { views: [{ state: "frozen", ySplit: 1 }] });
  wt.columns = titleCols.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(wt);
  titles.forEach((r, i) => {
    wt.addRow({
      rowKey: r.key, background: r.background, goal: r.goal,
      t0: r.titles[0], t1: r.titles[1], t2: r.titles[2],
      preview: r.titles.map(previewOf).join(" / "),
    });
    paint(wt, titleCols, i + 2, { newBook: r.branch === 0 });
  });
  await wt.protect("", { selectLockedCells: true, selectUnlockedCells: true, formatColumns: true });

  // ── ③ 표지 ──
  const coverCols: ColDef[] = [
    { header: "행키", key: "rowKey", width: 16 },
    { header: "무대", key: "background", width: 10 },
    { header: "목표", key: "goal", width: 18 },
    { header: "표지 장면 (한국어 — 여기를 고칩니다)", key: "action", width: 74, edit: true },
    { header: "📖 주인공 표정", key: "en_expr", width: 22 },
    { header: "📖 주인공 행동(영어 지시)", key: "en_action", width: 46 },
    { header: "📖 조연", key: "en_helpee", width: 40 },
  ];
  const wc = wb.addWorksheet(SHEET.cover, { views: [{ state: "frozen", ySplit: 1 }] });
  wc.columns = coverCols.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(wc);
  covers.forEach((r, i) => {
    const h = r.scene.helpee;
    wc.addRow({
      rowKey: r.key, background: r.background, goal: r.goal, action: r.action,
      en_expr: r.scene.heroExpression, en_action: r.scene.heroAction,
      en_helpee: h ? `${h.kind}: ${h.expression} / ${h.action}` : "— (주인공 단독)",
    });
    paint(wc, coverCols, i + 2, { newBook: r.branch === 0 });
  });
  await wc.protect("", { selectLockedCells: true, selectUnlockedCells: true, formatColumns: true });

  // ── ④ 티저 ──
  const teaserCols: ColDef[] = [
    { header: "행키", key: "rowKey", width: 16 },
    { header: "무대", key: "background", width: 10 },
    { header: "목표", key: "goal", width: 18 },
    { header: "티저 2문장 (여기를 고칩니다)", key: "text", width: 76, edit: true },
    { header: "📖 이름 넣어 본 모습", key: "preview", width: 62 },
    { header: "글자수", key: "len", width: 8 },
  ];
  const wte = wb.addWorksheet(SHEET.teaser, { views: [{ state: "frozen", ySplit: 1 }] });
  wte.columns = teaserCols.map((c) => ({ header: c.header, key: c.key, width: c.width }));
  styleHeader(wte);
  teasers.forEach((r, i) => {
    wte.addRow({
      rowKey: r.key, background: r.background, goal: r.goal, text: r.text,
      preview: previewOf(r.text), len: previewOf(r.text).length,
    });
    paint(wte, teaserCols, i + 2, { newBook: r.branch === 0 });
  });
  // 56자 초과 경고 — previewTeaserProse.test.ts의 MAX_LEN과 같은 숫자를 쓴다.
  //   (치환 후 길이가 기준이라 미리보기 열을 잰다. 한쪽만 바꾸면 엑셀이 거짓말을 한다.)
  wte.addConditionalFormatting({
    ref: `E2:E${teasers.length + 1}`,
    rules: [{
      type: "expression", priority: 1, formulae: ["LEN($E2)>56"],
      style: { fill: FILL("FFFFC7CE"), font: { color: { argb: "FF9C0006" }, bold: true } },
    }],
  });
  await wte.protect("", { selectLockedCells: true, selectUnlockedCells: true, formatColumns: true });

  // ── 기준값 지문 (숨김) ──
  //   "편집장이 고친 것"과 "그 사이 저작이 바뀐 것"을 구별하는 유일한 근거다.
  //   이 시트가 없으면 apply는 반영을 거부한다(fail-closed) — book_workbook_map.ts의 3자 대조 주석 참고.
  const wbase = wb.addWorksheet(SHEET.baseline);
  wbase.columns = [{ header: "행키", width: 20 }, { header: "칸", width: 8 }, { header: "지문", width: 20 }];
  for (const c of editableCells(theme)) wbase.addRow([c.rowKey, c.slot, fingerprint(c.value)]);
  wbase.state = "veryHidden";                       // 엑셀 UI에서 숨기기 취소로도 안 보인다
  await wbase.protect("", { selectLockedCells: false });

  wb.calcProperties.fullCalcOnLoad = true;
  await wb.xlsx.writeFile(outPath);
  return { 본문: body.length, 고칠칸: body.length - linked, 자동연결: linked, 제목: titles.length, 표지: covers.length, 티저: teasers.length };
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
//   재생성이 덮으면 그 노동은 사라진다. 그래서 이미 있는 파일 위에는 쓰지 않는다.
//   (반영을 먼저 하거나, 버려도 되면 --force.)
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
  console.log(`${out} — ${Object.entries(stat).map(([k, v]) => `${k} ${v}행`).join(" · ")}`);
}
