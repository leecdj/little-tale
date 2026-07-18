/**
 * companionWrapUp.ts — Q10 답변 직후 나오는 **대화의 마지막 문장**.
 *
 * 아이가 챗에서 보는 진짜 마지막 문구다. 기존에는 StoryStudio에 한 줄로 하드코딩돼
 * 전 테마가 "너와 함께한 **모험** 최고였어"라고 말했다 — family(집에서 보낸 하루)·
 * growth(도전)·friendship(놀이)에는 어긋난다.
 *
 * ⚠️ 프론트 전용 카피다 — Edge 팔레트(companionPalette)는 이 문구를 갖고 있지 않고,
 *    프론트는 팔레트를 import하지 않는다(번들 경계). 이 저장소의 기존 관례
 *    (`companionBranchFallback.ts` = 렌더러 문구의 프론트 복사본 + drift 가드)를 따른다.
 *
 * 📢 문구 수정 시: 읽어주기 오디오는 텍스트 해시 캐시라 자동 재합성 — 별도 작업 불필요.
 */

/** 테마별 "무엇을 함께했는가" — 문장 나머지는 공통(형식 반복 = 자산, 보이스바이블 C1). */
const THEME_TOGETHER: Record<string, string> = {
  adventure: "너와 함께한 모험",
  magic: "너와 함께한 마법",
  family: "너와 함께한 오늘 하루",
  friendship: "너와 함께 논 오늘",
  growth: "너와 함께한 도전",
  nature: "너와 함께한 산책",
};

/** 미저작·오타 테마의 바닥값 — 기존 문구와 동일해 회귀가 없다. */
const FALLBACK_TOGETHER = "너와 함께한 시간";

/**
 * companion 챗 마무리 멘트.
 * @param theme  storyTheme (adventure·magic·family·friendship·growth·nature)
 * @param childName 아이(작가) 이름 — 없으면 호명 생략
 */
export function companionWrapUpText(theme: string | undefined, childName?: string): string {
  const together = THEME_TOGETHER[(theme ?? "").trim()] ?? FALLBACK_TOGETHER;
  const name = childName?.trim();
  return `${name ? `${name}, ` : ""}${together} 최고였어! 이제 우리 이야기를 멋진 그림책으로 만들자!`;
}

/** 가드 테스트용 — 저작 테마 키 전수. */
export const WRAP_UP_THEMES = Object.keys(THEME_TOGETHER);
