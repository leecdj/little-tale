/**
 * sampleBooks.ts — 랜딩 팝업이 여는 «샘플 동화책» 3권 (한2·영1).
 *
 * ⚠️ **생성물이다.** 손으로 고치지 말 것 — 저작·렌더는 scripts/gen_sample_book.ts 가 하고
 *    원본은 docs/content/sample-books/*.json 이다. 다시 만들려면:
 *      node scripts/gen_sample_book.ts --all && node scripts/gen_sample_book.ts --emit
 *
 * 본문은 라이브와 **같은 결정론 조립**(buildAuthoredBookOutputs)의 산출물이라 아이가 실제로
 * 받는 글과 바이트가 같다. 삽화는 같은 프롬프트 모듈로 오프라인 렌더한 것이다.
 * 표지 = 본문 그림 한 장(ADR-0045). 어느 쪽인지는 각 권의 `coverPage`가 진실이다 —
 * 기본값은 라이브와 같은 COVER_SOURCE_PAGE(3쪽)이고, 데모만 다른 쪽을 쓸 수 있다
 * (생성기 `SampleSpec.coverPage` 주석 — 라이브 상수는 무료 구간 제약이 있어 못 올린다).
 */

export interface SampleBookPage {
  number: number;
  content: string;
  imageUrl: string;
}

export interface SampleBook {
  id: string;
  /** 그 책의 언어 (ADR-0052) — 편지·부록·쪽번호가 이걸 따른다. */
  language: string;
  title: string;
  /** 표지 바이라인의 «어린 작가» */
  authorName: string;
  heroName: string;
  theme: string;
  /** 부록 낱말 선택의 입력 — selectAppendixWords 가 theme와 함께 본다. */
  background: string;
  branch: number;
  /** 사람이 읽는 화풍 라벨 */
  styleLabel: string;
  /**
   * 표지로 쓴 본문 쪽 번호. 기본은 COVER_SOURCE_PAGE(3)이고 데모가 다른 쪽을 고를 수 있다.
   *
   * ⚠️ **화면은 이 값을 안 읽는다** — 표지는 `coverImageUrl`·`coverThumbUrl`로 그린다.
   *    이 필드는 «그 두 경로가 정말 이 쪽에서 나왔는가»를 `sampleBooks.test.ts`가 잠그기
   *    위해 있다. 소비부가 없다고 지우면 그 계약이 함께 사라진다.
   */
  coverPage: number;
  /** 팝업 안에서 쓰는 표지 원본(1024). */
  coverImageUrl: string;
  /** 랜딩 표지 스택이 쓰는 썸네일(528) — 첫 화면 무게 때문에 원본을 안 건다. */
  coverThumbUrl: string;
  pages: SampleBookPage[];
}

