/**
 * StoryMemory (edge, Deno) — Path B 결정론 빌더.
 *
 * previousAnswers + 턴 메타로 **결정론적** 이야기 기억판을 만들어, 질문·힌트 프롬프트에
 * *같은 요약*을 주입한다 → 질문↔힌트 드리프트 + 단조 반복을 구조적으로 줄인다.
 * 의미 추출(장소·인물·약속 callback)은 enrichment(후속 단계)에서 LLM 델타로 채운다 — 지금은 비움.
 *
 * 설계: docs/superpowers/specs/2026-06-28-storystate-design.md (Path B)
 * client용 누적/머지 로직은 src/lib/storyMemory.ts(M1). 이 edge 버전은 Path B의 *렌더 대상 부분집합*.
 * (Deno는 src import 불가 → 타입/렌더 정렬은 수동 유지. enrichment에서 통합.)
 */

import { deriveUsedOpeners } from "./openerVariety.ts";

export type WriterLevel = "sprout" | "strong";
export type ChatPhase = "A" | "B" | "C" | "D" | "E" | "F";

export interface StoryMemory {
  protagonistName: string;
  protagonistType: string;
  theme: string;
  level: WriterLevel;
  phase: ChatPhase;
  questionNumber: number;
  // 드리프트 방지 트래킹 (결정론)
  coveredIntents: string[];
  usedOpeners: string[];
  // 의미 필드 — enrichment에서 채움 (Path B에선 빈 배열)
  locations: string[];
  sideCharacters: string[];
  objects: string[];
  openCommitments: string[];
}

function uniq(xs: string[]): string[] {
  return [...new Set(xs.map((s) => (s ?? "").trim()).filter(Boolean))];
}

/**
 * 결정론적 기억판 빌드. previousQuestions에서 도입어를 적분하고,
 * 호출자가 계산한 coveredIntents(PHASE_INTENT 로테이션)를 받아 합친다.
 */
export function buildDeterministicStoryMemory(args: {
  protagonistName: string;
  protagonistType: string;
  theme: string;
  level: WriterLevel;
  phase: ChatPhase;
  questionNumber: number;
  previousQuestions: string[];
  coveredIntents?: string[];
}): StoryMemory {
  return {
    protagonistName: args.protagonistName,
    protagonistType: args.protagonistType,
    theme: args.theme,
    level: args.level,
    phase: args.phase,
    questionNumber: args.questionNumber,
    coveredIntents: uniq(args.coveredIntents ?? []),
    usedOpeners: deriveUsedOpeners(args.previousQuestions),
    locations: [],
    sideCharacters: [],
    objects: [],
    openCommitments: [],
  };
}

/**
 * 프롬프트 주입용 컴팩트 요약. 질문·힌트가 *같은 문자열*을 동적(user) 부분에 받아
 * 같은 그림을 보게 한다 → 드리프트 방지. 정적 system base(캐시) 영향 X.
 */
export function renderStoryMemoryForPrompt(m: StoryMemory): string {
  const lines: string[] = [];
  lines.push(
    `[이야기 기억판] 주인공: ${m.protagonistName} (${m.protagonistType}) · 테마: ${m.theme} · 단계: ${m.phase} Q${m.questionNumber}`,
  );
  if (m.usedOpeners.length) lines.push(`- 이미 쓴 도입어(반복 피하기): ${m.usedOpeners.join(", ")}`);
  if (m.coveredIntents.length) lines.push(`- 이미 다룬 의도(다양화): ${m.coveredIntents.join(", ")}`);
  if (m.locations.length) lines.push(`- 장소: ${m.locations.join(", ")}`);
  if (m.sideCharacters.length) lines.push(`- 등장 인물: ${m.sideCharacters.join(", ")}`);
  if (m.objects.length) lines.push(`- 사물: ${m.objects.join(", ")}`);
  if (m.openCommitments.length) lines.push(`- 아직 안 풀린 약속(회수 필요): ${m.openCommitments.join(", ")}`);
  return lines.join("\n");
}
