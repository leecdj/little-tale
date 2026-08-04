/**
 * 부록의 여정 — 다섯 장이 문제집이 아니라 **한 이야기**가 되게 하는 층(스펙 §4.2).
 *
 * 5막이다: 발단 → 전개 → **위기(게임)** → 절정 → 결말.
 * 슬롯 3의 "흩어졌어요"가 게임이 왜 3번인지를 아이 언어의 **사건**으로 설명한다.
 *
 * 어투는 `docs/content/voice-bible.md` — 존댓말 · 대시 금지 · 문어체 금지.
 * 테마 무관 5줄로 시작한다(스펙 §4.2 "테마별 변주는 저작 여력이 생기면").
 */
export interface AppendixSlot {
  index: number;
  title: string;
  layer: string;
  narration: string;
}

export const APPENDIX_SLOTS: readonly AppendixSlot[] = [
  { index: 1, title: "듣고 찾기", layer: "만나기",
    narration: "{이름}의 책에서 다섯 낱말이 걸어 나왔어요." },
  { index: 2, title: "뜻 알기", layer: "의미",
    narration: "낱말들이 자기가 무슨 뜻인지 알려주고 싶대요." },
  /**
   * ⚠️ 이름은 **지금 화면에 서는 것**을 따른다(화면에 없는 것을 서사가 약속하면 아이가 배신당한다).
   * 이력: "글자 조각 맞추기"(계획) → "짝꿍 찾기"(임시) → **"글자 쌓기"**(편집장 판정 2026-08-04).
   * 서사는 원래 문장으로 돌아왔다 — 조각이 흩어지는 것이 실제로 이 활동이 됐기 때문이다.
   */
  { index: 3, title: "글자 쌓기", layer: "위기·전환",
    narration: "어라, 낱말 하나가 조각조각 흩어졌어요!" },
  { index: 4, title: "다시 꺼내기", layer: "인출",
    narration: "이제 낱말들이 누구를 만났는지 기억하는지 볼까요?" },
  { index: 5, title: "같이 이야기해요", layer: "귀속",
    narration: "다섯 낱말이 {이름}의 것이 되었어요." },
] as const;

/** 서사의 이름 자리를 채운다. 이름이 비면 토큰만 지운다(문장은 그대로 성립). */
export function narrationFor(slot: AppendixSlot, authorName: string): string {
  const name = authorName.trim();
  if (!name) return slot.narration.replace(/\{이름\}의\s*/g, "").replace(/\{이름\}/g, "");
  return slot.narration.replace(/\{이름\}/g, name);
}