export const SAMPLE_BOOKS: SampleBook[] = [
  /* [2026-10-08 편집장] 순서 = 랜딩 진열 순서. 가운데(1번)가 대표 책 「꼬마 요정을 웃게 할 수 있을까?」 —
     데스크탑 부채·폰 스와이프 모두 가운데에서 시작한다. */
  {
    id: "magic-s3B",
    language: "ko",
    title: "성 꼭대기의 아기 별",
    authorName: "도윤",
    heroName: "다인",
    theme: "magic",
    background: "하늘 사탕성",
    branch: 1,
    styleLabel: "3D CGI",
    coverPage: 2,
    coverImageUrl: "/assets/sample-books/magic-s3B/p02.webp",
    coverThumbUrl: "/assets/sample-books/magic-s3B/cover-thumb.webp",
    pages: [
      { number: 1, content: "하늘 사탕성에 구름이 뭉게뭉게 피었어요.\n다인이가 성벽을 콕 만졌지요.\n\"딸기 냄새 나는 벽이다!\"\n다인이는 빙글빙글 돌면서 신나게 놀았어요.\n\"나는 사탕성 대장!\"\n그때 꼭대기에서 소리가 났답니다.", imageUrl: "/assets/sample-books/magic-s3B/p01.webp" },
      { number: 2, content: "성 꼭대기의 빛이 스르르 꺼졌어요.\n훌쩍훌쩍, 우는 소리도 들렸지요.\n\"누가 울지?\"\n잿빛 별 장식이 파르르 떨었답니다.\n\"별아, 왜 그래?\"", imageUrl: "/assets/sample-books/magic-s3B/p02.webp" },
      { number: 3, content: "아기 별이 말했어요.\n\"자꾸 졸려. 빛이 안 나.\"\n다인이가 외쳤지요.\n\"손 모아, 마음 모아! 켜져라, 반짝!\"\n그런데 별은 차갑기만 했답니다.\n꼬르륵 소리만 났어요.\n\"왜 안 켜지지?\"", imageUrl: "/assets/sample-books/magic-s3B/p03.webp" },
      { number: 4, content: "다인이는 꼭대기를 바라봤어요.\n\"혼자 두고 안 가. 내가 켜 줄게!\"\n그때 마법사 할머니가 곁으로 왔지요.\n\"별은 배고프면 빛이 꺼져. 먹여야 켜져!\"\n\"좋아! 성벽 꼭대기로 올라가 보자!\"", imageUrl: "/assets/sample-books/magic-s3B/p04.webp" },
      { number: 5, content: "둘은 사탕을 주머니 가득 주웠어요.\n\"아기 별 밥이야!\"\n그런데 앞뜰이 온통 말랑 젤리였지요.\n뿌잉뿌잉! 발이 자꾸 튕겼어요.\n\"바닥이 나랑 놀고 싶대!\"\n다인이는 젤리 바닥을 푹신푹신 점프하며 건넜어요.", imageUrl: "/assets/sample-books/magic-s3B/p05.webp" },
      { number: 6, content: "성벽 아래에 닿았지요.\n다인이는 사탕 벽을 붙잡고 영차영차 올라 보았어요.\n\"손 모아, 마음 모아! 켜져라, 반짝!\"\n아기 별빛이 깜빡였지요.\n\"기다려! 금방 갈게!\"\n하지만 꼭대기는 까마득히 높았답니다.", imageUrl: "/assets/sample-books/magic-s3B/p06.webp" },
      { number: 7, content: "사탕 벽은 반들반들 미끌미끌했어요.\n오르려다 주르륵 미끄러졌지요.\n\"으악, 잡을 데가 없어!\"\n가슴이 쿵쾅쿵쾅 뛰었어요.\n그때 마법사 할머니가 속삭였지요.\n\"길은 꼭 있어. 같이 찾아보자.\"", imageUrl: "/assets/sample-books/magic-s3B/p07.webp" },
      { number: 8, content: "다인이는 마법사 할머니와 눈을 맞췄어요.\n\"하나, 둘, 셋!\"\n마법사 할머니의 지팡이가 쭈욱 늘어나 사다리로 변했어요.\n둘은 사다리를 한 칸씩 차근차근 올라갔지요.\n드디어 꼭대기에 올라섰어요!\n\"우아, 구름이 코앞이야!\"\n아기 별이 반갑게 깜빡깜빡했답니다.", imageUrl: "/assets/sample-books/magic-s3B/p08.webp" },
      { number: 9, content: "다인이는 주머니 속 사탕을 하나씩 먹였어요.\n냠, 냠, 냠!\n아기 별 볼이 발그레 물들었지요.\n\"손 모아, 마음 모아! 켜져라, 반짝!\"\n파앗!\n아기 별이 환하게 켜졌답니다.", imageUrl: "/assets/sample-books/magic-s3B/p09.webp" },
      { number: 10, content: "\"마법이 통했다!\"\n다인이는 짝!\n소리 나게 하이파이브를 했어요.\n별빛이 성벽을 타고 흘렀지요.\n온 사탕성이 반짝반짝 물들었어요.\n\"고마워! 이제 안 졸려!\"\n\"내일 밤에도 같이 반짝이자!\"", imageUrl: "/assets/sample-books/magic-s3B/p10.webp" },
    ],
  },
  {
    id: "magic-s0B",
    language: "ko",
    title: "꼬마 요정을 웃게 할 수 있을까?",
    /* [2026-10-08] 지안 → 지우 — 광고(「지우가 만든 동화」)·랜딩 «몰라» 카드 배지와 같은 이름. */
    authorName: "지우",
    heroName: "햇살",
    theme: "magic",
    background: "마법 숲",
    branch: 1,
    styleLabel: "3D CGI",
    coverPage: 3,
    coverImageUrl: "/assets/sample-books/magic-s0B/p03.webp",
    coverThumbUrl: "/assets/sample-books/magic-s0B/cover-thumb.webp",
    pages: [
      { number: 1, content: "마법 숲에 은빛 안개가 스르르 깔렸어요.\n햇살이가 별가루를 모았지요.\n후욱! 가루가 코끝을 간질였답니다.\n“내 손이 마법 손이다!”\n햇살이는 셋, 둘, 하나 폴짝 뛰어오르며 신나게 놀았어요.\n그때 어디선가 작은 소리가 났어요.\n“어? 무슨 소리지?”", imageUrl: "/assets/sample-books/magic-s0B/p01.webp" },
      { number: 2, content: "소리 나는 쪽에서 커다란 버섯이 흔들흔들했어요.\n“버섯이 춤을 추나?”\n버섯 뒤에서 훌쩍 소리가 났지요.\n“누구 있어?”\n햇살이는 살금살금 다가갔어요.\n꼬마 요정이 잿빛 별을 꼭 안고 있었답니다.", imageUrl: "/assets/sample-books/magic-s0B/p02.webp" },
      { number: 3, content: "꼬마 요정이 작은 목소리로 말했지요.\n“별빛이 꺼졌어. 내가 못 지켰어.”\n햇살이가 가만히 곁에 앉았어요.\n“많이 속상했구나.”\n요정은 고개를 푹 숙였답니다.\n“어떻게 하면 다시 켜질까?”", imageUrl: "/assets/sample-books/magic-s0B/p03.webp" },
      { number: 4, content: "그때 아기 유니콘이 다가와 말했지요.\n“별빛은 웃음소리를 만나면 다시 켜져. 웃음꽃을 찾아봐.”\n“정말? 그럼 가 보자!”\n아기 유니콘이 별가루를 가리켰어요.\n“웃음꽃 주변에는 별가루가 떨어져 있어.”\n셋은 별가루를 따라 나섰답니다.", imageUrl: "/assets/sample-books/magic-s0B/p04.webp" },
      { number: 5, content: "셋은 별가루를 따라 걸었지요.\n그런데 길바닥에 점프 버섯이 잔뜩!\n햇살이가 밟자마자 뿅! 높이 튀어 올랐답니다.\n“우와, 숲이 우리랑 놀고 싶대!”\n햇살이는 버섯을 징검다리 삼아 폴짝폴짝 건너뛰었어요.\n“저기 환한 데가 보여!”", imageUrl: "/assets/sample-books/magic-s0B/p05.webp" },
      { number: 6, content: "드디어 동그란 빈터에 도착했어요.\n하지만 웃음꽃이 한 송이도 없었지요.\n“분명 여기일 텐데…….”\n햇살이는 얼른 웃긴 표정을 지어 보였어요.\n“괜찮아. 같이 찾아보자.”\n요정의 눈에 눈물이 그렁그렁 차올랐답니다.", imageUrl: "/assets/sample-books/magic-s0B/p06.webp" },
      { number: 7, content: "그때 꼬마 요정이 참았던 울음을 터뜨렸어요.\n“엉엉, 내가 별빛을 못 지켰어…….”\n눈물이 뚝뚝 웅덩이를 만들었지요.\n숲의 꽃들도 시무룩 고개를 숙였답니다.\n아기 유니콘이 조용히 말했어요.\n“울어도 괜찮아. 우리가 곁에 있을게.”", imageUrl: "/assets/sample-books/magic-s0B/p07.webp" },
      { number: 8, content: "햇살이는 아기 유니콘과 요정 곁에 바짝 다가앉았어요.\n유니콘이 눈물 웅덩이 위에 작은 무지개를 띄웠어요.\n요정이 눈을 동그랗게 떴지요.\n그러곤 눈물을 닦았어요.\n입꼬리가 살짝 올라갔답니다.\n“어라? 방금 웃었지?”", imageUrl: "/assets/sample-books/magic-s0B/p08.webp" },
      { number: 9, content: "햇살이는 손바닥의 별가루를 보았어요.\n“간질간질 마법, 간다!”\n후욱! 가루가 요정 코끝에 앉았답니다.\n“에취!”\n가루가 반짝 날리자 요정이 까르르 웃었어요.\n웃음꽃이 활짝 피고 잿빛 별에 빛이 톡 켜졌지요.", imageUrl: "/assets/sample-books/magic-s0B/p09.webp" },
      { number: 10, content: "“마법이 통했다!”\n햇살이는 씰룩씰룩 엉덩이 춤을 추었어요.\n꼬마 요정도 방긋 웃으며 손을 흔들었지요.\n요정이 아기 별을 번쩍 들어 보였답니다.\n“고마워! 별이 다시 빛나!”\n“우리 다음에도 같이 웃자!”", imageUrl: "/assets/sample-books/magic-s0B/p10.webp" },
    ],
  },
  {
    id: "adventure-s3B",
    language: "en",
    title: "The Baby Rabbit's Shiny Stone",
    authorName: "Ella",
    heroName: "Koni",
    theme: "adventure",
    background: "깜깜 동굴",
    branch: 1,
    styleLabel: "2D 치비",
    coverPage: 8,
    coverImageUrl: "/assets/sample-books/adventure-s3B/p08.webp",
    coverThumbUrl: "/assets/sample-books/adventure-s3B/cover-thumb.webp",
    pages: [
      { number: 1, content: "The dark cave mouth was wide open.\nDrip. Drip. Water drops rang inside the cave.\nKoni hopped like a grasshopper and played happily.\n“Yoo-hoo!”\n“Yoo-hoo, yoo-hoo!” The echo came spinning back.\n“Oh, my voice is chasing me!”", imageUrl: "/assets/sample-books/adventure-s3B/p01.webp" },
      { number: 2, content: "Just then, a blue light rose up deep inside the cave.\nKoni opened big wide eyes.\n“Huh? What’s that?”\nThe light blinked one more time.\nKoni crept up quietly.", imageUrl: "/assets/sample-books/adventure-s3B/p02.webp" },
      { number: 3, content: "Sniff, sniff. A little cry came from somewhere.\nFollowing the sound, there was a baby rabbit all curled up and sniffling.\n“My bright stone rolled away.”\nKoni pointed to where the blue light was.\n“Is that light your bright stone?”\nThe baby rabbit nodded.", imageUrl: "/assets/sample-books/adventure-s3B/p03.webp" },
      { number: 4, content: "Koni sat down next to the baby rabbit.\n“I’ll find it for you!”\nJust then, their explorer friend came to the cave entrance.\n“In deep places, you have to listen well.”\n“Come with us!”\nKoni shouted out loud.", imageUrl: "/assets/sample-books/adventure-s3B/p04.webp" },
      { number: 5, content: "Koni lit a lantern and held it up high.\nThe three of them set off together.\nThe pebbles rolled this way and that under their feet.\n“Step on the flat stones only!” Tap, tap, tap.\nBut the path split into two!\n“The big path has the long echo!”\nKoni shouted “I love you!” out loud.\nA long echo came back from over there.", imageUrl: "/assets/sample-books/adventure-s3B/p05.webp" },
      { number: 6, content: "After a little walk, the path got wider and brighter.\nShining dust was spread all over the ground.\nThe three of them walked along the trail of sparkling dust.\n“Bright stone, shine for us!”\nBy the water, the blue light blinked just a little.\n“Over there!”\nThe baby rabbit hopped up.", imageUrl: "/assets/sample-books/adventure-s3B/p06.webp" },
      { number: 7, content: "Following the blue light, there was a deep puddle.\nWhen Koni took one step, the pebbles rolled away with a rumble.\nThe bright stone fell into the water with a splash.\nKoni stretched out a hand.\n“Ah!”\n“I can’t reach it!”\nThe baby rabbit’s ears drooped.", imageUrl: "/assets/sample-books/adventure-s3B/p07.webp" },
      { number: 8, content: "Koni and their explorer friend lay down flat beside the puddle.\n“Let’s look into the water very quietly!”\n“Bright stone, shine for us!”\nDrip, drip. The blue light flickered between the drops!\n“There it is!”\nWhoosh!\nTheir explorer friend cast the fishing line, hooked the sparkly stone,\nAnd reeled it in slowly!\n“Phew, we did it!”", imageUrl: "/assets/sample-books/adventure-s3B/p08.webp" },
      { number: 9, content: "Koni held the bright stone in both hands.\nKoni wiped the cold water off with a sleeve.\nThe blue stone shone so bright!\n“My bright stone! I got you again!”\nThe baby rabbit giggled and bounced on both feet.", imageUrl: "/assets/sample-books/adventure-s3B/p09.webp" },
      { number: 10, content: "“We made it!”\nKoni gave a big, loud high five.\nThe baby rabbit hugged the blue stone tight.\n“Thank you for finding it!”\n“Baby rabbit, let’s play outside the cave next time!”", imageUrl: "/assets/sample-books/adventure-s3B/p10.webp" },
    ],
  },
];

export function sampleBookById(id: string): SampleBook | undefined {
  return SAMPLE_BOOKS.find((b) => b.id === id);
}
