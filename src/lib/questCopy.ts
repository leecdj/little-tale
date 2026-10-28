/**
 * [2026-10-10 별 퀘스트] `/quest` 문구 — 한국어 · 영어 한 벌. 화면(`QuestHome.tsx`)은 여기서만 글을 읽는다.
 * 테마의 «자라길 바라는 모습»은 `THEME_VALUES`, 모습 이름은 `CHARACTER_LABEL_EN`을 그대로 쓴다(같은 말을 두 곳에 적지 않는다).
 */
export type QuestLang = 'ko' | 'en';

export const QUEST_COPY = {
  ko: {
    login: '로그인', library: '내 책장', libraryShort: '책장', menu: '메뉴 열기',
    creditsAria: (n: number) => `이용권 ${n}장`,
    faceTag: '이 사진으로 만들었어요', faceAlt: '주인공을 그린 아이 사진(예시)',
    faceCap: '사진 한 장으로', heroCap: '동화 주인공이 돼요',
    insta: '인스타그램에서 리틀테일 소식 보기', instaAria: '리틀테일 인스타그램 (새 창)',
    /** [2026-10-12 편집장 «6개 단어 다 두 글자로 다 보이게 · 제목이랑 색이 겹친다 · 아랫줄 글자 키우자»] ★1 여섯 주제를 두 글자 칩으로. */
    /** 칩 순서 = `heroTagThemes` 순서(누르면 그 테마로 바로 시작). */
    heroTags: ['용기', '배려', '나눔', '사랑', '끈기', '돌봄'], // [2026-10-12 편집장 «생명은 좀 웃기다»] 돌봄 = 작은 생명을 아끼는 마음
    /** [2026-10-12 편집장 «이렇게 가르쳐요는 워딩이 이상 · 칩이 눌리는 게 안 보인다 — 토스라면?»] 칩 바로 위 질문 → 칩이 «답 버튼»으로 읽힌다. */
    /** [2026-10-12 편집장 «배지는 누르는 게 아니라 6개가 있다는 것만 — 1분·15분 버튼까지 있으면 결정 장애»] 보이는 질문은 없앴다 — 이 말은 배지 묶음의 이름(읽기 도구용)만. */
    heroEyebrow: '동화로 알려 주는 6가지 가치',
    /** [2026-10-12] 메타 광고 T6 첫 줄 그대로(«용기·배려·양보, 이렇게 가르쳐요»). */
    heroAdLine: '용기·배려·양보, 이렇게 가르쳐요',
    /** [2026-10-11 브랜드 패널 3차] 제목 두 안 — `landing_headline` 실험 군(t1·t2)으로 반반. 실험이 꺼지면 t1. */
    heroTitle: ['잔소리 대신,', '아이가 주인공인 동화로 들려주세요'],
    heroTitleT2: ['열 번 말해도 안 되던 것,', '아이가 주인공인 동화로 전해요'],
    /** [2026-10-12 편집장 «오늘 밤 바로 읽어 주세요는 없애자»] 비우면 제목 아래 줄이 안 선다(영어판은 그대로). */
    heroBody: [] as string[],
    /** [2026-10-12 편집장 고르기] «누가 만드나»로 15분 버튼과 짝 — «1분 만에»만 있으면 «1분에 완성»으로 읽혔다. */
    /* 🔴 [2026-10-15 편집장] 라벨도 무료를 말한다. [2026-10-12] 빠름(1분)보다 얻는 것.
       ⚠️ **라벨은 얼굴을 탄다** — 돌아온 부모(`used`·`paid`)에게 「첫 권 무료」는 거짓이다.
          캡션에서 이미 같은 함정을 한 번 밟았다(판정 ⑴B 의 그림자). */
    /* 🪦 [2026-10-26 · ADR-0072] 무료 한 권 은퇴 — 이 «처음 온 부모» 얼굴은 이제 안 뜬다(`landingPriceFace` 가 늘 `paid`). 그래도 무료를 약속하지 않게 누구에게나 참인 문구로 맞췄다. */
    cta: '우리 아이 동화 만들기',
    /** 돌아온 부모 — 종전 라벨 그대로(누구에게나 참). */
    ctaUsed: '우리 아이 동화 만들기',
    ctaTogether: '아이와 함께 만들기 · 15분',
    /** [2026-10-12 편집장 고르기 D1] 랜딩 «두 가지 방법» 칸. */
    waysTitle: ['두 가지 방법으로', '만들 수 있어요'],
    waysQuick: ['부모님 혼자 · 1분', '바로 만들기', '주제·주인공만 고르면 오늘 밤 읽어요'],
    waysTogether: ['아이와 함께 · 15분', '같이 만들기', '아이가 고른 대로 이야기가 이어져요', '같이 만들기'],
    waysAsk: '깜깜한 동굴 앞이야. 어떻게 할까?',  // [2026-10-12 편집장 «우리가 말하는 가치가 보이는 질문으로»]
    waysPick: ['무서워도 들어가 보기', '토끼랑 같이 가 보기'],
    /** [2026-10-12 편집장 «데스크탑 버튼 아래 글 20% 짧게»] */
    ctaQuickSub: '부모님이 만들어 오늘 밤 읽어요',
    ctaTogetherSub: '아이가 고르며 직접 만들어요',
    /* 🔴 [2026-10-15 편집장 판정 ⑴-B] 가장 큰 제안을 **누르는 손 바로 옆**에서 말한다.
       ⚠️ 무료를 이미 쓴/돈을 낸 부모에게는 거짓이라 `ctaSubUsed` 로 갈린다(판정 ⑹ 과 같은 얼굴). */
    /* 🔴 [2026-10-15 편집장] **순번을 말한다** — 「한 권은」보다 「첫 권」이 부모가 쓰는 말이다.
       금칙(2026-07-31)을 푼 근거는 아래 `priceTitle` 주석에 있다. 돌아온 부모에게는 안 보인다. */
    /* 🔴 [2026-10-15 편집장 2차] **캡션에도 「끝까지」를 넣는다.** 「첫 권 무료」만 쓰면
       「앞부분만 무료」로 읽히고, 그 오독이 가장 잘 나는 자리가 **맨 위 CTA** 다(검수 지적).
       가격 절에도 「끝까지」가 있지만 그건 스크롤해야 보인다. */
    /* 🔴 [2026-10-15 편집장 3차] 라벨이 「첫 권 **무료**로 만들기」라 캡션은 **무료를 반복하지
       않는다** — 한 버튼에서 같은 말이 두 번이었다. 캡션이 맡는 것은 **범위**다. */
    ctaSub: '미리보기 무료 · 카드 등록 없이', // 🪦 ADR-0072
    /** 돌아온 부모(used·paid) — 「미리보기 무료」는 **누구에게나 참**이라 그대로 쓴다.
        (꼬리는 위와 맞춘다 — 같은 자리에서 한쪽만 「시작」이 붙어 있을 이유가 없다.) */
    ctaSubUsed: '미리보기 무료 · 카드 등록 없이',
    probTitle: ['말로 가르치면', '잘 안 듣죠?'],
    probAsk: '동생이랑 나눠 써야지.',
    probAnswer: '싫어!',
    probBody: ['그런데 내가 주인공인 동화라면 달라요.', '동화 속 내가 먼저 배려하면,', '아이도 따라 하고 싶어 해요.'],
    howTitle: ['책 속 우리 아이가', '먼저 친구를 위로해요'],
    howCardBody: '다 읽고 대화 카드로 아이에게 물어봐요',
    /** t = [앞, **강조**, 뒤] — 가운데가 금빛으로 보인다(편집장 «1,2,3에서 메인 단어는 다른 색으로»). */
    how: [
      { k: '1', t: ['동화에 담고 싶은 ', '주제', '를 골라요'], d: '예: 친구를 이해하는 마음' },
      { k: '2', t: ['아이 ', '이름', '만 쓰면 주인공이 돼요'], d: '사진을 넣으면 얼굴까지 닮게 그려요.' },
      { k: '3', t: ['다 읽고 ', '대화 카드', '로 질문해요'], d: '아이 대답에 맞는 다음 질문까지 알려 줘요.' },
    ],
    /** 대화 카드 예시 — 실제 카드처럼 «책 장면 짚기 → 아이에게 묻기» 두 말풍선. */
    /** [2026-10-11 편집장] 카드 위 = 책 장면(작은 글씨), 아래 = 아이에게 묻는 질문(지금 크기). */
    demoSay: ['꼬마 요정은 별빛을 지키지 못해 울었대.', '동화 속 밀리는 요정 곁에 살며시 앉아 말했어.', '“많이 속상했구나.”'],
    demoQ1: ['너도 우는 친구를 위로해 준 적 있어?'],
    demoQ: ['너도 친구가 울면', '위로해 줘?'],
    /* [2026-10-11] 질문(친구 기분)에 맞게 대답도 바꿨다 — 지어낸 시연 문안. */
    /* [2026-10-12 편집장 «아이 대답이 진짜 뭔가 배운 것처럼 — 부모 욕구를 건드려야»] 동화 속 행동을 자기 것으로 가져오는 대답(의지 «~해 줄래»까지 — 바뀐다고 단정하지 않는다). 지어낸 시연 문안. */
    demoA: ['응! 하린이가 넘어져서 울 때', '옆에서 괜찮냐고 물어봤어!'],
    demoInsightTitle: '이 대답으로 알 수 있는 것',
    demoInsight: ['엄마에게 받은 위로를 기억하고,', '친구에게도 해 주고 싶어 해요.'],
    makeTitle: ['3가지만 고르면', '오늘 밤 읽을 책이 생겨요'],
    make: ['주제 고르기', '주인공 정하기', '만들기'],
    makeSub: ['동화에 담고 싶은 주제', '이름만 쓰면 돼요 (사진은 선택)', '누르면 바로 그려요'],
    samplesTitle: '완성된 책 예시',
    samplesSub: '표지를 누르면 책을 넘겨 볼 수 있어요',
    otherLangSample: '영어 책도 만들 수 있어요',
    /* 🔴 [2026-10-14 · ADR-0068] 「끝까지 보려면 ₩9,900」이 **거짓이 됐다** — 계정당 한 권은
       값 없이 끝까지 열린다. 낯선 부모가 결제 화면 너머를 본 적이 **0명**이라는 사실이 그
       결정을 만들었는데, **본 주소(`/`)의 가격 절**이 바로 그 부모에게 값을 먼저 말하고 있었다.
       🔴 「무료」만 남기지 않는다 — 10-10 편집장 지적(「실제로 무료가 아닌데 «무료»만 있다」)의
          반대 방향으로 깨진다. 범위(한 권)와 값의 시점(다음 책부터)을 함께 말한다. */
    /* 🔴 [2026-10-15 편집장] **순번 금칙을 이 자리에서 푼다.**
       금칙(2026-07-31)의 근거는 「두 번째 책을 만든 아이에게도 «첫 책»으로 보여 거짓이 된다」
       였다. **ADR-0068 이 그 전제를 바꿨다** — 발급은 `free_book_grants.user_id`(기본키)로
       계정당 1회이고 `has_paid_book` 이 「사고 나서 무료」 순서를 막는다. 즉 무료로 열리는 그
       책은 **정말 그 계정의 첫 권**이다. 게다가 돌아온 부모는 `used`·`paid` 얼굴이라 이 문구를
       **아예 안 본다**(`landingPriceFace`).
       ⚠️ 남는 한 자리: 비로그인(`default`)으로 보는 **이미 쓴** 부모. 그 사람에게는 거짓인데,
          종전 문구(「한 권은 끝까지 무료」)도 **똑같이 거짓**이었다 — 새로 생긴 거짓이 아니다.
       🔴 결제 시트(`checkoutProduct.ts`)의 금칙은 **그대로 둔다** — 거기는 아직 판정 전이다. */
    /* 🪦 [2026-10-26 · ADR-0072] 무료 한 권 은퇴 — 이 «처음 온 부모» 얼굴은 이제 안 뜬다(`landingPriceFace` 가 늘 `paid`). 그래도 무료를 약속하지 않게 누구에게나 참인 문구로 맞췄다. */
    priceTitle: ['필요할 때', '한 권씩이에요'],
    priceBody: (p: string) => `한 권에 ${p}이에요.`,
    /**
     * 🔴 [2026-10-15 · T5] **무료 한 권을 이미 쓴 부모**에게는 위 두 줄이 **거짓**이다.
     *
     * 책을 다 읽고 「다음 모험 만들기」로 돌아온 부모가 바로 이 사람이다 — 그에게 다시
     * 「한 권은 끝까지 무료」를 보이면, 만들고 나서 결제 화면에서야 사실을 안다.
     * **값을 먼저 말하는 것이 그 부모에게 더 친절하다**(비싸서 떠나는 것과 **몰라서**
     * 떠나는 것은 다르다 — `priceBeforeLogin.test.ts` 의 그 규율).
     */
    priceTitleUsed: ['한 권은 이미', '받으셨어요'],
    priceBodyUsed: (p: string) => `이 책부터 ${p}이에요.`,
    /**
     * 🔴 [2026-10-15 편집장 판정 ⑹-A] **처음부터 돈을 낸 부모**(`has_paid_book`).
     * 그에게 「한 권은 끝까지 무료」는 거짓이고, 「받으셨어요」는 **더** 거짓이다
     * (받은 적이 없다 — 샀다). 그래서 무료를 **아예 말하지 않는** 제3 문구다.
     */
    /* 🔴 [2026-10-15 편집장 판정 1-ㄱ] 제목의 「이 책부터」 → **「필요할 때」**. 랜딩에는 「이 책」이
       없다(아직 아무것도 안 만들었다). 판정은 영어 랜딩(`EnglishLanding`)에 내려졌지만 **여기도
       같은 말을 하고 있어서** 같이 고친다 — 한쪽만 고치면 두 랜딩이 다른 말을 한다(C33, 3회차 축).
       ⚠️ 바로 위 `priceBodyUsed` 의 「이 책부터」는 **그대로 둔다** — 편집장이 판정 3-ㄱ로 ② 얼굴의
          「이 책부터 결제」를 **유지**했다. 그 자리에서는 「이 책」이 실제로 참이다(무료 한 권을
          이미 썼으니 지금 만들 책부터 값이 붙는다). 금지 대상은 **paid 제목과 공용 값 줄 둘뿐**이다. */
    priceTitlePaid: ['필요할 때', '한 권씩이에요'],
    priceBodyPaid: (p: string) => `한 권에 ${p}이에요.`,
    faqTitle: '자주 묻는 질문',
    /* [2026-10-16 편집장 판정 «A안»] FAQ 는 3개만 펼쳐 두고 나머지는 접는다(토스 «Less Policy» 번역). */
    faqMore: (n: number) => `질문 ${n}개 더 보기`,
    back: '뒤로',
    stars: (n: number, total: number) => `별 ${n}개 / ${total}개`,
    /* [2026-10-12 편집장 «스텝 제목 한 줄로»] [2026-10-22 첫 단계 회신 B] «무엇을 배웠으면» → 이야기를 고르는 말(랜딩 카드와 같은 말 · 타일 = 테마 이름 + 이야기 한 줄) */ q1: ['어떤 ', '이야기', '로 만들까요?'], q1cap: '이야기마다 담긴 마음이 달라요',
    q2: (theme: string) => [`${theme} 이야기`, '장소', '를 골라 주세요'], q2cap: '장소마다 다른 이야기가 펼쳐져요',
    q3: ['', '주인공', '을 정해 주세요'], q3cap: '이름만 써도 돼요 · 사진을 넣으면 아이 얼굴로 그려요',
    nameLabel: '이름은요?', namePh: '예: 하린',
    photoHint: '안 넣어도 돼요',
    q4: ['어떻게 ', '만들까요', '?'], q4cap: '',
    demoLabel: '대화 카드',
    /** [2026-10-12 편집장 «질문 앞에 동화 속 밀리가 한 일 작게»] */
    demoCtx: '동화 속 밀리는 우는 요정 옆에 앉아 줬대.',
    /* [2026-10-26 리포트→랜딩 회신 C] 만드는 방법 이름을 랜딩 버튼과 같게(옛 «부모님이 바로 받기»·«아이와 함께 만들기» — 같은 길에 이름이 셋이었다). */
    quick: ['1분', '1분 만에 만들어 보기', '부모님이 바로 받아 오늘 밤 읽어 줘요'],
    together: ['15분', '아이가 직접 만들기', '아이가 밀리와 대화하며 골라요'],
    milliSay: '나랑 같이 만들자!',
    next: '다음', nextNoPhoto: '사진 없이 다음', nameOnly: '이름만 쓰면 다음으로 넘어가요', lastStar: '하나만 더 고르면 끝이에요',
    /** [2026-10-26 리포트→랜딩 회신 A·B] 리포트에서 방법까지 정하고 온 손님 — 시트 맨 위 띠 · 주인공 다음이 곧 시작(«어떻게 만들까요?»를 다시 묻지 않는다). */
    fromReport: (src: 'creport' | 'ptest', name: string, theme: string) => `${src === 'ptest' ? '엄마 테스트' : '기질 리포트'}에서 ${name ? `${name}에게 ` : ''}골라 드린 ${theme} 동화예요`,
    startNow: '동화 만들기 시작', startNowNoPhoto: '사진 없이 만들기 시작', startNowHint: '누르면 바로 만들기 시작해요',
    done: (n: string) => ['다 골랐어요!', `${n}의 책을 만들고 있어요`],
    doneSub: (place: string, together: boolean) => `${place ? `장소: ${place} · ` : ''}${together ? '이제 아이와 함께 이야기를 골라요' : '곧 첫 장이 그려져요'}`,
    kid: '우리 아이',
    story: (t: string) => `${t} 이야기`,
    sampleOpen: (t: string) => `샘플 책 «${t}» 열기`,
  },
  en: {
    login: 'Log in', library: 'My library', libraryShort: 'Library', menu: 'Open menu',
    creditsAria: (n: number) => `${n} story ${n === 1 ? 'pass' : 'passes'}`,
    faceTag: 'Made from this photo', faceAlt: 'Sample photo the hero was drawn from',
    faceCap: 'One photo', heroCap: 'becomes the hero',
    insta: 'Follow Little Tale on Instagram', instaAria: 'Little Tale on Instagram (opens in a new tab)',
    heroTags: ['Courage', 'Kindness', 'Sharing', 'Love', 'Grit', 'Caring'],
    /* [2026-10-12] 영어판을 한국어판(오늘 고친 문구)에 맞췄다. */
    heroEyebrow: '6 values to teach through stories',
    heroAdLine: 'Courage, kindness, sharing — teach them like this',
    heroTitle: ['Instead of nagging,', 'tell it in a story starring your child'],
    heroTitleT2: ['Instead of nagging,', 'tell it in a story starring your child'],
    heroBody: [] as string[],
    cta: 'Make my child’s story', // 🪦 ADR-0072
    ctaUsed: 'Make my child’s story',
    ctaTogether: 'Make it together · 15 min',
    waysTitle: ['Two ways', 'to make it'],
    waysQuick: ['You alone · 1 min', 'Make it now', 'Pick a theme and hero, read it tonight'],
    waysTogether: ['With your child · 15 min', 'Make it together', 'The story follows what your child picks', 'Make it together'],
    waysAsk: 'A dark cave ahead. What should we do?',
    waysPick: ['Be brave and go in', 'Go together with the bunny'],
    ctaQuickSub: 'You make it, read it tonight',
    ctaTogetherSub: 'Your child picks and builds it',
    ctaSub: 'Free preview · No card needed', // 🪦 ADR-0072
    ctaSubUsed: 'Free preview · No card needed',
    probTitle: ['Telling kids what to do', 'rarely works, right?'],
    probAsk: 'Share with your little brother.',
    probAnswer: 'No!',
    probBody: ['But a story starring them is different.', 'When they’re kind first in the story,', 'they want to do the same.'],
    howTitle: ['In the story, your child', 'comforts a friend first'],
    howCardBody: 'After reading, ask with a talk card',
    how: [
      { k: '1', t: ['Choose ', 'a theme', ' for the story'], d: 'e.g. understanding friends' },
      { k: '2', t: ['Just add ', 'your child’s name', ' to make them the hero'], d: 'Add a photo and we’ll draw their face, too.' },
      { k: '3', t: ['After reading, ask with ', 'talk cards', ''], d: 'We suggest the next question for each answer.' },
    ],
    demoSay: ['The little fairy cried — she couldn’t keep the starlight safe.', 'In the story, Milly sat quietly beside her and said,', '“You must be so sad.”'],
    demoQ1: ['Have you ever comforted a crying friend?'],
    demoQ: ['If a friend is crying,', 'would you comfort them too?'],
    demoA: ['Yes! When Harin fell and cried,', 'I asked, “Are you okay?”'],
    demoInsightTitle: 'What this tells you',
    demoInsight: ['They remember how Mom comforts them,', 'and want to pass it on to friends.'],
    makeTitle: ['Choose 3 things,', 'get a book in a minute'],
    make: ['Lesson', 'Hero', 'Make it'],
    makeSub: ['What your child learns', 'Your child’s face (optional)', 'Ready in a minute'],
    samplesTitle: 'Sample books',
    samplesSub: 'Tap a cover to flip through',
    otherLangSample: 'Also available in Korean',
    /* 🔴 위 한국어 절과 같은 이유(ADR-0068) — 영어 랜딩도 첫 권은 끝까지 무료다. */
    /* 🪦 ADR-0072 — 무료 한 권 은퇴(한국어 절과 같다). */
    priceTitle: ['Whenever you need one,', 'one book at a time'],
    priceBody: (p: string) => `It’s ${p} a book.`,
    /** 위 한국어 절과 같은 이유(T5) — 이미 받은 부모에게는 값을 먼저 말한다. */
    priceTitleUsed: ['You’ve had', 'your free book'],
    priceBodyUsed: (p: string) => `From this one, it’s ${p}.`,
    /* 🔴 [판정 ⑹-A] 돈을 낸 부모 — 무료를 아예 말하지 않는다(한국어 쪽 주석 참조).
       [2026-10-15 판정 1-ㄱ] 한국어의 「이 책부터 → 필요할 때」를 그대로 옮긴다.
       ⚠️ 영어는 **편집장이 직접 판정한 줄이 아니다** — 한국어 판정의 기계적 적용이다. 어감 확인 요청. */
    priceTitlePaid: ['Whenever you need one,', 'one book at a time'],
    priceBodyPaid: (p: string) => `It’s ${p} a book.`,
    faqTitle: 'FAQ',
    faqMore: (n: number) => `${n} more question${n === 1 ? '' : 's'}`,
    back: 'Back',
    stars: (n: number, total: number) => `${n} of ${total} stars`,
    q1: ['What should your child ', 'learn', '?'], q1cap: 'They’ll pick it up naturally from the story',
    q2: (theme: string) => [`${theme} story: `, 'choose a place', ''], q2cap: 'Every place has its own story',
    q3: ['Choose the ', 'hero', ''], q3cap: 'Just a name is enough · add a photo if you like',
    nameLabel: 'Child’s name', namePh: 'e.g. Ella',
    photoHint: 'Optional · add one and we’ll draw your child’s face',
    q4: ['How would you like to ', 'make it', '?'], q4cap: '',
    demoLabel: 'Talk card',
    demoCtx: 'In the story, Milly sat beside the crying fairy.',
    quick: ['1 min', 'Get it now', 'Read it together tonight and share feelings'],
    together: ['15 min', 'Make it together', 'Your child makes the story by choosing'],
    milliSay: 'Let’s make it together!',
    next: 'Next', nextNoPhoto: 'Next without a photo', nameOnly: 'Just add a name to continue', lastStar: 'Just one more',
    fromReport: (_src: 'creport' | 'ptest', name: string, theme: string) => `A ${theme} story picked ${name ? `for ${name} ` : ''}from your report`,
    startNow: 'Start the story', startNowNoPhoto: 'Start without a photo', startNowHint: 'Tap to start right away',
    done: (n: string) => ['All set!', `Making ${n}’s book…`],
    doneSub: (place: string, together: boolean) => `${place ? `${place} · ` : ''}${together ? 'Now build the story with your child' : 'The first page is on its way'}`,
    kid: 'your child',
    story: (t: string) => `${t} story`,
    sampleOpen: (t: string) => `Open sample book “${t}”`,
  },
} as const;

