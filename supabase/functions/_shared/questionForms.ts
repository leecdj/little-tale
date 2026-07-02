/**
 * 질문 WH-형식 taxonomy (순수 로직). 하나의 taxonomy가 3역할 구동:
 *  (a) 힌트 형식 매칭 — classifyQuestionForm(질문) → 형식별 완결 문장 힌트 (story-hints)
 *  (b) 질문 형식 로테이션 — pickNextQuestionForm(phase,level,직전) → 매 턴 다른 형식 (story-questions, T5)
 *  (c) 형식별 답 템플릿·폴백
 *
 * ⚠️ 기존 guessHintTypeFromTarget(binary)을 대체하지 않는다 — binary hintType(폴백쌍·payload·
 * 프론트 branchHintType)은 기존 guessHintTypeFromTarget 경로로 그대로 유지된다.
 * formToBinaryHintType은 form→binary 브릿지가 필요해질 때를 위한 헬퍼(현재 story-hints 미사용,
 * 테스트로 계약만 고정 — BACKLOG cleanup 후보).
 */

export type FormId =
  | "place" | "person" | "thing" | "event" | "sense"
  | "speech" | "action" | "choice" | "thought" | "reason" | "imagine";
export type FormLevel = "sprout" | "strong";

interface QForm {
  id: FormId;
  label: string;
  classify: RegExp;
  levels: FormLevel[];
  binary: "direction" | "answer";
  hintTemplate: string;
  fallback: Partial<Record<FormLevel, [string, string]>>;
}

// 우선순위 순서 — 앞이 먼저 매칭. choice가 reason(어떻게)보다 앞, event가 최후 폴백.
export const QUESTION_FORMS: QForm[] = [
  {
    id: "choice", label: "선택·갈림",
    classify: /어디로\s*갈|뭘\s*할|무엇을\s*할|어떻게\s*할까|할까|할래|갈까/,
    levels: ["sprout", "strong"], binary: "direction",
    hintTemplate: '"~해봐" / "~로 가봐" (다음 행동 제안)',
    fallback: { sprout: ["숲 쪽으로 가봐", "친구를 불러봐"], strong: ["먼저 주변을 살펴봐", "도움을 요청해봐"] },
  },
  {
    id: "imagine", label: "상상·가정",
    classify: /만약|라면/,
    levels: ["strong"], binary: "direction",
    hintTemplate: '"~했을 거야" (가정)',
    fallback: { strong: ["다른 길로 갔을 거야", "도움을 청했을 거야"] },
  },
  {
    id: "speech", label: "말·대사",
    classify: /무슨\s*말|뭐라고|어떤\s*말/,
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: `"'~'라고 말했어" (한 말을 따옴표로)`,
    fallback: { sprout: ["'같이 가자'라고 말했어", "'고마워'라고 말했어"], strong: ["'내가 도와줄게'라고 말했어", "'미안해'라고 말했어"] },
  },
  {
    id: "thought", label: "마음·생각",
    classify: /무슨\s*생각|어떤\s*마음|어떤\s*생각/,
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: '"~라고 생각했어" (아껴 씀)',
    fallback: { sprout: ["엄마가 보고 싶다고 생각했어", "참 신기하다고 생각했어"], strong: ["꼭 해내고 싶다고 생각했어", "친구가 걱정된다고 생각했어"] },
  },
  {
    id: "sense", label: "감각",
    classify: /어떤\s*(소리|냄새|느낌|맛)|무슨\s*소리/,
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: '"~가 들렸어/났어" (감각)',
    fallback: { sprout: ["졸졸 물소리가 들렸어", "달콤한 냄새가 났어"], strong: ["멀리서 종소리가 울렸어", "풀잎 냄새가 퍼졌어"] },
  },
  {
    id: "place", label: "장소",
    classify: /어디(였|로|에서|야|일)|어느\s*곳/,
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: '"~였어" / "~로 갔어" (장소)',
    fallback: { sprout: ["깊은 숲속이었어", "작은 오두막이었어"], strong: ["안개 낀 골짜기였어", "반짝이는 호숫가였어"] },
  },
  {
    id: "person", label: "인물",
    classify: /누구|누가/,
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: '"~였어" (누구인지)',
    fallback: { sprout: ["작은 토끼였어", "마음씨 착한 친구였어"], strong: ["길 잃은 여행자였어", "오래된 친구였어"] },
  },
  {
    id: "thing", label: "사물·발견",
    classify: /무엇을?\s*(발견|찾|봤|주웠|들|가졌)|뭐가\s*(있|숨)|무엇이\s*있/,
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: '"~를 발견했어" (발견한 것)',
    fallback: { sprout: ["반짝이는 조약돌을 발견했어", "작은 열쇠를 발견했어"], strong: ["낡은 지도를 발견했어", "빛나는 유리병을 발견했어"] },
  },
  {
    id: "action", label: "행동",
    classify: /어떻게\s*했|무엇을\s*했|어떤\s*행동|어떻게\s*반응/,
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: '"~했어" (한 행동)',
    fallback: { sprout: ["살금살금 다가갔어", "꼭 안아줬어"], strong: ["용기 내어 손을 내밀었어", "조용히 뒤를 따라갔어"] },
  },
  {
    id: "reason", label: "이유·방법",
    classify: /왜|어떻게/,
    levels: ["strong"], binary: "answer",
    hintTemplate: '"~때문이야" / "~하면 돼" (이유·방법)',
    fallback: { strong: ["친구가 슬퍼 보였기 때문이야", "조심조심 다가가면 돼"] },
  },
  {
    id: "event", label: "사건",
    classify: /.*/, // 최후 폴백 (항상 매칭)
    levels: ["sprout", "strong"], binary: "answer",
    hintTemplate: '"~한 일이 생겼어/일어났어" (벌어진 사건)',
    fallback: { sprout: ["갑자기 바람이 불었어", "작은 새가 날아왔어"], strong: ["갑자기 다리가 흔들렸어", "멀리서 소리가 울렸어"] },
  },
];

