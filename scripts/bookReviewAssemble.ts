/**
 * bookReviewAssemble.ts — 통독 검수판이 한 쪽에 대해 알아야 할 **세 가지**를 만든다.
 *
 *   ① raw    = 후보 JSON 원문(토큰 그대로) — **편집장이 고치는 것은 언제나 이쪽이다**
 *   ② filled = 이번 렌더에 실제로 인쇄된 문장 — 그림이 그린 것
 *   ③ 토큰 → 이번에 채워진 값 (칩에 그 값을 띄운다)
 *
 * ## 왜 ③이 필요한가
 * 기존 검수판은 칩에 **하드코딩 예시**("폴짝폴짝 뛰며 신나게 놀았어요")를 띄웠다. 글만 볼 때는
 * 무해했지만, 그림을 옆에 놓는 순간 **글과 그림이 서로 다른 이야기를 하게 된다** — 그림은
 * 이번 렌더의 카드로 그려졌는데 칩은 다른 카드를 보여 준다. 그러면 편집장의 「이 그림이 글과
 * 안 맞는다」가 진짜인지 칩 탓인지 갈리지 않는다.
 *
 * ## 정렬(alignment)은 **줄 단위**다 — 드롭 때문에
 * 치환 함수는 `companionBook.ts` 안에 갇혀 있어 값을 밖으로 내주지 않는다. 그래서 raw의
 * **리터럴 조각**이 filled 안에 순서대로 나타난다는 성질로 값을 역산한다.
 *
 * 🔴 그런데 쪽 전체를 한 덩이로 맞추면 480쪽 중 19쪽이 실패한다(실측 2026-09-05). 버그가 아니라
 *    **드롭이 설계**이기 때문이다 — 아이의 Q2 탐색 카드가 고른 목표와 어긋나면 `cutApproach`가
 *    그 줄을 **통째로** 뺀다(`companionBook.ts` APPROACH_GOAL·DROP_SLOT).
 *
 * 그래서 줄 단위로 맞추고, 안 맞는 raw 줄은 실패가 아니라 **`dropped`**로 표시한다. 이 구분이
 * 검수판에서 중요하다: 빠진 줄은 죽은 줄이 아니라 **다른 선택을 한 아이에게는 인쇄되는 줄**이라
 * 편집장은 그 줄도 고쳐야 하지만, 이번 그림에는 그 줄이 안 그려져 있다는 것을 알아야 한다.
 *
 * filled 줄이 남으면 그때는 진짜 실패다 → `alignOk: false`. 잘못 짝지은 칩은 없는 칩보다 나쁘다.
 *
 * 🔴 한국어 전용 성질이다. 영어 권은 `finish()`가 줄 첫 글자를 대문자로 바꿔 리터럴이 변형된다
 *    (`companionBook.ts` 「조사 없는 언어는…」 주석). 이번 라운드는 한국어 48권이라 무해하고,
 *    영어를 통독할 때는 이 함수부터 다시 봐야 한다.
 */
import { readFileSync, existsSync } from "node:fs";
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";
import { backgroundFromFactPack } from "../src/lib/appendix/selectAppendixWords.ts";
import type { SceneSpec } from "../supabase/functions/_shared/prompts/companionSceneSpec.ts";
import { BOOK_PROSE_DIR, proseFileName } from "./bookProseFiles.ts";
import type { ReviewSpec } from "./bookReviewSpecs.ts";

/** 산문에 남는 「바뀌는 자리」 전부. 검수판 칩과 같은 목록이어야 한다. */
export const TOKEN_RE = /(%[A-Z0-9_가-힣]+%|\{[^}]+\})/g;

/** raw 한 줄과 이번 판본에서의 운명. */
export type ReviewLine = {
  /** 후보 JSON 원문 그대로 — 편집 대상 */
  raw: string;
  /** 이번 판본에 인쇄된 모습. dropped면 없다 */
  filled?: string;
  /** 이 줄의 토큰 → 이번에 채워진 값 (등장 순서) */
  fills: [string, string][];
  /**
   * 이번 판본에서 **줄째 빠졌다**(`cutApproach`). 죽은 줄이 아니라 다른 선택을 한 아이에게는
   * 인쇄되는 줄이다 — 검수는 하되 그림에는 없다.
   */
  dropped: boolean;
};