/** 무대 이름 영어 — 순서는 `QUEST_BACKGROUNDS`(= 배경 번호)와 같다. */
export const QUEST_BACKGROUNDS_EN: Record<string, readonly string[]> = {
  adventure: ['Forest Trail', 'Stream', 'Green Hill', 'Dark Cave'],
  magic: ['Magic Forest', 'Wizard Tower', 'Sparkly Pond', 'Candy Sky Castle'],
  family: ['Living Room Sofa', 'Cozy Kitchen', 'Yard Swing', 'Snug Bed'],
  friendship: ['Playground', 'Treehouse', 'Grass Field', 'Picnic Hill'],
  growth: ['Library', 'Little Stage', 'Art Room', 'Bike Hill'],
  nature: ['Stream', 'Flower Field', 'Big Tree', 'Maple Hill'],
};

/** ★1 타일 — 테마마다 **아이가 배우는 것**. `\n` = 타일 안 줄바꿈 자리(칩·읽기 도구에서는 띄어쓰기로).(편집장 «무엇을 배우는지 바로 보이게»). 순서 무관, 테마 값으로 찾는다. */
export const QUEST_LEARN: Record<QuestLang, Record<string, string>> = {
  ko: {
    /* [2026-10-13 편집장 «한국판 오리지널 유지 · 10% 축약»] 영어 랜딩 타일과 만들기 ★1이 같은 글을 쓴다. */
    adventure: '겁나도\n해 보는 용기',
    magic: '친구를\n이해하는 마음',
    friendship: '먼저\n나누는 마음',
    family: '사랑한다\n말하는 법',
    growth: '넘어져도\n일어나는 힘',
    nature: '작은 생명\n아끼는 마음',
  },
  en: {
    adventure: 'Courage to\ntry new things',
    magic: 'Kindness\nto friends',
    friendship: 'Sharing\nwith others',
    family: 'Saying\n“I love you”',
    growth: 'Getting up and\ntrying again',
    nature: 'Caring for\nlittle creatures',
  },
};

