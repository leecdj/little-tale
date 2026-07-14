/**
 * [게임화 1단계] 선택 직후 마스코트 리액션 — 스펙 §3.3
 * 선택 → 다음 질문 도착 전 0.8~1.2초. m.img 키프레임 트랙(스프링 물리 세대).
 * 불변식: 모든 트랙 시작≡끝 (rotate는 mod 360 — 잔여 트랜스폼 없음, 레이아웃 안 흔듦).
 * 텍스트 리액션 추가 금지 — 다음 say[]가 선택을 받아줌 (대화 계약 보존).
 * 파티클은 GameGlyph SVG 이름 — 이모지 금지 (스펙 §2 2026-07-12).
 */
import type { GlyphName } from "./gameGlyphs";

export type Reaction = {
  name: string;
  /** m.img animate 키프레임 트랙 — y(px)/rotate(deg)/scale/scaleY */
  anim: Record<string, number[]>;
  particles: GlyphName[];
  durationMs: number;
};

export const REACTIONS: Reaction[] = [
  {
    name: "jump", // 점프 + squash&stretch
    anim: { y: [0, -30, 0, -14, 0], scaleY: [1, 1.08, 0.9, 1.05, 1] },
    particles: ["star", "sparkle", "star"],
    durationMs: 1000,
  },
  {
    name: "spin", // 빙글 한 바퀴 (CSS 세대엔 불가능했던 리액션) — windup→overshoot→settle, 360≡0
    anim: { rotate: [0, -15, 375, 360, 360], scale: [1, 1.1, 1.1, 1.02, 1] },
    particles: ["swirl", "sparkle", "swirl"],
    durationMs: 1100,
  },
  {
    name: "heart", // 두근두근 펄스
    anim: { scale: [1, 1.18, 0.95, 1.12, 1] },
    particles: ["heart", "heart", "sparkle"],
    durationMs: 900,
  },
  {
    name: "wiggle", // 신나는 좌우 흔들기
    anim: { rotate: [0, -9, 9, -7, 7, 0] },
    particles: ["sparkle", "star", "sparkle"],
    durationMs: 850,
  },
];

export function pickReaction(rand: () => number = Math.random): Reaction {
  return REACTIONS[Math.min(REACTIONS.length - 1, Math.floor(rand() * REACTIONS.length))];
}

/**
 * [S5b] 씬 완성 리액션 강도 경사 — 진행할수록 커진다(장면 1~4 = Q2/4/6/8, 장면5 Q10은 인터스티셜이라 제외).
 * Q6(장면3)이 후반부로 넘어가는 중간 피크, Q8(장면4)이 피날레 직전 최대 리액션.
 * scale = 마스코트 배율, extraParticles = 기본 파티클에 더할 개수. 홀수 질문(씬 미완성)은 호출 안 함(강도 경사 없음).
 */
export function sceneReactionIntensity(sceneIndex: number): { scale: number; extraParticles: number } {
  const s = Math.min(4, Math.max(1, sceneIndex));
  return { scale: 1 + (s - 1) * 0.12, extraParticles: s - 1 };
}
