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
  {
    id: "magic-s0A",
    language: "ko",
    title: "마법 숲의 아기 별",
    authorName: "민준",
    heroName: "시윤",
    theme: "magic",
    background: "마법 숲",
    branch: 0,
    styleLabel: "크레용",
    coverPage: 5,
    coverImageUrl: "/assets/sample-books/magic-s0A/p05.webp",
    coverThumbUrl: "/assets/sample-books/magic-s0A/cover-thumb.webp",
    pages: [
      { number: 1, content: "마법 숲에 은빛 안개가 깔렸어요.\n시윤이가 나무 사이로 쏙 나타났지요.\n시윤이는 별가루를 두 손에 모았어요.\n반짝 가루가 손등에 톡톡 붙었어요.\n시윤이는 셋, 둘, 하나 폴짝 뛰어오르며 신나게 놀았어요.\n“내 손, 마법 손!”", imageUrl: "/assets/sample-books/magic-s0A/p01.webp" },
      { number: 2, content: "그때 풀숲이 희미하게 깜빡였어요.\n가까이 갈수록 빛이 여렸어요.\n“어? 누가 숨 쉬나?”\n시윤이는 살금살금 다가갔어요.\n풀밭에 아기 별이 살며시 웅크리고 있었어요.\n온몸이 잿빛으로 어두워져 있었답니다.", imageUrl: "/assets/sample-books/magic-s0A/p02.webp" },
      { number: 3, content: "“나, 하늘에서 떨어졌어.”\n아기 별이 시무룩하게 작은 목소리로 말했어요.\n시윤이는 두 손으로 보듬고 외쳤지요.\n“반짝반짝, 켜져라!”\n하지만 손안은 조용했어요.\n“어떻게 켜야 하지?”", imageUrl: "/assets/sample-books/magic-s0A/p03.webp" },
      { number: 4, content: "시윤이는 아기 별 곁에 앉았어요.\n“혼자 두고 가지 않을게.”\n“네 빛을 꼭 켜 줄게!”\n그때 아기 유니콘이 안개 사이로 다가왔어요.\n아기 유니콘이 귓속말로 말했지요.\n“별은 제자리에 있어야 켜져.”\n“별가루를 따라가 보자.”", imageUrl: "/assets/sample-books/magic-s0A/p04.webp" },
      { number: 5, content: "셋은 별가루를 따라 한 발씩 걸었어요.\n아기 유니콘이 앞에서 길을 살폈지요.\n그런데 길목에 점프 버섯이 잔뜩 돋아 있었어요.\n“길이 통통 튀네!”\n시윤이는 버섯을 징검다리 삼아 폴짝폴짝 건너뛰었어요.\n셋은 깔깔 웃음이 터졌지요.", imageUrl: "/assets/sample-books/magic-s0A/p05.webp" },
      { number: 6, content: "그렇게 한참 가니 숲에서 가장 높은 나무가 나타났어요.\n꼭대기가 하늘에 닿을 듯했지요.\n“반짝반짝, 켜져라!”\n잿빛 가장자리가 살짝 빛났어요.\n“이제 하늘로 올라가면 돼!”", imageUrl: "/assets/sample-books/magic-s0A/p06.webp" },
      { number: 7, content: "아기 별이 파닥, 작은 빛을 활짝 폈어요.\n조금 떠오르다 폭 내려앉았지요.\n하늘이 너무너무 높았어요.\n“저기까지 어떻게 올라가?”\n시윤의 가슴이 쿵쾅쿵쾅 뛰었답니다.\n아기 유니콘이 속삭였지요.\n“방법이 있을 거야.”", imageUrl: "/assets/sample-books/magic-s0A/p07.webp" },
      { number: 8, content: "시윤이는 아기 유니콘과 하늘을 올려다보았어요.\n그러다 번쩍! 유니콘 뿔에서 무지개 다리가 하늘까지 쭉 뻗었어요.\n아기 별이 다리를 총총 올라갔지요.\n“잘 가! 씩씩하게!”\n아기 별이 점점 하늘과 가까워졌지요.\n시윤이는 두 손을 꼭 모았답니다.", imageUrl: "/assets/sample-books/magic-s0A/p08.webp" },
      { number: 9, content: "아기 별이 하늘 한가운데 딱 멈췄어요.\n제자리를 찾은 거예요!\n시윤이는 아기 유니콘과 외쳤답니다.\n“반짝반짝, 켜져라!”\n파앗! 밤하늘이 환하게 웃었어요.", imageUrl: "/assets/sample-books/magic-s0A/p09.webp" },
      { number: 10, content: "“우리가 켰다!”\n시윤이는 씰룩씰룩 엉덩이 춤을 추었어요.\n아기 별은 초롱초롱 몸을 흔들었지요.\n별가루가 하늘에서 사르르 내렸어요.\n“고마워, 아기 별아.”\n“내일 밤에도 우리 같이 반짝이자!”", imageUrl: "/assets/sample-books/magic-s0A/p10.webp" },
    ],
  },
  {
    id: "family-s0A",
    language: "ko",
    title: "댕댕이 생일을 어떡하지?",
    authorName: "서아",
    heroName: "루미",
    theme: "family",
    background: "거실 소파",
    branch: 0,
    styleLabel: "3D CGI",
    coverPage: 5,
    coverImageUrl: "/assets/sample-books/family-s0A/p05.webp",
    coverThumbUrl: "/assets/sample-books/family-s0A/cover-thumb.webp",
    pages: [
      { number: 1, content: "저녁빛이 든 거실, 루미가 소파에 폴짝 올라갔어요.\n루미는 손뼉을 짝짝 마주치며 신나게 놀았어요.\n쿠션을 쌓아 성을 만들었지요.\n“여기는 내 쿠션 성!”\n“댕댕이는 우리 성 지킴이!”\n성 옆에서는 댕댕이가 쿨쿨 낮잠을 자고 있었지요.", imageUrl: "/assets/sample-books/family-s0A/p01.webp" },
      { number: 2, content: "그때 벽 달력이 눈에 딱 들어왔어요.\n달력에 커다란 별 하나가 그려져 있었어요.\n“어? 저 별은 뭐지?”\n빨간 별 밑에 ‘댕댕이 생일’이라고 적혀 있었어요!\n“오늘이 바로 그날이야!”", imageUrl: "/assets/sample-books/family-s0A/p02.webp" },
      { number: 3, content: "“댕댕이 생일인데, 준비한 게 아무것도 없어!”\n루미는 거실을 휙휙 둘러보았어요.\n고깔모자도, 리본도 보이지 않았지요.\n“이대로면 파티를 못 하는데, 어쩌지?”\n댕댕이 귀가 쫑긋 움직였어요.\n쉿! 들키면 깜짝 파티가 아니에요.", imageUrl: "/assets/sample-books/family-s0A/p03.webp" },
      { number: 4, content: "루미는 주먹을 꼭 쥐었어요.\n“몰래 준비해서 깜짝 놀라게 해 줄 거야!”\n그때 엄마가 살금살금 다가왔지요.\n“창고에 작년 파티 상자가 있었어.”\n“댕댕이가 잠든 사이에 다녀오자!”", imageUrl: "/assets/sample-books/family-s0A/p04.webp" },
      { number: 5, content: "둘은 창고 쪽 복도로 살금살금 나섰어요.\n그런데 마룻바닥이 너무 미끄러웠지요!\n주르륵!\n하마터면 쿵 넘어질 뻔했어요.\n“조용히 건너는 방법이 있을 거야.”\n루미는 양말을 쏙 벗고 맨발로 살금살금 건넜어요.\n소리 없이 사뿐, 복도를 다 건넜지요.", imageUrl: "/assets/sample-books/family-s0A/p05.webp" },
      { number: 6, content: "창고에서 파티 상자를 찾아 돌아왔어요.\n그때 소파 쪽에서 부스럭 소리가 났지요.\n“댕댕이가 깨려나 봐!”\n루미는 준비물을 재빨리 상자에 쏙 숨겼어요.\n다행히 다시 쿨쿨 소리가 이어졌어요.", imageUrl: "/assets/sample-books/family-s0A/p06.webp" },
      { number: 7, content: "이제 풍선만 불면 끝이에요.\n그런데 그만, 손에서 풍선이 삐이익 날아가 버렸어요!\n풍선이 천장 높이 두둥실 떠올랐지요.\n“잡아야 해. 소리 나면 들키는데!”\n댕댕이 귀가 쫑긋쫑긋 움직였지요.", imageUrl: "/assets/sample-books/family-s0A/p07.webp" },
      { number: 8, content: "루미는 엄마와 숨죽여 눈짓을 주고받았어요.\n숨을 죽이고 살금살금, 둘이서 풍선 끈을 꽉 잡았어요!\n댕댕이는 여전히 쿨쿨 꿈나라였지요.\n“휴, 잡았다!”\n풍선을 얼른 상자 옆에 매어 두었지요.\n둘은 마주 보고 소리 없이 씩 웃었답니다.", imageUrl: "/assets/sample-books/family-s0A/p08.webp" },
      { number: 9, content: "고깔모자, 리본, 풍선까지 모두 준비됐어요!\n그때 타닥타닥, 발소리가 났어요.\n돌아보니 댕댕이가 눈을 비비며 서 있었지요!\n“하나, 둘, 셋, 댕댕이야 생일 축하해!”\n댕댕이가 꼬리를 붕붕 흔들었어요.", imageUrl: "/assets/sample-books/family-s0A/p09.webp" },
      { number: 10, content: "“우리가 해냈다!”\n루미는 씰룩씰룩 엉덩이 춤을 추었어요.\n댕댕이 머리에 고깔모자를 씌워 주었어요.\n“세상에서 제일 멋진 생일 강아지야!”\n댕댕이가 루미 손을 핥아 주었지요.\n“댕댕아, 내년에도 그다음 해에도 늘 지금처럼 함께하자!”", imageUrl: "/assets/sample-books/family-s0A/p10.webp" },
    ],
  },
  {
    id: "adventure-s3B",
    language: "en",
    title: "The Baby Rabbit's Shiny Stone",
    authorName: "Ella",
    heroName: "코니",
    theme: "adventure",
    background: "깜깜 동굴",
    branch: 1,
    styleLabel: "2D 치비",
    coverPage: 5,
    coverImageUrl: "/assets/sample-books/adventure-s3B/p05.webp",
    coverThumbUrl: "/assets/sample-books/adventure-s3B/cover-thumb.webp",
    pages: [
      { number: 1, content: "It’s the door to a dark cave.\nKoni stood on tippy toes.\nDrip. Drip. Water drops bounced in the cave.\nKoni hopped like a grasshopper and played happily.\n“Yoo-hoo!”\n“Yoo-hoo, yoo-hoo!” The sound came back.\n“Is my voice chasing me?”", imageUrl: "/assets/sample-books/adventure-s3B/p01.webp" },
      { number: 2, content: "Just then, a blue light shone inside the cave.\nKoni opened big wide eyes.\n“Huh? What’s that?”\nAs Koni looked closer, the light twinkled again.\nKoni crept up quietly.", imageUrl: "/assets/sample-books/adventure-s3B/p02.webp" },
      { number: 3, content: "Just then, sniff, sniff — a little cry came from nearby.\n“My bright stone rolled away...”\nFollowing the sound, there was a baby rabbit all curled up.\nKoni pointed to where the blue light was.\n“Is that light your bright stone?”\nThe baby rabbit nodded.", imageUrl: "/assets/sample-books/adventure-s3B/p03.webp" },
      { number: 4, content: "Koni crouched down next to the baby rabbit.\n“I’ll find it for you!”\nJust then, their explorer friend came to the cave entrance.\n“The deeper you go, the more you need to listen.”\n“Come with us!”\nKoni shouted.", imageUrl: "/assets/sample-books/adventure-s3B/p04.webp" },
      { number: 5, content: "The three of them went in with a lantern.\nThe pebbles rolled under their feet.\n“Step on the flat stones only!”\nTap, tap, tap. They made it across safely.\nOh no, the path split into two!\n“The side with the long echo is the big path.”\nKoni shouted “I love you!” out loud.\nA long echo returned from one side.", imageUrl: "/assets/sample-books/adventure-s3B/p05.webp" },
      { number: 6, content: "Koni and their explorer friend walked a little bit, and the path got bigger.\nBright dust was spread on the ground.\nKoni walked along the trail of sparkling dust.\n“Bright stone, shine for us!”\nA blue light danced by the water.\n“I think it’s over there!”", imageUrl: "/assets/sample-books/adventure-s3B/p06.webp" },
      { number: 7, content: "Koni followed the blue light and found a deep puddle.\nIt fell in with a splash.\nThe bright stone was at the bottom.\nKoni stretched out a hand.\n“Oh no, I can’t reach it!”\nThe baby rabbit’s ears drooped.", imageUrl: "/assets/sample-books/adventure-s3B/p07.webp" },
      { number: 8, content: "Koni and their explorer friend sat by the puddle.\n“Listen close, let’s hear the water first.”\n“Bright stone, shine for us!”\nDrip, drip. The blue light flickered between the drops!\n“There it is!”\nWhoosh!\nTheir explorer friend cast the fishing line, hooked the sparkly stone, and reeled it in slowly!\n“Phew, we did it!”", imageUrl: "/assets/sample-books/adventure-s3B/p08.webp" },
      { number: 9, content: "Koni held the bright stone in both hands.\nWiped the cold water off with a sleeve.\nThe blue stone shone bright!\n“My bright stone! I got you again!”\nThe baby rabbit had a big smile.", imageUrl: "/assets/sample-books/adventure-s3B/p09.webp" },
      { number: 10, content: "“We made it!”\nKoni gave a big, loud high five.\nThe baby rabbit hugged the blue stone tight.\n“Thank you for finding it!”\n“Baby rabbit, let’s play outside the cave next time!”", imageUrl: "/assets/sample-books/adventure-s3B/p10.webp" },
    ],
  },
];

export function sampleBookById(id: string): SampleBook | undefined {
  return SAMPLE_BOOKS.find((b) => b.id === id);
}