/**
 * [2026-10-13 편집장 «영어를 앞세운 랜딩 메시지 — 제품은 그대로»] `?lp=e` 판(L7E)에서 한국어 화면 위에 덮어쓰는 문구.
 * 여기 없는 말은 기본 랜딩 그대로. 행동 변화를 단정하지 않는다(«~해요» 대신 «궁금해해요» 수준).
 */
/**
 * [2026-10-21 편집장 결정 1-A·2-A] **L11 한국어 «마음 듣기» 랜딩(`?lp=k`)** — 양육 테스트의 착지.
 * `QUEST_COPY.ko`(L7) 위에 덮어쓴다. 첫 줄은 테스트가 약속한 것(오늘 밤 아이 마음 묻기)과 같은 말을 한다.
 * 시연은 L10 의 챗 무대를 한국어로(언어 스위치는 켜 둔다 — 2-A «시연 토글»). 영어는 대화 카드 다음 한 칸.
 */
/**
 * [2026-10-21 벤치마크 회신 E1-A · 1분은 맛보기] 기본 랜딩(L14, 한국어) 덮어쓰기 — 속마음 대신 **교육** 프레임.
 * 제품 한 줄 = «아이가 직접 만드는, 내 아이만의 동화책»(공동 저자 = 경쟁 앱과 다른 점). 주 버튼은 15분 «아이와 직접»,
 * 1분은 «오늘 밤 1분 맛보기»(부모가 먼저 만들어 보는 길 — 1분 책은 아이가 직접 만든 것이 아니라 «직접»을 붙이지 않는다).
 * ⚠️ 효과 주장(문해력 향상 등) 금지 — 실증이 없다. 말하는 것은 6개 주제의 «배울 것»뿐.
 */
