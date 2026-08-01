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

/**
 * 🔴 세 세트의 선정 기준 = **팔레트가 겹치지 않을 것** (편집장 확정 2026-08-01).
 *
 * 구 3세트는 전부 `adventure.ep0`이었다. 후보 105세트를 전수로 펼쳐 보니 카드는 두 부류로
 * 갈린다 — 민트 언덕 위에 인물만 있는 것(대다수)과 **진짜 공간이 그려진 것**(소수). 구 3세트는
 * 전부 앞쪽이었고, 하필 이 섹션 배경도 민트(`bg-mint/20`)라 카드가 배경에 묻혔다.
 * 여섯 장이 같은 하늘색·같은 초록 언덕이라 **세 번을 봐도 한 장면을 세 번 본 것**처럼 읽혔다.
 *
 * 그래서 색이 정면으로 다른 셋으로 바꾼다: **어둠(동굴) → 가을(낙엽) → 실내(도서관)**.
 * 테마도 모험·자연·성장으로 갈리고, 장소도 바깥 둘 + 실내 하나로 갈린다.
 *
 * ⚠️ 교체 시 지킬 것: **A/B 두 장 다** 배경이 있어야 한다. 한쪽만 좋고 다른 쪽이 기본 언덕이면
 *    짝이 무너져 "선택지가 둘"이라는 이 시연의 요지가 약해진다(그 이유로 `magic.ep1.rest0`을
 *    최종에서 뺐다 — A는 후보 전체 최고의 실내인데 B가 기본 언덕이었다).
 */
export const CHOICE_DEMO_SETS: ChoiceDemoSet[] = [
  {
    // 어둠 — 랜딩을 통틀어 유일하게 어두운 카드. 민트 배경 위에서 유일하게 뚫고 나온다.
    // A/B 차이가 글자 없이 읽힌다: 조용히 들여다본다 → 높이 들어 동굴을 가른다.
    question: '이걸로 뭘 해 볼까?',
    options: [
      { id: 'adventure.ep3.rest0.a', label: '손바닥에 올려 보자!', result: '손바닥 위에서 반짝였어! 안에 작은 별이 든 것 같아.' },
      { id: 'adventure.ep3.rest0.b', label: '어두운 쪽을 비춰 보자!', result: '어두운 구석까지 환하게 밝아졌어!' },
    ],
  },
  {
    // 가을 — 위와 정반대 색(주황·노랑). 후보 중 **동세가 그려진 유일한 짝**이라
    // 정지 화면인데 잎이 날리는 게 보인다.
    question: '무엇을 해볼까?',
    options: [
      { id: 'nature.ep3.obstacle.a', label: '낙엽을 쓸어 모으자!', result: '쓱쓱! 낙엽을 쓸어 모으니 커다란 산이 됐어!' },
      { id: 'nature.ep3.obstacle.b', label: '낙엽에 풍덩 뛰어들자!', result: '풍덩! 낙엽 속으로 뛰어드니 폭신폭신 포근했어!' },
    ],
  },
  {
    // 실내 — 도서관 서가. 앞 둘이 바깥(동굴·숲)이라 **셋째만 실내**로 두어 장소까지 갈린다.
    // 질문이 혼자서도 이해되는 세트라 마지막에 둔다(앞 둘은 그림이 문맥을 대신한다).
    //
    // ⚠️ `.a`는 2026-08-01에 **배경을 형제와 맞춰 재생성**한 카드다(구 버전은 기본 언덕이라
    //    같은 묶음의 `.b`(도서관)와 장소가 어긋났다 — PR#770). 이 세트를 시연에 쓰는 전제가
    //    "두 장 다 같은 도서관"이므로, `.a`를 되돌리면 이 자리도 함께 무너진다.
    question: '책상까지 어떻게 갈까?',
    options: [
      { id: 'growth.ep0.obstacle.a', label: '수레 밑을 살금 기어가자!', result: '납작 엎드려 수레 밑으로 쏙! 머리카락이 먼지에 간질간질, 깔깔 웃음을 참았어.' },
      { id: 'growth.ep0.obstacle.b', label: '수레 옆으로 폴짝 지나가자!', result: '폴짝! 소리 없이 수레 옆을 지나갔어. 뿌듯해서 깔깔 웃음이 났어.' },
    ],
  },
];

/** 카드 그림 경로. public/ 아래라 절대 경로로 그대로 나간다. */
export const choiceCardSrc = (id: string) => `/assets/choice-cards/${id}.webp`;
