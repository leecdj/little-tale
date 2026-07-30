/**
 * [S14 · 감사 C-1] 캐릭터 생성 폼의 조립 로직 — 순수 (node:test 가능).
 *
 * BookCreationCard의 선택지 데이터(종류·아이템·색)와 랜덤 원탭·하이드레이션 규칙을
 * 컴포넌트 밖으로 빼서 테스트 가능하게 한다(컴포넌트 테스트 인프라 부재 — 설계검토 W).
 *
 * ⚠️ 여기 값들은 표시용 메타가 아니라 **생성 강제 조건**으로 흐른다:
 * signatureItem → 초상 MUST ACCESSORY(generate-character-images) + 20페이지 소품(core.ts)
 * + 챗 질문 전제(questions.ts), accentColor → 초상 MAIN COLOR. 라벨 문자열 변경은
 * 곧 프롬프트 변경이다 — 함부로 리네임하지 않는다.
 */
import type { CharacterType } from "./bookTypes.ts";
import type { CharacterGlyphName } from "./characterGlyphs.ts";

export const CHARACTER_TYPES: { value: CharacterType; label: string }[] = [
  { value: "child", label: "어린이" },
  { value: "rabbit", label: "토끼" },
  { value: "cat", label: "고양이" },
  { value: "dog", label: "강아지" },
  { value: "fox", label: "여우" },
  { value: "bear", label: "곰" },
  { value: "lion", label: "사자" },
  { value: "dinosaur", label: "공룡" },
  { value: "fairy", label: "요정" },
  { value: "wizard", label: "마법사" },
];

export const SIGNATURE_ITEMS: { label: string; glyph: CharacterGlyphName }[] = [
  { label: "리본", glyph: "ribbon" },
  { label: "안경", glyph: "glasses" },
  { label: "망토", glyph: "cape" },
  { label: "모자", glyph: "hat" },
  { label: "목도리", glyph: "scarf" },
  { label: "배낭", glyph: "backpack" },
  { label: "왕관", glyph: "crown" },
  { label: "지팡이", glyph: "wand" },
  { label: "목걸이", glyph: "necklace" },
  { label: "장화", glyph: "boots" },
];

export const ACCENT_COLORS = [
  { value: "빨강", className: "bg-red-500" },
  { value: "주황", className: "bg-orange-500" },
  { value: "노랑", className: "bg-yellow-400" },
  { value: "초록", className: "bg-emerald-500" },
  { value: "민트", className: "bg-teal-400" },
  { value: "하늘", className: "bg-sky-400" },
  { value: "파랑", className: "bg-blue-500" },
  { value: "남색", className: "bg-indigo-500" },
  { value: "보라", className: "bg-violet-500" },
  { value: "핑크", className: "bg-pink-400" },
];

export interface RandomPick {
  type: CharacterType;
  signatureIndex: number;
  accentColor: string;
}

/**
 * "랜덤으로 정해줘" 원탭 — 종류·아이템·색 3개를 한 번에.
 * 이름·작가이름은 제외(개인화의 핵심이라 직접 입력 유지 — 설계검토 반영).
 * 현재 조합과 완전히 같은 결과는 1회 재추첨해 "눌렀는데 그대로"를 피한다(보장은 아님 — 연출용).
 * rand 주입 = 테스트 결정성.
 */
export function randomCharacterPick(
  rand: () => number,
  current?: Partial<RandomPick>,
): RandomPick {
  const draw = (): RandomPick => ({
    type: CHARACTER_TYPES[Math.floor(rand() * CHARACTER_TYPES.length)].value,
    signatureIndex: Math.floor(rand() * SIGNATURE_ITEMS.length),
    accentColor: ACCENT_COLORS[Math.floor(rand() * ACCENT_COLORS.length)].value,
  });
  let pick = draw();
  if (
    current &&
    pick.type === current.type &&
    pick.signatureIndex === current.signatureIndex &&
    pick.accentColor === current.accentColor
  ) {
    pick = draw();
  }
  return pick;
}

/**
 * 재마운트 하이드레이션 — 저장된 signatureItem(라벨 or 자유입력)을 폼 상태로 역매핑.
 *
 * HomePage가 스텝 전환 시 BookCreationCard를 언마운트하므로, 로컬 상태(선택 인덱스·
 * 커스텀 텍스트)는 날아가고 character prop만 남는다. 역매핑 없이는 "왕관을 골랐던
 * 아이가 테마 갔다 오면 시그니처가 빈다"(기존 결함 — 설계검토 실증).
 */
export function hydrateSignature(
  signatureItem: string | undefined,
): { index: number | null; custom: string } {
  const item = (signatureItem ?? "").trim();
  if (!item) return { index: null, custom: "" };
  const idx = SIGNATURE_ITEMS.findIndex((s) => s.label === item);
  return idx >= 0 ? { index: idx, custom: "" } : { index: null, custom: item };
}
