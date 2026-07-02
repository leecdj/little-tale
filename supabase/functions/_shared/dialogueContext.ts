/**
 * 대화 엔진 강화 — 누적 답변 원문 주입 + 회상/인과/품질 프롬프트 가이드 (순수 로직).
 *
 * design-reviewer 2차 재패스 결론: 아이 답변을 키워드로 추출하면(길이정렬) 조사 붙은 굴절
 * 잡음("지팡이를/날아갔어")이 나온다 → **원문 문장을 그대로 주입**하고 LLM이 엔티티를 직접
 * 이해하게 한다. 출력 포맷·StoryMemory 계약·persistence 무변경. 전부 프롬프트 동적(user)부 →
 * gpt-4o 캐싱(정적 base) 무영향.
 *
 * spec: docs/superpowers/specs/2026-07-02-dialogue-engine-redesign-design.md (v3)
 */

export type DialogueLevel = "sprout" | "strong";
type QA = { question: string; answer: string };

const RECENT_CAP: Record<DialogueLevel, number> = { sprout: 6, strong: 10 };

/**
 * 아이 답변 원문을 최근-캡 목록으로 렌더(추출 X — LLM이 원문을 직접 읽고 엔티티 이해).
 * 질문·힌트 프롬프트 동적부에 주입 → 아이가 만든 요소가 다음 전개·회상에 실제 반영(문제4·5·#14).
 */
export function renderRecentAnswersForPrompt(previousAnswers: QA[], level: DialogueLevel): string {
  if (!Array.isArray(previousAnswers) || previousAnswers.length === 0) return "";
  const cap = RECENT_CAP[level];
  const recent = previousAnswers.slice(-cap);
  const startIdx = Math.max(0, previousAnswers.length - recent.length);
  const lines = recent.map((qa, i) => {
    const ans = String(qa?.answer ?? "").trim();
    return `${startIdx + i + 1}) 아이: "${ans}"`;
  });
  return `[지금까지 아이가 만든 이야기 — 이 요소들을 이어가라]\n${lines.join("\n")}`;
}

const CAUSALITY_COMMON = `[이야기 인과 — 반드시 지켜라]
- 이번 장면은 **아이 답의 결과**다. "그래서/~하니까/그러자/~때문에"로 아이 답과 자연스럽게 이어라. (직전 답이 없어도 똑같을 장면이면 실패 — 나열 X, 인과 O)
- **순간이동 금지**: 갑자기 새로운 장소로 뛰지 마라. 지금 장소에서 전개하고, 옮길 땐 지금 장소에서 출발하는 이동(문·다리·길)으로만.
- **아이가 만든 요소 재등장**: 앞에서 아이가 만든 것(장소·물건·친구)을 한 번 쓰고 버리지 말고 뒤에서 다시 살려라.
- ❌ 메타회고 금지: "가장 ~했던 순간은?", "어떤 기분이었어?", "뭘 배웠어?" 처럼 이야기 밖으로 나가 되돌아보게 하는 질문 절대 금지. (이야기를 앞으로 밀어라)`;

/**
 * 나이별 회상 스펙트럼(§7) + 서사 인과(§8). 질문·힌트 양쪽이 같은 가이드를 공유 → 정합.
 * Sprout=cue-first 1개·'왜' 금지, Strong=아크 콜백·이야기 안 선택. 공통=메타회고/순간이동 금지.
 */