export const QUEST_COPY_KO_DIRECT = {
  heroTitle: ['아이가 직접 만드는,', '내 아이만의 동화책'],
  /* [2026-10-21 편집장] 둘째 줄(«…다룬 이야기예요»)은 뺐다 — 무엇을 담았는지는 아래 6테마 칸이 말한다. */
  /* [2026-10-21 편집장 견본 2 회신] «골라요» → «만들어요» — 제목의 «직접 만드는»과 같은 동사. */
  heroBody: ['주인공도, 이야기도 아이가 만들어요.'],
  /** 히어로 그림 밑 한 줄 — 실사 얼굴 원은 그림 위 제자리, 글만 그림 밑. «주인공도» = 이야기를 만드는 것에 더해. */
  /* [2026-10-26 랜딩 문구 채택판 S1-03] 윗줄 «주인공도»와 겹치던 것을 고쳤다(편집장 직접 문구). */
  heroPhotoLine: '아이 사진 한 장이면 이야기 속 주인공이 돼요',
  /* [L16 · J1-1] 버튼 짝 — 같은 높이·모서리·글꼴, 채움 ↔ 테두리. 설명 줄 없음. 시간 칩은 주 버튼에만(1분은 이름에 있다). */
  /* [2026-10-26 채택판 S1-04·S2-09·S5-07] «아이와» → «아이가» — 만드는 사람이 아이라는 게 버튼에서 보이게(편집장 직접 문구). 두 리포트의 15분 링크도 같은 말. */
  ctaTogether: '아이가 직접 만들기',
  ctaTogetherTime: '15분',
  ctaTogetherSub: '갈림길마다 아이가 골라요',
  /** [L15 · G4-A] 버튼 밑 한 줄 — 옛 «첫 권은 끝까지 무료» 칸을 여기로 합쳤다. 돌아온 부모(used·paid)에겐 «미리보기 무료»(누구에게나 참). */
  freeLine: '미리보기 무료 · 카드 등록 없이', // 🪦 ADR-0072 — 얼굴이 늘 neutral 이라 freeLineUsed 와 같은 문구
  freeLineUsed: '미리보기 무료 · 카드 등록 없이',
  /** [L15 · G1-A] 살아 있는 시연 칸(L11 부품 재사용) — 정지 동굴 카드를 대신한다. */
  /** [L16 · K1-A] 두 번째 칸 — 카드 한 장(`StoryCardDemo`). */
  storyTitle: ['아이가 고른 대로', '이야기가 만들어져요'],
  storyLead: '15분 동안 밀리가 묻고, 아이가 그림을 골라요.',
  /** [L15 · G3-A] 무엇을 배우나 — 6주제. 누르면 그 주제가 골라진 채 만들기가 열린다. */
  themesTitle: ['용기, 배려, 나눔…', '어떤 이야기로 만들까요?'],
  themesSub: '주제마다 이야기에 담긴 마음이 달라요. 누르면 그 주제로 바로 시작해요.',
  /** [L15 · G2-A] 값 칸 체크리스트(L10에서 가져옴) — 지운 대화 카드 칸은 마지막 줄로 남긴다. */
  priceList: ['10쪽 동화 전체 · 그림 10장', '목소리 5가지로 읽어 주기', '다 읽고 나누는 질문 카드', '내 책장에서 언제든 다시 보기'],
  ctaTaste: '1분 만에 만들어 보기',
  ctaTasteSub: '부모님이 먼저 만들어 읽어요',
  waysQuick: ['부모님 혼자 · 1분', '오늘 밤 1분 맛보기', '주제·주인공만 고르면 오늘 밤 읽어요'],
  waysTogether: ['아이와 함께 · 15분', '아이가 직접 만들기', '갈림길마다 아이가 고른 대로 이야기가 이어져요', '아이가 직접 만들기'],
};

