/**
 * 테마 소재 팔레트 + 앵커 가이드 (순수 로직).
 *
 * 힌트-클릭 실측: 가족(현실) 이야기가 "마법의 문·인어"로 드리프트 → 테마가 배경으로만 쓰이고
 * 실제 스토리는 판타지가 됨. 각 테마의 소재 팔레트 + 판타지 정책으로 **생성**(질문·힌트)을 앵커한다.
 * ⚠️ 가드는 생성에만 — 아이가 직접 낸 판타지 답은 존중(공동저자 원칙).
 *
 * 실제 6테마 = adventure, family, friendship, growth, magic, nature (코드 THEME_DESCRIPTIONS 정합).
 */

export type FantasyPolicy = "none" | "light" | "full";

export const THEME_PALETTE: Record<
  string,
  { 한글: string; fantasy: FantasyPolicy; 소재: string[] }
> = {
  family: {
    한글: "가족",
    fantasy: "none",
    소재: ["도시락·소풍", "연날리기", "숨바꼭질", "가족사진", "할머니 요리", "잃어버린 강아지 찾기", "생일"],
  },
  friendship: {
    한글: "우정",
    fantasy: "none",
    소재: ["새 친구 사귀기", "다툼과 화해", "나눠먹기", "비밀 지키기", "함께 놀기", "오해 풀기"],
  },
  growth: {
    한글: "성장",
    fantasy: "light",
    소재: ["첫 심부름", "무서움 극복", "새것 배우기", "실수 후 다시 도전", "혼자 해내기", "용기"],
  },
  adventure: {
    한글: "모험",
    fantasy: "light",
    소재: ["보물찾기", "미지의 장소 탐험", "길 떠나기", "지도 따라가기", "도전"],
  },
  magic: {
    한글: "마법",
    fantasy: "full",
    소재: ["마법", "요정", "마법학교", "주문", "변신", "마법생물"],
  },
  nature: {
    한글: "자연",
    fantasy: "light",
    소재: ["동물 친구", "숲·바다·계절", "식물 기르기", "날씨", "곤충", "자연 탐험"],
  },
};

export function buildThemeAnchorGuide(theme: string, _level: "sprout" | "strong"): string {
  const p = THEME_PALETTE[theme] ?? THEME_PALETTE["adventure"];
  const fantasyRule =
    p.fantasy === "none"
      ? "❗마법·요정·인어·주문 같은 판타지 요소를 **새로 도입하지 마라**. 신기함은 현실 속 상상(강아지가 웃는 것 같았어)으로만."
      : p.fantasy === "light"
        ? "판타지 요소는 살짝 양념만 — 이야기를 **장악하면 실패**. 테마 소재가 주인공."
        : "판타지 요소를 자유롭게 써도 좋아.";
  return `[이야기 세계 = ${p.한글}]
- 사건·소재는 다음에서 나온다: ${p.소재.join(" / ")}
- **${p.한글}가 이야기의 주인공** — 배경으로만 쓰지 말고 딴 세계로 넘어가지 마라.
- ${fantasyRule}
- (단, **아이가 직접 낸 답**은 판타지여도 존중해 이어간다 — AI가 새로 지어내지만 마라.)`;
}
