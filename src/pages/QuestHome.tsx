import { isMetaPixelEnabled } from "@/lib/metaPixelFlag";
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FREE_PREVIEW_PAGES } from '@/lib/storyConstants';
import { Instagram } from 'lucide-react';
import { CharacterGlyph } from '@/components/CharacterGlyph';
import { BUSINESS_INFO } from '@/lib/businessInfo';
import { ChildPhotoSlot } from '@/components/ChildPhotoSlot';
import { Footer } from '@/components/Footer';
import { SampleBookDialog, type CoverOrigin } from '@/components/sample/SampleBookDialog';
import { useAuth } from '@/hooks/useAuth';
import { useCreditBalance } from '@/hooks/useCreditBalance';
import { creditBadgeCount } from '@/lib/creditBalance';
import { CreditBadge } from '@/components/SiteTopBar';
import { useStoryStart } from '@/hooks/useStoryStart';
import { unlockAudioOnGesture } from '@/lib/audioUnlock';
import { type Character, type CharacterType, worldMetaFromPreset } from '@/lib/bookTypes';
import { CHARACTER_TYPES } from '@/lib/characterCreation';
import { isChatPaywallCopyEnabled } from '@/lib/chatPaywallFlag';
import { DIGITAL_PRICE_LABEL } from '@/lib/checkoutProduct';
import { isChildPhotoEnabled } from '@/lib/childPhotoFlag';
import { saveChildPhoto } from '@/lib/childPhotoStore';
import { trackFunnel, captureFunnelSource, experimentArm } from '@/lib/funnelClient';
import { takeQuestHandoff } from '@/lib/questHandoff';
import { warmChildPhotoGpu } from '@/lib/childPhotoBase';
import { CHARACTER_LABEL_EN, LANDING_CHARACTER_VALUES, THEME_LABEL_EN } from '@/lib/landingStartCopy';
import { QUEST_BACKGROUNDS } from '@/lib/questBackgrounds';
import { QUEST_BACKGROUNDS_EN, QUEST_COPY, QUEST_COPY_EN_DIRECT, QUEST_COPY_KO_DIRECT, QUEST_COPY_KO_ENGLISH, QUEST_COPY_KO_LISTEN, QUEST_COPY_KO_MOMENTS, QUEST_LEARN, type QuestLang } from '@/lib/questCopy';
import { StoryCardDemo } from '@/components/StoryCardDemo';
import { ChatStageDemo } from '@/components/ChatStageDemo';
import { useFreeBookOffer } from "@/hooks/useFreeBookOffer";
import { landingCtaFace, landingPriceFace, type LandingPriceFace } from "@/lib/freeBook";
import { readLandingVariant, type LandingVariant } from '@/lib/landingVariant';
import { EnglishLanding } from '@/pages/EnglishLanding';
import { SAMPLE_BOOKS, type SampleBook } from '@/lib/sampleBooks';
import { STORY_THEMES } from '@/lib/storyThemes';
import { THEME_MOMENT, THEME_SHORT, THEME_STORY_LINE, THEME_STORY_SHORT, THEME_VALUE, type StoryThemeValue } from '@/lib/themeStoryLines';
import { cn } from '@/lib/utils';
import './questHome.css';

/**
 * [2026-10-10 편집장 «별 퀘스트»] 시험용 새 입구 `/quest` — 랜딩(`/`)은 그대로라 광고 시험(T4) 숫자에 섞이지 않는다.
 *
 * 토스를 따른 두 모양(편집장 «데스크탑이 폰 같아서 이상하다 · 이야기 논리가 비었다» 뒤 다시 짬):
 *  - **소개(랜딩)** = 위아래로 읽는 이야기 + 아래에 붙은 버튼 하나.
 *    첫 화면(큰 그림 · «아이 마음이 자라는 동화») → «몰라» 문제 → 이야기로 물으면 달라진다(책 · 질문 · 대답 · 속마음 풀이)
 *    → 질문 4개면 책이 온다 → 샘플 책 → 무료 범위 · 자주 묻는 질문 → 사업자 정보(푸터).
 *  - **만들기(퀘스트)** = 버튼을 누르면 전체 화면으로 열린다. 한 화면에 질문 하나, 누르면 바로 다음.
 *    ★1 마음(테마) → ★2 무대(그 테마의 배경 넷 = 배경 번호) → ★3 주인공(모습 · 사진 · 이름) → ★4 1분/15분 → 퀘스트 완료 → 기존 길.
 * 시작은 랜딩과 **같은 훅**(`useStoryStart`) — 1분은 `/quick`, 15분은 챗(로그인 게이트 포함). 그 뒤 화면은 지금 것 그대로다.
 * 데스크탑은 폰 틀 없이 넓은 페이지이고, 퀘스트는 가운데 넓은 칸(최대 600px)으로 열린다.
 */

type Screen = 0 | 1 | 2 | 3 | 4 | 5;
const NAME_MAX = 12;
const HERO_IMG = '/assets/sample-books/magic-s0B/p02.webp'; // [2026-10-11 편집장] 2쪽 밀리 그림
/** 히어로 그림의 주인공을 그린 «사진» — 지어낸 샘플 아이(`HeroTalkCard`의 `SAMPLE_KID_FACE`와 같은 파일). */
const SAMPLE_FACE = '/assets/sample-books/sample-kid-face.webp';
const STORY_IMG = '/assets/sample-books/magic-s0B/p03.webp';

/** [2026-10-13] 엄마표 영어 판 — 따옴표 “…” 안 영어를 책 글씨(EN 표시)로 갈라 보인다. 한국어는 그대로. */
function enMark(text: string) {
  return text.split(/(“[^”]*”)/).map((part, i) => (part.startsWith('“') ? <span key={i} className="qh-en">{part.slice(1, -1)}</span> : part));
}
function linesEn(arr: readonly string[]) {
  return arr.flatMap((t, i) => [i ? ' ' : null, <span key={t} className="qh-ln">{enMark(t)}</span>]);
}
const sceneImg = (theme: string, i: number) => `/assets/scenes/${theme}-s${i}-g0-a2.webp`;

/** [2026-10-16 편집장 판정 «A안»] 처음에 펼쳐 두는 질문 수. 나머지는 「더 보기」 뒤로. */
const FAQ_SHOWN = 3;

const FAQ_KO: { q: string; a: string }[] = [
  {
    q: '어디까지 무료이고, 언제 결제하나요?',
    a: isChatPaywallCopyEnabled()
      /* 🔴 [2026-10-14 · ADR-0068] 「마음에 들면 ${가격}에 끝까지 열려요」의 **전제가 뒤집혔다** —
         계정당 한 권은 값 없이 열린다. 미리보기 경계는 그대로 두고(챗 길은 여전히 대화 중간에
         벽이 선다) **무엇으로 여는가**만 고쳤다: 첫 권은 무료, 다음 책부터 값. */
      /* 🔴 [2026-10-15 편집장 판정 ⑷-A] **큰 약속이 먼저 온다.** 종전은 「앞부분 N장까지
         무료 → 한 권은 끝까지 무료」 순서라 범위 둘을 이어 말했고, 「N장만 무료」로 읽힐
         여지가 있었다(검수 지적). 사실관계는 그때도 맞았다 — 고친 것은 **읽히는 순서**다. */
      /* 🪦 [2026-10-26 · ADR-0072] 무료 한 권 은퇴 — 무료는 다시 «앞부분»뿐이다. 값을 먼저 말한다. */
      ? `한 권에 ${DIGITAL_PRICE_LABEL}이에요. 만드는 동안 앞부분 ${FREE_PREVIEW_PAGES}장까지는 무료로 볼 수 있어요(아이가 직접 만들기는 대화 앞부분까지). 구독이 아니라 한 권씩 사요. 읽어주기·책장 보관·대화 카드까지 다 쓸 수 있어요.`
      : `한 권에 ${DIGITAL_PRICE_LABEL}이에요. 만드는 동안 앞부분 ${FREE_PREVIEW_PAGES}장까지는 무료로 볼 수 있어요. 구독이 아니라 한 권씩 사요. 읽어주기·책장 보관·대화 카드까지 다 쓸 수 있어요.`,
  },
  /* [2026-10-26 채택판 S5-12·S5-14·S5-15] 질문은 부모 입말로, 답의 버튼 이름은 랜딩 버튼과 같게. */
  { q: '몇 살 아이에게 가장 잘 맞나요?', a: '아이가 직접 만들면 4~8세에게 가장 잘 맞아요. 부모님이 만들어 읽어 주면 더 어린 아이도 즐길 수 있어요. 영어를 고르면 대화부터 책까지 쉬운 영어로 나와요.' },
  { q: '완성되는 데 얼마나 걸리나요?', a: '1분 만에 만들어 보기는 앞부분이 1~2분이면 나와요(사진을 넣으면 조금 더 걸려요). 아이가 직접 만들기는 15분쯤 걸려요. 만들다 멈춰도 책장에서 이어 만들 수 있어요.' },
  {
    q: '아이의 개인정보는 안전한가요?',
    a: isChildPhotoEnabled()
      ? '아이 사진은 주인공을 그리는 데만 쓰고, 그림이 나오면 바로 지워요. 서버에 저장하지 않아요. 만든 책은 나만 보고, 링크를 보낸 사람만 볼 수 있어요. ' + (isMetaPixelEnabled() ? '아이 이름·사진·책 내용은 광고 회사에 보내지 않아요.' : '광고 추적 도구는 쓰지 않아요.') + ' 자세한 내용은 개인정보 처리방침에 있어요.'
      : '꼭 필요한 정보만 받고, ' + (isMetaPixelEnabled() ? '아이 이름·사진·책 내용은 광고 회사에 보내지 않아요.' : '광고 추적 도구는 쓰지 않아요.') + ' 자세한 내용은 개인정보 처리방침에 있어요.',
  },
  { q: '환불이 되나요?', a: '책이 완성되지 않는 등 회사 문제로 제대로 볼 수 없으면 전액 환불해 드려요. 결제하면 바로 열리는 디지털 상품이라 그 밖에는 환불이 어려워요. 무료 미리보기로 충분히 확인한 뒤 결제해 주세요.' },
  { q: '만든 동화책은 어디에서 볼 수 있나요?', a: '내 책장에서 언제든 다시 읽고, 목소리로 들을 수도 있어요.' },
];
/** [2026-10-13 벤치마크 «엄마 부담부터 덜어 준다»] 엄마표 영어 판(L8E)에서만 앞에 붙는 질문 — 답은 제품이 지금 하는 것만. */
const FAQ_KO_ENGLISH: { q: string; a: string }[] = [
  { q: '영어를 잘 못해도 되나요?', a: '네. 밀리와 책이 영어로 들려주고, 아이는 그림을 눌러 고르면 돼요. 부모님은 옆에서 같이 듣고, 다 읽은 뒤 대화 카드로 한두 마디 나누면 돼요.' },
  { q: '몇 살 아이에게 맞나요?', a: '아이가 직접 만들면 4~8세에게 가장 잘 맞아요. 부모님이 만들어 읽어 주면 더 어린 아이도 즐길 수 있어요. 영어 책은 쉬운 영어로 나와요.' },
];
const FAQ_EN: { q: string; a: string }[] = [
  /* 🔴 위 한국어 FAQ 와 같은 이유(ADR-0068). */
  /* 🔴 한국어와 **같은 순서**로 둔다(판정 ⑷-A) — 한쪽만 고치면 두 벌이 갈린다. */
  /* 🪦 ADR-0072 — 무료 한 권 은퇴(한국어 FAQ 와 같은 순서). */
  { q: 'What is free, and when do I pay?', a: `Each book is ${DIGITAL_PRICE_LABEL}. While you make it, the first ${FREE_PREVIEW_PAGES} pages are free to see. No subscription — you buy one book at a time. Read-aloud, saving to your library and the heart questions are all included.` },
  { q: 'What ages is it for?', a: 'Ages 4–8 when kids make it themselves. Younger kids enjoy it when a parent makes it and reads it aloud. In English, the chat and the book are in easy English.' },
  { q: 'How long does it take?', a: '“Get it now” takes about a minute; “Your child makes it” about 15 minutes. If you stop midway, it’s saved in your library.' },
  { q: 'Is my child’s information safe?', a: 'A photo is used only to draw the hero and is deleted once the picture is made. Your books are visible only to you and people you send the link to. We don’t use ad trackers.' },
  { q: 'Can I get a refund?', a: 'If a problem on our side keeps you from reading the book, we refund in full. Otherwise it’s a digital product that opens right away, so please check the free preview first.' },
  { q: 'Where can I find my books?', a: 'In My library — read them again anytime, or listen with a voice.' },
];

