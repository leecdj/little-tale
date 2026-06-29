/**
 * 추상 감정 단어 검출 → 행동 묘사 가이드
 * "행복이 피어났어요", "사랑이 가득했어요" 같은 추상 감정 단어 검출
 *
 * 명작 동화책 룰: "show, don't tell"
 * Sprint 2.3
 */

// 추상 감정 telling 검출 — 정규식 family (Sprint 2.3 고정배열 → R2 확대)
// 패턴1: 감정명사(+접미감/함, +조사) + 정도강조  예) "희망이 가득", "긴장감이 감돌"
// 패턴2: 직접 감정 종결                          예) "행복했어요", "슬펐어요"
// 패턴3: 추상 마음 명사구                        예) "따뜻한 마음", "평화로움"
const ABSTRACT_EMOTION_REGEXES: RegExp[] = [
  /(행복|사랑|기쁨|슬픔|감동|감격|희망|환희|황홀|평온|평화|설렘|안도|즐거움|두려움|긴장|용기|벅참|충만|그리움|외로움|어둠)(?:감|함)?(?:이|가|은|는|을|를|으로|로)?\s*(?:가득|넘쳤|넘실|감돌|솟아|우러|북받|피어났|차올랐|벅차|사라)/g,
  /(행복했|슬펐|기뻤|감동했|벅찼|설레었|뿌듯했)/g,
  /(따뜻한\s*마음|평화로움|행복감|충만함|감사함)/g,
  // 마음+감정서술 (telling) — "손이 따뜻했어요"(show)는 제외, "마음이 따뜻했어요"(tell)만
  /마음[이은는을]?\s*(?:따뜻했|포근했|뭉클|벅찼|설레었|환해졌)/g,
];

export interface LessonCheckResult {
  hasAbstractEmotion: boolean;
  detected: string[];
  suggestion: string;
}

export function checkAbstractEmotion(storyText: string): LessonCheckResult {
  const found: string[] = [];
  for (const re of ABSTRACT_EMOTION_REGEXES) {
    const m = storyText.match(re);
    if (m) found.push(...m.map(s => s.trim()));
  }
  const detected = [...new Set(found)];

  return {
    hasAbstractEmotion: detected.length > 0,
    detected,
    suggestion: detected.length > 0
      ? `추상 감정 표현 ${detected.length}개 검출: ${detected.join(', ')}. 행동/감각/신체로 변환 권장 (예: "희망이 가득했어요" → "발끝이 한 발 앞으로 나아갔어요").`
      : '',
  };
}
