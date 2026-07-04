/** companion 상태 = 답변 로그의 순수 유도(저장 X → 멱등). spec D4. */
export interface CompanionState { operations: string[]; items: string[]; allies: string[]; }

export function deriveCompanionState(
  answers: { question: string; answer: string }[],
): CompanionState {
  const seen = new Set<string>();
  const st: CompanionState = { operations: [], items: [], allies: [] };
  for (const a of Array.isArray(answers) ? answers : []) {
    const raw = (a?.answer ?? "").trim();
    const key = raw.replace(/\s+/g, "").toLowerCase();
    if (key.length < 2 || seen.has(key)) continue;
    seen.add(key);
    if (/작전|계획|비밀/.test(raw)) st.operations.push(raw);
    else if (/열쇠|지도|검|보석|상자|반지|꽃|씨앗/.test(raw)) st.items.push(raw);
    else if (/친구|요정|용|동료|만났|함께/.test(raw)) st.allies.push(raw);
  }
  return st;
}

export function renderCompanionState(s: CompanionState): string {
  const parts = [...s.operations, ...s.items, ...s.allies];
  if (parts.length === 0) return "";
  return `[지금까지] ${parts.join(" · ")} — 새 대사에서 이걸 잊지 말고 자연스럽게 이어가.`;
}
