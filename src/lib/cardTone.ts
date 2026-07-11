/**
 * [게임화 1단계] 카드 크롬 테마 톤 — 스펙 §6 매핑, DESIGN.md 동화적 팔레트 4색만.
 * 새 hex 금지. Tailwind JIT를 위해 클래스는 전부 정적 리터럴.
 * 라벨 띠 텍스트는 톤 무관 text-foreground (peach-foreground=white는 25% 배경 위 대비 부족).
 */

export type CardTone = { border: string; band: string; tile: string };

const TONES = {
  sky: { border: "border-sky/50", band: "bg-sky/25", tile: "bg-sky/15" },
  lilac: { border: "border-lilac/50", band: "bg-lilac/25", tile: "bg-lilac/15" },
  peach: { border: "border-peach/50", band: "bg-peach/25", tile: "bg-peach/15" },
  mint: { border: "border-mint/50", band: "bg-mint/25", tile: "bg-mint/15" },
} as const satisfies Record<string, CardTone>;

const THEME_TO_TONE: Record<string, keyof typeof TONES> = {
  adventure: "sky",
  magic: "lilac",
  friendship: "peach",
  family: "peach",
  growth: "mint",
  nature: "mint",
};

export function cardTone(theme?: string): CardTone {
  return TONES[THEME_TO_TONE[theme ?? ""] ?? "sky"];
}
