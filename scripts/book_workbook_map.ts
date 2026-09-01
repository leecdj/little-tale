/**
 * book_workbook_map.ts — 책 본문(권 × 쪽) ↔ 저작 원본의 **키 정의**.
 *
 * 왕복 편집(엑셀 ↔ 후보 JSON)의 한 곳. gen_book_workbook(쓰기)과 apply_book_workbook(읽기)이
 * 같은 맵을 쓴다. 챗 워크북(workbook_map.ts)과 같은 모양이지만 다루는 물건이 다르다:
 *
 *   챗  — 한 턴의 칸 수가 고정(버블1·버블2·질문·카드A·카드B) → 한 행 = 한 칸
 *   책  — 줄을 더하고 지우는 것 자체가 저작 → **한 행 = 한 쪽**(편집장 판정 2026-08-05)
 *
 * ## 본문만 다룬다 (편집장 판정 2026-08-05)
 *
 * 처음에는 제목·표지 곤경·티저까지 4시트로 냈다. 편집장이 실물을 보고 **"동화책 페이지만
 * 남겨라"** 로 정정했다 — 한 파일에서 네 가지를 오가는 것이 검수를 느리게 했다.
 * 그 셋은 저작 자리가 각각 다른 TS 테이블이라 엑셀에서 빼면 AST 치환도 통째로 빠진다.
 * 여기 남는 경로는 하나다: **후보 JSON을 고치고 `gen_book_prose.ts`를 다시 돌린다.**
 *
 *   docs/content/book-prose-candidates/{theme}-s{seed}{A|B}-<장수>p.json   ← 저작 원본(진실)
 *   supabase/functions/_shared/prompts/companionBookProse.ts           ← 생성물(손대지 않는다)
 *
 * ⚠️ 본문에서 **사건 자체**를 바꾸면 제목·표지·티저가 어긋난다. 그건 워크북 밖에서 챙긴다.
 */
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
/* 역할표도 장수에 딸린다 — 15장은 「무대 도착·놀이…」 15칸, 10장은 「무대+놀이·발견…」 10칸이다. */
import { pageRolesFor } from "../supabase/functions/_shared/pageMap10.ts";
import { STORYBOOK_PAGE_COUNT } from "../supabase/functions/_shared/storyPageCount.ts";
import { paletteV2For, goalPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { subNameTokens } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { proseFileName } from "./bookProseFiles.ts";

export const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;
export const THEME_KO: Record<string, string> = {
  adventure: "모험", family: "가족", friendship: "우정", growth: "성장", magic: "마법", nature: "자연",
};
export const CAND_DIR = "docs/content/book-prose-candidates";

/** 워크북 미리보기에 쓰는 표준 이름 — 실제 이름은 런타임에 아이 것으로 치환된다. */
export const PREVIEW_HERO = "별이";

export type Branch = 0 | 1;
export const branchLetter = (b: Branch): "A" | "B" => (b ? "B" : "A");

/** 권 키. */
export const bookKey = (theme: string, seed: number, branch: Branch): string =>
  `${theme}.s${seed}${branchLetter(branch)}`;

/** 쪽 행키 — 엑셀 행과 저작 원본을 잇는 유일한 열쇠. */
export const pageKey = (theme: string, seed: number, branch: Branch, page: number): string =>
  `${bookKey(theme, seed, branch)}.p${page}`;

export const candPath = (theme: string, seed: number, branch: Branch): string =>
  `${CAND_DIR}/${proseFileName(`${theme}-s${seed}${branchLetter(branch)}`)}`;

export type Candidate = {
  theme: string;
  background: string;
  branch?: Branch;
  label?: string;
  pages: string[];
};

export function loadCandidate(theme: string, seed: number, branch: Branch): Candidate | null {
  const p = candPath(theme, seed, branch);
  if (!existsSync(p)) return null;
  return JSON.parse(readFileSync(p, "utf8")) as Candidate;
}

/** 한 권의 신원 — 맥락 열이 쓴다. */
export type BookId = {
  key: string;
  theme: string;
  themeKo: string;
  seed: number;
  branch: Branch;
  background: string;   // 무대
  goal: string;         // 아이가 Q3에서 고른 목표
};

export function booksOf(theme: string): BookId[] {
  const p = paletteV2For(theme);
  const out: BookId[] = [];
  for (let seed = 0; seed < 4; seed++) {
    const goals = goalPairForSeed(theme, seed);
    for (const branch of [0, 1] as const) {
      out.push({
        key: bookKey(theme, seed, branch),
        theme,
        themeKo: THEME_KO[theme] ?? theme,
        seed,
        branch,
        background: p?.backgrounds?.[seed] ?? "",
        goal: goals[branch]?.label ?? "",
      });
    }
  }
  return out;
}

/** 이름 토큰만 치환한 미리보기. 아이 선택 슬롯(%…%)은 **일부러 남긴다** —
 *  그 자리에 무엇이 들어갈지는 아이가 정하므로, 지우면 편집장이 슬롯을 잃은 걸 못 본다. */
export const previewOf = (s: string): string => subNameTokens(s, "", PREVIEW_HERO);

// ── 본문 행 ─────────────────────────────────────────────────────────────────

export type BodyRow = BookId & {
  rowKey: string;
  page: number;      // 1..15
  role: string;
  prose: string;     // 편집 대상 (여러 줄)
  preview: string;   // 읽기전용
};

export function bodyRows(theme: string): BodyRow[] {
  const out: BodyRow[] = [];
  for (const b of booksOf(theme)) {
    const cand = loadCandidate(theme, b.seed, b.branch);
    if (!cand) continue;
    if (cand.pages.length !== STORYBOOK_PAGE_COUNT) {
      throw new Error(`${candPath(theme, b.seed, b.branch)}: ${cand.pages.length}쪽 (${STORYBOOK_PAGE_COUNT} 아님)`);
    }
    cand.pages.forEach((prose, i) => {
      out.push({
        ...b,
        background: cand.background || b.background,
        rowKey: pageKey(theme, b.seed, b.branch, i + 1),
        page: i + 1,
        role: pageRolesFor(STORYBOOK_PAGE_COUNT)[i] ?? "",
        prose,
        preview: previewOf(prose),
      });
    });
  }
  return out;
}

// ── 공유 쪽(대표칸) ─────────────────────────────────────────────────────────
//
// 실측 2026-08-05: 720쪽 중 **유니크 문장은 623개**다. 97쌍이 같은 문장을 쓰는데
// **전부 같은 시드의 A/B 분기**이고(시드를 건너뛴 공유 0), p2(놀이)·p7(걸림돌)·
// p14(되짚기)·p15(작별)에 몰려 있다 — 무대가 같고 목표와 무관한 쪽이라 일부러 공유한 것이다.
//
// 이걸 두 칸으로 보여 주면 편집장이 같은 문장을 두 번 고쳐야 하고, 다르게 고치면
// **조용히 갈라진다**(A는 고쳐지고 B는 옛 문장으로 남는다). 챗 워크북이 같은 문제를
// 대표칸(★)+자동연결(🟢 수식)로 풀었다 — 책도 같은 모양으로 한다.

export type MasterInfo = { masterKey: string; followers: string[] };

/** 행키 → 그 문장의 대표 행키. 대표칸 자신도 자기를 가리킨다. */
export function bodyMasters(theme: string): Map<string, MasterInfo> {
  const byText = new Map<string, string[]>();
  for (const r of bodyRows(theme)) byText.set(r.prose, [...(byText.get(r.prose) ?? []), r.rowKey]);

  const out = new Map<string, MasterInfo>();
  for (const keys of byText.values()) {
    const [masterKey, ...followers] = keys;   // bodyRows 순서 = 시드→분기→쪽이라 A가 먼저다
    for (const k of keys) out.set(k, { masterKey, followers });
  }
  return out;
}

// ── 기준값(baseline) — 왜 필요한가 ──────────────────────────────────────────
//
// 🔴 2026-08-05 실사고: 워크북을 뽑아 둔 사이 **다른 작업이 저작을 바꿨다**(`8d3b8395` 제목
//    표시 순서 변경). 옛 워크북으로 반영하자 편집장이 **건드리지도 않은 칸**이 옛 값으로
//    되돌아갔다 — 머지된 변경이 조용히 사라진 것이다.
//
// 원인은 "무엇을 고쳤나"를 **리포 현재값과 비교**해 판정한 것이다. 워크북이 만들어진 시점의
// 값을 모르면 "편집장이 고친 것"과 "그 사이 리포가 바뀐 것"을 구별할 수 없다.
//
// 그래서 워크북은 제 생성 시점의 값 지문을 숨김 시트에 싣고, apply는 **3자 대조**를 한다:
//   기준(워크북 생성 시점) · 편집장(시트 현재) · 리포(지금 저작)
//     편집장 == 기준            → 안 고쳤다 → **쓰지 않는다**(리포가 바뀌었어도 그대로 둔다)
//     편집장 != 기준, 리포 == 기준 → 안전하게 반영
//     편집장 != 기준, 리포 != 기준 → 충돌 → 그 권 보류(워크북을 다시 뽑아야 한다)

/** 편집 가능한 칸 하나. gen이 지문을 굽고 apply가 대조한다. */
export type EditableCell = { rowKey: string; slot: string; value: string };

/** 노란 칸 전부 — gen과 apply가 같은 목록을 쓴다. */
export function editableCells(theme: string): EditableCell[] {
  return bodyRows(theme).map((r) => ({ rowKey: r.rowKey, slot: "prose", value: r.prose }));
}

/** 값 지문. 원문을 그대로 싣지 않는 이유 = 파일이 두 배가 되고, 대조는 같은지만 보면 된다. */
export const fingerprint = (value: string): string =>
  createHash("sha256").update(normalizeCell(value), "utf8").digest("hex").slice(0, 16);

/** 엑셀을 오가며 생기는 무해한 차이(줄끝 CRLF·꼬리 공백)를 지문에서 지운다. */
export const normalizeCell = (value: string): string => value.replace(/\r\n/g, "\n").replace(/\s+$/, "");

// ── 시트 이름 (gen/apply 공유) ───────────────────────────────────────────────

export const SHEET = {
  body: "본문",
  readme: "README",
  /** 숨김 — 워크북을 만든 시점의 저작값 지문. apply의 3자 대조용(사람이 볼 것 아님). */
  baseline: "_기준",
} as const;
