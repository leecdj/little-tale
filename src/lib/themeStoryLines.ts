/**
 * themeStoryLines.ts — 테마마다 «어떤 이야기인지» 한 줄. 두 리포트의 «오늘 밤, 동화 읽고 물어보세요» 칸이 쓰고,
 * 랜딩 «요즘 우리 아이가 이러는 순간이 있나요?» 카드(다음 PR)가 같은 줄을 쓴다 — 한 사실 = 한 곳.
 *
 * [2026-10-22 편집장 견본 3 회신] «겁나서 멈칫한~ 이런 게 이해하기 어렵다» — 비유 없이, 무엇을 하는 이야기인지 그대로.
 * 🔴 **주제 단위로만 쓴다.** 1분 만들기는 주제·장소·주인공만 넘기고 목표(보물·우는 요정…)는 고정하지 않는다(`questHandoff.ts`).
 *    «우는 요정이 나와요»처럼 특정 장면을 약속하면 그 주제의 다른 책에서 거짓이 된다.
 *
 * 이 파일은 `node --test` 그물 안이다 — React·`@/` 별칭을 들이지 않는다.
 */
export type StoryThemeValue = 'adventure' | 'magic' | 'friendship' | 'family' | 'growth' | 'nature';

export const THEME_STORY_LINE: Readonly<Record<StoryThemeValue, string>> = {
  adventure: '처음 가 보는 길을, 무서워도 한 걸음씩 끝까지 가 보는 이야기',
  magic: '숲속 친구의 속상한 마음을 알아주고, 마법으로 도와주는 이야기',
  friendship: '친구와 같이 놀며, 나눠 쓰면 더 즐겁다는 걸 알게 되는 이야기',
  family: '온 가족이 함께하며, 사랑한다는 말을 전하는 이야기',
  growth: '잘 안 되던 일을 몇 번이고 다시 해 보다가, 끝내 해내는 이야기',
  nature: '숲과 시냇가의 작은 동물들을 만나, 아껴 주고 도와주는 이야기',
};

/**
 * [2026-10-22 견본 3 회신 L1-B] 랜딩 «요즘 우리 아이가 이러는 순간이 있나요?» 카드의 «순간» — 아이가 하는 행동 그대로.
 * 탓하는 말(«자꾸»)은 쓰지 않는다. 이야기 한 줄(`THEME_STORY_LINE`)·테마 이름과 같은 말을 되풀이하지 않는다(옛 «망설일 때 / 겁나도 해 보는 용기» 중복).
 */
export const THEME_MOMENT: Readonly<Record<StoryThemeValue, string>> = {
  adventure: '처음 가는 곳에선 엄마 뒤로 숨어요',
  magic: '친구가 울면 왜 우는지 몰라 멀뚱히 봐요',
  friendship: '내 거야! 하고 장난감을 꼭 쥐어요',
  family: '사랑해 하면 쑥스러워 도망가요',
  growth: '한 번 안 되면 안 해! 하고 내려놔요',
  nature: '작은 벌레를 보면 무서워하거나 꾹 눌러 봐요',
};

/**
 * [2026-10-22 첫 단계 회신 B] 만들기 ★1 타일의 작은 줄 — 타일이 좁아(폰 2열) `THEME_STORY_LINE` 을 두 줄 안으로 줄인 판.
 * 같은 이야기를 같은 순서로 말한다(랜딩 카드 → ★1 이 같은 말로 이어지게). 테마 이름으로 시작하지 않는다.
 */
export const THEME_STORY_SHORT: Readonly<Record<StoryThemeValue, string>> = {
  adventure: '처음 가 보는 길을, 무서워도 끝까지 가 보는 이야기',
  magic: '숲속 친구의 속상한 마음을 알아주는 이야기',
  friendship: '나눠 쓰면 더 즐겁다는 걸 알게 되는 이야기',
  family: '사랑한다는 말을 전하는 이야기',
  growth: '안 되던 일을 다시 해 보다 끝내 해내는 이야기',
  nature: '작은 동물들을 아껴 주고 도와주는 이야기',
};

/** 버튼·제목에 쓰는 짧은 이름(`STORY_THEMES` 의 label 과 같은 말). */
export const THEME_SHORT: Readonly<Record<StoryThemeValue, string>> = {
  adventure: '모험', magic: '마법', friendship: '우정', family: '가족', growth: '성장', nature: '자연',
};