/**
 * [2026-10-21 편집장 «영어 번역도 바뀐 페이지 기준으로»] `/en` 의 기본 판 — 한국어 L16(`QUEST_COPY_KO_DIRECT`)과 **같은 칸·같은 순서**의 영어판.
 * 키는 한국어 판과 같아야 한다(`QuestHome` 이 같은 자리에 같은 키로 꺼낸다 — `questCopy.test` 가 키 집합을 잠근다).
 */
export const QUEST_COPY_EN_DIRECT: typeof QUEST_COPY_KO_DIRECT = {
  heroTitle: ['A storybook made by your child,', 'only for your child'],
  heroBody: ['Your child picks the hero and makes the story.'],
  heroPhotoLine: 'One photo makes your child the hero, too',
  ctaTogether: 'Make it together',
  ctaTogetherTime: '15 min',
  ctaTogetherSub: 'Your child chooses at every turn',
  freeLine: 'Free preview · No card needed', // 🪦 ADR-0072
  freeLineUsed: 'Free preview · No card needed',
  storyTitle: ['Your child chooses,', 'and the story is made'],
  storyLead: 'For 15 minutes, Milly asks and your child picks a picture.',
  themesTitle: ['Courage, kindness, sharing…', 'Which story shall we make?'],
  themesSub: 'Each theme carries a different feeling. Tap one to start with it.',
  priceList: ['A full 10-page story · 10 pictures', 'Read aloud in 5 voices', 'Talk cards for after reading', 'Read again anytime from your bookshelf'],
  ctaTaste: 'Make one in 1 minute',
  ctaTasteSub: 'Make it yourself and read it tonight',
  waysQuick: ['On your own · 1 min', 'Make one in 1 minute', 'Pick a theme and a hero, read it tonight'],
  waysTogether: ['With your child · 15 min', 'Your child makes it', 'The story follows what your child picks', 'Your child makes it'],
};

