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

/** 테마별 제목 조각 — [수식어, 명사, 결말 감탄] (아이 눈높이 어휘, 4-8세) */
const THEME_WORDS: Record<string, [string, string, string]> = {
  adventure: ["신나는", "모험", "우리가 해냈다"],
  magic: ["반짝이는", "마법", "마법이 통했다"],
  family: ["따뜻한", "집", "오늘도 포근했다"],
  friendship: ["소중한", "친구", "우리 같이 놀자"],
  growth: ["씩씩한", "도전", "끝까지 해냈다"],
  nature: ["푸른", "산책", "바람이 좋았다"],
};

const FALLBACK_WORDS: [string, string, string] = ["특별한", "이야기", "오늘을 다 그렸다"];

/**
 * 결정론 제목 후보 3개 — 이름 유무·테마만으로 결정된다(동일 입력 = 동일 결과).
 * 이름이 없으면 이름 없는 형태로 자연스럽게 폴백한다.
 *
 * [제목 기준 K 정렬 2026-08-05] 저작 팔레트와 같은 잣대를 쓴다: 이름은 셋 중 하나에만(K2),
 * 6~11음절(K5), 조각 종결 없음(K4), 첫 어절 서로 다름. **단 K1(무대·고비·결말)과
 * K3(그림이 한 장 떠오른다)은 이 경로에서 원리적으로 못 지킨다** — 요약이 실패해 사건을
 * 하나도 모르는 상태이고, 구체 명사를 넣으면 실제 이야기와 어긋날 위험이 더 크다.
 * 여기서 할 수 있는 건 "빈 입력칸보다 낫게"까지다. 진짜 해법은 폴백을 안 타는 것.
 */
export function deterministicTitleSuggestions(opts: {
  characterName?: string;
  theme?: string;
}): string[] {
  const [modifier, noun, cheer] = THEME_WORDS[(opts.theme ?? "").trim()] ?? FALLBACK_WORDS;
  const name = opts.characterName?.trim();
  // 이름이 붙는 건 첫 후보 하나뿐 — 나머지 둘은 이름 없이 선다(K2).
  const head = name ? `${name}의 ${modifier} ${noun}` : `우리들의 ${modifier} ${noun}`;
  return [head, `${noun} 가득한 하루`, `${cheer}!`];
}
