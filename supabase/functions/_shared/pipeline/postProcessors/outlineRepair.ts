/**
 * outlineRepair.ts — STORY_GEN_V2 outline "targeted repair" (pure merge + instruction).
 *
 * 객관 패널 결론: gpt-4o가 optional 필드를 건너뛴 "위생" 결함은, 전체 outline을 보여주고
 * **결핍 필드만 콕 집어** 다시 달라고 하면(full-attention fill) 고쳐진다. 이 모듈은 그 콜의
 * (a) 지시문 생성, (b) 결과 패치 적용(순수)만 담당. 실제 LLM 콜·merge-if-improved 판단은
 * chat-summary-titles에서 validateOutline 결과 비교로 수행(page repair의 mergeByScore와 동형).
 */
import type { OutlineIssue } from "./outlineValidators.ts";
import { anchorsFor } from "../storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";

export interface OutlineRepairPatch {
  conflict?: string; // storySpine.conflict 교체 (구체 사건)
  foreshadowing?: { page: number; hint: string; payoffPage: number }; // 복선 심기
  endingBeat?: string; // 마지막 페이지 beat 교체 (장면형)
  darkestBeat?: string; // p12 beat 교체 (log 이슈, 선택)
}

interface Item {
  page: number;
  beat?: string;
  foreshadowing?: { hint?: string; payoffPage?: number };
  [k: string]: unknown;
}
interface FactPackLike {
  storySpine?: { conflict?: string; [k: string]: unknown };
  conflictSeed?: string;
  [k: string]: unknown;
}

/** LLM에게 줄 지시: 소재는 유지, 결핍(gate)만 콕 집어 고쳐 달라.
 *  reviewer[심각]#1: 활성 gate에 해당하는 키만 반환 형식에 포함(무관 필드 발명·덮어쓰기 차단).
 *  reviewer[경고]: 현존 페이지 번호를 명시(복선 page 임의값으로 무음 스킵 방지). */
export function buildOutlineRepairInstruction(issues: OutlineIssue[], pageNumbers?: number[]): string {
  const gate = issues.filter((i) => i.severity === "gate");
  const checks = new Set(gate.map((i) => i.check));
  const lines = gate.map((i) => `- ${i.message}`);
  const fmt: string[] = [];
  if (checks.has("conflictAbstract") || checks.has("conflictMissing")) fmt.push(`"conflict":"누가/무엇 때문에/왜의 구체 사건"`);
  // 예시 payoffPage·절정 쪽은 **그 장수의 절정**이어야 한다 — 10장에 p11을 예시로 주면 없는 쪽을 시킨다.
  const climax = anchorsFor().climax;
  if (checks.has("foreshadowMissing") || checks.has("foreshadowPayoffPlacement")) fmt.push(`"foreshadowing":{"page":N,"hint":"아이 씨앗 하나","payoffPage":${climax}}`);
  if (checks.has("endingMoralizing")) fmt.push(`"endingBeat":"장면·행동형 결말(교훈 직서 금지)"`);
  const pages = pageNumbers?.length ? `\n복선(foreshadowing.page)은 아래 페이지 중 하나여야 한다: ${pageNumbers.join(", ")}` : "";
  return (
    `아래 ${STORYBOOK_PAGE_COUNT}페이지 동화 설계(outline)에 구조 문제가 있다. **이야기 소재·캐릭터·장소는 절대 바꾸지 말고**, ` +
    `아래 문제된 부분만 고쳐서 JSON으로 반환하라(아래 명시된 키만):\n${lines.join("\n")}${pages}\n\n` +
    `규칙: 갈등은 "누가/무엇 때문에/왜"의 구체 사건. 복선은 아이가 만든 씨앗 하나를 심어 절정(p${climax}±)에서 회수. 결말은 교훈 직서 금지(장면·행동으로).\n` +
    `반환 형식: {${fmt.join(",")}}`
  );
}

/** 패치를 outline/factPack 사본에 적용 (원본 불변).
 *  activeChecks가 주어지면 그 gate에 해당하는 필드만 적용(무관 필드 무시) — reviewer[심각]#1 방어.
 *  activeChecks 생략 시 전체 적용(순수 apply — 단위테스트용). */
export function applyOutlineRepair(
  outline: Item[],
  factPack: FactPackLike,
  patch: OutlineRepairPatch,
  activeChecks?: string[],
): { outline: Item[]; factPack: FactPackLike } {
  const o: Item[] = JSON.parse(JSON.stringify(outline ?? []));
  const fp: FactPackLike = JSON.parse(JSON.stringify(factPack ?? {}));
  const allow = activeChecks ? new Set(activeChecks) : null;
  const on = (...checks: string[]) => !allow || checks.some((c) => allow.has(c));

  if (patch.conflict?.trim() && on("conflictAbstract", "conflictMissing")) {
    fp.storySpine = { ...(fp.storySpine ?? {}), conflict: patch.conflict.trim() };
  }
  if (patch.foreshadowing?.hint?.trim() && on("foreshadowMissing", "foreshadowPayoffPlacement")) {
    const pg = o.find((p) => p.page === patch.foreshadowing!.page);
    if (pg) pg.foreshadowing = { hint: patch.foreshadowing.hint.trim(), payoffPage: patch.foreshadowing.payoffPage };
  }
  if (patch.endingBeat?.trim() && on("endingMoralizing") && o.length) {
    const last = o.reduce((a, b) => (b.page > a.page ? b : a));
    last.beat = patch.endingBeat.trim();
  }
  if (patch.darkestBeat?.trim() && on("darkestBeatPositive")) {
    const d = o.find((p) => p.page === anchorsFor().darkest);
    if (d) d.beat = patch.darkestBeat.trim();
  }
  return { outline: o, factPack: fp };
}
