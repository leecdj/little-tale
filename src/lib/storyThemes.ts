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

/**
 * 배경 이름 프런트 미러 — 백엔드 `paletteV2For(theme).backgrounds`의 사본.
 *
 * 왜 사본인가: 팔레트는 Edge(Deno) 쪽 5천 줄짜리 저작 원장이고, 랜딩이 그걸 통째로 번들에
 * 끌고 올 수는 없다. `backgroundSlots.ts`의 GOAL_PAIR가 세운 선례를 그대로 따른다 —
 * **미러 테이블 + 크로스-바운더리 드리프트 가드 테스트**(storyThemes.test.ts가 백엔드에서
 * 직접 import해 대조하므로, 팔레트에서 장소 이름을 바꾸면 CI가 여기를 깨뜨린다).
 *
 * 순서가 곧 시드 인덱스(0~3)다. SEED_SCENE_MAP의 씬 번호와 같은 축이다.
 */
const THEME_BACKGROUNDS: Readonly<Record<string, readonly string[]>> = {
  adventure: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
  magic: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
  friendship: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
  family: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
  growth: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
  nature: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
};

/** 그 테마의 배경 이름 넷. 미등록 테마는 빈 배열(배지가 안 그려질 뿐 깨지지 않는다). */
export function backgroundNamesFor(theme: string): readonly string[] {
  return THEME_BACKGROUNDS[theme] ?? [];
}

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
