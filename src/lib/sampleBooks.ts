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
    id: "magic-s3B",
    language: "ko",
    title: "성 꼭대기의 아기 별",
    authorName: "밀리",
    heroName: "밀리",
    theme: "magic",
    background: "하늘 사탕성",
    branch: 1,
    styleLabel: "3D CGI",
    coverPage: 2,
    coverImageUrl: "/assets/sample-books/magic-s3B/p02.webp",
    coverThumbUrl: "/assets/sample-books/magic-s3B/cover-thumb.webp",
    pages: [
      { number: 1, content: "하늘 사탕성 위로 구름이 뭉게뭉게 피었어요.\n밀리가 사탕 성벽에 손을 대 보았지요.\n\"우와, 달콤해! 딸기 냄새다!\"\n그러고는 밀리는 빙글빙글 돌면서 신나게 놀았어요.\n\"나는 사탕성 대장이다!\"\n그때 꼭대기 빛이 한 번 깜빡했답니다.", imageUrl: "/assets/sample-books/magic-s3B/p01.webp" },
      { number: 2, content: "스르르, 꼭대기 빛이 꺼졌어요.\n훌쩍훌쩍, 울음소리도 들렸지요.\n\"어? 누가 울지?\"\n별 장식이 파르르 떨고 있었답니다.\n\"별님이 잿빛이 됐어!\"", imageUrl: "/assets/sample-books/magic-s3B/p02.webp" },
      { number: 3, content: "아기 별이 조그맣게 말했어요.\n\"자꾸 졸려. 빛이 안 나.\"\n밀리가 두 손을 모아 외쳤지요.\n\"손 모아, 마음 모아! 켜져라, 반짝!\"\n그런데 별은 캄캄, 차갑기만 했답니다.\n그때 별 배 속에서 꼬르륵 소리가 났어요.\n\"어라? 방금 그 소리 뭐지?\"", imageUrl: "/assets/sample-books/magic-s3B/p03.webp" },
      { number: 4, content: "밀리는 꼭대기를 바라보았어요.\n\"혼자 두고 안 가. 내가 켜 줄게!\"\n그때 마법사 할머니가 곁으로 다가왔지요.\n\"별은 배고프면 빛이 꺼져.\"\n밀리가 눈을 반짝이며 물었지요.\n\"그럼 사탕도 밥이 될까?\"\n\"좋은 생각! 꼭대기로 올라가 보자!\"", imageUrl: "/assets/sample-books/magic-s3B/p04.webp" },
      { number: 5, content: "둘은 가는 길에 사탕을 주머니 가득 주웠어요.\n그런데 앞뜰이 온통 말랑 젤리였지요.\n뿌잉뿌잉! 걸을 때마다 몸이 튕겨 올랐어요.\n\"우와, 바닥이 나랑 놀고 싶대!\"\n밀리는 젤리 바닥을 푹신푹신 점프하며 건넜어요.\n마법사 할머니가 뿌잉 튕기며 뒤따라왔지요.\n\"성벽아, 기다려! 우리가 간다!\"", imageUrl: "/assets/sample-books/magic-s3B/p05.webp" },
      { number: 6, content: "드디어 성벽 아래에 닿았답니다.\n두 손 모아 외쳤지요.\n\"손 모아, 마음 모아! 켜져라, 반짝!\"\n깜빡. 별빛이 조금 켜졌어요.\n\"가까이 가니 통했어!\"\n밀리는 사탕 벽을 붙잡고 영차영차 올라 보았어요.\n하지만 꼭대기는 까마득했지요.", imageUrl: "/assets/sample-books/magic-s3B/p06.webp" },
      { number: 7, content: "사탕 벽은 미끌미끌했어요.\n한 발 올리면 주르륵! 또 주르륵!\n\"으악, 오를 수가 없어!\"\n밀리의 가슴이 쿵쾅쿵쾅 뛰었지요.\n\"별님이 다 꺼지면 어떡해?\"\n마법사 할머니가 살며시 속삭였답니다.\n\"길은 꼭 있어. 같이 찾자!\"", imageUrl: "/assets/sample-books/magic-s3B/p07.webp" },
      { number: 8, content: "밀리는 마법사 할머니와 눈을 맞췄어요.\n\"가자! 하나, 둘, 셋!\"\n마법사 할머니의 지팡이가 쭈욱 늘어나 사다리로 변했어요.\n둘은 사다리를 한 칸씩 차근차근 올라갔지요.\n\"우아, 하늘이 코앞이야!\"\n아기 별이 마주 깜빡깜빡 인사했지요.", imageUrl: "/assets/sample-books/magic-s3B/p08.webp" },
      { number: 9, content: "밀리는 주머니 속 사탕을 꺼냈어요.\n\"자, 별님 밥! 하나씩 꼭꼭 먹어.\"\n아기 별 볼이 발그레 물들었지요.\n\"손 모아, 마음 모아! 켜져라, 반짝!\"\n파앗!\n아기 별이 환하게 켜졌답니다.", imageUrl: "/assets/sample-books/magic-s3B/p09.webp" },
      { number: 10, content: "\"마법이 통했다!\"\n밀리는 짝!\n소리 나게 하이파이브를 했어요.\n별빛이 성벽을 타고 주르르 흘렀지요.\n온 사탕성이 반짝반짝 물들었답니다.\n\"이제 배고프면 꼭 말해, 아기 별아!\"\n\"응! 내일 밤에도 같이 반짝이자!\"", imageUrl: "/assets/sample-books/magic-s3B/p10.webp" },
    ],
  },
  {
    id: "magic-s0B",
    language: "ko",
    title: "꼬마 요정을 웃게 할 수 있을까?",
    authorName: "밀리",
    heroName: "밀리",
    theme: "magic",
    background: "마법 숲",
    branch: 1,
    styleLabel: "3D CGI",
    coverPage: 3,
    coverImageUrl: "/assets/sample-books/magic-s0B/p03.webp",
    coverThumbUrl: "/assets/sample-books/magic-s0B/cover-thumb.webp",
    pages: [
      { number: 1, content: "마법 숲에 은빛 안개가 스르르 깔렸어요.\n밀리가 반짝이는 별가루를 한 줌 모았지요.\n후욱! 가루가 코끝에 앉았어요.\n\"에취! 간지럽잖아!\"\n밀리는 셋, 둘, 하나 폴짝 뛰어오르며 신나게 놀았어요.\n그때 숲 저쪽에서 훌쩍 소리가 났지요.", imageUrl: "/assets/sample-books/magic-s0B/p01.webp" },
      { number: 2, content: "커다란 버섯이 혼자 흔들흔들 움직였어요.\n버섯 뒤에서 훌쩍훌쩍 울음소리가 들렸지요.\n밀리가 우뚝 멈췄어요.\n\"누구야? 버섯이 우나?\"\n밀리는 살금살금 다가갔어요.\n꼬마 요정이 잿빛 별을 안고 있었답니다.\n\"어? 별이 왜 잿빛이지?\"", imageUrl: "/assets/sample-books/magic-s0B/p02.webp" },
      { number: 3, content: "꼬마 요정이 조그만 목소리로 말했어요.\n\"별빛이 꺼졌어. 내가 못 지켰어.\"\n밀리가 요정 곁에 살며시 앉았지요.\n\"많이 속상했구나.\"\n요정은 고개를 푹 숙였답니다.\n\"다시는 안 켜지면 어떡해?\"", imageUrl: "/assets/sample-books/magic-s0B/p03.webp" },
      { number: 4, content: "그때 아기 유니콘이 다가와 말했어요.\n\"별빛은 웃음소리를 만나면 다시 켜져.\"\n\"정말?\" 밀리가 벌떡 일어났지요.\n\"웃음꽃을 찾자!\"\n아기 유니콘이 별가루 길을 가리켰답니다.\n\"따라와! 이 길 끝에 웃음꽃이 있어!\"", imageUrl: "/assets/sample-books/magic-s0B/p04.webp" },
      { number: 5, content: "셋은 별가루를 따라 나란히 걸었어요.\n그런데 길바닥에 점프 버섯이 잔뜩 깔렸지요.\n밟자마자 뿅! 몸이 하늘로 튀어 올랐어요.\n\"으아! 숲이 우리랑 놀고 싶대!\"\n밀리는 버섯을 징검다리 삼아 폴짝폴짝 건너뛰었어요.\n\"웃음꽃아, 조금만 기다려!\"", imageUrl: "/assets/sample-books/magic-s0B/p05.webp" },
      { number: 6, content: "동그란 빈터에 도착했어요.\n별가루 길이 딱 멈춘 곳이었지요.\n\"여기다! 어라?\"\n웃음꽃이 한 송이도 없었어요.\n요정 눈에 눈물이 그렁그렁 차올랐답니다.\n밀리는 얼른 웃긴 표정을 지어 보였어요.\n\"괜찮아. 꼭 찾아 줄게.\"", imageUrl: "/assets/sample-books/magic-s0B/p06.webp" },
      { number: 7, content: "그때 요정이 울음을 왈칵 터뜨렸어요.\n\"엉엉! 내가 별빛을 못 지켰단 말이야!\"\n눈물이 뚝뚝 떨어져 웅덩이가 되었지요.\n숲의 꽃들도 시무룩 고개를 숙였답니다.\n아기 유니콘이 조용히 말했어요.\n\"울어도 괜찮아. 우리가 꼭 웃게 해 줄게.\"", imageUrl: "/assets/sample-books/magic-s0B/p07.webp" },
      { number: 8, content: "밀리는 아기 유니콘과 눈을 맞추고 찡긋 웃었어요.\n그리고 요정 곁에 바짝 다가앉았지요.\n유니콘이 눈물 웅덩이 위에 작은 무지개를 띄웠어요.\n요정이 눈을 동그랗게 떴지요.\n요정이 눈물을 쓱 닦고 코를 훌쩍였어요.\n입꼬리가 아주 조금 올라갔답니다.\n\"웃을 뻔했지?\"", imageUrl: "/assets/sample-books/magic-s0B/p08.webp" },
      { number: 9, content: "밀리는 손바닥의 별가루를 보았어요.\n\"맞다! 나도 에취 했잖아!\"\n후욱! 가루가 요정 코끝에 앉았지요.\n\"앗, 간지러워! 에, 에취!\"\n제 재채기에 요정이 까르르 웃었어요.\n웃음꽃이 피자 잿빛 별에 빛이 톡 켜졌어요.\n\"별이 켜졌다!\"", imageUrl: "/assets/sample-books/magic-s0B/p09.webp" },
      { number: 10, content: "\"마법이 통했다!\"\n밀리는 씰룩씰룩 엉덩이 춤을 추었어요.\n꼬마 요정이 빛나는 별을 번쩍 들었지요.\n\"고마워! 별이 다시 빛났어.\"\n\"다음에도 같이 웃자!\"\n은빛 숲에 웃음소리가 반짝반짝 퍼졌답니다.", imageUrl: "/assets/sample-books/magic-s0B/p10.webp" },
    ],
  },
  {
    id: "adventure-s3B",
    language: "en",
    title: "The Baby Rabbit's Shiny Stone",
    authorName: "Milly",
    heroName: "Milly",
    theme: "adventure",
    background: "깜깜 동굴",
    branch: 1,
    styleLabel: "3D CGI",
    coverPage: 8,
    coverImageUrl: "/assets/sample-books/adventure-s3B/p08.webp",
    coverThumbUrl: "/assets/sample-books/adventure-s3B/cover-thumb.webp",
    pages: [
      { number: 1, content: "The dark cave mouth was wide open.\nDrip. Drip. Water drops rang inside the cave.\nMilly hopped like a grasshopper and played happily.\n“Yoo-hoo!”\n“Yoo-hoo, yoo-hoo!” The echo came spinning back.\n“Oh, my voice is chasing me!”", imageUrl: "/assets/sample-books/adventure-s3B/p01.webp" },
      { number: 2, content: "Just then, a blue light rose up deep inside the cave.\nMilly opened big wide eyes.\n“Huh? What’s that?”\nThe light blinked one more time.\nMilly crept up quietly.", imageUrl: "/assets/sample-books/adventure-s3B/p02.webp" },
      { number: 3, content: "Sniff, sniff. A little cry came from somewhere.\nFollowing the sound, there was a baby rabbit all curled up and sniffling.\n“My bright stone rolled away.”\nMilly pointed to where the blue light was.\n“Is that light your bright stone?”\nThe baby rabbit nodded.", imageUrl: "/assets/sample-books/adventure-s3B/p03.webp" },
      { number: 4, content: "Milly sat down next to the baby rabbit.\n“I’ll find it for you!”\nJust then, their explorer friend came to the cave entrance.\n“In deep places, you have to listen well.”\n“Come with us!”\nMilly shouted out loud.", imageUrl: "/assets/sample-books/adventure-s3B/p04.webp" },
      { number: 5, content: "Milly lit a lantern and held it up high.\nThe three of them set off together.\nThe pebbles rolled this way and that under their feet.\n“Step on the flat stones only!” Tap, tap, tap.\nBut the path split into two!\n“The big path has the long echo!”\nMilly shouted “I love you!” out loud.\nA long echo came back from over there.", imageUrl: "/assets/sample-books/adventure-s3B/p05.webp" },
      { number: 6, content: "After a little walk, the path got wider and brighter.\nShining dust was spread all over the ground.\nThe three of them walked along the trail of sparkling dust.\n“Bright stone, shine for us!”\nBy the water, the blue light blinked just a little.\n“Over there!”\nThe baby rabbit hopped up.", imageUrl: "/assets/sample-books/adventure-s3B/p06.webp" },
      { number: 7, content: "Following the blue light, there was a deep puddle.\nWhen Milly took one step, the pebbles rolled away with a rumble.\nThe bright stone fell into the water with a splash.\nMilly stretched out a hand.\n“Ah!”\n“I can’t reach it!”\nThe baby rabbit’s ears drooped.", imageUrl: "/assets/sample-books/adventure-s3B/p07.webp" },
      { number: 8, content: "Milly and their explorer friend lay down flat beside the puddle.\n“Let’s look into the water very quietly!”\n“Bright stone, shine for us!”\nDrip, drip. The blue light flickered between the drops!\n“There it is!”\nWhoosh!\nTheir explorer friend cast the fishing line, hooked the sparkly stone,\nAnd reeled it in slowly!\n“Phew, we did it!”", imageUrl: "/assets/sample-books/adventure-s3B/p08.webp" },
      { number: 9, content: "Milly held the bright stone in both hands.\nMilly wiped the cold water off with a sleeve.\nThe blue stone shone so bright!\n“My bright stone! I got you again!”\nThe baby rabbit giggled and bounced on both feet.", imageUrl: "/assets/sample-books/adventure-s3B/p09.webp" },
      { number: 10, content: "“We made it!”\nMilly gave a big, loud high five.\nThe baby rabbit hugged the blue stone tight.\n“Thank you for finding it!”\n“Baby rabbit, let’s play outside the cave next time!”", imageUrl: "/assets/sample-books/adventure-s3B/p10.webp" },
    ],
  },
  {
    id: "magic-s0B-en",
    language: "en",
    title: "Can We Make the Little Fairy Smile?",
    authorName: "Milly",
    heroName: "Milly",
    theme: "magic",
    background: "마법 숲",
    branch: 1,
    styleLabel: "3D CGI",
    coverPage: 3,
    coverImageUrl: "/assets/sample-books/magic-s0B-en/p03.webp",
    coverThumbUrl: "/assets/sample-books/magic-s0B-en/cover-thumb.webp",
    pages: [
      { number: 1, content: "A silver mist drifted softly through the magic forest.\nMilly gathered a handful of sparkly stardust.\nWhoosh! The dust landed right on Milly’s nose.\n“Achoo! That tickles!”\nMilly leaped up with a countdown of three, two, one, and played joyfully.\nJust then, there was a sniffle from across the forest.", imageUrl: "/assets/sample-books/magic-s0B-en/p01.webp" },
      { number: 2, content: "A big mushroom was wobbling all by itself.\nSniffle, sniffle. Someone was crying behind it.\nMilly stopped still.\n“Who’s there? Is the mushroom crying?”\nMilly tiptoed closer.\nA little fairy was hugging a grey star.\n“Huh? Why is the star grey?”", imageUrl: "/assets/sample-books/magic-s0B-en/p02.webp" },
      { number: 3, content: "The little fairy spoke in a tiny voice.\n“The starlight went out. I couldn’t keep it safe.”\nMilly quietly sat down beside the fairy.\n“You must feel so sad.”\nThe fairy’s head drooped low.\n“What if it never lights up again?”", imageUrl: "/assets/sample-books/magic-s0B-en/p03.webp" },
      { number: 4, content: "Just then, the baby unicorn came over and spoke.\n“Starlight comes back when it hears laughter.”\n“Really?” Milly jumped right up.\n“Let’s find the laughing flowers!”\nThe baby unicorn pointed to the stardust trail.\n“Follow me! The laughing flowers are at the end of this trail!”", imageUrl: "/assets/sample-books/magic-s0B-en/p04.webp" },
      { number: 5, content: "The three of them walked side by side along the stardust.\nBut the path was covered with bouncy mushrooms.\nThe moment they stepped on one, boing! Up they flew!\n“Whoa! The forest wants to play with us!”\nMilly hopped across using the mushrooms as stepping stones.\n“Laughing flowers, just wait a little!”", imageUrl: "/assets/sample-books/magic-s0B-en/p05.webp" },
      { number: 6, content: "A round clearing opened up in front of the three of them.\nIt was right where the stardust trail stopped.\n“Here it is! Huh?”\nThere wasn’t a single laughing flower.\nTears welled up in the fairy’s eyes.\nMilly quickly made a funny face.\n“It’s okay. We’ll find them, I promise.”", imageUrl: "/assets/sample-books/magic-s0B-en/p06.webp" },
      { number: 7, content: "Just then, the fairy burst into tears.\n“Waah! I couldn’t keep the starlight safe!”\nDrip, drop, the tears made a little puddle.\nEven the forest flowers drooped their heads.\nThe baby unicorn said softly.\n“It’s okay to cry. We’ll make you laugh, for sure.”", imageUrl: "/assets/sample-books/magic-s0B-en/p07.webp" },
      { number: 8, content: "Milly caught the baby unicorn’s eye and gave a little wink.\nAnd Milly sat down close beside the fairy.\nThe unicorn created a small rainbow over the puddle of tears. The fairy's eyes widened.\nThe fairy wiped away the tears with a sniffle.\nThe corners of the fairy’s lips curled up, just a tiny bit.\n“You almost laughed, didn’t you?”", imageUrl: "/assets/sample-books/magic-s0B-en/p08.webp" },
      { number: 9, content: "Milly looked at the stardust in one palm.\n“I know! It made me sneeze too!”\nWhoosh! The dust landed on the fairy’s nose.\n“Oh, it tickles! Ah, ah, achoo!”\nThe fairy giggled at that big sneeze.\nThe laughing flowers bloomed, and the grey star lit up, pop!\n“The star is shining!”", imageUrl: "/assets/sample-books/magic-s0B-en/p09.webp" },
      { number: 10, content: "“The magic worked!”\nMilly wiggled and did a happy dance.\nThe little fairy held up the shining star.\n“Thank you! The star is bright again.”\n“Let’s laugh together again next time!”\nLaughter sparkled all through the silver forest.", imageUrl: "/assets/sample-books/magic-s0B-en/p10.webp" },
    ],
  },
  {
    id: "magic-s3B-en",
    language: "en",
    title: "The Baby Star at the Top of the Castle",
    authorName: "Milly",
    heroName: "Milly",
    theme: "magic",
    background: "하늘 사탕성",
    branch: 1,
    styleLabel: "3D CGI",
    coverPage: 2,
    coverImageUrl: "/assets/sample-books/magic-s3B-en/p02.webp",
    coverThumbUrl: "/assets/sample-books/magic-s3B-en/cover-thumb.webp",
    pages: [
      { number: 1, content: "Clouds puffed up over the candy castle in the sky.\nMilly put a hand on the candy wall.\n“Wow, it’s sweet! It smells like strawberries!”\nThen Milly spun around and played happily.\n“I’m the boss of the candy castle!”\nJust then, the light at the top blinked once.", imageUrl: "/assets/sample-books/magic-s3B-en/p01.webp" },
      { number: 2, content: "Swish, the light at the top went out.\nSniffle, sniffle. Someone was crying, too.\n“Huh? Who’s crying?”\nA star decoration was trembling.\n“The star has turned grey!”", imageUrl: "/assets/sample-books/magic-s3B-en/p02.webp" },
      { number: 3, content: "The baby star spoke in a tiny voice.\n“I’m so sleepy. My light won’t shine.”\nMilly put both hands together and shouted.\n“Hands together, hearts together! Light up, twinkle!”\nBut the star stayed dark and cold.\nJust then, the star’s tummy went growl.\n“Huh? What was that sound just now?”", imageUrl: "/assets/sample-books/magic-s3B-en/p03.webp" },
      { number: 4, content: "Milly looked up at the top.\n“I won’t leave you alone. I’ll light you up!”\nJust then, the wizard granny came over.\n“A star’s light goes out when it’s hungry.”\nMilly asked with sparkling eyes.\n“Then can candy be star food?”\n“Good idea! Let’s climb up to the top!”", imageUrl: "/assets/sample-books/magic-s3B-en/p04.webp" },
      { number: 5, content: "On the way, the two of them filled their pockets with candy.\nBut the front yard was all squishy jelly.\nBoing, boing! Every step bounced them up.\n“Wow, the ground wants to play with me!”\nMilly bounced across the jelly floor.\nThe wizard granny bounced along behind, boing.\n“Wall, wait for us! Here we come!”", imageUrl: "/assets/sample-books/magic-s3B-en/p05.webp" },
      { number: 6, content: "At last, the two of them reached the bottom of the castle wall.\nHands together, they shouted.\n“Hands together, hearts together! Light up, twinkle!”\nBlink. The starlight came on a little.\n“Getting closer worked!”\nMilly climbed up the candy wall.\nBut the top was still so far away.", imageUrl: "/assets/sample-books/magic-s3B-en/p06.webp" },
      { number: 7, content: "The candy wall was slippery.\nOne step up, and slide! Slide again!\n“Aaah, I can’t climb up!”\nMilly's heart went thump, thump, thump.\n“What if the star goes out completely?”\nThe wizard granny whispered softly.\n“There’s always a way. Let’s find it together!”", imageUrl: "/assets/sample-books/magic-s3B-en/p07.webp" },
      { number: 8, content: "Milly looked at the wizard granny.\n“Let’s go! One, two, three!”\nThe wizard granny's wand stretched and turned into a ladder. The two climbed up the ladder step by step.\n“Wow, the sky is right here!”\nThe baby star blinked back hello.", imageUrl: "/assets/sample-books/magic-s3B-en/p08.webp" },
      { number: 9, content: "Milly took the candy out of the pockets.\n“Here, star food! Eat them one by one.”\nThe baby star’s cheeks turned rosy pink.\n“Hands together, hearts together! Light up, twinkle!”\nFlash!\nThe baby star lit up, so bright!", imageUrl: "/assets/sample-books/magic-s3B-en/p09.webp" },
      { number: 10, content: "“The magic worked!”\nMilly gave a high five with a loud clap.\nStarlight flowed down along the castle wall.\nThe whole candy castle sparkled and shone.\n“Now tell us when you’re hungry, baby star!”\n“Okay! Let’s twinkle together tomorrow night too!”", imageUrl: "/assets/sample-books/magic-s3B-en/p10.webp" },
    ],
  },
];

export function sampleBookById(id: string): SampleBook | undefined {
  return SAMPLE_BOOKS.find((b) => b.id === id);
}