export const QUEST_COPY_KO_LISTEN = {
  heroAdLine: '오늘 밤, 아이 마음을 물어보세요',
  heroTitle: ['잔소리 대신,', '아이 마음을 묻는 동화로'],
  heroTitleT2: ['잔소리 대신,', '아이 마음을 묻는 동화로'],
  heroBody: ['아이가 직접 고르며 만들고, 책은 질문으로 끝나요'],
  /** 챗 시연 칸 — 15분 «같이 만들기»의 실제 모습. */
  demoTitle: ['밀리가 묻고,', '아이가 그림으로 골라요'],
  demoNote: '위 스위치를 English 로 바꾸면 영어로 고르는 모습도 볼 수 있어요',
  /** «영어로도» 한 칸(2-A) — 같은 이야기를 영어로. */
  enTitle: ['영어로도', '만들 수 있어요'],
  enBody: ['같은 이야기를 영어 책으로도 만들어요.', '밀리의 말과 고르는 카드까지 영어로 바뀌어요.'],
  enSample: 'magic-s0B-en',
  enSampleCap: '영어 책 예시 · 표지를 누르면 넘겨 볼 수 있어요',
  samplesTitle: '완성된 책 예시',
};

export const QUEST_COPY_KO_ENGLISH = {
  /* [2026-10-13 편집장 2차 고르기] B 판(L9E) — 영어 전용 제품. 순서: 첫 화면 → 샘플 → 두 가지 방법 → 영어로 듣고 고르기 → 엄마 질문 카드 → 값.
     부모에게 하는 말은 한국어, 영어는 «책·밀리 안의 글»로만(책 종이색 칩). 정보는 줄인다(방법 칸 설명 줄 없음 · 질문 3개). */
  heroAdLine: 'Little Tale English · 엄마표 영어',
  heroTitle: ['아이가 주인공인 영어 동화로,', '집에서 영어랑 친해져요'],
  heroBody: ['다 읽으면 엄마가 물어볼 질문 카드까지'],
  /** 첫 화면 그림 = 영어 샘플 책(동굴·아기 토끼) 4쪽. */
  heroImg: '/assets/sample-books/adventure-s3B/p04.webp',
  /** 로고 옆 이름표. */
  brandTag: 'English',
  /* 🔴 [2026-10-15] 이 묶음은 `QUEST_COPY.ko` 위에 **덮어쓴다**. `cta` 만 덮고 `ctaUsed` 를
     빠뜨리면 **폰 하단 고정 버튼**(화면에서 유일하게 보이는 버튼)이 「영어」를 잃는다 —
     브라우저 실측으로 잡았다. 쌍으로 덮는다. */
  /* 🔴 [2026-10-15 편집장] 라벨에서 **「영어」·「동화」를 뺀다** — 「첫 권 무료로 만들기」.
     ⚠️ 바로 위(같은 날 앞선 판정)에 «「영어」는 남긴다 — 이 랜딩의 제안 자체다»라고 적어 뒀는데
        편집장이 **뒤집었다.** 되돌릴 일이 생기면 그 줄이 아니라 이 줄을 되돌린다.
     ⚠️ `ctaUsed`(돌아온 부모)는 **안 건드렸다** — 편집장이 지목한 것은 「첫 권 무료로…」 하나다.
        둘의 말투가 갈리는 것이 신경 쓰이면 판정 한마디로 같이 맞춘다. */
  cta: '우리 아이 영어 동화 만들기', // 🪦 ADR-0072 — ctaUsed 와 같다
  ctaUsed: '우리 아이 영어 동화 만들기',
  ctaQuickSub: '부모님이 만들어 오늘 밤 영어로 읽어요',
  samplesTitle: '완성된 영어 동화 예시',
  /** 두 가지 방법 — 설명 줄 없이 이름만(편집장 «정보가 많으면 헷갈린다»). */
  waysQuick: ['부모님 혼자 · 1분', '엄마가 만들어 읽어 주기', ''],
  waysTogether: ['아이와 함께 · 15분', '아이가 직접 골라 만들기', '', ''],
  /** 15분 «아이가 직접 골라 만들기»의 실제 모습 — 밀리가 영어로 묻고 아이가 그림 카드로 고른다. */
  pickTitle: ['영어로 듣고,', '고르는 대로 이야기가 이어져요'],
  pickAsk: 'A dark cave ahead. What should we do?',
  pickAskGloss: '깜깜한 동굴 앞이야. 어떻게 할까?',
  pickCards: ['Be brave and go in', 'Go together with the bunny'],
  pickNote: '그림을 눌러 고르면 돼요 · 영어를 몰라도 괜찮아요',
  /** [2026-10-13 편집장 «가르치고 싶은 마음 말고 주제(모험 등)를 고르게 · '마음'이란 말이 이상»] 만들기 ★1 — 이야기 먼저, 배울 점은 작게. */
  q1: ['어떤 ', '이야기', '로 만들까요?'],
  q1cap: '이야기마다 배우는 게 달라요',
  /** [2026-10-13 편집장 «이름 입력칸도 영어로»] 영어 책이라 이름도 로마자로 받는다. */
  nameLabel: '영어 이름은요?', namePh: '예: Harin', nameEnHint: '영어로 적어 주세요 (예: 하린 → Harin)',
  /* 엄마 질문 카드 — 부모가 가르치고 싶은 가치(위로). 실제 영어 책의 카드처럼 질문은 영어, 아래 작게 한국어 뜻. 아이 대답은 A와 같은 지어낸 시연 문안. */
  howTitle: ['다 읽으면', '엄마가 물어볼 질문까지'],
  howCardBody: '가르치고 싶은 마음을 대화 카드로 물어봐요',
  demoLabel: '대화 카드',
  demoCtx: '',
  demoQ1: ['Have you ever comforted', 'a crying friend?'],
  demoGloss: '너도 우는 친구를 위로해 준 적 있어?',
  demoA: ['응! 하린이가 넘어져서 울 때', '옆에서 괜찮냐고 물어봤어!'],
} as const;