export function buildRecallCausalityGuide(level: DialogueLevel): string {
  const recall =
    level === "sprout"
      ? `[회상 — 4~6세]
- 아이에게 "기억해봐" 하지 말고, **화자가 앞 요소를 서술로 다시 무대에 올린 뒤** 그 다음을 아이가 잇게 하라. (예: "그때 만난 토끼가 다시 폴짝 나타났어. 토끼는 이제 어디로 갈까?")
- 한 번에 **요소 1개만** 되살려라(여러 개 동시 X).
- ❌ "왜?"로 캐묻지 마라(4~6세엔 시험처럼 느껴짐) — 이유는 화자가 서술로 풀어라.`
      : `[회상 — 6~8세]
- 앞서 나온 **여러 요소를 연결**하는 아크 수준 콜백을 써라(예: 처음 얻은 물건이 지금 문제를 푸는 열쇠가 됨).
- 이야기 안에서 **의미있는 선택·도덕적 갈림길**을 행동으로 물어라(예: "친구가 미안하다고 했을 때, ○○는 어떻게 했을까?"). "만약 ~라면?"도 좋다. (감정을 밖에서 되돌아보게 하는 게 아니라, 이야기 안 선택으로)`;
  return `${recall}\n\n${CAUSALITY_COMMON}`;
}

/**
 * 이어쓰기(질문 엔진) 산문 품질(§9): 문장패턴 다양성(#12)·감정을 행동으로(#13)·
 * 아이디어를 서사로 확장(#11)·마지막이면 결말 payoff(#16). 하드코딩 칭찬 금지(인정=서사확장).
 */
export function buildNarrativeQualityGuide(
  level: DialogueLevel,
  opts: { isLastQuestion: boolean },
): string {
  void level;
  const base = `[이야기 문장 품질]
- **같은 문장 틀 반복 금지**: 매번 "○○가 △△하자 □□가 나타났어" 같은 틀에 갇히지 마라. 문장 시작·길이·구조를 바꿔라.
- **감정을 행동·감각으로 보여줘라**(놀람·용기·걱정·안도·기쁨 등 — 신기/두근만 반복 X). ❗감정을 *질문으로 묻지* 말고 장면 속 행동으로 드러내라.
- **아이 아이디어를 서사로 키워라**: 좋은 아이디어("시간을 멈추는 힘")를 바로 다음 사건으로 넘기지 말고 그 자체를 한 박자 부풀려라("그 힘이 깨어나자…"). ❗"우와!" 같은 하드코딩 칭찬 금지 — 인정은 이야기 확장이 대신한다.`;
  if (!opts.isLastQuestion) return base;
  return `${base}
- **마지막 장면 — 만족스러운 마무리(payoff)**:
  · 먼저 **아이가 앞서 만든 요소(친구·물건·장소)를 되살려 닫아라** — 그동안 함께한 것과 인사하듯, 일회성으로 버리지 말고 회수하라.
  · 그다음 아래 중 하나를 **행동으로** 보여줘라 — **성취**(마침내 해냈다)·**작별**(친구와 인사하며 주고받기)·**변화**(달라진 주인공)·**귀환**(제자리·집으로 돌아옴).
  · 인사말 한 줄로 뚝 끊지 마라 — 도착·마무리의 여운을 남겨라.
  ❗"무엇을 배웠니"·"어떤 기분이었어" 같은 회고 질문 금지. 배움·성장은 **마지막 행동/장면으로 보여줘라**.`;
}

/**
 * 힌트 엔진 정합(§9-1): 힌트=정답 아니라 발산적 예시(#9) + 현재 질문의 의도·문법에 정합(문제2·3).
 * 기존 buildCreativeHintGuide(발산 상상)와 중복 아닌 보완 — 질문-정합에 집중.
 */
export function buildHintAlignmentGuide(_level: DialogueLevel): string {
  return `[힌트 = 정답이 아니라 생각을 넓혀주는 예시]
- 힌트 2개는 **서로 다른 방향의 예시**여야 한다(둘이 비슷하면 실패). 아이가 그대로 눌러도 "AI가 만든 이야기"가 되지 않게, 아이 상상을 여는 불씨로.
- 힌트는 반드시 **지금 질문의 의도·문법에 맞춰라**: 질문이 "어떻게 했을까?"(행동)면 힌트도 행동, "무엇이었을까?"(묘사)면 힌트도 묘사. 질문과 어긋난 힌트 금지.
- 완성된 정답형("빛나는 나비야")보다, 방향을 살짝 비추는 예시가 낫다.`;
}
