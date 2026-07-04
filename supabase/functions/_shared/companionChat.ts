/**
 * 선택형 스토리 게임 대화(동행 캐릭터) — 순수 로직.
 * spec: docs/superpowers/specs/2026-07-04-choice-based-companion-chat-design.md
 */
import { stripCharacterName } from "./hintSanitizer.ts";

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SECOND_PERSON = /(?:^|(?<=\s))(너의|네가|너를|너는|널|너)(?=$|[\s,.!?…])/g;

/**
 * book-gen 입력(질문·답변)에서 아이 호칭을 제거해 유령 2번째 캐릭터 방지(spec §3).
 * ⚠️ stripCharacterName은 주격/목적격 등 조사는 잡지만 **호격 "야/아"는 의도적으로 제외**
 * ("별이야기" 단어 보존용). companion 호칭("별이야,")은 반드시 제거해야 하므로 호격을 추가 처리.
 * 단어 내부 보존을 위해 호격 뒤가 한글이 아닐 때만 제거.
 */
export function stripCompanionAddress(text: string, childName?: string): string {
  const n = (childName ?? "").trim();
  if (!n) return text;
  // 1) 조사 붙은 이름(주격 "별이가" 등) — 검증된 stripCharacterName 재사용.
  let out = stripCharacterName(text, n);
  // 2) 호격("별이야"/"별이아") — 뒤가 한글이 아닐 때만(→ "별이야기" 보존).
  out = out.replace(new RegExp(`${escapeRegExp(n)}(?:야|아)(?![가-힣])`, "g"), "");
  // 3) 2인칭 호칭 중립화.
  out = out.replace(SECOND_PERSON, "");
  // 4) 잔여 호격 쉼표("별이야, " → " ")·중복 공백 정리.
  out = out.replace(/\s{2,}/g, " ").replace(/(^|\s)[,、]\s*/g, "$1").trim();
  return out;
}
