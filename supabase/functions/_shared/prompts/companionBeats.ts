/**
 * companion 비트 스케줄 — Sprout(10문항) Pixar 아크 결정론 백본.
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ①
 * 소비처: deriveGameState · buildCompanionTurnGuide · story-questions(companionNative).
 */

export type BeatSrc = "action" | "goal" | "helper" | "challenge" | "climax" | "close";

export const BEATS_SPROUT: Array<{ q: number; beat: string; src: BeatSrc }> = [
  { q: 1,  beat: "도입",   src: "action"    }, // 인사 + 배경 등장
  { q: 2,  beat: "일상",   src: "action"    }, // 탐색
  { q: 3,  beat: "계기",   src: "goal"      }, // 목표 등장 → 아이가 quest 선택
  { q: 4,  beat: "조력자", src: "helper"    }, // 만남
  { q: 5,  beat: "위기1",  src: "challenge" }, // challengeSet → 해결 선택
  { q: 6,  beat: "상승",   src: "action"    },
  { q: 7,  beat: "위기2",  src: "challenge" },
  { q: 8,  beat: "절정",   src: "climax"    }, // 목표 달성
  { q: 9,  beat: "해소",   src: "action"    },
  { q: 10, beat: "마무리", src: "close"     }, // 따뜻하게 닫기
];

/** 질문 번호(1-10)로 해당 비트를 반환한다. 범위 밖이면 BEATS_SPROUT[0](도입)으로 폴백. */
export function beatFor(questionNumber: number): { q: number; beat: string; src: BeatSrc } {
  return BEATS_SPROUT[questionNumber - 1] ?? BEATS_SPROUT[0];
}

// ── [장면 대본 재설계] 10턴 = 5장면 × 2턴 — spec 2026-07-06 § ② ──
export type SceneId = "S1" | "S2" | "S3" | "S4" | "S5";
export type TurnRole =
  | "인사놀이" | "탐색" | "목표선택" | "조력자선택" | "위기해결"
  | "전진" | "유머위기해결" | "절정축하" | "여운" | "작별";

export const SCENES_SPROUT: Array<{ q: number; sceneId: SceneId; role: TurnRole; tier: 1 | 2 }> = [
  { q: 1,  sceneId: "S1", role: "인사놀이",     tier: 2 },
  { q: 2,  sceneId: "S1", role: "탐색",         tier: 2 },
  { q: 3,  sceneId: "S2", role: "목표선택",     tier: 1 },
  { q: 4,  sceneId: "S2", role: "조력자선택",   tier: 1 },
  { q: 5,  sceneId: "S3", role: "위기해결",     tier: 1 },
  { q: 6,  sceneId: "S3", role: "전진",         tier: 2 },
  { q: 7,  sceneId: "S4", role: "유머위기해결", tier: 1 },
  { q: 8,  sceneId: "S4", role: "절정축하",     tier: 2 },
  { q: 9,  sceneId: "S5", role: "여운",         tier: 2 },
  { q: 10, sceneId: "S5", role: "작별",         tier: 2 },
];

export function turnFor(questionNumber: number) {
  return SCENES_SPROUT[questionNumber - 1] ?? SCENES_SPROUT[0];
}
