/**
 * STORY_GEN_V2 본편 구조 검증 (순수 로직). 프로브가 잡은 근본을 겨냥:
 *  - 인과 1/20(#4) · 테마 드리프트(#6) · 요소 과반복(활용률 뒤집힘) · 문체 반복(#13).
 * flag ON에서만 pageWriter/repair 게이트에 합류(B9). 레벨별 세트(새싹 4 / 튼튼 전체).
 */
import { THEME_PALETTE } from "../../themePalette.ts";
import { climaxRange, anchorsFor } from "../storyStructure.ts";
import type { PageRole } from "../../types.ts";

export interface V2Page { pageNumber: number; storyText: string; pageRole?: PageRole }
export interface V2Issue { check: string; pages: number[]; message: string }

// 인과 신호어. "바람에"는 인과 관용구 "~는 바람에"만 (봄바람에/신바람에 false-positive 배제).
const CAUSAL_RE = /(그래서|때문|그러자|덕분|하니까|하자|는 바람에|그러곤)/;
const FANTASY_TOKENS = ["마법", "요정", "인어", "주문", "마녀", "유니콘", "드래곤"];

/** #4 인과: causal 신호어가 있는 페이지 비율. 임계 미만이면 나열(and-then)로 판정.
 *  + 한 연결어('그래서') 과반복 가드(Goodhart 방지: repair가 그래서만 도배하던 문제). */
export function checkCausality(pages: V2Page[], minRatio = 0.5, maxSameRatio = 0.4): V2Issue | null {
  if (pages.length === 0) return null;
  const causal = pages.filter((p) => CAUSAL_RE.test(p.storyText || ""));
  if (causal.length / pages.length < minRatio) {
    const fails = pages.filter((p) => !CAUSAL_RE.test(p.storyText || "")).map((p) => p.pageNumber);
    return { check: "causality", pages: fails, message: `인과 신호어(그래서/때문에)가 ${causal.length}/${pages.length}뿐 — 페이지를 "앞 페이지의 결과로" 이어라(나열 X)` };
  }
  // 인과어 단조: '그래서'가 페이지의 40% 초과 반복이면 다양화 요구.
  const geu = pages.filter((p) => /그래서/.test(p.storyText || ""));
  if (geu.length / pages.length > maxSameRatio) {
    return { check: "causalityMonotone", pages: geu.map((p) => p.pageNumber), message: `'그래서'가 ${geu.length}/${pages.length}p 과반복 — 때문에/덕분에/그러자/~어서로 다양하게(같은 연결어 도배 금지)` };
  }
  return null;
}

/** 활용률: childElements 중 페이지에 등장한 비율. 임계 미만이면 fail. */
export function checkUtilization(pages: V2Page[], childElements: string[], minRatio = 0.7): V2Issue | null {
  const elems = (childElements || []).map((e) => e.trim()).filter((e) => e.length >= 2);
  if (elems.length === 0) return null;
  const all = pages.map((p) => p.storyText || "").join(" ");
  const missing = elems.filter((e) => !all.includes(e));
  if ((elems.length - missing.length) / elems.length >= minRatio) return null;
  return { check: "utilization", pages: [], message: `아이 요소 활용 부족 — 빠진 것: ${missing.join(", ")}` };
}

/** 과반복: 한 요소가 너무 많은 페이지에 반복(예 "따뜻하게 안아줘" 5회). */
export function checkOverRepetition(pages: V2Page[], childElements: string[], maxPages = 3): V2Issue | null {
  const elems = (childElements || []).map((e) => e.trim()).filter((e) => e.length >= 3);
  const over: string[] = [];
  for (const e of elems) {
    const cnt = pages.filter((p) => (p.storyText || "").includes(e)).length;
    if (cnt > maxPages) over.push(`${e}(${cnt}p)`);
  }
  if (over.length === 0) return null;
  return { check: "overRepetition", pages: [], message: `요소 과반복 — ${over.join(", ")}. 다양하게 분산하라` };
}

