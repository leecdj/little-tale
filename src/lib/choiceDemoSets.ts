/**
 * 랜딩 "선택 시연" 데이터 — 실제 제품 팔레트에서 가져온 스냅샷.
 *
 * ⚠️ **왜 복사본인가**: 원본은 `supabase/functions/_shared/prompts/companionPalette.ts`인데
 * 그건 Deno(Edge) 코드라 프런트에서 import할 수 없다(확장자 포함 import + 번들 크기).
 * 그래서 시연에 쓸 3세트만 여기 옮겨 적는다.
 *
 * ⚠️ **조용히 낡는 걸 막는 장치**: `choiceDemoSets.test.ts`가 아래 문자열이 팔레트 원본에
 * 그대로 있는지, 카드 그림 파일이 실제로 있는지 매 테스트마다 확인한다.
 * 팔레트 문구를 고치면 그 테스트가 깨지므로 여기도 함께 고치게 된다.
 *
 * 🔴 `label`은 팔레트 `display`에서 **이모지를 뺀 것**이다 — DESIGN.md §9(이모지 금지).
 *    팔레트 원문은 "🏃 후다닥 달려가자!"이고 랜딩엔 "후다닥 달려가자!"로 나간다.
 *    그래서 테스트는 label을 원문 대조하지 않고 `question`·`result`만 대조한다.
 */
export interface ChoiceDemoOption {
  /** 팔레트 option id — 카드 그림 파일명과 1:1 (`/assets/choice-cards/{id}.webp`) */
  id: string;
  /** 팔레트 display에서 이모지를 뺀 라벨 */
  label: string;
  /** 이 선택이 만든 이야기 문장 (팔레트 result 원문) */
  result: string;
}

export interface ChoiceDemoSet {
  question: string;
  options: [ChoiceDemoOption, ChoiceDemoOption];
}

export const CHOICE_DEMO_SETS: ChoiceDemoSet[] = [
  {
    question: '비 오기 전에 어떻게 가지?',
    options: [
      { id: 'adventure.ep0.mid1.a', label: '후다닥 달려가자!', result: '후다닥! 숲속 길을 씽씽 달렸어!' },
      { id: 'adventure.ep0.mid1.b', label: '잎사귀 우산을 쓰고 가자!', result: '잎사귀 우산을 쓰고 총총 걸었어!' },
    ],
  },
  {
    question: '도토리 왕관을 누구한테 씌워 줄까?',
    options: [
      { id: 'adventure.ep0.rest0.a', label: '토끼한테 씌워 주자!', result: '토끼 머리에 씌우니 폴짝폴짝 행복해했어!' },
      { id: 'adventure.ep0.rest0.b', label: '우리가 써 보자!', result: '머리에 왕관을 쓰니 왕이 된 기분이야!' },
    ],
  },
  {
    question: '저 쪽으로 어떻게 다가가지?',
    options: [
      { id: 'adventure.ep0.mid0.a', label: '발소리를 죽여 가자!', result: '사뿐사뿐… 발소리도 새소리처럼 가벼워! 드디어 보물 앞에 도착했어!' },
      { id: 'adventure.ep0.mid0.b', label: '손을 꼭 잡고 가자!', result: '손을 꼭 잡고 마음도 든든해! 드디어 보물 앞에 도착했어!' },
    ],
  },
];

/** 카드 그림 경로. public/ 아래라 절대 경로로 그대로 나간다. */
export const choiceCardSrc = (id: string) => `/assets/choice-cards/${id}.webp`;
