import type { ChoiceDemoSet } from './choiceDemoSets.ts';

/**
 * 랜딩 "선택 시연"의 **영어판 데이터** — 한국어판(`choiceDemoSets.ts`)의 형제.
 * [2026-09-17 편집장 지시] «채팅 데모도 한국어·영어 둘 다 보이도록, 부록처럼».
 *
 * ⚠️ 왜 스냅샷인가: 한국어판과 같은 이유다. 원본은 `supabase/functions/_shared/prompts/
 *    companionChatI18n.ts`(생성물, 4천 줄)인데 Deno(Edge) 코드라 프런트에서 import할 수 없다.
 *    시연에 쓰는 세 세트만 옮겨 적고, `choiceDemoSets.test.ts`가 매 테스트마다 원본과 대조한다 —
 *    원문이 바뀌면 붉어진다.
 *
 * 🔴 **문구를 "더 자연스럽게" 고치지 말 것.** 이 섹션의 존재 이유가 «실제 제품 화면»이다.
 *    영어를 고른 아이가 챗에서 실제로 받는 문장이 이것이다(`companionChatI18n.ts`의
 *    `<optionId>.display` / `.result`, 질문은 `<theme>.episodes.<seed>.<경로>.question`).
 * 🔴 세트·option id·카드 그림은 한국어판과 **같다** — 그림은 언어와 무관한 자산이고, 세트를
 *    바꾸는 결정(팔레트 겹치지 않기, 편집장 2026-08-01)은 한국어판 주석이 든다.
 * 🔴 `label`은 원문 display에서 **이모지를 뺀 것**(한국어판과 같은 규칙, DESIGN.md §9).
 */
export const CHOICE_DEMO_SETS_EN: ChoiceDemoSet[] = [
  {
    // adventure.episodes.3.closing.rest.0.question
    question: 'What should we do with this?',
    options: [
      { id: 'adventure.ep3.rest0.a', label: "Let's place it on our hand!", result: "It sparkled on my hand! It's like a little star is inside." },
      { id: 'adventure.ep3.rest0.b', label: "Let's shine it on the dark side!", result: 'The dark corner lit up brightly!' },
    ],
  },
  {
    // nature.episodes.3.obstaclePlay.question
    question: 'What should we do?',
    options: [
      { id: 'nature.ep3.obstacle.a', label: "Let's gather the leaves — rustle rustle!", result: 'Swish! I gathered the leaves into a big pile!' },
      { id: 'nature.ep3.obstacle.b', label: "Let's jump into the leaves!", result: 'Whoosh! I jumped into the leaves, and it was soft and warm!' },
    ],
  },
  {
    // growth.episodes.0.obstaclePlay.question
    question: 'How should we get to the desk?',
    options: [
      { id: 'growth.ep0.obstacle.a', label: "Let's crawl quietly under the cart!", result: 'Crawled under the cart! I held my breath even when the dust tickled my nose.' },
      { id: 'growth.ep0.obstacle.b', label: "Let's hop-hop past the cart!", result: 'Hop! I quietly passed by the cart. I giggled with pride.' },
    ],
  },
];
