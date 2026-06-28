/**
 * StoryMemory — "이야기 기억판" (Tier 3-A, M1).
 *
 * 질문·힌트가 *같은* 구조화 상태를 읽게 해서 드리프트(질문↔힌트 불일치, 단조 반복)를
 * 구조적으로 없앤다. 이 파일은 **순수 로직**(타입 + 빌더 + 머지 + 프롬프트 렌더)만 담는다.
 * client가 StoryMemory를 보유·머지하고, 매 턴 질문 LLM 호출이 내놓는 StoryMemoryDelta로 갱신한다(M2).
 *
 * 설계: docs/superpowers/specs/2026-06-28-storystate-design.md
 * 이름: bookTypes.ts의 기존 `StoryState`(config/chapters)와 충돌 회피 + "기억판" 메타포 일치.
 * 타입은 기존 값(level 'sprout'|'strong', phase 'A'~'F')과 일치하되, node:test 자족 위해 자급 정의.
 *
 * ⚠️ Deno edge 타입 공유 전략(M2): StoryMemory/Delta TS 타입은 client(src) 소유.
 *    edge(story-questions, Deno)는 LLM tool-output JSON 스키마로 Delta를 *생성*만 하고,
 *    client가 수신 시 normalizeDelta로 알려진 키만 받아들여(런타임 가드) 드리프트 차단.
 */

export type WriterLevel = 'sprout' | 'strong';
export type ChatPhase = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

/** 체호프의 총 — 아이가 만든 요소(도입→회수 추적) */
export interface StoryCommitment {
  element: string;
  introducedAtQ: number;
  resolved: boolean;
}

export interface AnsweredFact {
  q: number;
  intent: string;
  keywords: string[];
}

export interface StoryMemory {
  // 인물 / 세계
  protagonistName: string;
  protagonistType: string;
  theme: string;
  level: WriterLevel;
  // 누적된 이야기 재료 (← StoryAnalysis 점증 버전)
  locations: string[];
  sideCharacters: string[]; // 이름만(M1). 전체 SideCharacterInfo(appearance lock)는 후속.
  objects: string[];
  actions: string[];
  // 약속 / 갈등
  commitments: StoryCommitment[];
  conflictSeed?: string;
  // 서사 위치
  phase: ChatPhase;
  questionNumber: number;
  // 드리프트 방지 트래킹
  coveredIntents: string[];
  usedOpeners: string[];
  answeredFacts: AnsweredFact[];
}

/** 매 턴 질문 LLM 호출이 내놓는 갱신분 (M2에서 LLM이 채움). 전부 optional. */
export interface StoryMemoryDelta {
  newLocations?: string[];
  newSideCharacters?: string[];
  newObjects?: string[];
  newActions?: string[];
  newCommitments?: string[]; // 이번 턴 도입된 약속 요소명
  resolvedCommitments?: string[]; // 이번 턴 회수된 약속 요소명
  conflictSeed?: string;
  answerKeywords?: string[]; // 이번 답변 핵심 키워드
}

/** 턴 메타 — client가 결정론적으로 아는 것 (phase/intent/opener) */
export interface TurnMeta {
  questionNumber: number;
  phase: ChatPhase;
  intent: string;
  opener?: string; // 이번 질문 도입어 (openerVariety 분류 결과)
}

export function buildInitialStoryMemory(init: {
  protagonistName: string;
  protagonistType: string;
  theme: string;
  level: WriterLevel;
}): StoryMemory {
  return {
    protagonistName: init.protagonistName,
    protagonistType: init.protagonistType,
    theme: init.theme,
    level: init.level,
    locations: [],
    sideCharacters: [],
    objects: [],
    actions: [],
    commitments: [],
    conflictSeed: undefined,
    phase: 'A',
    questionNumber: 0,
    coveredIntents: [],
    usedOpeners: [],
    answeredFacts: [],
  };
}

/** 문자열 배열에 중복 없이 추가 (trim, 빈 값 제외) */
function uniqPush(arr: string[], items?: string[]): string[] {
  if (!items || items.length === 0) return arr;
  const set = new Set(arr);
  for (const it of items) {
    const t = (it ?? '').trim();
    if (t) set.add(t);
  }
  return [...set];
}