export function classifyQuestionForm(questionText: string): FormId {
  const t = String(questionText || "");
  for (const f of QUESTION_FORMS) if (f.classify.test(t)) return f.id;
  return "event";
}

export function formToBinaryHintType(id: FormId): "direction" | "answer" {
  return QUESTION_FORMS.find((f) => f.id === id)?.binary ?? "answer";
}

// phase별 선호 형식 (CROWD 감각·발견[A/B]·E/F 행동 존중, 회고 없음)
const PHASE_PREF: Record<string, FormId[]> = {
  A: ["sense", "place", "person", "thing"],
  B: ["sense", "person", "thing", "place"],
  C: ["thing", "event", "sense", "choice"],
  D: ["event", "choice", "action", "imagine"],
  E: ["action", "choice", "speech", "reason"],
  F: ["action", "speech", "choice", "thought"],
};

function allowedForms(level: FormLevel): FormId[] {
  return QUESTION_FORMS.filter((f) => f.levels.includes(level)).map((f) => f.id);
}

/**
 * 이번 턴 질문 형식을 결정론 선택 — phase 선호목록 중 직전 2턴 형식을 제외한 첫 항목.
 * 선호가 다 최근이면 레벨허용 전체에서 직전1만 회피. 연속 같은 형식 구조적으로 회피.
 */
export function pickNextQuestionForm(phase: string, level: FormLevel, recentForms: FormId[]): FormId {
  const recent = new Set(recentForms.slice(-2));
  const allow = new Set(allowedForms(level));
  const pref = (PHASE_PREF[phase] ?? PHASE_PREF["C"]).filter((f) => allow.has(f));
  const fresh = pref.find((f) => !recent.has(f));
  if (fresh) return fresh;
  const last = recentForms[recentForms.length - 1];
  return (
    allowedForms(level).find((f) => f !== last && (PHASE_PREF[phase] ?? []).includes(f)) ??
    allowedForms(level).find((f) => f !== last) ??
    pref[0] ??
    "event"
  );
}

export function formFallback(id: FormId, level: FormLevel): [string, string] {
  const f = QUESTION_FORMS.find((x) => x.id === id);
  return (f?.fallback[level] ?? f?.fallback["sprout"] ?? f?.fallback["strong"] ??
    ["그때 무언가 나타났어", "작은 일이 생겼어"]) as [string, string];
}
export function formHintTemplate(id: FormId): string {
  return QUESTION_FORMS.find((f) => f.id === id)?.hintTemplate ?? "";
}
export function formLabel(id: FormId): string {
  return QUESTION_FORMS.find((f) => f.id === id)?.label ?? "";
}