/**
 * [2026-10-22 견본 3 회신 L1-B · P5-A] 한국어 기본 랜딩(L17) 전용 두 칸 — 영어 직판(`QUEST_COPY_EN_DIRECT`)은 옛 6주제·완성된 책 칸 그대로라 따로 둔다.
 *  - 6주제 칸 → «요즘 우리 아이가 이러는 순간이 있나요?» 넘기는 카드. 카드 한 장 = 순간(`THEME_MOMENT`) · 이야기 한 줄(`THEME_STORY_LINE`) · 테마 이름 칩.
 *  - 완성된 책 칸 → «한 권씩 쌓이는 우리 아이 책장».
 */
export const QUEST_COPY_KO_MOMENTS = {
  momentsEyebrow: '말로 열 번보다, 동화 한 번',
  /* [2026-10-26 채택판 S3-02·S3-03·S3-04·S3-06] 카드는 위에서 아래로 «이런 아이라면 → 그림 → 도움이 될 이야기 · 테마 · 마음». */
  momentsTitle: ['요즘 우리 아이에게', '이런 모습이 있나요?'],
  momentsSub: '우리 아이와 닮은 카드를 눌러 보세요. 그 이야기로 바로 시작해요.',
  momentLabel: '이런 아이라면',
  momentStoryLabel: '도움이 될 이야기',
  /** [견본 3 · 패널 P5-A] 완성된 책 칸 → «한 권씩 쌓이는 우리 아이 책장»(비교를 «지난번의 우리 아이»로). 표지는 그대로 눌러 넘겨 본다. */
  shelfTitle: ['한 권씩 쌓이는', '우리 아이 책장'],
  shelfSub: '아이가 만든 이야기가 차곡차곡 쌓여요. 표지를 눌러 펼쳐 보세요.',
  /** [채택판 S4-04] 책장에서 다른 언어 책은 진짜 제목 + 작은 표시(옛 «영어 책도 만들 수 있어요»는 제목 자리에 안내 문장이 들어가 책 이름처럼 읽혔다). */
  shelfOtherLangTag: '영어',
};
