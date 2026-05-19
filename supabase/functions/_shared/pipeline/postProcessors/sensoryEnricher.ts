/**
 * 오감 묘사 검증
 * 시각만 있는 페이지 검출 → 다른 감각 추가 권장
 * Sprint 2.3
 */

const SENSE_KEYWORDS = {
  sight: ['보였어요', '반짝', '눈에', '색', '빛', '하얀', '파란', '빨간'],
  sound: ['소리', '들렸어요', '말했어요', '속삭', '외쳤어요', '울', '재잘'],
  smell: ['냄새', '향기', '향긋한', '구수한'],
  touch: ['따뜻한', '차가운', '부드러운', '거친', '폭신', '쫀득'],
  taste: ['달콤한', '쓴', '신', '짠', '시원한'],
} as const;

export type Sense = keyof typeof SENSE_KEYWORDS;

export interface SensoryCheckResult {
  detectedSenses: Sense[];
  count: number;
  isOnlyVisual: boolean;
}

export function checkSensoryDescriptions(storyText: string): SensoryCheckResult {
  const detected: Sense[] = [];

  for (const [sense, keywords] of Object.entries(SENSE_KEYWORDS)) {
    if (keywords.some(kw => storyText.includes(kw))) {
      detected.push(sense as Sense);
    }
  }

  return {
    detectedSenses: detected,
    count: detected.length,
    isOnlyVisual: detected.length === 1 && detected[0] === 'sight',
  };
}
