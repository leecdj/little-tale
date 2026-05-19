/**
 * 추상 감정 단어 검출 → 행동 묘사 가이드
 * "행복이 피어났어요", "사랑이 가득했어요" 같은 추상 감정 단어 검출
 *
 * 명작 동화책 룰: "show, don't tell"
 * Sprint 2.3
 */

const ABSTRACT_EMOTION_PHRASES = [
  '행복이',
  '사랑이',
  '감동',
  '감사함',
  '따뜻한 마음',
  '평화로움',
  '기쁨이 가득',
  '슬픔이 가득',
  '행복했어요',
  '슬펐어요',
] as const;

export interface LessonCheckResult {
  hasAbstractEmotion: boolean;
  detected: string[];
  suggestion: string;
}

export function checkAbstractEmotion(storyText: string): LessonCheckResult {
  const detected = ABSTRACT_EMOTION_PHRASES.filter(p => storyText.includes(p));

  return {
    hasAbstractEmotion: detected.length > 0,
    detected: [...detected],
    suggestion: detected.length > 0
      ? `추상 감정 단어 ${detected.length}개 검출: ${detected.join(', ')}. 행동/감각 묘사로 변환 권장 (예: "행복이 피어났어요" → "환한 미소가 번졌어요").`
      : '',
  };
}