/** #6 테마 드리프트: none 정책 테마인데 판타지어 등장. 단 아이가 직접 고른 판타지 요소는 제외. */
export function checkThematicDrift(pages: V2Page[], theme: string, childElements: string[] = []): V2Issue | null {
  const policy = THEME_PALETTE[theme]?.fantasy;
  if (policy !== "none") return null;
  // 아이가 답으로 고른 판타지(요정/마법 등)는 드리프트 아님 — childElements에 있으면 허용.
  const allowed = new Set(FANTASY_TOKENS.filter((t) => (childElements ?? []).some((c) => c.includes(t))));
  const drifted = pages.filter((p) => {
    const text = p.storyText || "";
    return FANTASY_TOKENS.some((t) => !allowed.has(t) && text.includes(t));
  }).map((p) => p.pageNumber);
  if (drifted.length === 0) return null;
  return { check: "thematicDrift", pages: drifted, message: `${theme} 테마에 아이가 안 고른 판타지 도입 — 현실 소재로 바꿔라` };
}

// 종결어미 프록시 = 마지막 2음절("~어요"/"~았지"). 3음절은 어간까지 잡혀 동일 어미를 다르게 봄.
const endingOf = (s: string) => (s.trim().match(/([가-힣]{1,2})[.!?"'」]*\s*$/) || [, ""])[1];
/** #13 문체: 연속 동일 종결어미 최대 run > 2면 fail. */
export function checkEndingDiversity(pages: V2Page[], maxRun = 2): V2Issue | null {
  const worst: number[] = [];
  for (const p of pages) {
    const ends = (p.storyText || "").split(/(?<=[.!?])\s+/).map(endingOf).filter(Boolean);
    let run = 1, mx = 1;
    for (let i = 1; i < ends.length; i++) { if (ends[i] === ends[i - 1]) { run++; mx = Math.max(mx, run); } else run = 1; }
    if (mx > maxRun) worst.push(p.pageNumber);
  }
  if (worst.length === 0) return null;
  return { check: "endingDiversity", pages: worst, message: `연속 ${maxRun}문장 초과 같은 종결어미 — 3종+ 섞어라` };
}

/** pageRole: climax role이 climaxRange 안에 있나 (튼튼). */
export function checkPageRole(pages: V2Page[], level: "sprout" | "strong"): V2Issue | null {
  const climaxPages = pages.filter((p) => p.pageRole === "climax").map((p) => p.pageNumber);
  const [lo, hi] = climaxRange(level);
  const misplaced = climaxPages.filter((n) => n < lo || n > hi);
  if (climaxPages.length > 0 && misplaced.length === 0) return null;
  const climax = anchorsFor().climax;
  if (climaxPages.length === 0) return { check: "pageRole", pages: [climax], message: `클라이맥스 페이지 없음 — p${climax} 부근에 climax role 배치` };
  return { check: "pageRole", pages: misplaced, message: `클라이맥스 위치 이탈(허용 p${lo}-${hi})` };
}

/**
 * 레벨별 검증 세트. 새싹=인과+결말+과반복+활용률(4) / 튼튼=전체.
 * flag ON에서만 호출(B9). 필드 미채움도 여기서 fail로 잡힘(causality/pageRole 등).
 */
export function validatePagesV2(
  pages: V2Page[],
  ctx: { childElements: string[]; theme: string; level: "sprout" | "strong" },
): V2Issue[] {
  const { childElements, theme, level } = ctx;
  const base = [
    checkCausality(pages),
    checkEndingDiversity(pages),
    checkOverRepetition(pages, childElements),
    checkUtilization(pages, childElements),
    checkThematicDrift(pages, theme, childElements),
  ];
  const strongOnly = level === "strong" ? [checkPageRole(pages, level)] : [];
  return [...base, ...strongOnly].filter((x): x is V2Issue => x !== null);
}

/**
 * 페이지별 v2 이슈 개수 (page 귀속 가능한 검증만: causality/thematicDrift/endingDiversity/pageRole).
 * repair merge-gate가 "이 페이지 재작성이 v2 이슈를 해소했나"를 점수로 크레딧하기 위함 —
 * 기존 5-검증 점수엔 인과·테마가 없어 인과 개선이 버려지던 구멍을 메운다.
 */
export function v2IssueCountByPage(
  pages: V2Page[],
  ctx: { childElements: string[]; theme: string; level: "sprout" | "strong" },
): Map<number, number> {
  const map = new Map<number, number>();
  for (const iss of validatePagesV2(pages, ctx)) {
    for (const pn of iss.pages) map.set(pn, (map.get(pn) ?? 0) + 1); // pages:[] 전역이슈는 자동 제외
  }
  return map;
}