export type ReviewPage = {
  page: number;
  /** 후보 JSON 원문 — 편집 대상 */
  raw: string;
  /** 이번 렌더의 인쇄본 */
  filled: string;
  lines: ReviewLine[];
  /** 역산이 성립했는가. false면 칩 대신 인쇄본만 보여 준다 */
  alignOk: boolean;
  sceneSpec?: SceneSpec;
};

export type ReviewBook = {
  key: string;
  title: string;
  background: string;
  pages: ReviewPage[];
  /** factPack의 조연 — 초상 참조가 필요한지 판단하는 입력 */
  helper?: { name: string; trait?: string; humanForm?: "kin" | "peer" };
  helpee?: { name: string; trait?: string };
};

/** 챗 10문항 완주 시뮬레이션. Q3만 분기(A/B), 나머지는 첫 카드 — 샘플북과 같은 규약. */
export function assembleBook(spec: ReviewSpec) {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, spec.theme, spec.seed);
    const t = renderAuthoredTurn({
      q, theme: spec.theme, seed: spec.seed,
      childName: spec.authorName, heroName: spec.hero.name, state,
    });
    const c = t.choices[q === 3 ? (spec.pick === "B" ? 1 : 0) : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return buildAuthoredBookOutputs({
    theme: spec.theme, variationSeed: spec.seed, allAnswers: answers,
    childName: spec.authorName, heroName: spec.hero.name, language: "ko",
  });
}

/** 한 줄 안에서 리터럴을 순서대로 찾아 토큰 값을 역산한다. 못 맞추면 null. */
export function alignLine(raw: string, filled: string): [string, string][] | null {
  const parts = raw.split(TOKEN_RE).filter((x) => x !== "");
  const isToken = (x: string) => /^(%[A-Z0-9_가-힣]+%|\{[^}]+\})$/.test(x);
  const out: [string, string][] = [];
  let cursor = 0;
  let pending: string | null = null;
  for (const part of parts) {
    if (isToken(part)) {
      if (pending) return null;          // 토큰이 연달아 붙으면 경계를 못 정한다
      pending = part;
      continue;
    }
    const at = filled.indexOf(part, cursor);
    if (at < 0) return null;
    if (pending) { out.push([pending, filled.slice(cursor, at)]); pending = null; }
    cursor = at + part.length;
  }
  if (pending) out.push([pending, filled.slice(cursor)]);
  else if (cursor !== filled.length) return null;   // 인쇄본에 설명 안 되는 꼬리가 남는다
  return out;
}

export const hasToken = (line: string): boolean => {
  TOKEN_RE.lastIndex = 0;
  return TOKEN_RE.test(line);
};

/**
 * 쪽을 맞춘다 — **토큰 없는 줄을 앵커로** 삼는다.
 *
 * 줄 1:1 가정은 틀렸다(실측): `%SOL1_ACT%` 한 줄이 인쇄에서 **두 줄로 펼쳐진다**(카드 저작
 * 조각에 줄바꿈이 들어 있다). 그래서 「토큰 없는 raw 줄은 인쇄본에 글자 그대로 있다」는 더 강한
 * 성질을 앵커로 쓰고, 앵커 사이 구간을 토큰 줄에 통째로 준다.
 *   - 구간이 비면 그 토큰 줄은 이번 판본에서 **드롭**됐다.
 *   - 토큰 줄이 여럿인데 줄 수가 안 맞으면 **추측하지 않고** 실패로 세운다.
 */
/**
 * 토큰 줄 묶음을 인쇄 줄 묶음에 배정한다. 한 토큰 줄이 **여러 줄로 펼쳐질 수** 있고(카드 조각의
 * 줄바꿈) **0줄로 드롭될 수도** 있어서 1:1도 1:N도 아니다 — 그래서 폭을 탐색한다.
 * 묶음이 작아(≤4줄) 완전 탐색이 싸다. 폭 1부터 시도해 드롭(0)은 마지막에 본다.
 */