/** 줄 단위로 끊어 둔 문구 — 폰에서 어색한 곳(«1분 / 뒤»)에서 꺾이지 않게 한 줄씩 블록으로 놓는다. */
/* 조각 사이에 진짜 공백을 둔다 — 줄 나눔을 푼 곳(섹션 제목)에서 넘칠 때 **이 자리에서만** 접히게(조각 안은 nowrap). */
const lines = (v: string | readonly string[]) => (typeof v === 'string' ? v : v.flatMap((t, i) => [i ? ' ' : null, <span key={t} className="qh-ln">{t}</span>]));

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** 퀘스트 완료 폭죽 — 캔버스 한 장, 1.5초. */
function confetti(canvas: HTMLCanvasElement | null) {
  if (!canvas || reduceMotion()) return;
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = r.width * dpr;
  canvas.height = r.height * dpr;
  const x = canvas.getContext('2d');
  if (!x) return;
  x.scale(dpr, dpr);
  const cols = ['#f6c45f', '#ffd98a', '#a99cf0', '#86d1b4', '#ef8f74', '#ffffff'];
  const P = Array.from({ length: 80 }, () => ({
    x: r.width / 2, y: r.height * 0.38, vx: (Math.random() - 0.5) * 10, vy: -Math.random() * 10 - 3,
    s: Math.random() * 5 + 3, c: cols[(Math.random() * cols.length) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4,
  }));
  let f = 0;
  const tick = () => {
    x.clearRect(0, 0, r.width, r.height);
    for (const p of P) {
      p.vy += 0.28; p.x += p.vx; p.y += p.vy; p.a += p.va;
      x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore();
    }
    if (++f < 90) requestAnimationFrame(tick); else x.clearRect(0, 0, r.width, r.height);
  };
  requestAnimationFrame(tick);
}

/** [2026-10-21 편집장] 기기 언어 목록에 한국어가 없는 손님 — `/` 위에 «English version» 띠로 `/en`을 알린다(강제 이동 없음). */
function deviceLacksKorean(): boolean {
  try {
    const langs = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]).map((l) => (l || '').toLowerCase());
    return !langs.some((l) => l.startsWith('ko'));
  } catch {
    return false;
  }
}

