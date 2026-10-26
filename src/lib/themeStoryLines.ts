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
  /* [2026-10-26 랜딩 문구 채택판 — 제미나이 안 채택] 두 리포트의 «오늘 밤» 칸도 이 줄을 쓴다. */
  adventure: '무서운 마음을 이겨내고 한 걸음씩 끝까지 나아가는 이야기',
  magic: '친구의 마음을 헤아리고 따뜻한 마법으로 도와주는 이야기',
  friendship: '함께 놀며 나누는 즐거움을 알게 되는 이야기',
  family: '온 가족이 함께 모여 사랑을 듬뿍 표현하는 이야기',
  growth: '포기하지 않고 몇 번이나 다시 해 결국 해내는 이야기',
  nature: '숲속 작은 생명들을 아끼고 돌봐 주는 이야기',  // «자연 속»은 칩 «자연»과 겹쳐 «숲속»으로(계약 테스트)
};

/**
 * [2026-10-22 견본 3 회신 L1-B] 랜딩 «요즘 우리 아이가 이러는 순간이 있나요?» 카드의 «순간» — 아이가 하는 행동 그대로.
 * 탓하는 말(«자꾸»)은 쓰지 않는다. 이야기 한 줄(`THEME_STORY_LINE`)·테마 이름과 같은 말을 되풀이하지 않는다(옛 «망설일 때 / 겁나도 해 보는 용기» 중복).
 */
export const THEME_MOMENT: Readonly<Record<StoryThemeValue, string>> = {
  /* [2026-10-26 랜딩 문구 채택판] «~하는 아이» 꼴 — 부모가 «우리 애다/아니다»를 바로 가른다. */
  adventure: '처음 가는 곳에선 엄마 뒤에 숨는 아이',
  magic: '친구가 속상해할 때 어쩔 줄 몰라 하는 아이',
  friendship: '“내 거야!” 하고 장난감을 안 놓는 아이',
  family: '사랑한다는 말이 쑥스러운 아이',
  growth: '잘 안 되면 “안 해!” 하고 그만두는 아이',
  nature: '작은 벌레를 무서워하거나 장난으로 괴롭히는 아이',
};

/**
 * [2026-10-22 첫 단계 회신 B] 만들기 ★1 타일의 작은 줄 — 타일이 좁아(폰 2열) `THEME_STORY_LINE` 을 두 줄 안으로 줄인 판.
 * 같은 이야기를 같은 순서로 말한다(랜딩 카드 → ★1 이 같은 말로 이어지게). 테마 이름으로 시작하지 않는다.
 */
export const THEME_STORY_SHORT: Readonly<Record<StoryThemeValue, string>> = {
  adventure: '무서워도 한 걸음씩 끝까지 나아가는 이야기',
  magic: '친구 마음을 헤아리고 마법으로 돕는 이야기',
  friendship: '함께 놀며 나누는 즐거움을 알게 되는 이야기',
  family: '온 가족이 사랑을 듬뿍 표현하는 이야기',
  growth: '포기하지 않고 다시 해 결국 해내는 이야기',
  nature: '작은 생명들을 아끼고 돌봐 주는 이야기',
};

/** [채택판 S3 칩] 테마가 키우는 마음 한 낱말 — 칩 «모험 · 용기». */
export const THEME_VALUE: Readonly<Record<StoryThemeValue, string>> = {
  adventure: '용기', magic: '배려', friendship: '나눔', family: '사랑 표현', growth: '끈기', nature: '돌봄',
};

/** 버튼·제목에 쓰는 짧은 이름(`STORY_THEMES` 의 label 과 같은 말). */
export const THEME_SHORT: Readonly<Record<StoryThemeValue, string>> = {
  adventure: '모험', magic: '마법', friendship: '우정', family: '가족', growth: '성장', nature: '자연',
};
