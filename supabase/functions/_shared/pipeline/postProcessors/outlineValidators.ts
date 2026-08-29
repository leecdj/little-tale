/**
 * outlineValidators.ts — STORY_GEN_V2 outline-level checks (pure logic).
 *
 * S2 삼각측량이 증명한 병목(설계) 중 "위생(hygiene)" 슬라이스를 outline 단계에서 잡는다.
 * gpt-4o가 optional 필드를 건너뛰거나 갈등을 추상어로 내는 것을 검증 → targeted repair 트리거.
 *
 * severity: "gate" = repair 트리거(계약, 게이밍 어려움) · "log" = 로깅만(프록시, 게이밍 가능 — 객관 패널 권고).
 * 필드 미채움도 여기서 잡힘(foreshadowMissing 등). 임계·블랙리스트는 타 테마 false-positive 실측 후 튜닝.
 */
import { anchorsFor } from "../storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";

export interface OutlineIssue {
  check: string;
  severity: "gate" | "log";
  message: string;
  page?: number;
}

interface OutlineItem {
  page: number;
  beat?: string;
  foreshadowing?: { hint?: string; payoffPage?: number };
}
interface FactPackLike {
  conflictSeed?: string;
  storySpine?: { conflict?: string };
}

// 순수 추상 갈등 = 사건 없이 상태·감정만. 프롬프트(summary.ts:310)가 금지한 것들.
const ABSTRACT_CONFLICT = /(용기\s*부족|용기가?\s*없|거리감|소통\s*부족|자신감\s*부족|서로를?\s*이해\s*못|외로움|그리움만|서운함만)/;
// 결말 교훈 직서(telling) — A/D의 "가족이라는 단어가 얼마나 큰지를 알게 되었답니다" 류.
const MORALIZING = /(알게\s*되었|깨달았|깨닫게|얼마나\s*[^.]*?(큰지|소중한지|중요한지)|소중함을\s*(알|느꼈|배웠)|사랑을\s*(알게|느꼈)|성장했|행복하게\s*(살|지냈)|교훈|배우게\s*되)/;
// darkest 페이지에 오면 안 되는 축하·환희 어휘(beat 텍스트 기준 — emotion enum보다 게이밍 어려움. 그래도 log).
const CELEBRATION = /(춤을?\s*춰|춤을?\s*추|신나|신바람|즐거|까르르|웃음소리|파티|축하|기뻐|폴짝폴짝\s*뛰)/;

/** 갈등이 구체 사건인가 (gate). 비었으면 conflictMissing, 추상이면 conflictAbstract. */
export function checkConflictConcreteness(conflict: string | undefined): OutlineIssue | null {
  const c = (conflict ?? "").trim();
  if (!c) return { check: "conflictMissing", severity: "gate", message: "갈등(storySpine.conflict)이 비어 있음 — 구체 사건(누가/무엇 때문에/왜) 필요" };
  // reviewer[심각]#2: 길이 상한 없이 독립 판정 — 짧으면(상태만) OR 추상어가 갈등 기제면 fail(길어도).
  if (c.length < 15 || ABSTRACT_CONFLICT.test(c)) {
    return { check: "conflictAbstract", severity: "gate", message: `갈등이 추상적("${c}") — 누가/무엇 때문에/왜의 구체 사건으로 바꿔라` };
  }
  return null;
}

/** 복선이 심기고(hint) 절정 부근(마지막 1/3)에서 회수되나 (gate).
 *  설계 결정(reviewer[경고]): sprout에도 gate 적용. 근거 = S2에서 손-outline(별이/가족=sprout, 복선 O)=6.03,
 *  자동(복선 X)=3.25 — 복선이 sprout에도 도움. 비용(조건부 20s repair)은 A′ N=4에서 실측·재검토. */
export function checkForeshadowPayoff(outline: OutlineItem[]): OutlineIssue | null {
  // 🔴 절정 쪽은 **장수마다 다르다**(15장 p11 · 10장 p9). 벌거벗은 CLIMAX_PAGE를 읽으면
  //    10장에서 "p10에서만 회수"를 요구하게 된다 — 마지막 쪽(보상+마무리)이 유일한 정답이 된다.
  const climax = anchorsFor().climax;
  const plants = outline.filter((p) => (p.foreshadowing?.hint ?? "").trim().length > 0);
  if (plants.length === 0) {
    return { check: "foreshadowMissing", severity: "gate", message: `복선(foreshadowing.hint)이 하나도 없음 — 씨앗 하나를 심고 p${climax} 부근에서 회수하라` };
  }
  const paysOffLate = plants.some((p) => {
    const pp = p.foreshadowing?.payoffPage ?? 0;
    return pp >= climax - 1 && pp <= STORYBOOK_PAGE_COUNT;
  });
  if (!paysOffLate) {
    return { check: "foreshadowPayoffPlacement", severity: "gate", message: `복선이 절정 부근(p${climax}±)에서 회수되지 않음 — payoffPage를 마지막 1/3로` };
  }
  return null;
}

/** 결말(마지막 페이지)이 교훈 직서인가 (gate). */
export function checkEndingMoralizing(outline: OutlineItem[]): OutlineIssue | null {
  if (outline.length === 0) return null;
  const last = outline.reduce((a, b) => (b.page > a.page ? b : a));
  if (MORALIZING.test(last.beat ?? "")) {
    return { check: "endingMoralizing", severity: "gate", page: last.page, message: `결말(p${last.page})이 교훈 직서 — 장면·행동·이미지로 여운을 남겨라(설명 금지)` };
  }
  return null;
}

/** darkest 페이지 beat이 축하·환희인가 (log only — 프록시라 게이트 아님). */
export function checkDarkestBeat(outline: OutlineItem[]): OutlineIssue | null {
  const darkestPage = anchorsFor().darkest;
  const darkest = outline.find((p) => p.page === darkestPage);
  if (darkest && CELEBRATION.test(darkest.beat ?? "")) {
    return { check: "darkestBeatPositive", severity: "log", page: darkestPage, message: `가장 어두운 순간(p${darkestPage})에 축하·환희 어휘 — 역할과 모순 가능(확인)` };
  }
  return null;
}

/** 전체 outline 검증. gate 이슈가 있으면 targeted repair 트리거. */
export function validateOutline(outline: OutlineItem[], factPack: FactPackLike | undefined): OutlineIssue[] {
  const conflict = factPack?.storySpine?.conflict ?? factPack?.conflictSeed;
  return [
    checkConflictConcreteness(conflict),
    checkForeshadowPayoff(outline),
    checkEndingMoralizing(outline),
    checkDarkestBeat(outline),
  ].filter((x): x is OutlineIssue => x !== null);
}