/** 매 턴: LLM 델타 + 결정론 트래킹을 현재 기억판에 병합 (순수, 불변 — 새 객체 반환) */
export function mergeStoryMemory(
  memory: StoryMemory,
  delta: StoryMemoryDelta,
  turn: TurnMeta,
): StoryMemory {
  const next: StoryMemory = {
    ...memory,
    locations: uniqPush(memory.locations, delta.newLocations),
    sideCharacters: uniqPush(memory.sideCharacters, delta.newSideCharacters),
    objects: uniqPush(memory.objects, delta.newObjects),
    actions: uniqPush(memory.actions, delta.newActions),
    conflictSeed: memory.conflictSeed ?? (delta.conflictSeed?.trim() || undefined),
    phase: turn.phase,
    questionNumber: turn.questionNumber,
    coveredIntents: uniqPush(memory.coveredIntents, [turn.intent]),
    usedOpeners: turn.opener ? uniqPush(memory.usedOpeners, [turn.opener]) : memory.usedOpeners,
    commitments: memory.commitments.map((c) => ({ ...c })),
    answeredFacts: memory.answeredFacts.map((f) => ({ ...f })),
  };

  // 새 약속 도입 (중복 element 무시)
  if (delta.newCommitments && delta.newCommitments.length > 0) {
    const existing = new Set(next.commitments.map((c) => c.element));
    for (const el of delta.newCommitments) {
      const t = (el ?? '').trim();
      if (t && !existing.has(t)) {
        next.commitments.push({ element: t, introducedAtQ: turn.questionNumber, resolved: false });
        existing.add(t);
      }
    }
  }

  // 약속 회수 표시
  if (delta.resolvedCommitments && delta.resolvedCommitments.length > 0) {
    const resolved = new Set(delta.resolvedCommitments.map((s) => (s ?? '').trim()).filter(Boolean));
    next.commitments = next.commitments.map((c) =>
      resolved.has(c.element) ? { ...c, resolved: true } : c,
    );
  }

  // 답변 사실 기록
  if (delta.answerKeywords && delta.answerKeywords.length > 0) {
    const keywords = delta.answerKeywords.map((k) => (k ?? '').trim()).filter(Boolean);
    if (keywords.length > 0) {
      next.answeredFacts.push({ q: turn.questionNumber, intent: turn.intent, keywords });
    }
  }

  return next;
}

/**
 * 프롬프트 주입용 컴팩트 요약. 질문·힌트가 *같은 문자열*을 system 동적부에 받아
 * 같은 상태를 보게 한다(드리프트 방지). 캐시 영향 X (동적 user 부분).
 */
export function renderStoryMemoryForPrompt(memory: StoryMemory): string {
  const lines: string[] = [];
  lines.push(
    `주인공: ${memory.protagonistName} (${memory.protagonistType}) / 테마: ${memory.theme} / 단계: ${memory.phase} Q${memory.questionNumber}`,
  );
  if (memory.locations.length) lines.push(`장소: ${memory.locations.join(', ')}`);
  if (memory.sideCharacters.length) lines.push(`등장 인물: ${memory.sideCharacters.join(', ')}`);
  if (memory.objects.length) lines.push(`사물: ${memory.objects.join(', ')}`);
  if (memory.actions.length) lines.push(`한 일: ${memory.actions.join(', ')}`);
  if (memory.conflictSeed) lines.push(`갈등 씨앗: ${memory.conflictSeed}`);
  const open = memory.commitments.filter((c) => !c.resolved).map((c) => c.element);
  if (open.length) lines.push(`아직 안 풀린 약속(회수 필요): ${open.join(', ')}`);
  if (memory.coveredIntents.length) lines.push(`이미 다룬 의도: ${memory.coveredIntents.join(', ')}`);
  if (memory.usedOpeners.length) lines.push(`이미 쓴 도입어: ${memory.usedOpeners.join(', ')}`);
  return lines.join('\n');
}
