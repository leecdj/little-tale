/**
 * book_workbook_map.ts — 책 저작(권 × 쪽) ↔ 저작 원본 파일의 **키 정의**.
 *
 * 왕복 편집(엑셀 ↔ 저작 원본)의 한 곳. gen_book_workbook(쓰기)과 apply_book_workbook(읽기)이
 * 같은 맵을 쓴다. 챗 워크북(workbook_map.ts)과 같은 모양이지만 **다루는 물건이 다르다**:
 *
 *   챗  — 한 턴의 칸 수가 고정(버블1·버블2·질문·카드A·카드B) → 한 행 = 한 칸
 *   책  — 줄을 더하고 지우는 것 자체가 저작 → **한 행 = 한 쪽**(편집장 판정 2026-08-05, 결정 1-A)
 *
 * 4갈래 저작물(편집장 판정 2026-08-05, 결정 2-B) — 키는 넷 다 (테마, 시드, 분기):
 *   ① 본문 15쪽  docs/content/book-prose-candidates/{theme}-s{seed}{A|B}-15p.json  (JSON 직접)
 *   ② 제목 3개   companionPalette.ts  PALETTES_V2.{theme}.episodes[seed].titles[branch][i]
 *   ③ 표지 곤경  companionCoverCrisis.ts  CRISIS.{theme}[seed][branch].action
 *   ④ 티저 2문장 previewTeaserProse.ts  TEASERS.{theme}[seed][branch]
 *
 * ①은 파일이 곧 저작 원본이라 JSON을 고치고 `gen_book_prose.ts`를 다시 돌린다
 * (`companionBookProse.ts`는 생성물 — 손대지 않는다). ②③④는 TS 테이블이라 AST로 문자열만 바꾼다.
 */
import { readFileSync, existsSync } from "node:fs";
import { PAGE_15_ROLES, PAGE_COUNT_15 } from "../supabase/functions/_shared/pageMap15.ts";
import { paletteV2For, goalPairForSeed } from "../supabase/functions/_shared/prompts/companionPalette.ts";
import { coverCrisisFor, type CoverCrisisScene } from "../supabase/functions/_shared/prompts/companionCoverCrisis.ts";
import { rawTeaserProse } from "../supabase/functions/_shared/prompts/previewTeaserProse.ts";
import { subNameTokens } from "../supabase/functions/_shared/prompts/companionTemplates.ts";

export const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"] as const;
export const THEME_KO: Record<string, string> = {
  adventure: "모험", family: "가족", friendship: "우정", growth: "성장", magic: "마법", nature: "자연",
};
export const CAND_DIR = "docs/content/book-prose-candidates";

/** 저작 원본 TS 테이블 경로 — apply가 AST로 고치는 파일. */
export const SOURCES = {
  palette: "supabase/functions/_shared/prompts/companionPalette.ts",
  cover: "supabase/functions/_shared/prompts/companionCoverCrisis.ts",
  teaser: "supabase/functions/_shared/prompts/previewTeaserProse.ts",
} as const;

/** 워크북 미리보기에 쓰는 표준 이름 — 실제 이름은 런타임에 아이 것으로 치환된다. */
export const PREVIEW_HERO = "별이";

export type Branch = 0 | 1;
export const branchLetter = (b: Branch): "A" | "B" => (b ? "B" : "A");

/** 권 키 — 네 시트가 공유하는 유일한 짝 맞춤 열쇠. */
export const bookKey = (theme: string, seed: number, branch: Branch): string =>
  `${theme}.s${seed}${branchLetter(branch)}`;

/** 쪽 행키 — 본문 시트 전용. */
export const pageKey = (theme: string, seed: number, branch: Branch, page: number): string =>
  `${bookKey(theme, seed, branch)}.p${page}`;

export const candPath = (theme: string, seed: number, branch: Branch): string =>
  `${CAND_DIR}/${theme}-s${seed}${branchLetter(branch)}-15p.json`;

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

/** 한 권의 신원 — 네 시트의 맥락 열이 공유한다. */
export type BookId = {
  key: string;
  theme: string;
  themeKo: string;
  seed: number;
  branch: Branch;
  background: string;   // 무대 (팔레트 backgrounds[seed])
  goal: string;         // 아이가 Q3에서 고른 목표 label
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

// ── ① 본문 ──────────────────────────────────────────────────────────────────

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
    if (cand.pages.length !== PAGE_COUNT_15) {
      throw new Error(`${candPath(theme, b.seed, b.branch)}: ${cand.pages.length}쪽 (${PAGE_COUNT_15} 아님)`);
    }
    cand.pages.forEach((prose, i) => {
      out.push({
        ...b,
        background: cand.background || b.background,
        rowKey: pageKey(theme, b.seed, b.branch, i + 1),
        page: i + 1,
        role: PAGE_15_ROLES[i] ?? "",
        prose,
        preview: previewOf(prose),
      });
    });
  }
  return out;
}

// ── ② 제목 ──────────────────────────────────────────────────────────────────

export type TitleRow = BookId & {
  titles: string[];              // 3개
  refs: string[];                // PALETTES_V2 기준 경로 3개
};

/** 제목 한 칸의 팔레트 경로. */
export const titleRef = (theme: string, seed: number, branch: Branch, i: number): string =>
  `${theme}.episodes[${seed}].titles[${branch}][${i}]`;

export function titleRows(theme: string): TitleRow[] {
  const eps = paletteV2For(theme)?.episodes ?? [];
  return booksOf(theme).flatMap((b) => {
    const titles = eps[b.seed]?.titles?.[b.branch];
    if (!titles) return [];
    return [{ ...b, titles: [...titles], refs: titles.map((_, i) => titleRef(theme, b.seed, b.branch, i)) }];
  });
}

// ── ③ 표지 곤경 ─────────────────────────────────────────────────────────────

export type CoverRow = BookId & {
  action: string;                // 편집 대상 (한국어 장면)
  ref: string;                   // CRISIS 기준 경로
  scene: CoverCrisisScene;       // 영어 그림 지시 (읽기전용 맥락)
};

export const coverRef = (theme: string, seed: number, branch: Branch): string =>
  `${theme}[${seed}][${branch}].action`;

export function coverRows(theme: string): CoverRow[] {
  return booksOf(theme).flatMap((b) => {
    const scene = coverCrisisFor(theme, b.seed, b.branch);
    if (!scene) return [];
    return [{ ...b, action: scene.action, ref: coverRef(theme, b.seed, b.branch), scene }];
  });
}

// ── ④ 티저 ──────────────────────────────────────────────────────────────────

export type TeaserRow = BookId & { text: string; ref: string };

export const teaserRef = (theme: string, seed: number, branch: Branch): string =>
  `${theme}[${seed}][${branch}]`;

export function teaserRows(theme: string): TeaserRow[] {
  return booksOf(theme).flatMap((b) => {
    const text = rawTeaserProse(theme, b.seed, b.branch);
    if (text === null) return [];
    return [{ ...b, text, ref: teaserRef(theme, b.seed, b.branch) }];
  });
}

// ── 시트 이름 (gen/apply 공유) ───────────────────────────────────────────────

export const SHEET = {
  body: "본문",
  title: "제목",
  cover: "표지",
  teaser: "티저",
  readme: "README",
} as const;
