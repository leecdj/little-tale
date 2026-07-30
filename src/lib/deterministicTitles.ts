/**
 * [S17 · 감사 D-3] 요약 실패 시 제목 후보 결정론 폴백.
 *
 * 요약(chat-summary-titles)이 2회 재시도까지 실패하면 지금은 제목 입력칸만 남아
 * **감정 정점 직후의 아이에게 한글 타이핑을 요구**한다(비독해 아동에겐 사실상 막다른 길).
 * 서버 없이, 이미 가진 재료(캐릭터 이름·테마)만으로 후보 3개를 만들어 그 벽을 없앤다.
 *
 * ⚠️ 제목은 표지·책장·공유링크에 남는 사용자 자산이라 **랜덤 금지** — 같은 입력이면
 * 같은 후보(재시도·새로고침에도 동일). 직접 입력 경로는 그대로 유지된다(대체가 아니라 보완).
 *
 * 문구 톤은 companionWrapUp.ts와 같은 관례 — 프론트 전용 카피, 테마별 어휘만 갈린다.
 */

/** 테마별 제목 조각 — [수식어, 명사] (아이 눈높이 어휘, 4-8세) */
const THEME_WORDS: Record<string, [string, string]> = {
  adventure: ["신나는", "모험"],
  magic: ["반짝이는", "마법"],
  family: ["따뜻한", "하루"],
  friendship: ["소중한", "친구"],
  growth: ["씩씩한", "도전"],
  nature: ["푸른", "산책"],
};

const FALLBACK_WORDS: [string, string] = ["특별한", "이야기"];

/**
 * 결정론 제목 후보 3개 — 이름 유무·테마만으로 결정된다(동일 입력 = 동일 결과).
 * 이름이 없으면 이름 없는 형태로 자연스럽게 폴백한다.
 */
export function deterministicTitleSuggestions(opts: {
  characterName?: string;
  theme?: string;
}): string[] {
  const [modifier, noun] = THEME_WORDS[(opts.theme ?? "").trim()] ?? FALLBACK_WORDS;
  const name = opts.characterName?.trim();
  if (!name) {
    return [`${modifier} ${noun}`, `우리들의 ${noun}`, `${noun} 이야기`];
  }
  return [`${name}의 ${modifier} ${noun}`, `${name}와 우리들의 ${noun}`, `${name} 이야기`];
}
