/**
 * companion 프롬프트 잔존물 — [완전저작 spec 2026-07-07] 챗 턴 LLM 소멸로
 * V2 say+slots 경로(buildCompanionSystemBaseV2/buildCompanionTurnGuideV2)는 제거됨.
 * 잔존: themeAnchor · renderCompanionRecent · buildGarnishPrompts (COMPANION_LLM=on 양념 전용).
 */
import type { WriterLevel } from "../types.ts";

// ── themeAnchor (보존 — 테마별 화자 톤 앵커) ─────────────────────────────────

/**
 * 테마 결정론 앵커 — 각 스토리 테마의 독립적 화자 톤을 정의.
 * companion 채팅에서 테마별 세계관 감각을 주입해 theme-blind를 방지.
 */
const THEME_ANCHOR: Record<string, string> = {
  adventure: "여긴 모험 세계 — 낯선 길·발견·도전 위주.",
  magic: "여긴 마법 세계 — 주문·마법 규칙이 살아있게.",
  family: "여긴 가족 이야기 — 함께·따뜻함·집 위주.",
  friendship: "여긴 우정 세계 — 함께·도움·화해 위주.",
  nature: "여긴 자연 세계 — 숲·동물·계절의 감각.",
  growth: "여긴 배움 이야기 — 새로운 것 배우고 도전하기.",
};

export function themeAnchor(theme: string): string {
  return THEME_ANCHOR[theme] ?? THEME_ANCHOR.adventure;
}

// ── companion 전용 recent 렌더러 (상태-기억상실 방지) ─────────────────────────

/**
 * companion 전용 "지금까지 이야기" 렌더러 — 캐릭터 **자기 직전 say(question)까지** 포함.
 * 공유 renderRecentAnswersForPrompt(dialogueContext)는 아이 답만 렌더해 LLM이 자기가 뭘
 * 말했는지(예: "구출했어!") 못 봐 되감김 버그 발생 → companion만 이걸로 교체(OFF/Strong byte-동일 보존).
 * 각 say는 40자로 캡(토큰 제어), 최근 N턴만.
 */
export function renderCompanionRecent(
  previousAnswers: Array<{ question?: string; answer?: string }>,
  level: WriterLevel,
): string {
  if (!Array.isArray(previousAnswers) || previousAnswers.length === 0) return "";
  const cap = level === "sprout" ? 4 : 6;
  const recent = previousAnswers.slice(-cap);
  const start = Math.max(0, previousAnswers.length - recent.length);
  const clip = (s: string) => (s.length > 40 ? s.slice(0, 40) + "…" : s);
  const lines = recent.map((qa, i) => {
    const say = clip(String(qa?.question ?? "").trim());
    const ans = String(qa?.answer ?? "").trim();
    return `${start + i + 1}) 나: "${say}" → 아이가 고름: "${ans}"`;
  });
  return `[지금까지 나(주인공)가 한 말과 아이의 선택 — 이걸 이어가고, **이미 이룬 건 다시 하지 마**]\n${lines.join("\n")}`;
}

// ── [완전저작 spec 2026-07-07 §⑥] COMPANION_LLM=on 전용 — 저작 버블 뒤 감정 양념 ──

/** 저작 버블 조립 후 additive로 얹는 감정 한 마디 프롬프트. 저작 문장 변형 금지·실패 시 생략. */
export function buildGarnishPrompts(i: {
  heroName: string; childName: string; theme: string; recentBlock: string; lastResultBubble: string;
}): { system: string; user: string } {
  return {
    // [안전 2026-08-13] 4축 금칙(모방·낙하·섭취·낯선 사람)의 압축판. 이 프롬프트는 30자 감탄
    // 한 줄만 만들므로 core.ts의 FOUR_AXIS_RULES 전문을 싣지 않는다 — 지시가 출력보다 길어지면
    // 모델이 금칙 낱말을 되레 인용한다(감탄에 "불"·"비밀"이 등장하는 형태). 축 이름만 남긴다.
    system: `너는 이야기 속 주인공 '${i.heroName}' 1인칭이야. 방금 일어난 일에 대한 **감정 감탄 한 마디**(30자 이내, 반말, 물음표 금지, 의성어 1개, 3인칭 금지, 새 사건·인물·장소 발명 금지)를 JSON {"say": ["<한 마디>"]}로만 출력해. 위험행동(불·칼·높은 곳에서 뛰기)·모르는 것 먹기·둘만의 비밀은 감탄에도 넣지 마.`,
    user: `${i.recentBlock}\n\n${themeAnchor(i.theme)}\n방금 일어난 일: "${i.lastResultBubble}"\n아이 이름: ${i.childName}`,
  };
}