export default function QuestHome({ initialLang = 'ko' }: { initialLang?: QuestLang } = {}) {
  const { startStory } = useStoryStart();
  const navigate = useNavigate();
  const { isLoggedIn, loading: authLoading } = useAuth();
  const credits = creditBadgeCount(useCreditBalance().balance);
  const showPhoto = isChildPhotoEnabled();
  /* [2026-10-12 편집장 «필리핀에서 들어가니 자동 번역 영어 + 한국어가 섞였다»]
     ① 처음 언어 = 주소가 정한다 — [2026-10-21 편집장] `/`는 항상 한국어, `/en`은 English.
        종전엔 전에 고른 언어(localStorage) → 폰 언어로 자동 전환했는데, 그러면 같은 `/`가 손님·검색 로봇마다 달라
        검색에 한 쪽도 제대로 안 잡힌다. 폰 언어는 이제 아래 «English version» 띠만 정한다.
     ② 랜딩에 있는 동안만 <html lang>을 고른 언어로 + translate="no" — 브라우저 자동 번역이 우리 English 위에 끼어들어 섞이지 않게.
        다른 화면(결제 등)은 아직 한국어만인 곳이 있어 번역을 막지 않는다(떠날 때 되돌림). */
  const [lang, setLang] = useState<QuestLang>(initialLang);
  /* 첫 그림(빌드 때 굽는 HTML 포함)에는 띠가 없다 — 마운트 뒤 기기 언어를 보고 켠다. */
  const [enHint, setEnHint] = useState(false);
  useEffect(() => { if (initialLang === 'ko') setEnHint(deviceLacksKorean()); }, [initialLang]);
  useEffect(() => {
    const html = document.documentElement;
    const prevLang = html.getAttribute('lang');
    html.setAttribute('lang', lang);
    html.setAttribute('translate', 'no');
    return () => { html.setAttribute('lang', prevLang ?? 'ko'); html.removeAttribute('translate'); };
  }, [lang]);
  /* [2026-10-13] `?lp=e` 광고로 온 손님 = «엄마표 영어» 판(L7E). 한국어 화면일 때만 문구를 덮는다. */
  const [variant] = useState<LandingVariant>(() => readLandingVariant());
  /* [2026-10-16 편집장 판정 «A안»] FAQ 7개가 한 화면에 늘어서 있었다 — 3개만 두고 나머지는 접는다. */
  const [faqAll, setFaqAll] = useState(false);

  const englishLp = variant === 'english' && lang === 'ko';
  /* [2026-10-21 결정 1-A] L11 한국어 «마음 듣기» 랜딩(`?lp=k`) — L7 골격에 챗 시연 + «영어로도» 한 칸을 더한다. */
  const koreanLp = variant === 'korean' && lang === 'ko';
  /* [2026-10-21 리드 마그넷 패널 D5-A · L13] 기본 랜딩(L7 화면) — 첫 화면 약속을 하나로(광고 첫 줄 «용기·배려·양보»를 뺀다)
     · «첫 권은 끝까지 무료»를 히어로 바로 밑으로 올린다. L11(`?lp=k`)은 자기 광고 첫 줄·제자리 값 칸을 그대로 둔다. */
  /* 🔴 [검수 차단 1] `!koreanLp` 였을 때 `?lp=e`(L10)까지 기본 가지를 타서 L10 광고 숫자가 섞였다 — 판(variant)으로만 가른다. */
  const baseLp = variant === 'base';

  const [stickyAway, setStickyAway] = useState(false);
  useEffect(() => {
    /* 아래 고정 띠를 **언제 치우나** — 작업요청 2순위 ④.
     *
     * 요청서 ④는 「한 줄로 얇게(부제 제거)」와 「시연 중 숨김」 둘을 줬다. 부제
     * (「끝까지 다 열려요 · 카드 등록 없이」)는 **2026-10-15 편집장이 확정한 문구**라
     * 지우면 그 판정을 되돌린다 — 그래서 **숨김** 쪽이다.
     *
     * 규칙: **화면에 진짜 「만들기」 버튼이 이미 있으면 치운다.** 띠가 있는 이유는
     * 「누를 것이 늘 손에 닿게」이고, 화면에 그 버튼이 있으면 띠는 같은 말의 중복이다.
     * 두 경우다 — ① 히어로 안 큰 버튼이 보일 때, ② 시연 칸을 읽고 있을 때(여기선
     * 고르는 카드가 주인공이라 띠가 덮으면 안 된다).
     *
     * 🔴 두 번 틀렸고 둘 다 **실측으로** 잡았다:
     *   1) `IntersectionObserver` 로 「시연이 보이면 치움」 → 섹션이 첫 화면(528px)부터
     *      걸쳐 있어 **맨 위에서도 띠가 사라졌다**. 그 자리에선 시연이 92px(453px 중)만
     *      보이는데 폰의 주 CTA 를 치우는 건 과하다. ⇒ **160px 넘게 보일 때**로 좁혔다.
     *   2) 그 다음엔 「띠가 시연을 **덮나**」로 쟀는데 — 시연이 띠 위로 지나가는 순간
     *      조건이 풀려 **띠가 도로 튀어나왔다**(실측: y=100~400 치움 → y=450 복귀,
     *      시연은 그때도 화면에 꽉 차 있다). 편집장이 전에 지적한 「버튼이 계속
     *      왔다갔다」와 같은 증상을 내가 새로 만든 꼴이었다.
     *      ⇒ 겹침을 묻지 않는다. **보이나**만 묻는다 — 스크롤에 따라 단조롭게
     *        치움 → 복귀 한 번씩만 일어나 깜빡일 수 없다.
     *
     * ⚠️ 치워도 «무엇을 누르나»가 사라지지 않는다 — 치우는 조건 자체가 「화면에 버튼이
     *    있다」이다. 시연을 지나 띠가 돌아올 때까지의 사이에는 시연 칸 바로 아래
     *    「오늘 밤은 어떻게 만들까요?」(버튼 두 장)가 있다.
     * ⚠️ 데스크탑엔 애초에 띠가 없다(`min-width:768` 에서 `display:none`) — 폰 전용이다.
     * ⚠️ 스크롤마다 재지만 `rAF` 로 한 프레임에 한 번만 돌고, 읽기만 한다(레이아웃 안 건드림).
     */
    const demo = document.querySelector('.qh-l10-demo, .qh-story');
    if (!demo) {
      /* 잴 것이 없으면 **치운 상태를 되돌린다**. 안 그러면 띠가 `opacity:0` ·
         `pointer-events:none` 로 굳어 폰에 누를 CTA 가 하나도 안 남는다.
         ⚠️ 지금은 닿지 않는 길이다 — `englishLp` 가 참인 동안 언어 토글이 아예
            안 그려지고(`{!englishLp && …}`), `variant` 는 setter 가 없어 안 변한다.
            즉 `englishLp` 는 참에서 거짓으로 못 간다(실측: 이 화면에 토글 없음).
            그래도 되돌린다 — 그 불변식은 **다른 파일 다른 줄**이 지키고 있어서,
            토글을 다시 보이게 하는 수정 하나면 조용히 되살아날 결함이다. */
      setStickyAway(false);
      return;
    }
    let raf = 0;
    const measure = () => {
      raf = 0;
      const vh = window.innerHeight;
      const 보이는높이 = (e: Element | null) => {
        if (!e) return 0;
        const r = e.getBoundingClientRect();
        return Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      };
      /* 히어로 버튼은 ①에서 되살린 그 버튼이다. 없으면(플래그 OFF·다른 랜딩) 0 이 되어
         시연 조건만 남는다 — 어느 쪽도 예외로 떨어지지 않는다. */
      const 히어로버튼 = document.querySelector('.qh-l10-hero .qh-ctas.qh-cta-one .qh-cta, .qh-hero2 .qh-pair-p');
      setStickyAway(보이는높이(히어로버튼) > 0 || 보이는높이(demo) >= 160);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [englishLp, koreanLp]);
  /* [2026-10-21 E1-A · L14] 기본 랜딩 한국어 = «아이가 직접 만드는, 내 아이만의 동화책» · 주 버튼 15분, 1분은 맛보기. */
  /* [2026-10-21 편집장 «영어도 바뀐 페이지 기준으로»] 직접 판(L16)은 `/en` 에서도 같은 칸·같은 순서 — 문구만 영어판(`QUEST_COPY_EN_DIRECT`). */
  const directLp = baseLp;
  const D = lang === 'en' ? QUEST_COPY_EN_DIRECT : QUEST_COPY_KO_DIRECT;
  /** [견본 3] 완성된 책 칸을 «우리 아이 책장»으로 그리는 판 — 한국어 기본 랜딩만(영어·L10·L11 은 그대로). */
  const shelfLp = directLp && lang === 'ko';
  const c = englishLp ? { ...QUEST_COPY.ko, ...QUEST_COPY_KO_ENGLISH } : koreanLp ? { ...QUEST_COPY.ko, ...QUEST_COPY_KO_LISTEN } : directLp ? { ...QUEST_COPY[lang], ...D } : QUEST_COPY[lang];

  /**
   * 🔴 [2026-10-15 · T5] **무료 한 권을 이미 쓴 부모인가** — 가격 절 한 곳만 쓴다.
   *
   * 「다음 모험 만들기」(`/#create`)로 돌아온 부모가 이 사람이다. 그에게 「한 권은 끝까지
   * 무료」를 다시 보이면 만들고 나서 결제 화면에서야 사실을 안다.
   *
   * ⚠️ **`already_granted` 명시일 때만 참이다.** `'loading'`·`'unavailable'`(비로그인·조회
   *    실패)은 거짓 — 랜딩 방문의 대부분은 비로그인이고, 모르는 상태를 「이미 썼다」로 접으면
   *    **처음 온 낯선 부모에게 값부터 보이게 된다**(ADR-0068 이 고치려던 바로 그것).
   * ⚠️ `has_paid_book`(처음부터 돈 내고 산 부모)은 **포함하지 않는다** — 그 사람에게는
   *    「무료 한 권을 받으셨어요」가 거짓이다. T3 의 분모와 같은 기준이다.
   */
  const { offer: freeOffer, mayHaveAccount } = useFreeBookOffer();
  /* 🔴 [2026-10-15 판정 ⑹-A] 판정을 **여기서 손으로 세지 않는다** — `landingPriceFace` 하나가
     센다. T5 가 이 자리에 식을 적었고, 그래서 영어 랜딩에 안 닿았다(검수 발견). */
  const priceFace = landingPriceFace(freeOffer, mayHaveAccount);
  /* 🔴 [2026-10-16] 큰 버튼은 `priceFace` 를 **직접 읽지 않는다** — 네 얼굴 중 `pending` 이
     조용히 중립으로 떨어져 라벨이 깜빡였다. 판정은 `landingCtaFace` 한 곳에서만 한다. */
  const ctaFace = landingCtaFace(priceFace);
  /* [2026-10-11] 첫 화면 제목 실험(`landing_headline`) — 계측 `variant`와 같은 함수로 군을 읽는다(화면과 집계가 어긋나지 않게). */
  const [headArm] = useState(() => experimentArm());
  const heroTitle = headArm === 't2' && !directLp ? c.heroTitleT2 : c.heroTitle;
  const [screen, setScreen] = useState<Screen>(0);
  const [theme, setTheme] = useState('');
  const [place, setPlace] = useState<number | null>(null);
  /* [2026-10-11 편집장 «★3에서 5명 중 3명이 나감 — 사진은 선택이라는 걸 크게, 사진 없이 다음을 눈에 띄게»]
     «어린이»를 미리 골라 둔다 — 이름 칸이 처음부터 보여 «이름만 쓰면 된다»가 한눈에 읽힌다(다른 모습은 눌러서 바꾼다). */
  const [who, setWho] = useState<CharacterType | ''>('child' as CharacterType);
  const [name, setName] = useState('');
  const [nameNonLatin, setNameNonLatin] = useState(false);
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [mode, setMode] = useState<'quick' | 'together' | ''>('');
  /** 소개에서 누른 방법(1분/15분) — 마지막 «방법» 단계에서 그 카드를 미리 테두리로 짚는다(건너뛰지는 않는다). */
  const [preMode, setPreMode] = useState<'quick' | 'together' | null>(null);
  /** [2026-10-26 리포트→랜딩 회신 A·B] 두 리포트에서 주제·방법을 정하고 온 손님 — 시트 맨 위 띠, 주인공 다음 «방법» 단계를 건너뛴다. 랜딩에서 직접 온 손님은 null. */
  const [fromReport, setFromReport] = useState<'creport' | 'ptest' | null>(null);
  const [sample, setSample] = useState<{ book: SampleBook | null; open: boolean; origin: CoverOrigin | null }>({ book: null, open: false, origin: null });
  const fxRef = useRef<HTMLCanvasElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const [ctaPulse, setCtaPulse] = useState(0);
  const startedRef = useRef(false);
  /* 시작은 1.5초 뒤(별 연출) — 그 사이 로그인 확인이 끝날 수 있으니 **최신** 시작 함수를 부른다(검수 지적). */
  const startRef = useRef(startStory);
  startRef.current = startStory;
  /* 화면을 떠나면 남은 타이머를 지운다 — 뒤로 가기 뒤에 엉뚱한 곳에서 책 만들기로 끌려가지 않게. */
  const timersRef = useRef<number[]>([]);
  useEffect(() => () => { timersRef.current.forEach((t) => window.clearTimeout(t)); }, []);
  const later = (fn: () => void, ms: number) => { timersRef.current.push(window.setTimeout(fn, ms)); };
  /* 가려진 쪽은 키보드로도 못 닿게(`inert`) — React 18 타입에 없어 DOM에 직접 건다(검수 지적). */
  const pageRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const go = useCallback((n: Screen) => setScreen(n), []);
  /* [2026-10-12] 주인공 단계(★2 화면)에 들어오면 사진 GPU를 미리 깨운다 — 사진을 넣을 때 «①·②가 너무 오래»(콜드 ~1분)를 없앤다. */
  useEffect(() => { if (screen === 3 && showPhoto) warmChildPhotoGpu(); }, [screen, showPhoto]);
  const questOpen = screen > 0;

  useEffect(() => {
    if (pageRef.current) (pageRef.current as HTMLDivElement & { inert: boolean }).inert = screen > 0;
    if (topRef.current) (topRef.current as HTMLDivElement & { inert: boolean }).inert = !(screen >= 1 && screen <= 4);
  }, [screen]);
  /* 퀘스트가 열려 있으면 뒤의 소개 페이지가 같이 스크롤되지 않게 잠근다. */
  useEffect(() => {
    if (!questOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [questOpen]);

  const themeName = (v: string) => (lang === 'en' ? THEME_LABEL_EN[v] : STORY_THEMES.find((t) => t.value === v)?.label) ?? v;
  const places = theme ? (lang === 'en' ? QUEST_BACKGROUNDS_EN : QUEST_BACKGROUNDS)[theme] ?? [] : [];
  /* [첫 단계 회신 B] 한국어 길 표시(trail)는 고른 테마 이름 — ★1 타일의 굵은 글씨와 같은 말. */
  const valueLabel = theme ? (lang === 'ko' && !englishLp ? themeName(theme) : QUEST_LEARN[lang][theme]?.replace('\n', ' ')) : '';
  const placeLabel = place !== null ? places[place] : '';
  const whoLabelOf = (v: string) => (lang === 'en' ? CHARACTER_LABEL_EN[v] : CHARACTER_TYPES.find((x) => x.value === v)?.label) ?? v;
  const whoLabel = who ? whoLabelOf(who) : '';
  /** 화면에 보이는 별 번호 — 무대 화면(2)을 건너뛰므로 1·3·4 화면이 별 1·2·3이다. 완료(5)는 3개 다 켜짐. */
  const STAR_TOTAL = 3;
  const starsDone = screen <= 1 ? 0 : screen === 3 ? 1 : screen === 4 ? 2 : screen >= 5 ? 3 : 0;
  const trail = [valueLabel, whoLabel && (name.trim() && screen > 3 ? `${whoLabel} · ${name.trim()}` : whoLabel)]
    .filter(Boolean)
    .slice(0, starsDone) as string[];

  /* [2026-10-11 본 랜딩 승격] 옛 `HomePage`의 계측을 그대로 옮긴다 — 광고 퍼널의 분모(landing_view)와 출처(`?src=`)가
     끊기면 T4 비교가 무너진다. 출처를 **먼저** 잡고, 10초 또는 첫 화면 아래로 내려가면 landing_engaged(세션 1회). */
  useEffect(() => {
    captureFunnelSource(window.location.search);
    trackFunnel('landing_view');
    let done = false;
    const fire = () => { if (done) return; done = true; trackFunnel('landing_engaged'); cleanup(); };
    const onScroll = () => { if (window.scrollY > window.innerHeight * 0.6) fire(); };
    const timer = window.setTimeout(fire, 10_000);
    const cleanup = () => { window.clearTimeout(timer); window.removeEventListener('scroll', onScroll); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return cleanup;
  }, []);
  /* [2026-10-12] 칸별로 «여기까지 내려왔다»(화면에 40% 이상 · 세션 1회) — 어디서 그만 읽는지. */
  useEffect(() => {
    const root = pageRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const k = (e.target as HTMLElement).dataset.seen;
        if (k) trackFunnel(`landing_seen_${k}` as 'landing_seen_samples');
        io.unobserve(e.target);
      }
    }, { threshold: 0.4 });
    root.querySelectorAll('[data-seen]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  /* 다른 화면 상단바 «동화책 만들기»는 `/#create`로 보낸다 — 여기서는 바로 ★1을 연다. */
  useEffect(() => {
    if (window.location.hash === '#create') { startedRef.current = false; setPreMode(null); setFromReport(null); go(1); }
  }, [go]);
  /* [2026-10-21 리드 마그넷 패널 D1-A] 테스트 결과(기질 리포트·양육 테스트)의 «1분 만에 동화 만들기»에서 왔다 —
     랜딩을 건너 ★1을 바로 열고, 받은 이름을 채우고, 마지막 «방법» 단계에서 1분 카드를 짚어 둔다(`questHandoff.ts`).
     랜딩 CTA 단계(`landing_cta_*`)는 쏘지 않는다 — 결과 화면이 이미 `creport_cta_clicked`/`ptest_cta_clicked` 를 쐈다. */
  useEffect(() => {
    const h = takeQuestHandoff(sessionStorage, Date.now());
    if (!h) return;
    /* [2026-10-22 계기판 B] 결과에서 누른 사람이 **실제로 랜딩에 도착했다** — 누름(cta)과 도착 사이의 손실을 본다. 세션 1회(퍼널 가드). */
    trackFunnel(h.from === 'ptest' ? 'ptest_landed' : 'creport_landed');
    if (h.name) setName(h.name);
    startedRef.current = false; setPreMode(h.mode ?? 'quick');
    if (h.theme) setFromReport(h.from === 'ptest' ? 'ptest' : 'creport');
    /* [E2-A · D7-A] 결과가 «지금 키워 주면 좋은 것»의 주제를 정해 왔으면 ★1(주제)을 건너 ★2(주인공 · 이름 채움)부터. 무대는 pickTheme 과 같은 무작위. */
    if (h.theme) {
      /* [검수 경고 3] ★1을 건너뛰어도 «만들기 시작»은 센다 — 안 쏘면 여정 계기판의 시작 수가 적게 잡힌다. */
      trackFunnel('creation_form_started');
      setTheme(h.theme);
      const n = ((lang === 'en' ? QUEST_BACKGROUNDS_EN : QUEST_BACKGROUNDS)[h.theme] ?? []).length;
      setPlace(n > 0 ? Math.floor(Math.random() * n) : null);
      go(3);
    } else go(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go]);

  const openQuest = (m: 'quick' | 'together' | null = null) => {
    trackFunnel('landing_cta_clicked');
    if (m) trackFunnel(m === 'quick' ? 'landing_cta_quick' : 'landing_cta_together');
    startedRef.current = false; setPreMode(m); setFromReport(null); go(1);
  };
  const pickTheme = (v: string) => {
    trackFunnel('creation_form_started');
    /* [검수 경고] 손님이 주제를 직접 고르면 더는 «리포트가 골라 준 동화»가 아니다 — 띠·방법 건너뛰기를 끈다(뒤로 가 다른 주제를 골랐을 때). */
    setFromReport(null);
    if (v !== theme) setPlace(null);
    setTheme(v);
    /* [2026-10-12 편집장 «장소 정하는 건 숨기고 3개만 고르게 — 장소는 랜덤»] 그 테마의 무대 넷 중 하나를 무작위로 정하고 ★2(주인공)로 바로 간다.
       ★2 무대 화면(screen 2)은 코드에 남겨 두고 건너뛰기만 한다 — 되살리려면 여기서 go(2)로. */
    const n = ((lang === 'en' ? QUEST_BACKGROUNDS_EN : QUEST_BACKGROUNDS)[v] ?? []).length;
    setPlace(n > 0 ? Math.floor(Math.random() * n) : null);
    window.setTimeout(() => go(3), 260);
  };
  /** [L15 · G3-A] 랜딩 «어떤 이야기로» 칸 — 그 주제를 고른 채 ★2(주인공)부터. 주 길은 15분(직접 만들기). */
  const openThemeQuest = (v: string) => {
    trackFunnel('landing_cta_clicked');
    startedRef.current = false; setPreMode('together'); setFromReport(null); go(1);
    pickTheme(v);
  };
  const pickPlace = (i: number) => { trackFunnel('quest_place_picked'); setPlace(i); window.setTimeout(() => go(3), 260); };
  /* [2026-10-11 편집장 피드백 «작은 폰에서 사진을 넣으면 이름 칸이 겹쳐 다음으로 안 넘어가는 것 같다»]
     이름 칸은 주인공을 고른 뒤 아래에 펼쳐진다 — 작은 폰에선 화면 밖이라 «다음»만 보였다.
     펼침(0.45s)이 끝나면 이름 칸을 화면 가운데로 끌어온다. */
  const revealName = () => {
    window.setTimeout(() => {
      const el = nameRef.current;
      if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: reduceMotion() ? 'auto' : 'smooth' });
      el.focus({ preventScroll: true });
    }, 360);
  };
  const pickWho = (v: CharacterType) => {
    setWho(v);
    revealName();
  };
  const nameOk = !!who && !!name.trim();

  const shake = () => {
    const el = !who ? shakeRef.current : nameRef.current;
    if (!el) return;
    el.classList.remove('qh-shake');
    void el.offsetWidth;
    el.classList.add('qh-shake');
    if (who) nameRef.current?.focus();
  };

  const buildCharacter = (): Character => {
    const presetType = (who || 'child') as CharacterType;
    const trimmed = name.trim();
    return {
      name: trimmed,
      authorName: trimmed || undefined,
      type: presetType,
      customTypeDescription: undefined,
      ...worldMetaFromPreset(presetType),
      signatureItem: '',
      accentColor: undefined,
    } as unknown as Character;
  };

  const pickMode = (m: 'quick' | 'together') => {
    if (startedRef.current) return;
    startedRef.current = true;
    if (preMode && preMode !== m) trackFunnel('quest_mode_switched');
    /* 들어온 버튼 × 고른 길 2×2(관리자 «손님 여정»). */
    if (preMode) trackFunnel(`quest_pick_${preMode === 'quick' ? 'q' : 't'}${m === 'quick' ? 'q' : 't'}` as 'quest_pick_qq');
    /* iOS는 소리를 탭 그 순간에만 열어 준다 — 랜딩 1분/15분 버튼과 같은 자리. */
    unlockAudioOnGesture();
    setMode(m);
    saveChildPhoto(showPhoto ? photo : undefined);
    const character = buildCharacter();
    later(() => go(5), 220);
    later(() => confetti(fxRef.current), 380);
    /* 별이 터지는 것을 보여 준 뒤 기존 길로 넘긴다(1분 = 대기 화면, 15분 = 챗). 고른 무대 = 배경 번호. 책 언어 = 고른 언어. */
    /* [2026-10-13 편집장 «B는 영어 전용 제품»] 영어 판에선 1분·15분 모두 영어 책(15분은 밀리 말·카드·게임까지 영어) — 부모 화면은 한국어 그대로. */
    const bookLang: QuestLang = englishLp ? 'en' : lang;
    later(() => startRef.current(theme, bookLang, character, m, place ?? undefined), reduceMotion() ? 300 : 1500);
  };

  /* [리포트→랜딩 회신 B] 리포트에서 «1분»(또는 15분)을 눌러 왔으면 «어떻게 만들까요?»를 다시 묻지 않고 그 길로 바로 시작한다 — 버튼의 약속(1분)을 지킨다.
     pickMode 가 같은 계측(quest_pick_*)·시작을 그대로 탄다. 랜딩에서 직접 온 손님은 지금처럼 ★3 «방법»으로. */
  const onStepCta = () => {
    if (screen !== 3) return;
    if (!nameOk) { shake(); return; }
    trackFunnel('quest_hero_done');
    if (fromReport && preMode) { pickMode(preMode); return; }
    go(4);
  };
  const back = () => { if (screen === 3) go(1); else if (screen >= 1 && screen <= 4) go((screen - 1) as Screen); };

  /* 이름을 처음 채운 순간 버튼이 살짝 튀어오른다. */
  const prevOk = useRef(false);
  useEffect(() => {
    if (nameOk && !prevOk.current) setCtaPulse((n) => n + 1);
    prevOk.current = nameOk;
  }, [nameOk]);

  const openSample = (b: SampleBook, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    trackFunnel('demo_opened');
    setSample({ book: b, open: true, origin: { x: r.left + r.width / 2, y: r.top + r.height / 2 } });
  };

  const scr = (n: Screen) => cn('qh-scr', screen === n && 'on', screen > n && 'left');
  const tab = (n: Screen) => (screen === n ? 0 : -1);
  const faq = lang === 'en' ? FAQ_EN : englishLp ? [...FAQ_KO_ENGLISH, FAQ_KO[0]] : FAQ_KO;
  const [q1a, q1b, q1c] = c.q1;
  const [q2a, q2b, q2c] = c.q2(theme ? themeName(theme) : '');
  const [q3a, q3b, q3c] = c.q3;
  const [q4a, q4b, q4c] = c.q4;
  const [doneA, doneB] = c.done(name.trim() || c.kid);

  /* [2026-10-13] «두 가지 방법» — A는 대화 카드 다음, B(엄마표 영어)는 샘플 바로 다음(편집장 2차 순서). */
  const waysSection = (
    <>
        {/* [2026-10-12 편집장 고르기 D1] «두 가지 방법» — 1분(부모님 혼자 · 짧게) + 15분(아이와 함께 · 밀리 질문과 실제 그림 카드). 게임 화면은 넣지 않는다. */}
        <section className={cn('qh-sec qh-sky qh-ways', englishLp ? 'qh-sky-2' : 'qh-sky-4')}>
          <div className="qh-wrap">
            <h2 className="qh-h2">{lines(c.waysTitle)}</h2>
            <button type="button" className="qh-way qh-way-quick" onClick={() => openQuest('quick')}>
              <span><small>{c.waysQuick[0]}</small><b>{c.waysQuick[1]}</b>{c.waysQuick[2] && <em>{c.waysQuick[2]}</em>}</span>
              <i aria-hidden>›</i>
            </button>
            <button type="button" className="qh-way qh-way-together" onClick={() => openQuest('together')}>
              {/* [2026-10-12 편집장 «15분 밑 «같이 만들기» 중복 별로 · 두 카드 다 오른쪽 화살표»] */}
              <span className="qh-way-head"><span><small>{c.waysTogether[0]}</small><b>{c.waysTogether[1]}</b>{c.waysTogether[2] && <em>{c.waysTogether[2]}</em>}</span><i aria-hidden>›</i></span>
              {!englishLp && <span className="qh-way-demo" aria-hidden>
                <span className="qh-way-q"><span>{c.waysAsk}</span></span>
                <span className="qh-way-cards">
                  <span className="on"><img src="/assets/sample-books/adventure-s3B/p01.webp" alt="" loading="lazy" />{c.waysPick[0]}</span>
                  <span><img src="/assets/sample-books/adventure-s3B/p02.webp" alt="" loading="lazy" />{c.waysPick[1]}</span>
                </span>
              </span>}
            </button>
          </div>
        </section>
    </>
  );

  return (
    <div className="qh" lang={lang}>
      {/* ───────── 소개 — 위아래로 읽는 이야기 ───────── */}
      <div className="qh-page" aria-hidden={questOpen} ref={pageRef}>
        {enHint && lang === 'ko' && (
          <p className="qh-enband" lang="en"><a href="/en">English version →</a></p>
        )}
        <header className="qh-head">
          <div className="qh-head-l">
            <span className="qh-logo">Little Tale</span>
            <a className="qh-ig" href={BUSINESS_INFO.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label={c.instaAria}>
              <Instagram className="h-5 w-5" strokeWidth={1.75} aria-hidden />
            </a>
          </div>
          <div className="qh-head-r">
            {/* [2026-10-13] B 판(영어 전용)은 언어 전환을 숨긴다 — 부모 화면은 한국어, 책은 영어로 정해져 있다. */}
            {!englishLp && (
            <div className="qh-lang" role="radiogroup" aria-label="언어 / Language">
              {(['ko', 'en'] as const).map((l) => (
                <button key={l} type="button" role="radio" lang={l} aria-checked={lang === l} className={cn(lang === l && 'on')} onClick={() => setLang(l)} aria-label={l === 'ko' ? '한국어' : 'English'}>
                  {/* 폰에서는 짧게(KOR/ENG) — 로그인 뒤 «내 책장»까지 들어가면 상단이 꽉 찬다(편집장 2026-10-11). */}
                  <span className="qh-l-full">{l === 'ko' ? '한국어' : 'English'}</span><span className="qh-l-short" aria-hidden>{l === 'ko' ? 'KOR' : 'ENG'}</span>
                </button>
              ))}
            </div>
            )}
            {!authLoading && (isLoggedIn
              ? (
                /* [2026-10-11 편집장] 이용권이 있으면 책장 버튼 안에 «🎟 N» — 0·모름이면 없다. 폰에선 «책장»으로 줄여 자리를 만든다. */
                <button type="button" className="qh-pill" onClick={() => navigate('/my-library')} aria-label={credits !== null ? `${c.library} · ${c.creditsAria(credits)}` : undefined}>
                  <span className="qh-l-full">{c.library}</span><span className="qh-l-short" aria-hidden>{c.libraryShort}</span>
                  {credits !== null && <CreditBadge count={credits} className="ml-1.5" />}
                </button>
              )
              : <button type="button" className="qh-pill" onClick={() => navigate(`/login?returnTo=${encodeURIComponent('/my-library')}`)}>{c.login}</button>)}
          </div>
        </header>

        {englishLp ? (
          /* [2026-10-13 편집장 «엄마표 영어로 밀어붙이자»] 새 메인 랜딩 L10 — 칸마다 부모 페인포인트 하나(`EnglishLanding`). 옛 가치 랜딩은 `?lp=a`. */
          <EnglishLanding openQuest={openQuest} openSample={openSample} priceFace={priceFace}
            samples={['adventure-s3B', 'magic-s0B-en', 'magic-s3B-en'].map((id) => SAMPLE_BOOKS.find((b) => b.id === id)).filter((b): b is SampleBook => !!b)}
/>
        ) : (
        <>
        {directLp ? (
          /* [2026-10-21 편집장 견본 2 회신 K2-A · L16] 직접 판 히어로 — 글을 그림 위에 얹지 않고 위→아래로 쌓는다(듀오링고·Bedtimestory 순서).
             실사 얼굴 원은 그림 왼쪽 위 제자리 · «사진 한 장으로 동화 주인공도 돼요»는 그림 밑 한 줄. 버튼 짝 = 같은 모양, 채움 ↔ 테두리.
             데스크탑은 왼쪽 글·버튼 / 오른쪽 그림. 간격 8의 배수. */
          <section className="qh-hero2">
            <div className="qh-hero2-txt">
              <h1 className="qh-hero2-h1">{heroTitle[0]}<br />{heroTitle[1]}</h1>
              <p className="qh-hero2-sub">{lines(c.heroBody)}</p>
            </div>
            <figure className="qh-hero2-pic">
              <div className="qh-hero2-frame">
                <img src={HERO_IMG} alt="" />
                <div className="qh-hero2-face"><img src={SAMPLE_FACE} alt={c.faceAlt} /></div>
              </div>
              <figcaption>{D.heroPhotoLine}</figcaption>
            </figure>
            <div className="qh-hero2-act">
              <div className="qh-pair">
                <button type="button" className="qh-pair-p" onClick={() => openQuest('together')}>{D.ctaTogether}<span>{D.ctaTogetherTime}</span></button>
                <button type="button" className="qh-pair-s" onClick={() => openQuest('quick')}>{D.ctaTaste}</button>
              </div>
              <p className="qh-hero2-free">{ctaFace === 'free' ? D.freeLine : D.freeLineUsed}</p>
            </div>
          </section>
        ) : (
        <section className="qh-hero">
          <div className="qh-hero-img">
            <img src={englishLp ? QUEST_COPY_KO_ENGLISH.heroImg : HERO_IMG} alt="" />
            {/* 이 그림이 «사진 한 장»에서 나왔다는 것을 보여 준다 — 지어낸 샘플 아이(실제 사진 아님). */}
            <div className="qh-face">
              <img src={SAMPLE_FACE} alt={c.faceAlt} />
            </div>
            {/* [2026-10-12 편집장 «선·배지가 안 예쁘다 — '사진 한 장으로 동화 주인공이 돼요'로 이어지게»] 사진 옆 글 두 줄(이름표·선 없음). */}
            <p className="qh-face-note"><span>{c.faceCap}</span><b>{c.heroCap}</b></p>
          </div>
          <div className="qh-hero-txt">
            {/* [2026-10-12 편집장 «광고 문구를 첫 화면 첫 줄에 그대로»] 메타 광고 T6 맨 위 한 줄과 같은 말 — 광고에서 본 말이 바로 이어진다. */}
            {!baseLp && <p className="qh-ad-line">{c.heroAdLine}</p>}
            <h1 className="qh-h1"><span className="qh-h1-l">{heroTitle[0]}</span><br /><b className="qh-h1-l">{heroTitle[1]}</b></h1>
            {c.heroBody.length > 0 && <p className="qh-body">{lines(c.heroBody)}</p>}
            {/* 6가지 가치 줄은 뺐다 — 위 광고 한 줄(용기·배려·양보)과 같은 말을 두 번 하게 돼서(2026-10-12). */}
            <div className="qh-ctas qh-cta-inline qh-cta-pair">
              <button type="button" className="qh-cta" onClick={() => openQuest('quick')}>{ctaFace === 'free' ? c.cta : c.ctaUsed}<small>{c.ctaQuickSub}</small></button>
              <button type="button" className="qh-cta2" onClick={() => openQuest('together')}>{c.ctaTogether}<small>{c.ctaTogetherSub}</small></button>
            </div>
            {/* [2026-10-12 편집장] 데스크탑: «미리보기 무료 · 카드 등록 없이 시작»은 버튼 밑 한 줄(폰은 아래 고정 버튼 안). */}
            <p className="qh-mini qh-mini-inline">{ctaFace === 'free' ? c.ctaSub : c.ctaSubUsed}</p>
          </div>
        </section>
        )}

        {directLp && (
          /* [2026-10-21 견본 2 회신 K1-A · L16] 두 번째 칸 = 카드 한 장(`StoryCardDemo`) — 아이가 태블릿을 누르는 그림 + 그 화면(질문 한 줄 + 카드 둘).
             옛 시연(`ChatStageDemo`)은 무대·말풍선·안내 줄이 겹쳐 지저분했다. 🔴 `data-seen` 없음(허용목록 밖 단계 = 400). */
          <section className="qh-sec qh-story-sec">
            <div className="qh-wrap qh-story-grid">
              <div className="qh-story-txt">
                <h2 className="qh-story-h2">{D.storyTitle[0]}<br />{D.storyTitle[1]}</h2>
                <p className="qh-story-lead">{D.storyLead}</p>
                <button type="button" className="qh-pair-p qh-story-cta-d" onClick={() => openQuest('together')}>{D.ctaTogether}<span>{D.ctaTogetherTime}</span></button>
              </div>
              <StoryCardDemo lang={lang} />
              <button type="button" className="qh-pair-p qh-story-cta-m" onClick={() => openQuest('together')}>{D.ctaTogether}<span>{D.ctaTogetherTime}</span></button>
            </div>
          </section>
        )}

        {directLp && lang === 'ko' && (
          /* [2026-10-22 견본 3 회신 L1-B] 6주제 칸 → «요즘 우리 아이가 이러는 순간이 있나요?» 넘기는 카드(폰) · 3열(데스크탑).
             카드 한 장 = 순간 · 이야기 한 줄 · 테마 이름 칩. 누르면 그 주제를 고른 채 ★2(주인공)부터 — 옛 6주제 칸과 같은 동작. */
          <section className="qh-sec qh-sky qh-sky-1 qh-moments-sec">
            <div className="qh-wrap">
              <p className="qh-moments-eb">{QUEST_COPY_KO_MOMENTS.momentsEyebrow}</p>
              <h2 className="qh-h2">{lines(QUEST_COPY_KO_MOMENTS.momentsTitle)}</h2>
              <p className="qh-body">{QUEST_COPY_KO_MOMENTS.momentsSub}</p>
              <div className="qh-moments">
                {STORY_THEMES.map((t) => {
                  const v = t.value as StoryThemeValue;
                  return (
                    <button key={t.value} type="button" className="qh-moment" onClick={() => openThemeQuest(t.value)}>
                      {/* [채택판] 위에서 아래로: 이런 아이라면(누구에게) → 그림 → 도움이 될 이야기 · 테마 · 키우는 마음. */}
                      <span className="qh-moment-who">
                        <small>{QUEST_COPY_KO_MOMENTS.momentLabel}</small>
                        <b>{THEME_MOMENT[v]}</b>
                      </span>
                      <img src={t.image} alt="" loading="lazy" decoding="async" />
                      <span className="qh-moment-in">
                        <small>{QUEST_COPY_KO_MOMENTS.momentStoryLabel}</small>
                        <em>{THEME_STORY_LINE[v]}</em>
                        <i className="qh-moment-chip">{THEME_SHORT[v]} · {THEME_VALUE[v]}</i>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {directLp && lang !== 'ko' && (
          /* [G3-A · L15] 무엇을 배우나 — 퀘스트 ★1 과 같은 6주제 그림·말. 누르면 그 주제를 고른 채 ★2(주인공)부터. 영어 랜딩은 이 칸 그대로. */
          <section className="qh-sec qh-sky qh-sky-1 qh-themes-sec">
            <div className="qh-wrap">
              <h2 className="qh-h2">{lines(D.themesTitle)}</h2>
              <p className="qh-body">{D.themesSub}</p>
              <div className="qh-themes">
                {STORY_THEMES.map((t) => (
                  <button key={t.value} type="button" className="qh-theme" onClick={() => openThemeQuest(t.value)}>
                    <img src={t.image} alt="" loading="lazy" decoding="async" />
                    <span><small>{c.story(themeName(t.value))}</small><b>{(QUEST_LEARN[lang][t.value] ?? themeName(t.value)).replace('\n', ' ')}</b></span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {baseLp && !directLp && (
          /* [패널 D5-A] 가장 센 오퍼를 히어로 바로 밑으로 — 옛 자리는 페이지 맨 아래(값 칸)였다. 얼굴 규칙(pending 이면 감춤)은 그대로. */
          <section className="qh-sec qh-offer">
            <div className="qh-wrap">
              <div className={priceFace === 'pending' ? 'invisible' : undefined} aria-busy={priceFace === 'pending'}>
                <h2 className="qh-h2">{lines(priceFace === 'paid' ? c.priceTitlePaid : priceFace === 'used' ? c.priceTitleUsed : c.priceTitle)}</h2>
                <p className="qh-body">{(priceFace === 'paid' ? c.priceBodyPaid : priceFace === 'used' ? c.priceBodyUsed : c.priceBody)(DIGITAL_PRICE_LABEL)}</p>
              </div>
            </div>
          </section>
        )}

        {koreanLp && (
          /* [2026-10-21 결정 1-A] L11 — 히어로 바로 뒤에 살아 있는 챗 시연(한국어 기본 · 언어 스위치 켜 둠, 2-A).
             L10 과 같은 자리·같은 상자(`qh-l10-demosec`/`qh-l10-demo`)라 테스트가 같은 자[尺]로 센다.
             🔴 `data-seen` 을 달지 않는다 — 관찰자가 `landing_seen_<값>` 을 쏘는데 서버 허용목록에 없는 단계는 400 으로 버려진다
                (검수 1차 심각 · `EnglishLanding` 시연 칸과 같은 처리). 시연 노출은 `landing_seen_samples`(바로 다음 칸)로 근사한다.
             `autoSwitch={false}` — 기본 시연은 한 바퀴 뒤 ko→en 자동 교대인데, 한국어 부모가 보는 도중 영어로 바뀌면
             «한국어 기본» 약속이 깨진다. 스위치는 손으로만. */
          <section className="qh-sec qh-l10s qh-l10-demosec">
            <div className="qh-wrap">
              <h2 className="qh-h2">{lines(QUEST_COPY_KO_LISTEN.demoTitle)}</h2>
              <div className="qh-l10-demo"><ChatStageDemo autoSwitch={false} /></div>
              <p className="qh-mini">{QUEST_COPY_KO_LISTEN.demoNote}</p>
            </div>
          </section>
        )}

        <section className="qh-sec qh-sky qh-sky-1" data-seen="samples">
          <div className="qh-wrap">
            {/* [견본 3 · P5-A] 한국어 기본 랜딩은 «한 권씩 쌓이는 우리 아이 책장» — 같은 표지·같은 동작, 틀만 책장(나무 판 없음 — 편집장 회신). */}
            {shelfLp ? (
              <>
                <h2 className="qh-h2">{lines(QUEST_COPY_KO_MOMENTS.shelfTitle)}</h2>
                <p className="qh-body">{QUEST_COPY_KO_MOMENTS.shelfSub}</p>
              </>
            ) : (
              <>
                <h2 className="qh-h2">{c.samplesTitle}</h2>
                <p className="qh-body">{c.samplesSub}</p>
              </>
            )}
            <div className={cn('qh-books', shelfLp && 'qh-shelf')}>
              {/* [2026-10-12 편집장] «성 꼭대기의 아기 별»(magic-s3B)은 맨 오른쪽 끝으로. */}
              {(englishLp ? [...SAMPLE_BOOKS.slice(0, 3)].sort((x, y) => Number(y.language === 'en') - Number(x.language === 'en')) : koreanLp ? [...SAMPLE_BOOKS.filter((b) => b.language === 'ko' && b.id !== 'magic-s3B'), ...SAMPLE_BOOKS.filter((b) => b.language === 'ko' && b.id === 'magic-s3B')] : [...SAMPLE_BOOKS.slice(0, 3).filter((b) => b.id !== 'magic-s3B'), ...SAMPLE_BOOKS.slice(0, 3).filter((b) => b.id === 'magic-s3B')]).map((b) => (
                <button key={b.id} type="button" onClick={(e) => openSample(b, e.currentTarget)} aria-label={c.sampleOpen(b.title)}>
                  <img src={b.coverThumbUrl} alt="" />
                  {/* 다른 언어 샘플은 제목 대신 «영어로도 만들 수 있어요» — 한국어 화면에 영어 제목이 튀지 않게. */}
                  <span>{b.language === lang || (englishLp && b.language === 'en') ? b.title : shelfLp ? <>{b.title} <i className="qh-lang-tag">{QUEST_COPY_KO_MOMENTS.shelfOtherLangTag}</i></> : c.otherLangSample}</span>
                </button>
              ))}
            </div>
            {/* 샘플 밑 두 버튼은 뺐다 — ⑤ «두 가지 방법»과 같은 선택을 또 묻게 돼서(2026-10-12). */}
          </div>
        </section>


        {englishLp && waysSection}

        {englishLp ? (
          /* [2026-10-13 편집장 «인터랙티브가 가치»] B 판(L9E) — 15분 같이 만들기의 실제 모습: 밀리가 영어로 묻고 아이가 그림 카드로 고른다. */
          <section className="qh-sec qh-sky qh-sky-3 qh-prob qh-pick-en" data-seen="problem">
            <div className="qh-wrap">
              <h2 className="qh-h2">{lines(QUEST_COPY_KO_ENGLISH.pickTitle)}</h2>
              <div className="qh-enask"><span className="qh-entag">밀리</span><p lang="en">{QUEST_COPY_KO_ENGLISH.pickAsk}</p><small>{QUEST_COPY_KO_ENGLISH.pickAskGloss}</small></div>
              <div className="qh-way-cards qh-encards">
                <span className="on"><img src="/assets/sample-books/adventure-s3B/p01.webp" alt="" loading="lazy" /><em lang="en">{QUEST_COPY_KO_ENGLISH.pickCards[0]}</em></span>
                <span><img src="/assets/sample-books/adventure-s3B/p02.webp" alt="" loading="lazy" /><em lang="en">{QUEST_COPY_KO_ENGLISH.pickCards[1]}</em></span>
              </div>
              <p className="qh-body">{QUEST_COPY_KO_ENGLISH.pickNote}</p>
            </div>
          </section>
        ) : directLp ? null : (
        <section className="qh-sec qh-sky qh-sky-2 qh-prob" data-seen="problem">
          <div className="qh-wrap">
            <h2 className="qh-h2">{lines(c.probTitle)}</h2>
            <div className="qh-chat">
              <div className="qh-bub me">{c.probAsk}</div>
              <div className="qh-bub kid">{c.probAnswer}</div>
            </div>
            <p className="qh-body">{lines(c.probBody)}</p>
          </div>
        </section>
        )}

        {/* [G2-A · L15] 직접 판은 대화 카드(속마음) 칸을 뺀다 — 값 칸 체크리스트 한 줄로 남긴다. */}
        {!directLp && <section className={cn('qh-sec qh-sky', englishLp ? 'qh-sky-4' : 'qh-sky-3')} data-seen="how">
          <div className="qh-wrap qh-how">
            <h2 className="qh-h2">{lines(c.howTitle)}</h2>
            {/* [2026-10-12 편집장 «대화 카드가 뭔지는 이 칸에 남겨야»] 1·2·3을 빼면서 3번 설명을 한 줄로. */}
            <p className="qh-body qh-how-lead">{c.howCardBody}</p>
            <div className="qh-how-grid">
              <div className="qh-how-demo">
                {/* [2026-10-11 편집장] «대화 카드» 이름만 그림 위(오른쪽 3단계 «대화 카드»와 같은 금빛·글꼴),
                    카드 문장(책 장면 작게 → 질문)은 그림 안 위쪽. 얼굴이 카드에 안 가리게 그림만 아래로 내린다(흐림 없음). */}
                <div className="qh-how-pic"><img src={STORY_IMG} alt="" />
                <div className="qh-card-q">
                  <div className="qh-bub me">
                    {/* [2026-10-12 편집장 «대화 카드가 동떨어져 뭔지 모르겠다 — 질문 안에, 꼬마 요정 줄과 같은 줄에»] */}
                    {/* [2026-10-12 편집장 «이 칸이 너무 지저분하다»] 책 장면 세 줄은 빼고 «대화 카드» 이름표 + 질문 한 줄만. */}<b className="qh-card-label">{c.demoLabel}</b>{c.demoCtx && <span className="qh-card-ctx">{c.demoCtx}</span>}<span className={cn('qh-card-qtext', englishLp && 'qh-card-qtext-en')} lang={englishLp ? 'en' : undefined}>{englishLp ? linesEn(c.demoQ1) : lines(c.demoQ1)}</span>{englishLp && <span className="qh-card-gloss">{QUEST_COPY_KO_ENGLISH.demoGloss}</span>}
                  </div>
                </div>
                </div>
                {/* [2026-10-12 편집장 «아이(하린) 대답은 그림 아래로»] */}
                <div className="qh-card-a qh-card-a-below">
                  <div className="qh-bub kid">{englishLp ? linesEn(c.demoA) : lines(c.demoA)}</div>
                  <img src={SAMPLE_FACE} alt="" />
                </div>
              </div>
              {/* [2026-10-12 편집장] 1·2·3(만드는 방법)은 «두 가지 방법» 칸과 겹쳐 뺐다 — 이 칸은 대화 카드만. */}
            </div>
          </div>
        </section>}

        {koreanLp && (() => {
          /* [2026-10-21 결정 2-A] «영어로도» 한 칸 — 영어 샘플 한 권만. 영어를 찾아온 엄마는 ?lp=e(L10)가 따로 맡는다. */
          const enBook = SAMPLE_BOOKS.find((b) => b.id === QUEST_COPY_KO_LISTEN.enSample);
          return (
            <section className="qh-sec qh-sky qh-sky-2 qh-l11-en">
              <div className="qh-wrap">
                <h2 className="qh-h2">{lines(QUEST_COPY_KO_LISTEN.enTitle)}</h2>
                <p className="qh-body">{lines(QUEST_COPY_KO_LISTEN.enBody)}</p>
                {enBook && (
                  <div className="qh-books qh-books-one">
                    <button type="button" onClick={(e) => openSample(enBook, e.currentTarget)} aria-label={c.sampleOpen(enBook.title)}>
                      <img src={enBook.coverThumbUrl} alt="" loading="lazy" />
                      <span lang="en">{enBook.title}</span>
                    </button>
                  </div>
                )}
                <p className="qh-mini">{QUEST_COPY_KO_LISTEN.enSampleCap}</p>
              </div>
            </section>
          );
        })()}

        {/* [G1-A · L15] 직접 판은 «두 가지 방법»(정지 동굴 데모)을 시연으로 바꿨다. */}
        {!englishLp && !directLp && waysSection}

        <section className="qh-sec qh-sky qh-sky-5" data-seen="price">
          <div className="qh-wrap">
            {/* 🔴 [2026-10-15 · T5] **무료를 이미 쓴 부모에게는 다른 말을 한다.**
                책을 다 읽고 「다음 모험 만들기」로 돌아온 사람이 바로 이 사람인데, 그에게
                「한 권은 끝까지 무료」를 다시 보이면 **만들고 나서 결제 화면에서야** 사실을 안다.
                ⚠️ 서버가 **명시로 「이미 썼다」**(`already_granted`) 라고 할 때만 바꾼다 —
                   `'loading'`·`'unavailable'`(비로그인·조회 실패)은 **오늘과 같다**. 랜딩
                   방문의 대부분은 비로그인이라, 모르는 상태를 「이미 썼다」로 접으면 처음 온
                   낯선 부모에게 값부터 보이게 된다(이 결정이 고치려던 바로 그것). */}
            {/* 🔴 [2026-10-15 편집장] **`pending` 이면 약속을 띄우지 않는다.** 계정이 있는데
                자격을 아직 모르는 구간이다 — 여기서 「한 권은 끝까지 무료」를 보이면 이미 썼거나
                돈을 낸 부모가 **잠깐 거짓을 읽고** 글자가 바뀐다(첫 페인트 깜박임).
                ⚠️ 지우지 않고 **감춘다**(`invisible`) — 지우면 글이 들어오며 아래가 밀린다.
                   비로그인에는 이 구간이 없다(훅이 곧장 `unavailable`). */}
            {(!baseLp || directLp) && (
              <div className={priceFace === 'pending' ? 'invisible' : undefined} aria-busy={priceFace === 'pending'}>
                <h2 className="qh-h2">{lines(priceFace === 'paid' ? c.priceTitlePaid : priceFace === 'used' ? c.priceTitleUsed : c.priceTitle)}</h2>
                <p className="qh-body">{(priceFace === 'paid' ? c.priceBodyPaid : priceFace === 'used' ? c.priceBodyUsed : c.priceBody)(DIGITAL_PRICE_LABEL)}</p>
                {/* [G2-A · L15] 받는 것 체크리스트(L10 에서 가져옴). */}
                {directLp && (
                  <ul className="qh-checks">
                    {D.priceList.map((t) => <li key={t}>{t}</li>)}
                  </ul>
                )}
              </div>
            )}
            {/* [2026-10-12 편집장] 데스크탑: 값을 보고 마음먹는 자리에 주황 버튼 하나(폰은 아래 고정 버튼과 같음). */}
            <div className="qh-ctas qh-cta-inline qh-cta-center qh-cta-one">
              {directLp
                ? <button type="button" className="qh-cta" onClick={() => openQuest('together')}>{D.ctaTogether} · {D.ctaTogetherTime}</button>
                : <button type="button" className="qh-cta" onClick={() => openQuest('quick')}>{ctaFace === 'free' ? c.cta : c.ctaUsed}<small>{ctaFace === 'free' ? c.ctaSub : c.ctaSubUsed}</small></button>}
            </div>
            <h3 className="qh-h3">{c.faqTitle}</h3>
            <div className="qh-faq">
              {(faqAll ? faq : faq.slice(0, FAQ_SHOWN)).map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
              {!faqAll && faq.length > FAQ_SHOWN && (
                <button type="button" className="qh-faq-more" onClick={() => setFaqAll(true)}>
                  {c.faqMore(faq.length - FAQ_SHOWN)} ›
                </button>
              )}
            </div>
          </div>
        </section>

        </>
        )}

        <section className="qh-sec qh-sky qh-sky-6 qh-insta">
          <div className="qh-wrap">
            <a className="qh-insta-card" href={BUSINESS_INFO.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label={c.instaAria}>
              <img src="/assets/brand/insta-profile.webp" alt="" width={48} height={48} loading="lazy" className="h-12 w-12 shrink-0 rounded-full object-cover" />
              <span><b>{BUSINESS_INFO.instagramHandle}</b>{c.insta}</span>
              <Instagram className="h-6 w-6 shrink-0" strokeWidth={1.75} aria-hidden />
            </a>
          </div>
        </section>

        <div className="qh-footer"><Footer /></div>
        <div className="qh-stickypad" aria-hidden />

        {/* 폰: 아래에 늘 붙어 있는 시작 버튼 */}
        <div className={cn('qh-sticky', stickyAway && 'qh-sticky-away')}>
          {/* [2026-10-12 편집장 «첫 화면 글이 많다 — 복잡하지 않게»] 안심 한 줄은 큰 버튼 바로 아래(누르기 직전 자리). 15분 설명은 ★3 카드에 있어 폰에선 뺀다. */}
          {directLp ? (
            <>
              <button type="button" className="qh-cta" onClick={() => openQuest('together')}>{D.ctaTogether} · {D.ctaTogetherTime}</button>
              <button type="button" className="qh-cta2 qh-cta2-sm" onClick={() => openQuest('quick')}>{D.ctaTaste} ›</button>
            </>
          ) : (
            <>
              <button type="button" className="qh-cta" onClick={() => openQuest(englishLp ? null : 'quick')}>{ctaFace === 'free' ? c.cta : c.ctaUsed}<small>{ctaFace === 'free' ? c.ctaSub : c.ctaSubUsed}</small></button>
              <button type="button" className="qh-cta2 qh-cta2-sm" onClick={() => openQuest('together')}>{c.ctaTogether} ›</button>
            </>
          )}
        </div>
      </div>

      {/* ───────── 만들기 — 전체 화면 퀘스트 ───────── */}
      <div className={cn('qh-quest', questOpen && 'open')} role="dialog" aria-modal="true" /* 대화상자 **이름**은 약속이 아니다 — 얼굴과 무관하게 중립 라벨로 고정한다. */
            aria-hidden={!questOpen} aria-label={c.ctaUsed}>
        <div className="qh-col">
          <div className={cn('qh-top', !(screen >= 1 && screen <= 4) && 'hide')} ref={topRef}>
            <button type="button" className="qh-back" onClick={() => (screen === 1 ? go(0) : back())} aria-label={c.back}>‹</button>
            {[1, 2, 3].map((i) => <span key={i} className={cn('qh-star', starsDone >= i && 'on')} aria-hidden>★</span>)}
            <span className="sr-only">{c.stars(starsDone, STAR_TOTAL)}</span>
          </div>
          {screen >= 2 && screen <= 4 && (
            <div className="qh-trail" aria-hidden>{trail.map((t) => <span key={t}>{t}</span>)}</div>

          )}

          {/* ★1 마음 */}
          <section className={scr(1)} aria-hidden={screen !== 1}>
            <h2 className="qh-q">{q1a}<b>{q1b}</b>{q1c}</h2>
            <p className="qh-cap">{c.q1cap}</p>
            <div className="qh-vals" role="group">
              {STORY_THEMES.map((t) => (
                <button key={t.value} type="button" className={cn('qh-v', theme === t.value && 'on')} aria-pressed={theme === t.value} tabIndex={tab(1)} onClick={() => pickTheme(t.value)}>
                  <img src={t.image} alt="" decoding="async" />
                  {/* [2026-10-12 편집장 «텍스트 적힌 형식과 배지가 안 예쁘다»] 그림 위에 글을 얹지 않는다 — 그림 아래 카드 칸에 «모험 이야기»(작게) → 배우는 것(굵게). */}
                  {englishLp
                    /* [2026-10-13] 영어 판 — 이야기 이름이 굵게(아이가 고르는 말), 배울 점은 작게. */
                    ? <span className="qh-v-txt"><em className="qh-learn">{themeName(t.value)}</em><small className="qh-v-tag">{(QUEST_LEARN[lang][t.value] ?? '').replace('\n', ' ')}</small></span>
                    /* [2026-10-22 첫 단계 회신 B] 한국어 — 테마 이름(굵게) + 이야기 한 줄(작게). 옛 «모험 이야기 / 겁나도 해 보는 용기»는 같은 말을 두 번 했다. */
                    : <span className="qh-v-txt"><em className="qh-learn">{themeName(t.value)}</em><small className="qh-v-tag">{lang === 'ko' ? THEME_STORY_SHORT[t.value as StoryThemeValue] : (QUEST_LEARN[lang][t.value] ?? '').replace('\n', ' ')}</small></span>}
                </button>
              ))}
            </div>
          </section>

          {/* ★2 무대 */}
          <section className={scr(2)} aria-hidden={screen !== 2}>
            <h2 className="qh-q">{q2a}<br /><b>{q2b}</b>{q2c}</h2>
            <p className="qh-cap">{c.q2cap}</p>
            <div className="qh-places" role="group">
              {places.map((p, i) => (
                <button key={`${theme}-${i}`} type="button" className={cn('qh-v qh-pl', place === i && 'on')} aria-pressed={place === i} tabIndex={tab(2)} onClick={() => pickPlace(i)}>
                  <img src={sceneImg(theme, i)} alt="" decoding="async" />
                  <span>{p}</span>
                </button>
              ))}
            </div>
          </section>

          {/* ★3 주인공 */}
          <section className={scr(3)} aria-hidden={screen !== 3}>
            {/* [리포트→랜딩 회신 A] 리포트에서 온 손님에게 «리포트가 골라 준 동화»라는 걸 한 줄로 — 작은 테마 칩만으로는 왜 이 화면인지 안 보였다.
                시트 머리(고정)에 두면 가려져서 이 화면 흐름 안, 제목 바로 위에 둔다. */}
            {fromReport && theme && <p className="qh-from-band">{c.fromReport(fromReport, name.trim(), themeName(theme))}</p>}
            <h2 className="qh-q">{q3a}<b>{q3b}</b>{q3c}</h2>
            <p className="qh-cap">{c.q3cap}</p>
            <div className="qh-who" role="group" ref={shakeRef}>
              {CHARACTER_TYPES.filter((x) => LANDING_CHARACTER_VALUES.includes(x.value)).map((x) => (
                <button key={x.value} type="button" className={cn('qh-w', who === x.value && 'on')} aria-pressed={who === x.value} tabIndex={tab(3)} onClick={() => pickWho(x.value)}>
                  <CharacterGlyph name={x.value} className="h-11 w-11" />
                  {whoLabelOf(x.value)}
                </button>
              ))}
            </div>
            <div className={cn('qh-reveal', who && 'on')}>
              <label className="qh-lbl block" htmlFor="qh-name">{c.nameLabel}</label>
              <input
                id="qh-name"
                ref={nameRef}
                className="qh-inp"
                value={name}
                maxLength={NAME_MAX}
                placeholder={c.namePh}
                autoComplete="off"
                tabIndex={screen === 3 && who ? 0 : -1}
                lang={englishLp ? 'en' : undefined}
                autoCapitalize={englishLp ? 'words' : undefined}
                onChange={(e) => {
                  let v = e.target.value;
                  // 영어 책은 이름도 로마자로 — 한글 등은 받지 않고 안내만 띄운다. 첫 글자는 대문자(책 문장 중간에 소문자로 서지 않게).
                  if (englishLp) { const clean = v.replace(/[^A-Za-z\s'-]/g, ''); setNameNonLatin(clean !== v); v = clean.replace(/(^|\s)([a-z])/g, (_m, sp, ch) => sp + ch.toUpperCase()); }
                  if (v.trim()) trackFunnel('name_entered'); setName(v);
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') onStepCta(); }}
              />
              {englishLp && <p className={cn('qh-name-en', nameNonLatin && 'warn')}>{QUEST_COPY_KO_ENGLISH.nameEnHint}</p>}
            </div>
            {showPhoto && (
              <div className="qh-photo theme-night">
                <ChildPhotoSlot value={photo} onChange={(v) => { setPhoto(v); if (v) { if (!who) pickWho('child' as CharacterType); else revealName(); } }} lang={lang} hint={c.photoHint} />
              </div>
            )}
          </section>

          {/* ★4 방법 */}
          <section className={scr(4)} aria-hidden={screen !== 4}>
            <h2 className="qh-q">{q4a}<b>{q4b}</b>{q4c}</h2>
            {c.q4cap && <p className="qh-cap">{c.q4cap}</p>}
            <div className="qh-modes" role="group">
              <button type="button" className={cn('qh-m quick', mode === 'quick' && 'on', !mode && preMode === 'quick' && 'pre')} tabIndex={tab(4)} onClick={() => pickMode('quick')}>
                <b>{c.quick[0]}</b><span>{c.quick[1]}<small>{c.quick[2]}</small></span>
              </button>
              <button type="button" className={cn('qh-m together', mode === 'together' && 'on', !mode && preMode === 'together' && 'pre')} tabIndex={tab(4)} onClick={() => pickMode('together')}>
                <b>{c.together[0]}</b><span>{c.together[1]}<small>{c.together[2]}</small></span>
                {/* 밀리가 손을 내밀며 «나랑 같이 만들자» — 15분은 아이가 고르며 이야기를 만드는 길이다(밀리는 이 단계에만 선다). */}
                <em className="qh-milli-say">{c.milliSay}</em>
                <img className="qh-milli" src="/characters/milli-stage/19-reachout.webp" alt="" aria-hidden />
              </button>
            </div>
          </section>

          {/* 퀘스트 완료 */}
          <section className={cn(scr(5), 'qh-done')} aria-hidden={screen !== 5} aria-live="polite">
            {screen === 5 && (
              <>
                <p className="qh-burst" aria-hidden>★★★</p>
                <h2 className="qh-q">{doneA}<br /><b>{doneB}</b></h2>
                <p className="qh-cap">{c.doneSub(placeLabel, mode === 'together')}</p>
              </>
            )}
          </section>

          <canvas ref={fxRef} className="qh-fx" aria-hidden />

          {screen === 3 && (
            <div className="qh-foot">
              <button key={`cta-${ctaPulse}`} type="button" className={cn('qh-cta', ctaPulse > 0 && 'ready')} aria-disabled={!nameOk} onClick={onStepCta}>{fromReport && preMode ? (showPhoto && !photo ? c.startNowNoPhoto : c.startNow) : (showPhoto && !photo ? c.nextNoPhoto : c.next)}</button>
              <p className="qh-mini">{nameOk ? (fromReport && preMode ? c.startNowHint : c.lastStar) : c.nameOnly}</p>
            </div>
          )}
        </div>
      </div>

      <SampleBookDialog book={sample.book} open={sample.open} origin={sample.origin} onClose={() => setSample((s) => ({ ...s, open: false }))} />
    </div>
  );
}
