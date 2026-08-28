/**
 * [테마 6종 정본] 라벨·설명·대표 그림 — 캐릭터 만들기 화면과 랜딩이 **같은 목록**을 쓴다.
 *
 * 종전엔 `StoryDetailsCard.tsx`의 로컬 `const THEMES`였다. 랜딩이 같은 목록을 두 번째로
 * 필요로 하는 순간 복제가 아니라 이리로 올렸다 — 복제하면 테마 이름을 고칠 때 한쪽만
 * 고쳐지고, 그 어긋남은 아무 테스트도 안 잡는다.
 *
 * 🔴 **배경 «수»는 여기 적지 않는다.** 진실은 `sceneProgress.ts`의 SEED_SCENE_MAP이고
 *    `backgroundCountFor()`가 그걸 센다. 숫자를 문장에 박아 두면 배경을 늘렸을 때
 *    랜딩만 옛 숫자로 남아 거짓말이 된다(표시광고 축).
 */
import { seedScenesForTheme } from "./sceneProgress.ts";

export type StoryTheme = {
  value: string;
  label: string;
  /** 그 테마 q1 배경(시드별 base 씬) 중 1장 — 작은 타일에서 즉독되는 오브젝트 기준 (2026-07-22 사용자 확정) */
  image: string;
  description: string;
};

export const STORY_THEMES: readonly StoryTheme[] = [
  { value: 'adventure', label: '모험', image: '/assets/scenes/adventure-3.webp', description: '새로운 곳을 탐험해요' },
  { value: 'magic', label: '마법', image: '/assets/scenes/magic-4.webp', description: '신비한 마법의 세계' },
  { value: 'friendship', label: '우정', image: '/assets/scenes/friendship-1.webp', description: '친구와 함께하는 이야기' },
  { value: 'family', label: '가족', image: '/assets/scenes/family-3.webp', description: '가족의 따뜻한 사랑' },
  { value: 'growth', label: '성장', image: '/assets/scenes/growth-7.webp', description: '어려움을 극복해요' },
  { value: 'nature', label: '자연', image: '/assets/scenes/nature-3.webp', description: '자연과 동물 친구들' },
];

/** 그 테마에서 이야기가 시작될 수 있는 배경(장소)의 수. SEED_SCENE_MAP이 진실. */
export function backgroundCountFor(theme: string): number {
  return seedScenesForTheme(theme).length;
}

/**
 * 여섯 테마가 **전부 같은 수**의 배경을 가질 때만 그 수, 아니면 null.
 * 랜딩의 "테마마다 N곳" 한 문장이 이 값에 걸려 있다 — 테마마다 수가 달라지는 날
 * null이 나오고, 그때는 문장을 고쳐야 한다는 뜻이다(가드 테스트가 함께 깨진다).
 */
export function uniformBackgroundCount(): number | null {
  const counts = STORY_THEMES.map((t) => backgroundCountFor(t.value));
  if (counts.length === 0 || counts.some((c) => c === 0)) return null;
  return counts.every((c) => c === counts[0]) ? counts[0] : null;
}