export function alignGroup(group: string[], chunk: string[]): ReviewLine[] | null {
  const dfs = (gi: number, ci: number): ReviewLine[] | null => {
    if (gi === group.length) return ci === chunk.length ? [] : null;
    const raw = group[gi];
    const widths = [...Array(chunk.length - ci).keys()].map((n) => n + 1).concat([0]);
    for (const w of widths) {
      if (w === 0) {
        const rest = dfs(gi + 1, ci);
        if (rest) return [{ raw, fills: [], dropped: true }, ...rest];
        continue;
      }
      const joined = chunk.slice(ci, ci + w).join("\n");
      const fills = alignLine(raw, joined);
      if (!fills) continue;
      const rest = dfs(gi + 1, ci + w);
      if (rest) return [{ raw, filled: joined, fills, dropped: false }, ...rest];
    }
    return null;
  };
  return dfs(0, 0);
}

export function alignPage(raw: string, filled: string): { lines: ReviewLine[]; ok: boolean } {
  const rawLines = raw.split("\n");
  const filledLines = filled.split("\n");
  const lines: ReviewLine[] = [];
  let ok = true;
  let fi = 0;
  let i = 0;
  while (i < rawLines.length) {
    const rl = rawLines[i];
    if (!hasToken(rl)) {
      const j = filledLines.indexOf(rl, fi);
      if (j < 0) { lines.push({ raw: rl, fills: [], dropped: true }); i++; continue; }
      if (j !== fi) ok = false;  // 앞 토큰 줄이 못 삼킨 인쇄 줄이 남았다
      lines.push({ raw: rl, filled: rl, fills: [], dropped: false });
      fi = j + 1; i++;
      continue;
    }
    // 토큰 줄 묶음 [i, k) — 다음 앵커까지
    let k = i + 1;
    while (k < rawLines.length && hasToken(rawLines[k])) k++;
    const nextAnchor = k < rawLines.length ? rawLines[k] : null;
    let end = nextAnchor === null ? filledLines.length : filledLines.indexOf(nextAnchor, fi);
    if (end < 0) { end = filledLines.length; ok = false; }
    const chunk = filledLines.slice(fi, end);
    const group = rawLines.slice(i, k);
    const solved = alignGroup(group, chunk);
    if (solved) lines.push(...solved);
    else {
      // 짝이 유일하게 안 잡힌다 — 추측하지 않는다.
      ok = false;
      group.forEach((g) => lines.push({ raw: g, fills: [], dropped: chunk.length === 0 }));
    }
    fi = end; i = k;
  }
  if (fi !== filledLines.length) ok = false;
  return { lines, ok };
}

/** 후보 JSON(편집 대상)을 읽는다. 없으면 명시 실패 — 조용히 빈 배열을 돌려주지 않는다. */
export function readCandidate(key: string): string[] {
  const path = `${BOOK_PROSE_DIR}/${proseFileName(key)}`;
  if (!existsSync(path)) throw new Error(`후보 JSON 없음: ${path}`);
  const j = JSON.parse(readFileSync(path, "utf8")) as { pages?: string[] };
  if (!Array.isArray(j.pages)) throw new Error(`pages 없음: ${path}`);
  return j.pages;
}

export function buildReviewBook(spec: ReviewSpec): ReviewBook {
  const book = assembleBook(spec);
  const rows = (book.outline20 as { page: number; storyText?: string; sceneSpec?: SceneSpec }[])
    .slice().sort((a, b) => a.page - b.page);
  const raws = readCandidate(spec.key);
  type KeyChar = { name: string; role?: string; trait?: string; traitByWorld?: Record<string, string>; humanForm?: "kin" | "peer" };
  const cast = (book.factPack as { keyCharacters?: KeyChar[] }).keyCharacters ?? [];
  const helperC = cast.find((c) => c.role === "helper");
  const helpeeC = cast.find((c) => c.role === "helpee");
  return {
    key: spec.key,
    title: book.titleSuggestions[0],
    background: backgroundFromFactPack(book.factPack as { keyLocations?: unknown }) ?? "",
    helper: helperC?.name ? { name: helperC.name, trait: helperC.trait, humanForm: helperC.humanForm } : undefined,
    helpee: helpeeC?.name
      ? { name: helpeeC.name, trait: helpeeC.traitByWorld?.[spec.world] ?? helpeeC.trait }
      : undefined,
    pages: rows.map((r, i) => {
      const raw = raws[i] ?? "";
      const filled = r.storyText ?? "";
      const { lines, ok } = alignPage(raw, filled);
      return { page: r.page, raw, filled, lines, alignOk: ok, sceneSpec: r.sceneSpec };
    }),
  };
}
