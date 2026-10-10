import { useState, useCallback, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { unlockAudioOnGesture } from '@/lib/audioUnlock';
import { prefetchQ1Voice } from '@/lib/q1VoicePrefetch';
import { seedFromSearch } from '@/lib/qaSeed';
import { savePendingStoryStart } from '@/lib/pendingStoryStart';
import { resolveChatEntryGate, CHAT_ENTRY_RETURN_TO } from '@/lib/chatEntryGate';
import { isWallLifted, readServerGateOn, rememberServerGateOn, readGateFromResponse } from '@/lib/wallLifted';
import { useAuth } from '@/hooks/useAuth';
import { clearPerStorySession } from '@/lib/newStorySession';
import { Character } from '@/lib/bookTypes';
import {
  DIGITAL_PRICE_LABEL,
  DIGITAL_STORY_PRODUCT,
  SERVICE_DELIVERY_PERIOD_DETAIL,
  SERVICE_DELIVERY_PERIOD_LABEL,
} from '@/lib/checkoutProduct';
import { STORYBOOK_PAGE_COUNT, APPENDIX_PAGE_COUNT } from '@/lib/storyConstants';
import { isBookTalkEnabled } from '@/lib/bookTalkFlag';
import { trackFunnel, captureFunnelSource, experimentArm } from '@/lib/funnelClient';
import { TopNav } from '@/components/TopNav';
import { BookCreationCard } from '@/components/BookCreationCard';
import { QuickThemePicker } from '@/components/QuickThemePicker';
import { StartLangToggle } from '@/components/StartLangToggle';
import { isChildPhotoEnabled } from '@/lib/childPhotoFlag';
import { WaveDivider } from '@/components/WaveDivider';
import { LandingTalkSpread } from '@/components/LandingTalkSpread';
import { GAME_DEMO_COPY } from '@/lib/gamePlayDemoCopy';
import { NightSky } from '@/components/NightSky';

/** 랜딩 밤하늘 톤 — [2026-10-08 편집장 확정] 기본값. 주소에 `?night=0`이면 종전 밝은 화면(비교·회귀 확인용). */
const NIGHT_PREVIEW = !(typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('night') === '0');
import { SampleBookDialog, type CoverOrigin } from '@/components/sample/SampleBookDialog';
import { SAMPLE_BOOKS, type SampleBook } from '@/lib/sampleBooks';
import { SampleCoverArt } from '@/components/sample/SampleCoverArt';
import { Footer } from '@/components/Footer';
import { useInViewOnce } from '@/hooks/useInViewOnce';

import { Button } from '@/components/ui/button';
import { BookOpen, ChevronRight, Pointer, ChevronDown, Shield, Clock, Languages, MessagesSquare, ImageIcon, GraduationCap, BookOpenCheck, Lock, Moon, Sun } from 'lucide-react';
import { useAppNavigation } from '@/hooks/useNavigation';
import { cn } from '@/lib/utils';
import { supportMailtoUrl } from '@/lib/support';
import { isChatPaywallCopyEnabled } from '@/lib/chatPaywallFlag';
// 5·6·7 = 2026-07-30 실제 표지 파이프라인(generate-images type:cover)으로 신규 생성한 클린 표지.
// 깨진 영문 표지였던 구 1·4를 대체 — 파일명을 재사용하지 않는 이유는 캐시·이력 혼동 방지.
/* 🔴 `storybook-sample-*.jpg` 다섯 장은 **소비처가 0이 됐다**(2026-09-04). 히어로도 아래
   섹션도 이제 실제 샘플북 표지(`SAMPLE_BOOKS`)를 쓴다. 파일은 지우지 않고 남겨 뒀다 —
   지우는 것은 별도 정리의 몫이고, 되돌릴 일이 있으면 여기 주석이 자리를 알려 준다. */
import { buildEdgeHeaders } from "@/lib/edgeHeaders";

/** [2026-10-08 랜딩 개편 시연] FAQ 우선 순서. */
/** Step 3 질문 카드의 책 — 그 질문(「너도 친구가 속상해 보인 적 있어?」)이 실제로 들어 있는 샘플. 순서가 아니라 id로 잡는다. */
const TALK_SAMPLE_BOOK = SAMPLE_BOOKS.find((b) => b.id === 'magic-s0B') ?? SAMPLE_BOOKS[0];

const FAQ_ORDER = [
  '어디까지 무료이고, 언제 결제하나요?',
  '부모가 함께해야 하나요?',
  '책이 완성되기까지 얼마나 걸리나요?',
  '아이의 개인정보는 안전한가요?',
  '만든 동화책은 어디에서 볼 수 있나요?',
  '환불이 되나요?',
];

const HomePage = () => {
  const navigate = useNavigate();
  const { navigateTo } = useAppNavigation();
  const creationRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [characterState, setCharacter] = useState<Character | null>(null);
  const character = characterState;
  const [theme, setTheme] = useState('');
  /* [2026-10-09 편집장] 언어 기본은 **한국어**(브라우저 언어와 무관). 영어는 첫 화면 작은 토글로 고른다. */
  const [language, setLanguage] = useState('ko');
  /** UI에서 레벨 선택 제거 — 기본 sprout(4-6세). StoryStudio·API는 storyLevel || 'sprout' 폴백. */
  const defaultStoryLevel = 'sprout';
  /** 책 뒤 시연 섹션 제목 — 두 절 전부가 단일 소스에서 온다(`backMatterCopy.ts` · Task 17). */
  /**
   * 랜딩 가격 실험의 군(편집장 결정 1-A, 2026-09-17) — 마운트에 한 번 읽는다. 계측(`trackFunnel`)이
   * 찍는 `variant`와 **같은 함수**라 «본 문구»와 «집계된 군»이 어긋날 수 없다. 활성 실험이 없으면
   * `'none'` → 두 소비자(`finalCtaLead`·`midCtaCaption`)가 현행 문구를 돌려준다.
   */
  const [priceArm] = useState(() => experimentArm());

  const scrollToCreation = () => {
    /* [계측 2026-10-08] 랜딩 시작 버튼 클릭(세션 1회) — 이 함수(맨 아래 CTA)와 TopNav 「시작하기」(홈일 때) 두 곳이 쏜다. */
    trackFunnel('landing_cta_clicked');
    creationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // 히어로 샘플북 3권 → "이런 동화책이 완성돼요" 섹션. 그 섹션엔 id가 없었으므로 ref로 잇는다.
  /**
   * 랜딩 샘플북 팝업 — 「이런 동화책이 완성돼요」 표지를 누르면 그 책이 열린다.
   * `origin`은 누른 표지의 화면 중심이고, 팝업이 그 점에서 자란다(`SampleBookDialog`).
   * 🔴 라우트가 아니다 — 닫으면 스크롤 위치 그대로 이 자리에 남는다.
   */
  const [sampleBook, setSampleBook] = useState<SampleBook | null>(null);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [sampleOrigin, setSampleOrigin] = useState<CoverOrigin | null>(null);
  const openSampleBook = (book: SampleBook, origin: CoverOrigin) => {
    /* [2026-10-09 정합 감사] 데모를 열었나 — 랜딩 안쪽 이탈을 가르는 칸(세션 1회). */
    trackFunnel('demo_opened');
    setSampleOrigin(origin);
    setSampleBook(book);
    setSampleOpen(true);
  };
  /* 🔴 닫을 때 `sampleBook`을 비우지 않는다 — 비우면 퇴장 애니메이션과 포커스 복귀가
     같이 죽는다(`SampleBookDialog` 헤더 주석에 실측). `open`만 내린다. */


  // [2026-08-14] **모바일 하단 sticky CTA 철거** — 편집장 지시. 2026-08-13 결정 1-A를
  // 하루 만에 되돌린다.
  //
  // 이유(편집장): **상단바에 이미 `동화책 만들기`가 있다.** `TopNav`는 `sticky top-0`이라
  // 스크롤 내내 화면에 붙어 있으므로, 전환 경로는 한 번도 사라진 적이 없다 — 하단 바는
  // 같은 버튼을 두 번 둔 것이었고 아래 하나는 지면만 먹었다.
  // ⚠️ 1-A의 전제("스크롤 중 전환 경로가 사라짐")는 처음부터 틀렸다. 감사가 실제로 잰 것은
  //    경로의 **부재**가 아니라 **크기**였고(113×36 = HIG 44pt 미달), 그건 같은 날 상단바
  //    `h-11 sm:h-9`로 이미 닫혔다. 하단 바는 이미 닫힌 문제에 대한 두 번째 처방이었다.
  //
  // 관찰자(IntersectionObserver)·tailRef까지 같이 걷어낸다 — 마크업만 지우면 스크롤마다
  // 헛도는 관찰자가 남는다.
  // 🔴 재도입 금지: BACKLOG의 "실질 CTA 5화면 이내"를 근거로 이 바를 다시 만들지 말 것.
  //    거리는 프록시였고, 편집장은 그 프록시도 이 처방도 둘 다 기각했다.

  // [2026-08-14] "왜 Little Tale인가" 그리드의 등장 모션(draw-in/rise-in) 제거 — 편집장 지시.
  // 훅째 걷어낸다: inView가 false인 동안 opacity-0으로 숨기는 구조라, 클래스만 지우면
  // 관찰자가 남아 헛돈다. [2026-09-23] 브랜드 선언문이 삭제되면서 그쪽 훅(`stmtRef`)도
  // 같은 이유로 함께 걷었다 — 이 페이지에 남은 등장 모션 관찰자는 이제 없다.

  // TopNav의 "동화책 만들기"가 타 페이지에서 /#create로 보내는 경우 — 마운트 후 폼으로 스크롤
  useEffect(() => {
    if (window.location.hash === '#create') {
      // 렌더 완료 후 스크롤 (즉시 호출하면 레이아웃 전 위치로 튄다)
      requestAnimationFrame(() => creationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  }, []);

  // [계측] 퍼널 **분모**. 이게 없으면 최상단이 chat_q1이라 "랜딩까지 왔다가 시작도 안 한"
  // 이탈이 통째로 안 보인다(수익화 감사 MON-P1-001). 세션당 1회 · PII 0 · 실패 무시.
  // ⚠️ 랜딩 방문자는 세션이 **아예 없다**(익명 자동 세션 제거 — ADR-0031). 로그인 전까지
  //    계속 없으므로 기다려도 안 생긴다 — `track-funnel`이 세션 없이 받는다(PR#827, IP 축).
  //    여기서 await하지 않는다.
  useEffect(() => {
    // [계측] 유입 출처를 **landing_view보다 먼저** 잡는다 — 순서가 뒤집히면 첫 단계만
    // 출처 없이 집계돼 광고별 퍼널의 분모가 사라진다(`?src=insta` → `landing_view__insta`).
    captureFunnelSource(window.location.search);
    trackFunnel('landing_view');
  }, []);

  /**
   * [2026-10-09 데이터 정합 감사] **머물렀나** — 10초 머물렀거나 첫 화면 아래로 내려갔다(GA4 «참여 세션»과 같은 자).
   * 광고 방문 99%가 시작을 안 누르는데, 「바로 나갔나 / 둘러보다 나갔나」를 가를 칸이 없었다.
   * 세션 1회 · 둘 중 먼저 오는 쪽 하나만 쏘고 관찰을 걷는다.
   */
  useEffect(() => {
    let done = false;
    const fire = () => {
      if (done) return;
      done = true;
      trackFunnel('landing_engaged');
      cleanup();
    };
    const onScroll = () => { if (window.scrollY > window.innerHeight * 0.6) fire(); };
    const timer = window.setTimeout(fire, 10_000);
    const cleanup = () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return cleanup;
  }, []);

  // [감사 C-3] route-lazy 청크(스튜디오·미리보기) 홈 idle 프리로드 — 랜딩 첫 페인트를 막지
  // 않으면서, 아이가 "만들기"를 누르는 시점엔 청크가 이미 캐시에 있게. import()는 모듈
  // 캐시로 멱등이라 중복 호출 무해. 실패는 무시 — 라우트 진입 시 Suspense가 다시 시도한다.
  useEffect(() => {
    const preload = () => {
      void import('./StoryStudio').catch(() => {});
      void import('./PreviewStory').catch(() => {});
    };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = window.setTimeout(preload, 1500); // Safari — rIC 미지원
    return () => window.clearTimeout(t);
  }, []);

  // Sprint 3.3.1 B3 — Q1 cache warmup
  // 의도: OpenAI prompt cache에 정적 system base를 미리 올려서 첫 질문 latency 단축.
  // - 'sprout' 기준 warmup (4-6세가 대다수 사용자, Step 3에서 변경 가능)
  // - 응답 무시 (.catch). 비용: 1 호출/세션. 효과: Q1 콜드 스타트 2,370ms → ~500ms (예상).
  // - cache TTL ~5분 — 보통 사용자가 5분 내 첫 질문 도달.
  useEffect(() => {
    const base = import.meta.env.VITE_SUPABASE_URL;
    const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!base || !key) return;
    // [레이트리밋 계정 축 2026-08-14] 워밍업이라 보통 세션이 없다 — 그때는
    // `buildEdgeHeaders`가 Authorization을 생략하고, `story-questions`는
    // `verify_jwt = false`라 그대로 통과한다(curl 실측). 로그인 상태로 재방문한
    // 사용자는 이 호출부터 계정 축으로 잡혀 IP 공유 피해를 안 받는다.
    void (async () => {
    const res = await fetch(`${base}/functions/v1/story-questions`, {
      method: 'POST',
      headers: await buildEdgeHeaders(),
      body: JSON.stringify({
        previousAnswers: [],
        currentQuestionNumber: 1,
        totalQuestions: 10,
        character: { name: '주인공' },
        storyTheme: 'adventure',
        storyLevel: 'sprout',
      }),
    }).catch(() => null);
    /**
     * 🔴 [ADR-0053 §2.5] **응답을 더 이상 통째로 버리지 않는다** — 게이트 상태 하나만 받는다.
     *
     * 로그인 벽을 걷어도 되는지는 **Edge 시크릿** `CHAT_PAYWALL_Q3`가 정하는데 프런트는 그것을
     * 모른다(`VITE_CHAT_PAYWALL_Q3`는 문구 플래그라 별개다). 프런트 플래그만 보고 걷으면
     * 「프런트 ON + Edge 미설정」에서 **Q5~Q10이 무인증·무료**로 열린다.
     *
     * 이 warmup이 그것을 물어보기에 가장 좋은 자리다 — **이미 홈 진입마다 돌고**, 아이가
     * "시작하기"를 누르기 전에 끝나며, 새 왕복을 하나도 더하지 않는다.
     *
     * 실패·미도달은 **미확인**으로 남고 그러면 벽이 유지된다(fail-closed = 오늘 동작).
     * 그래서 여기서 아무것도 던지지 않고, warmup 본래 목적(프롬프트 캐시)도 그대로다.
     */
    if (res?.ok) {
      try {
        rememberServerGateOn(readGateFromResponse(await res.json()));
      } catch { /* 본문 파싱 실패 = 미확인 = 벽 유지 */ }
    }
    })();
  }, []);

  // 스텝 전환(1↔2) 시 생성 카드를 상단으로 스크롤 (이전 스텝 스크롤 위치 때문에 다음 스텝이 아래에서 보이는 것 방지)
  const stepMountedRef = useRef(false);
  useEffect(() => {
    if (!stepMountedRef.current) { stepMountedRef.current = true; return; }
    creationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [step]);

  const { isLoggedIn, loading: authLoading } = useAuth();
  /**
   * 세션 해석이 끝나기 전에 시작을 누른 경우의 **예약**. 죽은 버튼으로 만들지 않고,
   * 확정되는 즉시 아래 effect가 이어서 진행한다(결제 시트의 `payModalPendingRef`와 같은 문법).
   */
  const pendingStartRef = useRef<{ finalTheme: string; finalLanguage: string } | null>(null);

  const handleStartStory = useCallback((finalTheme: string, finalLanguage: string, characterOverride?: Character, mode: 'together' | 'quick' = 'together') => {
    const character = characterOverride ?? characterState;
    // 클릭 제스처에서 오디오 언락 — SPA라 플래그가 라우트 전환을 넘어 유지 → Q1 버블부터 자동재생 허용
    unlockAudioOnGesture();
    // 이야기 1권 범위 세션 키 정리 — navigate **전에** 해야 한다.
    // StoryStudio가 `useState(() => sessionStorage.getItem('hasPaid'))`로 마운트 시 1회 읽으므로,
    // 여기서 지우지 않으면 1권 결제 후 같은 탭의 2권째가 Q4 티저를 스킵하고
    // 20장 전부 잠금해제로 열린다(2026-07-26 감사 P0-5).
    const { abandonedPreview } = clearPerStorySession(
      typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
    );
    /**
     * [페이월 위치 결정 2026-08-13] 미리보기까지 갔는데 결제 없이 **또 새 이야기를 만든다**.
     *
     * 여기가 유일한 발화 지점인 이유: `clearPerStorySession` 호출부는 둘이지만
     * `MyLibrary`의 것은 `handleContinue`(이어하기)라 **새 챗이 아니다.** 거기서도 쏘면
     * 같은 책을 이어보러 간 사람이 이탈로 잡혀, 이 지표가 답하려던 질문이 오염된다.
     */
    if (abandonedPreview) trackFunnel('new_chat_after_preview');
    // 시드를 클릭 시점에 확정해 state로 전달 — Q1 텍스트가 여기서 결정되므로 오디오 선주문 가능
    // [QA] URL ?seed=0..3이면 고정(시드별 재현), 없으면 기존 랜덤
    const variationSeed = seedFromSearch(window.location.search) ?? Math.floor(Math.random() * 4);
    /* 챗 첫 질문 목소리 선주문은 B(챗)에서만 — A는 챗을 안 연다. */
    if (mode === 'together') prefetchQ1Voice({ character, theme: finalTheme, level: defaultStoryLevel, variationSeed, language: finalLanguage });
    // 선택값을 세션에도 남긴다 — `location.state`는 그 history 항목의 **메모리**라
    // 다른 사이트(로그인 등)를 거쳐 돌아오면 사라지고, StoryStudio가 "캐릭터를 찾을 수
    // 없습니다"로 홈에 튕긴다. 지금도 `/story-studio/new` 직접 진입에서 재현된다.
    savePendingStoryStart(
      { character, theme: finalTheme, language: finalLanguage, level: defaultStoryLevel, variationSeed },
      typeof sessionStorage !== 'undefined' ? sessionStorage : undefined,
      Date.now(),
    );
    // [계측] 챗 진입 **시도**. 게이트 판정 전에 찍어야 게이트 on/off 양쪽에서 같은 뜻이 된다
    // — 판정 후에 찍으면 게이트가 켜진 순간 분모 자체가 줄어 전후 비교가 불가능해진다.
    trackFunnel('story_start_clicked');
    /**
     * [2026-10-09 부모 1분 모드(A)] 「지금 바로 동화 받기」 — 챗(과 그 앞의 로그인 게이트)을 건너뛰고 «만드는 중» 화면으로.
     * 로그인은 결제할 때 받는다(편집장 결정 ②). `story_start_clicked`는 두 입구 모두 센다 — 퍼널 분모가 같아야 비교된다.
     */
    trackFunnel(mode === 'quick' ? 'quick_mode_chosen' : 'together_mode_chosen');
    if (mode === 'quick') {
      navigate('/quick');
      return;
    }
    // ── 채팅 진입 로그인 게이트 (조건 없음 — ADR-0031 §5) ──
    // 저장되는 것은 로그인한 사람만 — 여기서 막으면 만들어지는 모든 것이 처음부터
    // 복구 가능한 계정에 붙는다. 선택값은 바로 위에서 이미 세션에 저장했으므로
    // 로그인 왕복 후 StoryStudio가 복원한다(pendingStoryStart).
    // `wait`는 세션 해석 중 — 판정을 미루지 않으면 **이미 로그인한 사람이 로그인 화면으로 튕긴다**.
    // [ADR-0053] 벽 제거는 **프런트 플래그 AND 서버 확인**일 때만(fail-closed) — `wallLifted.ts`.
    const gate = resolveChatEntryGate({
      authLoading,
      isLoggedIn,
      wallLifted: isWallLifted({
        frontFlag: isChatPaywallCopyEnabled(),
        serverGateOn: readServerGateOn(),
      }),
    });
    if (gate === 'wait') { pendingStartRef.current = { finalTheme, finalLanguage }; return; }
    if (gate === 'login') {
      // [계측] story_start_clicked 대비 비율 = 게이트 비용. 이게 없으면 "챗 시작이 줄었다"를
      // 게이트 탓인지 다른 이유인지 구분할 수 없다.
      trackFunnel('chat_gate_blocked');
      navigate(`/login?returnTo=${encodeURIComponent(CHAT_ENTRY_RETURN_TO)}`);
      return;
    }
    // [폐지 2026-08-05 편집장] 여기 있던 **입장 로고음 ①**("별가루 상승")을 뺀다.
    //   챗에 들어서는 순간은 이미 **무대 BGM**(useBgm, 테마별 곡)이 열어 준다. 그 위에
    //   5음계 상승이 겹치면서 "세계에 들어왔다" 하나를 두 소리가 나눠 말하고 있었다 —
    //   팔레트 자기 규칙(한 사건에 한 소리)에 어긋난다. 계속 울리는 배경음을 남기고,
    //   한 번 울고 마는 효과음을 뺀다. 되살릴 땐 git 이력에 레시피가 있다.
    //   ⚠️ 이 자리는 "게이트 통과 뒤"라는 계약이 붙어 있던 곳이다(한 클릭 = 한 번).
    //      다시 소리를 넣는다면 반드시 이 위치여야 한다.
    navigate('/story-studio/new', {
      state: { character, theme: finalTheme, language: finalLanguage, level: defaultStoryLevel, variationSeed },
      // storyBible 제거 — StoryStudio가 랜덤 스타일로 구성 + 초상 백그라운드 생성
    });
  }, [navigate, characterState, authLoading, isLoggedIn]);
  // 세션이 확정되면 예약된 시작을 이어서 진행한다(체감 지연 없이).
  useEffect(() => {
    if (authLoading || !pendingStartRef.current) return;
    const p = pendingStartRef.current;
    pendingStartRef.current = null;
    handleStartStory(p.finalTheme, p.finalLanguage);
  }, [authLoading, handleStartStory]);

  const handleBackToStep1 = useCallback(() => setStep(1), []);

  /* [2026-10-08 테마 먼저] 1단계(테마) → 2단계(주인공). 2단계 마무리는 `setCharacter` 직후라 같은 렌더의
     `character`가 아직 옛 값이다 — 그래서 «시작 대기» 표시만 세우고, 주인공이 들어온 다음 렌더에서 시작한다. */
  const handleThemePicked = useCallback(() => setStep(2), []);
  /**
   * 2단계 마무리 = 실제 시작. **클릭 안에서 동기로** 시작한다(검수 지적) — effect로 미루면
   * `unlockAudioOnGesture`가 사용자 제스처 밖에서 돌 수 있다(iOS · Q1 무음). 주인공은 인자로 직접 받는다.
   * 🔒 재진입 가드는 ref다(PRD-P0-001 — state 가드는 같은 tick 연타를 못 막는다). 3초 안전 해제.
   */
  const startingRef = useRef(false);
  const handleCharacterDone = useCallback((c: Character, mode: 'together' | 'quick' = 'together') => {
    if (startingRef.current) return;
    startingRef.current = true;
    window.setTimeout(() => { startingRef.current = false; }, 3000);
    setCharacter(c);
    handleStartStory(theme, language, c, mode);
  }, [theme, language, handleStartStory]);

  return (
    /* `landing-dusk` — 랜딩만 «잠들기 전» 노을 톤(index.css). 공용 토큰은 그대로라 다른 화면은 안 바뀐다. */
    <div className={cn('landing-dusk min-h-screen bg-background', NIGHT_PREVIEW && 'theme-night landing-night')}>
      {/* [2026-10-08 편집장 확정] «동화 속 밤하늘 탐험» — 랜딩 기본. `?night=0`이면 종전 밝은 화면. */}
      {NIGHT_PREVIEW && <NightSky />}
      <TopNav onNavigate={navigateTo} />

      {/* 🔴 `<main id="main">` — 앱 전체에 본문 랜드마크가 18개 페이지 중 4개뿐이었고
          랜딩·로그인·책장·상품안내엔 없었다(2026-08-23). 스크린리더 사용자에게 본문 시작점이
          없다는 뜻이고, App.tsx의 "본문으로 건너뛰기"가 착지할 자리이기도 하다.
          TopNav·Footer는 밖에 남는다 — 랜드마크는 겹치지 않아야 한다. */}
      <main id="main">

      {/* [2026-10-07 편집장 지시 「이거 없애자」] 여기 있던 **오픈 이벤트 띠**(50가족 무료
          체험권 → 인스타)를 걷었다. 하루 전(10-06)에 확정했던 것이라 경위를 남긴다:
          띠·문구·수명(10/14 KST 자동 소멸)·날짜 경계 테스트가 한 벌이었고 전부 함께 지웠다
          (`LaunchEventBanner.tsx` · `lib/launchEvent.ts` · `lib/launchEvent.test.ts`).
          🔴 되살릴 일이 생기면 **새로 쓰지 말고 이 커밋을 revert**할 것 — 자동 소멸 로직과
             KST 경계 테스트가 거기 그대로 있다(사람이 내리는 띠는 반드시 남는다는 것이
             그 설계의 이유였다). */}

      {/* ========== HERO — Parents-first value proposition ========== */}
      <section className="relative overflow-hidden">
        {/* [2026-09-23 · 편집장 결정 B4 「카드만 도려낸 것처럼」] **우측 색면.**
            🔴 장식이 아니라 **카드가 떠오를 자리**다. 히어로 카드는 흰색(`--card` #FFFFFF)인데
               페이지 바탕이 크림(`--background` #FAF7F2)이라 **명도차가 2%**였다 — 그 위에서는
               그림자를 아무리 줘도 뜰 자리가 없었다(2026-09-23 실측 진단). 그래서 이 색면과
               `BookCreationCard`·`StoryDetailsCard`의 `shadow-xl`은 **한 쌍**이다.
               하나만 되돌리면 나머지가 무의미해진다.
            🔴 아래 `storybook-pattern`보다 **먼저** 와야 한다 — 색면이 바닥, 빛무리가 그 위다.
            방향이 뷰포트마다 다른 이유(폰은 세로)는 `index.css`의 `.hero-panel` 주석. */}
        <div className="absolute inset-0 hero-panel pointer-events-none" aria-hidden />
        {/* Subtle background pattern */}
        <div className="absolute inset-0 storybook-pattern pointer-events-none" />
        
        {/* [2026-07-31] 데스크탑 상단 여백 48 → 24px(50% 축소, 편집장 판정).
            TopNav 아래 빈 공간이 넓어 첫 화면이 늦게 시작됐다. lg만 줄인다.
            [2026-08-14] **모바일만 24 → 48px**(편집장 지시 "2배"). 위 문장의 "모바일은
            지금이 적정"은 뒤집혔다 — nav CTA가 hero 그라데이션으로 커진 뒤 상단바가
            시각적으로 무거워져서, 24px로는 헤드라인이 바에 붙어 읽힌다.
            `sm:pt-10`(640px+)·`lg:pt-6`은 불변 — 지시 범위가 모바일이다. */}
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-10 lg:pt-6 pb-10 sm:pb-12 lg:pb-4">
          {/* [2026-07-31] items-start → lg:items-center. 좌측 글 덩어리(459px)와 우측 생성
              카드(889px)의 높이 차가 커서, 위 맞춤이면 좌측 중심이 우측 중심보다 **215px 위**에
              뜬다(실측). 글이 화면 위쪽에 붕 떠 보이던 원인.
              모바일(1열)에서는 정렬 축이 의미 없으므로 lg에서만 적용한다.

              ⚠️ **lg:min-h-[920px]는 장식이 아니라 이 정렬의 전제다.**
              가운데 맞춤은 좌측 위치를 **행 높이**에 묶는다. 그런데 우측 카드는 높이가 변한다 —
              실측 842~917px(주인공 종류를 고르면 프리뷰 각주가 붙어 +28, 개인화 단계로 가면 -75).
              바닥값이 없으면 카드가 커질 때마다 좌측 헤드라인이 그 절반만큼 따라 움직인다
              (실측: 타일 한 번 클릭에 14px, 전체 흐름에서 최대 70px — reviewer FAIL 지적).
              실측한 카드 높이 — **전체 최대는 1024px의 StoryDetailsCard(921)다.**
                · 1440: BookCreationCard 889~917 · StoryDetailsCard 913
                · 1024: BookCreationCard 815~890 · StoryDetailsCard **921** ← 전체 최대
              두 카드가 폭에 반대로 반응한다: 좁아지면 BookCreationCard는 작아지고(917→890)
              StoryDetailsCard는 커진다(913→921). 그래서 **한 카드만 재보면 최대치를 놓친다** —
              폭도 카드도 양쪽 다 봐야 한다. (반대로 움직이는 원인까지는 확인하지 않았다.)
              960 = 921 + 39px 여유. **딱 맞추면 안 된다** — 서브픽셀 반올림·OS 폰트 힌팅·
              브라우저 줌으로 몇 px은 쉽게 뒤집히고, 넘는 순간 결합이 되살아난다.
              카드가 이 값을 넘게 커지면 결합이 되살아나므로, 카드 높이를 크게 바꾸는 변경 시
              이 숫자를 브라우저에서 재실측할 것(두 카드 **모두** — StoryDetailsCard는 테마 타일이
              3열 이미지라 BookCreationCard와 높이가 따로 논다). (좌측 열에 오프셋을 주는 방식은 금지 —
              2026-07-25에 lg:mt-[4.2cm]로 같은 문제를 풀려다 실패한 이력이 바로 위 주석에 있다.) */}
          {/* [2026-09-23] 🔴 **카드 열을 넓히려다 되돌렸다.** 편집장 지시는 「height는 줄이고
              width를 늘려서」였는데, 폭을 늘리자 **2단계 카드가 오히려 길어졌다** — 테마 타일이
              이미지라 칸이 넓어지면 정사각으로 같이 높아진다(실측: 카드 549→674px에서 격자
              330→413px, 카드 913→**1046px**). 편집장이 「난 width 늘리는 것보다 height 줄이고
              싶었던 건데 그게 어려우면 하지 말자」로 정리해, **폭은 원래대로 두고 높이 축소만
              남겼다**(구분선 제거·리듬 20→16·정사각 구속 해제).
              같이 되돌린 것: 컨테이너 `xl:max-w-7xl`, 간격 `lg:gap-10`.
              ⚠️ 다시 넓히려면 **2단계 카드의 테마 격자부터** 폭에 안 묶이게 만들고 시작할 것 —
                 그게 이 카드 높이를 정하는 자리다.

              🔴 아래 `lg:min-h`는 **카드 높이를 재서 정한 값**이다. 실측(2026-09-23 · 1024, 부상 링 포함):
                · 1단계(주인공) **831**  ← 이제 이쪽이 최대
                · 2단계(시그니처) 809
                · 3단계(이야기 방향) 918 → **758** (주인공 프리뷰 제거, `StoryDetailsCard` 주석)
                960 → **880** = 831 + 49px 여유.
              🔴 **히어로 높이를 정하는 건 1단계가 아니라 가장 큰 카드다.** 프리뷰를 걷기 전까지
                 그 자리는 줄곧 3단계였고, 그래서 1단계 카드를 65px 줄여도(구분선·리듬·정사각
                 해제) 히어로는 1px도 안 줄었다. 이 표를 안 보고 «카드를 줄였으니 히어로도
                 줄겠지»라고 생각하면 틀린다.
              ⚠️ 카드 구성을 바꾸면 **세 단계를 두 폭(1024·1440)에서 전부** 다시 재고 이 값을
                 갱신할 것. 딱 맞추지 말 것 — 서브픽셀·폰트 힌팅·줌으로 몇 px은 쉽게 뒤집힌다. */}
          <div className="grid lg:grid-cols-[1fr,1fr] gap-8 lg:gap-x-14 lg:gap-y-10 items-start lg:pt-16 lg:pb-6">
            {/* Text — always first */}
            {/* 정렬은 그리드 규칙으로만 — 과거 lg:mt-[4.2cm](물리 단위 매직넘버)로 우측 카드에
                억지로 맞췄으나, 한 창 크기에서만 맞고 스텝1↔2 카드 높이 변화 때 어긋났으며
                데스크탑 좌측 상단에 약 330px 빈 사각형을 만들었다(2026-07-25 미감 감사). */}
            {/* [2026-07-31] 세로 리듬을 space-y 일괄(28px)에서 **관계 거리**로 바꿨다.
                구 상태는 제목·부제·배지·샘플북이 전부 같은 간격이라 어디까지가 한 덩어리인지
                사라져 네 요소가 통째로 붙어 보였다("너무 가깝다" 판정).
                20(같은 생각) / 30(다른 정보) / 88(다른 종류 — 샘플북은 글이 아니라 증거물이라
                가장 크게 뗀다. 60은 여전히 배지에 붙어 보인다는 판정으로 키웠다). 좌측 열만 만진다(우측 생성 카드 높이에 영향 없음).
                lg:pt-8은 걷어냈다 — 위 맞춤 시절의 보정값이라, 부모가 lg:items-center로 바뀐
                지금은 오히려 중심을 다시 아래로 밀어 정렬을 깬다.

                [2026-07-31] **글 덩어리 전체를 데스크탑에서 위로** (편집장 판정: "3cm 위로").
                ⚠️ 방식이 중요하다 — `mt`/`pt` 같은 **레이아웃 속성으로 올리면 안 된다.**
                  ① 물리 단위(cm) 매직넘버는 바로 위 주석의 lg:mt-[4.2cm] 실패와 같은 길이다.
                  ② margin은 행 높이 계산에 참여해서, 방금 lg:min-h로 끊어 놓은
                     "카드 높이 ↔ 좌측 위치" 결합을 되살린다(reviewer가 2회 FAIL로 잡은 그 문제).
                `translate`는 레이아웃에 참여하지 않는다 — 행 높이도 카드도 건드리지 않고 **그림만** 올린다.
                내부 간격(20/30/88)은 한 덩어리로 함께 올라가므로 그대로 유지된다.
                cm를 그대로 쓰지 않고 px로 고정하는 이유는 cm이 브라우저·OS DPI 설정에 따라
                실제 픽셀이 달라지기 때문이다(96dpi에서 1cm = 37.8px).

                [2026-08-30] **112 → 74px** (편집장 지시: "1cm만 내리자"). 112 − 37.8 ≈ 74.
                올림의 방향만 바뀐 것이고 **기법은 그대로다** — 여전히 translate이고, 여전히
                px이다. 내부 간격(20/30/88 + 캡션 32)은 한 덩어리로 같이 내려가 그대로 유지된다.
                🔴 이 값을 다시 만질 때도 `mt`/`pt`로 바꾸지 말 것 — 위 ①②의 실패 이력이 그대로
                살아 있다(margin은 행 높이에 참여해 lg:min-h로 끊어 둔 결합을 되살린다).

                [2026-10-06] **74 → 81px** (편집장 「너무 상단에 있어서 오른쪽 주인공 만드는 칸과
                얼라인이 안 돼 보인다」). 값을 임의로 고른 것이 아니다 — 이 열에 한 줄(속마음
                약속)과 카드가 붙어 **열 높이가 바뀌었고**, 부모가 `lg:items-center`라 높이가
                바뀐 만큼 덩어리가 **반대로** 밀린다. 세 번에 걸쳐 쟀다:
                  · 카드 97px  — 좌측 top 162 vs 우측 192(30 위)  → 30 줄여 **44**
                  · 카드 135px — 좌측 top 173(19 위)              → 19 더 줄여 **25**
                  · 카드 112px(장면을 떼고 질문 한 줄로)          → 좌측 top 204(**12 아래**)
                    → 12 되올려 **37**
                  · 카드 **68px**(점을 줄에서 빼 구석으로 띄움)    → 좌측 top 214(**22 아래**)
                    → 22 되올려 **59**
                  · 한 줄 약속(「이야기를 만들고 나면…」)을 걷음      → 좌측 top 214(**22 아래**)
                    → 22 되올려 **81**
                🔴 즉 **열 높이가 ±N 바뀌면 이 값은 ∓N/2 따라간다**(centering의 산수).
                   카드가 작아지면 덩어리가 **내려가므로** 올림을 다시 키워야 한다 — 한 방향이
                   아니다. 기법은 그대로 translate다.
                ⚠️ 이 열의 높이를 또 바꾸면(문구 줄 추가 등) 같은 양만큼 이 값도 다시 재야 한다 —
                   `items-center`가 높이와 위치를 묶어 두기 때문이다. 재는 법은 BASELINE의 이 절. */}
            {/* 🔴 [2026-10-07 · 편집장] **끌어올림을 걷었다** — 「왼쪽은 전체 다 조금만 내려서
                오른쪽 부분과 얼라인되게」. 위 이력(44→25→37→59→81)은 전부 **좌측 top을 우측
                카드 top에 맞추는** 조정이었는데, 편집장이 보는 「얼라인」이 **위 맞춤이 아니라
                덩어리의 가운데 맞춤**이었다. 실측이 그 차이를 그대로 보여 준다(1440·DPR2):

                  걷기 전 : 좌측 161~736 · 우측 카드 163~896 → **위는 2px로 맞는데 아래가 160px**
                  걷은 뒤 : 좌측 242~817 · 우측 카드 163~896 → 위 79 · 아래 79 (**대칭**)

                🟢 그래서 이 변경은 오프셋을 **더하는** 것이 아니라 **없애는** 것이다 —
                   부모의 `lg:items-center`가 원래 하던 일(가운데 맞춤)로 돌아간다. 위 주석이
                   금지한 「좌측 열에 오프셋을 주는 방식」의 **철회**이기도 하다.
                🟢 부수 효과: 「열 높이가 ±N 바뀌면 이 값은 ∓N/2 따라간다」는 **손으로 다시
                   재야 하는 숙제가 사라진다.** 카드 높이가 변해도 centering이 알아서 따라간다.
                🔴 되살리려거든 그 전에 묻는다 — 되살리는 순간 그 숙제도 같이 돌아온다. */}
            {/* [2026-10-09 편집장 «데스크탑은 동화책 데모와 선택지 자리를 바꾸자»] 데스크탑에서 이 칸은 `contents`로 풀려
                자식이 바깥 그리드에 직접 선다: 왼쪽 = 제목(위) + 표지·속마음(아래) · 오른쪽 = 시작 카드(두 줄 걸침).
                폰은 그대로 한 줄 흐름(제목 → 시작 카드 → 표지)이다. 시작 폼은 여전히 한 곳뿐이다(`creationRef`). */}
            <div className="lg:contents">
              <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
              {/* 소셜프루프 배지 자리 — 실사용자 수치 확보 전까지 비움.
                  구 "1,200+명" 배지는 pre-launch 허위 표시(표시광고법 리스크)라 제거
                  (2026-07-29 마케팅 감사 F1). 실측 수치가 생기면 서버 카운터 기반으로 복원한다. */}

              {/* ⚠️ **행간은 반드시 크기와 한 유틸로 묶는다(`text-…/[1.25]`).** 종전엔 `leading-[1.2]`를
                  따로 달았는데 Tailwind가 `sm:text-4xl`의 line-height(40px)를 **뒤에 emit**해서
                  데스크탑에선 선언한 1.2가 통째로 무시되고 있었다 — 44px 글자에 행간 40px.
                  그 결과 아래 그라데이션 줄이 **글자가 잘려 보였다**: `bg-clip-text`는 배경을
                  «요소 상자» 안에만 칠하는데 상자가 40px, 글리프 실제 높이는 55px이라
                  위아래 각 ~1.1px이 안 칠해졌다(ㅇ·ㄷ의 둥근 부분이 평평하게 깎여 보인다).
                  1.25 = 글리프 높이(ascent 44 + descent 11 = 55px)를 정확히 담는 최소값이다.
                  🔴 크기를 바꾸면 이 비율을 **같이** 옮긴다. 행간만 따로 달면 또 무시된다.

                  [2026-08-30] **한 단씩 키웠다** (편집장 지시). 30 → 36(모바일) · 44 → 48(데스크탑).
                  `sm:text-4xl`은 지웠다 — 새 base가 같은 36이라 중복이었다. 임의값
                  `lg:text-[2.75rem]`도 표준 토큰 `text-5xl`로 갚았다.

                  ⚠️ **«2줄 유지»가 이 크기의 상한을 정한다.** 두 줄 다 한 행에 들어가야 한다.
                  실측 줄바꿈 한계(줄2 「동화를 만드는 아이로.」가 더 길다):
                    · 데스크탑 **1024가 최악**(lg 시작점이자 가장 좁은 열 = 438px). 좌측 열은
                      max-w-6xl에 잠겨 1280·1440에서 499px로 넓어지므로 1024만 통과하면 된다.
                      48px → 425px(여유 13) · **50px에서 깨진다.** 즉 48이 마지막 칸이다.
                    · 모바일 390 = 358px 가용 · 36px → 319px(여유 39) · 40px에서 깨진다.
                      360(갤럭시)에서도 여유 9px로 버틴다.
                  🔴 **알려진 한계 — 320px 폭에서는 36px이 3줄이 된다**(가용 288 < 319).
                     헌장 기준 뷰포트가 390/1280이고(`docs/charter/BASELINE.md`) 320은 그 밖이라
                     받아들인 값이다. 되살리려면 `min-[360px]:` 분기를 쓰되, 그러면 320은 30px로 남는다.
                  즉 위아래 양쪽이 다 막혀 있다 — **더 키우려면 문구를 줄이거나 열을 넓혀야 한다.**

                  [2026-08-30 편집장 판정 D] «좀더 볼드» — `font-extrabold`로는 안 된다.
                  Gowun Dodum은 굵기축이 없어 `font-bold`가 이미 합성이고 합성은 700에서 멈춘다
                  (800·900의 렌더 폭이 700과 같다, 실측). 그래서 굵기 속성이 아니라 **윤곽 한 겹**으로
                  간다 — `.ww-hero-weight`(줄1) · `.ww-hero-weight-grad`(줄2). 두 줄에 클래스가
                  갈리는 이유와 대비 근거는 `src/index.css`의 그 규칙 주석에 있다.
                  🔴 줄2에 `.ww-hero-weight`(currentColor)를 쓰면 **아무 일도 안 일어난다** —
                     `text-transparent`라 그림자까지 투명해진다. 두 클래스를 바꿔 달지 말 것. */}
              {/* [2026-10-08 랜딩 개편 시연] 대상 문구 + 새 제목 + 설명. */}
              <h1 className="font-sans text-[min(28px,7.3vw)]/[1.35] sm:text-4xl/[1.25] lg:text-[46px]/[1.25] xl:text-[54px]/[1.25] font-bold tracking-tight text-foreground text-center sm:text-left break-keep">
                <span
                  className="ww-hero-weight inline-block whitespace-nowrap animate-fade-in motion-reduce:animate-none"
                  style={{ animationDelay: '0ms', animationFillMode: 'backwards' }}
                >
                  {/* [2026-10-08] 「아이가 만든 동화」는 형광펜 밑줄, 「아이 속마음」은 그라데이션(편집장 — 밑줄 유지).
                      [2026-10-09 편집장] «생각 → 속마음», 그리고 «재우기 전»·«책»을 빼고 짧게 — 「아이가 만든 동화로, / 아이 속마음을 들어요.」 두 줄 고정(폰·데스크탑). */}
                  <span className="bg-[linear-gradient(transparent_58%,hsl(var(--peach)/.55)_58%,hsl(var(--peach)/.55)_92%,transparent_92%)]">아이가 주인공인 동화</span>로,
                </span>
                <span
                  className="ww-hero-weight block whitespace-nowrap animate-fade-in motion-reduce:animate-none"
                  style={{ animationDelay: '150ms', animationFillMode: 'backwards' }}
                >
                  <span className="ww-hero-weight-grad bg-gradient-to-r from-primary via-peach to-primary bg-clip-text text-transparent">아이 속마음</span>을 들어요.
                </span>
              </h1>

              {/* 🔴 [2026-10-06 편집장 4차] 여기 있던 한 줄(「이야기를 만들고 나면, 우리 아이
                  속마음을 들을 수 있어요」)을 **걷었다.** 아래 `HeroTalkCard`가 같은 말을
                  **약속이 아니라 증거로** 하고 있어 둘이 겹쳤다 — 같은 화면에서 한 번 말하고
                  한 번 더 보여 주면, 보여 주는 쪽이 이긴다. 되살리려면 카드를 먼저 치울 것. */}

              {/* Trust badges — 안전 배지는 모바일에서도 노출한다.
                  구 hidden sm:flex는 주 트래픽(모바일)에서 핵심 안심 요소를 숨겼다(2026-07-29 마케팅 감사 F13). */}
              {/* [2026-08-29 편집장 확정] **배지는 세 장, 뷰포트 분기 없음.**
                  구 상태는 배지 4장 중 「한국어·영어」만 `hidden sm:flex`로 모바일에서 빠져
                  모바일 3장(안전·시간·연령) / 데스크탑 4장이었다. 어차피 모바일이 3장이면
                  **어느 셋을 보여줄지**가 진짜 질문이고, 편집장이 「4~8세 맞춤」을 뺐다 —
                  연령은 FAQ 「어떤 연령대에 적합한가요?」가 이미 답하고, 히어로에서 연령을
                  못 박으면 범위 밖 부모를 첫 화면에서 돌려세운다. 「한국어·영어」는 반대로
                  영어책 기대를 첫 화면에 세우는 값이라 두 뷰포트 모두에 올린다.
                  결과: 분기가 사라져 모바일·데스크탑이 같은 셋을 본다(아래 실측 참조). */}
              {/* ⚠️ **폰 윗여백이 44 → 24px이다**(편집장 2026-10-07 「저거 배지 3개는 오히려
                  헤딩이랑 모바일에서 더 가까워야 될 듯」). 같은 날 바로 아래에 표지 3권이
                  들어오면서 **이 배지가 누구 편인지가 바뀌었다** — 종전엔 위아래가 둘 다 글이라
                  배지가 중간에 떠 있어도 됐지만, 지금은 아래가 «물건»이다. 배지를 제목 쪽으로
                  붙여 «제목 + 배지»를 한 덩어리로 만들고, 그 덩어리와 표지 사이를 36px(`mt-9`)로
                  벌려 둘을 가른다. 두 값은 **한 쌍이다** — 하나만 바꾸면 덩어리가 도로 풀린다. */}
              {/* [2026-10-09 편집장] 데스크탑에서 한때 걷었다가 **되살렸다** — 시작 카드가 오른쪽으로 가서 왼쪽 칸이 비었고,
                  「한국어·영어 · 15분 완성」은 남아야 할 안심 신호다(편집장). */}
              <div className="mt-6 lg:mt-[30px] flex flex-wrap justify-center sm:justify-start gap-x-5 gap-y-2 text-sm sm:text-lg sm:font-bold text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-primary-ink" />
                  <span>아이 안전 콘텐츠</span>
                </div>
                {/* 🔴 「5개 언어」 → 「한국어·영어」(편집장 확정 2026-08-24).
                    다섯 중 **책을 실제로 그 언어로 만들 수 있는 것은 둘뿐**이었고 나머지 셋은
                    골라도 조용히 한국어 책이 나왔다 — 부모가 그걸 기대하고 결제하는 자리라
                    표시광고 축이다(BACKLOG 「랜딩의 5개 언어 약속」). 언어 선택 UI·타입·
                    Edge 설정도 같은 판에서 둘로 줄였다 — 넷이 어긋나면 약속이 또 벌어진다. */}
                <div className="flex items-center gap-1.5">
                  <Languages className="w-4 h-4 text-primary-ink" />
                  <span>한국어·영어</span>
                </div>
                {/* [2026-08-30 편집장] 「약 15분 소요」 → **「모바일·PC」**(세 장 유지, 자리 교체).
                    첫 화면에서 답할 질문이 «얼마나 걸리나»에서 «내 기기에서 되나»로 바뀌었다 —
                    부모가 폰으로 광고를 보고 들어오므로 "이건 PC로만 되는 거 아냐"가 먼저 걸린다.
                    🔴 시간 약속이 사라진 것은 아니다: **FAQ(「약 15분 정도」) 한 곳**이 진다 — [2026-10-08] 1단계 `StepMark`는 시연 섹션과 함께 빠졌다. 종전 문장: 1단계 StepMark의 meta와
                       FAQ(「약 15분 정도」)가 그대로 들고 있다. 종전엔 그 값을 HOW IT WORKS 섹션의
                       1단계 메타 칩이 졌는데, 그 섹션이 2026-09-23에 은퇴하면서 값이 시연 1단계
                       라벨로 **이관**됐다(그 은퇴 주석). 다만 **첫 화면에는 없어졌다** —
                       이 페이지 순서 주석(선언문/시연을 3단계보다 위로 올린 대목)이 "약 15분 소요는
                       히어로 배지에 이미 있어 손실이 작다"고 적어 두었던 근거라, 그 주석도 같이 고쳤다.
                    🔴 「데스크탑」이 아니라 **「PC」**다(편집장 선택 2026-08-30) — 뜻은 같은데
                       두 자가 짧아 아래 폭 예산이 산다. 「모바일·데스크탑」은 390px에서도 2줄이었다.
                    ⚠️ 아이콘은 `MonitorSmartphone` — 한 아이콘 안에 모니터와 폰이 같이 있어
                       «둘 다»를 글자보다 먼저 말한다(`Smartphone` 하나면 PC 쪽이 안 읽힌다). */}
                {/* [2026-10-08 편집장] 「모바일·PC」 → **「15분 완성」**(360px 한 줄 폭 예산 — 「15분이면 한 권」·「15분이면 완성」은 360에서 2줄, 실측) — 약속이 «오늘 밤·잠들기 전»이 되면서
                    첫 화면에서 답할 질문이 다시 «얼마나 걸리나»가 됐다(FAQ 「약 15분 정도」와 같은 값). */}
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-primary-ink" />
                  {/* [2026-10-09 ADR-0067] 「15분 완성」 → 「1분이면 준비」 — 15분은 이제 «아이와 함께 만들기»만의 시간이다. */}
                  <span>1분이면 준비</span>
                </div>
                {/* ⚠️ 폭 예산 — 세 장 합 = 118.5 + 88.2 + **79.9** + 간격 20×2 = **326.6px**
                    (2026-08-30 CDP 실측, 「모바일·PC」로 바꾼 뒤 값. 종전 340.8px).
                    · 390px 기기: 가용 358px → 1줄 ✅ (여유 31.4px)
                    · 360px 기기(갤럭시): 가용 328px → **1줄** ✅ (여유 **1.4px**)
                    · 320px 기기: 가용 288.1px → 2줄(행 높이 48px) — 종전과 같다
                    🔴 **여유가 1.4px다 — 360px에서는 사실상 딱 맞다.** 배지를 더 넣거나 문구를
                       한 글자라도 늘리면 갤럭시가 즉시 2줄로 돌아간다. **바꿀 때 360과 390 둘 다에서 잰다.**
                    🔴 **이 줄이 `text-sm sm:text-base`인 이유가 폭 예산이다**(2026-08-30 편집장 확대).
                       랜딩 전반을 한 계단 올리면서 이 배지도 16px로 올렸다가 **편집장이 모바일만
                       물렸다** — 16px에서는 세 장 합이 318.1px라 20px 간격으로 390에서도 2줄이 되고,
                       1줄을 지키려면 간격을 4px까지 좁혀야 했다(실측). 데스크탑은 폭이 남아 16px 그대로다.
                    🔴 **`sm:font-bold`도 같은 이유로 데스크탑 전용이다**(편집장 2026-08-30).
                       굵기는 폭을 늘린다 — 여유 1.4px인 360px에서 볼드를 걸면 즉시 2줄이 된다.
                       즉 **모바일 14는 «안 키운 것»이 아니라 «키울 자리가 없는 것»이다.** */}
              </div>

              {/* [릴스→랜딩 다리 2026-10-06 편집장 확정] Step 3에 있던 속마음 질문 한 장을
                  첫 화면으로 올렸다 — 종전엔 그 증거가 Step 3 시연에만 있어 스크롤해야 만났다.

                  ⚠️ **[2026-10-07 편집장 6차] 이 자리(배지 바로 아래)에서 내렸다.** 지금은
                     **샘플 보기 진입점 바로 아래**에 선다 — 아래 두 자리(`lg:hidden` 알약 /
                     `hidden lg:flex` 표지 스택)가 그것이고, 둘 다 그 버튼과 **한 `w-fit` 칸에
                     묶어** 버튼과 이 줄이 서로의 가운데를 공유하게 했다.
                     종전 순서 계약은 「약속(큰 글씨) → 증거(이 카드) → 구경 → 만들기」였고,
                     지금은 **「약속 → 구경 → 증거 → 만들기」**다 — 구경하라는 말 바로 밑에서
                     «무엇을 구경하게 되는지»를 한 줄로 보여 주는 자리가 됐다. */}

              {/* [2026-08-30 편집장] **모바일·태블릿 전용 샘플 진입점.**
                  아래 표지 스택이 `lg` 전용이라 1024 미만에는 「이런 동화책이 완성돼요」로 가는 길이
                  히어로에 **하나도 없었다** — 데스크탑만 표지를 눌러 내려갈 수 있었다.
                  표지는 데려오지 않는다: "모바일은 텍스트 다음에 생성 폼이 바로 와야 퍼널이 안
                  늘어진다"는 기존 결정(아래 주석)을 지키고 **문구만** 둔다.
                  자리는 **신뢰 배지 바로 아래**(편집장 2026-08-30 — 한 번 배지 위로 올렸다가
                  되돌렸다). 히어로 카드(생성 폼)보다는 위여야 «먼저 구경»이 성립한다.
                  🔴 **히어로 신뢰 블록은 한 톤이다 — 아이콘 3 + 이 배지 + 데스크탑 캡션 배지**
                     (편집장 확정 2026-08-30, 후보 4안을 한 덩어리로 렌더해 고른 값):
                     · 아이콘 = `text-primary-ink`(진한 피치) — 종전 `text-secondary`(민트)
                     · 배지 면 = `--peach/20` · 배지 잉크 = `--hero-ink`(깊은 코코아)
                     · **두 뷰포트 같은 값이다.** 모바일만 민트로 두던 분기는 여기서 사라졌다.
                  🔴 **잉크가 `--primary-ink`(코랄)가 아니라 `--hero-ink`인 이유는 대비다.**
                     피치 면 위에서 코랄 잉크는 **4.56:1**(AA 4.5, 여유 0.06)이라 알파를 한 칸만
                     올려도 미달로 떨어진다. 코코아로 내리면 **12.15:1** — 보기엔 거의 같은데
                     여유가 세 배가 된다. `--hero-ink`는 코랄 CTA 위 글자가 쓰는 짝 잉크라
                     새 값을 만든 것도 아니다.
                  🔴 **«짝 잉크» 규칙** — 색 면을 쓸 때 면과 잉크는 같은 계열의 쌍이어야 한다.
                     면을 바꾸면 잉크도 그 계열의 짝으로 **같이** 옮긴다. 면만 갈아 끼우면
                     대비부터 무너진다(위 4.56:1이 그 사고였다).
                  🔴 물린 안 둘: `--primary` 워시(코랄이 첫 화면에 네 번 쌓임) · 민트(모바일에선
                     좋았지만 데스크탑에선 표지 3권 위로 색이 네 번째로 얹혀 튄다).
                  🔴 **따뜻한 면을 두 번 물렸다. 되살리지 말 것.**
                     ① `--primary` 워시 → 지면·상단바 CTA·h1 둘째 줄까지 코랄이 네 번 겹쳐 첫 화면이
                        분홍으로 읽혔다.
                     ② `--peach/20` + 코랄 잉크 → 이 페이지의 **승인된 피치 칩은 전부
                        `text-foreground` 잉크**와 짝이라(무대 배지 `/15` · 과정 메타 `/20`) 팔레트에
                        없는 조합이었다. 대비도 4.56:1로 후보 중 최저였다.
                  🔴 **«짝 잉크» 규칙** — 색 면을 쓸 때 면과 잉크는 같은 계열의 쌍이어야 한다
                     (민트면 `--mint-foreground`, 스카이면 `--sky-foreground`). `MomentsList` 킥커가
                     세운 규칙이고, ②가 정확히 이걸 어긴 조합이었다. 면 색을 바꿀 때 잉크를 그대로
                     두면 대비부터 무너진다.
                  🔴 히어로에서 **유일한 찬색**이다. 그래서 코랄 CTA와 안 싸우고 눈에 먼저 걸린다 —
                     의도된 것이니 «히어로 톤에서 튄다»는 이유로 되돌리지 말 것. */}
              {/* 🔴 **버튼과 속마음 줄은 한 칸이다**(편집장 6차 「그 버튼에 중앙정렬」).
                  `w-fit` + `items-center`라 둘이 **서로의 가운데**를 공유한다 — 칸 자체는
                  종전 버튼이 쓰던 위치 규칙(`mx-auto sm:mx-0`)을 그대로 물려받아 폰에서는
                  가운데, `sm`부터는 왼쪽에 선다. 그래서 어느 폭에서도 둘의 관계가 안 변한다.
                  ⚠️ 위치·바깥 여백 클래스가 **버튼에서 이 칸으로 올라왔다** — 버튼에 다시
                     `mx-auto`나 `mt-3`을 붙이면 두 겹이 돼 간격이 어긋난다. */}
              {/* 🔴 **[2026-10-07 편집장] 폰에도 표지를 데려왔다** — 「모바일에서도 리틀테일 샘플
                  그림 있는 거, 데스크탑에 있는 거처럼 그거 모바일에도 넣어두자」.
                  바로 아래 `hidden lg:flex` 블록의 주석이 「데스크탑 전용: 모바일은 텍스트 다음에
                  생성 폼이 바로 와야 퍼널이 안 늘어진다」고 적어 둔 그 결정을 **편집장이 뒤집은
                  것**이다 — 「그림책을 파는 첫 화면에 그림이 0장」(2026-07-25 감사 L·1)이라는
                  원래의 지적이 폰에서는 **아직 안 풀려 있었다**: 데스크탑만 그 감사의 처방을
                  받았고 주 트래픽인 폰은 알약 하나로 남아 있었다.
                  ⚠️ 그래서 **퍼널이 그만큼 길어진다는 것은 사실이고 의도된 비용이다.** 되돌리려
                     들면 위 두 판정(감사 L·1 / 이 지시)을 같이 읽을 것.
                  🔴 데스크탑과 **같은 물건·같은 UI**다 — 같은 `SAMPLE_BOOKS`·같은 겹침(−20px)·
                     같은 반짝임·같은 알약. **크기만** 다르다(데스크탑 192 → 폰 108 / sm 132).
                     ⚠️ 데스크탑 쪽은 같은 날 **148 → 192로 한 번 커졌다**(PR#1617). 두 값이 한
                        쌍은 아니지만 — 폰은 폭 예산이 따로다(아래) — 아래 블록을 고칠 때 이
                        블록도 같이 본다. 둘이 «같은 UI»라는 계약은 크기가 아니라 **형태**다.
                  ⚠️ 폭 예산: 390에서 3×108 − 겹침 40 = **284px**(가용 358). sm(640)에서는
                     3×132 − 40 = 356px. 키우려면 이 수부터 다시 잰다.
                  ⚠️ 데스크탑과 달리 hover가 없다 — 「눌러도 된다」는 **알약이 혼자 진다**
                     (그래서 표지를 알약과 **한 버튼**으로 묶었다. 표지만 누르면 아무 일도
                     안 일어나는 상태를 만들지 말 것).
                  🔴 **접근성 이름 = 보이는 글자 그대로**(WCAG 2.5.3 Label in Name).
                     `aria-label` 자체는 있어야 한다 — 없으면 표지 3장의 `alt`가 이름에 섞여
                     「꼬마 요정을… 성 꼭대기의… Little Tale로 만든…」이 된다.
                     ⚠️ 아래 데스크탑 쌍둥이는 **다른 문장**(「완성된 동화책 샘플 보기」)이라
                        보이는 글자와 어긋나 있다 — 기존 결함이고 여기서는 복제하지 않았다. */}
              {/* ⚠️ **간격이 `mt-3`(12px)이 아니라 `mt-9`(36px)인 것은 표지가 들어왔기 때문이다**
                  (편집장 2026-10-07 「책이랑 위에 배지랑 너무 가깝다」). 종전 12px은 위가 배지 줄,
                  아래가 **알약 하나**였을 때의 값이다 — 글 다음에 글이 오면 12px로 충분했지만
                  지금은 아래가 «물건»(표지 3권)이라 같은 값이면 배지에 붙어 읽힌다.
                  표지를 들어내는 날 이 값도 함께 되돌린다. */}
              {/* 완성 동화책 증거 — 그림책을 파는 첫 화면에 그림이 0장이던 문제(2026-07-25 감사 L·1).
                  새 아트를 만들지 않고 기존 샘플 자산(3번째 섹션)을 히어로로 끌어올린다.
                  데스크탑 전용: 모바일은 텍스트 다음에 생성 폼이 바로 와야 퍼널이 안 늘어진다.
                  1-1에서 4.2cm 매직넘버를 걷어내 생긴 약 330px 공백이 이 자리다. */}
              {/* 깨진 영문 표지(sample-1·4)는 신규 생성 클린 표지(5·6·7)로 대체 (마케팅 감사 F2 + 2026-07-30 사용자 판정: 5권 스택 유지) */}
              {/* [2026-07-31] 장식 → 버튼. 구 상태는 `<img aria-hidden>` 3장이라 클릭도 포커스도
                  안 되는 순수 장식이었다. 이제 "이런 동화책이 완성돼요" 섹션으로 데려간다.
                  어포던스를 라벨이 아니라 **두 신호**로 나눠 준다:
                   · 대기 = 가운데 표지 위로 빛이 한 번 훑는다(ww-card-shimmer 재사용, ChoiceCards 선례).
                     18%만 지나가고 82%는 쉬어서 "로딩바"가 아니라 "가끔 반짝"으로 읽힌다.
                   · hover/focus = 겹친 3권이 부채처럼 펼쳐지며 뜬다.
                  둘은 역할이 달라(있다 vs 눌러도 된다) 겹치지 않는다.
                  모바일엔 hover가 없고 이 블록 자체가 lg 전용이라, 캡션 링크가 어포던스를 진다. */}
              {/* 🔴 알약 쪽과 **같은 패턴**이다(편집장 6차) — `w-fit` + `items-center`로 표지
                  스택 버튼과 속마음 줄이 서로의 가운데를 공유한다. `block` → `flex`로 바꾼
                  것뿐이라 표지 자체의 자리는 안 움직인다(버튼이 칸의 폭을 정한다). */}
              {/* [2026-10-08 랜딩 개편] 히어로 표지·속마음 카드 — 폰(아래)과 데스크탑(그 아래) 둘 다. */}
              {/* [2026-10-08 랜딩 재배치] 첫 화면엔 버튼 하나 — 누르면 맨 아래 «시작» 섹션의 폼으로 내려간다. */}
              {/* [2026-10-09 편집장 «랜딩 한 단계 시작»] 「오늘 밤 이야기 만들기」 버튼(→ 맨 아래 폼으로 스크롤) 자리에
                  **시작 폼 자체**가 온다. 테마 타일을 누르면 이 자리에서 주인공 카드(이름·모습 → 이야기 시작!)로 넘어간다.
                  근거: 광고 방문 98~99%가 시작 전 이탈 — 종전엔 스크롤 1번 + 화면 2장 + 입력 4개였다.
                  🔴 시작 폼은 **이 한 곳**뿐이다 — 아래 섹션의 버튼들은 여기로 올라온다(`creationRef`). 두 벌을 두면 단계 상태가 갈린다. */}
              </div>
              <div ref={creationRef} id="create" className="mt-8 lg:mt-0 scroll-mt-20 text-left lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-center">
                {/* [2026-10-09 편집장 «한/EN 토글은 단계 상자 위, 상자 밖에»] 두 단계 카드가 같은 자리의 토글을 공유한다. */}
                <div className="mb-2 flex justify-end">
                  <StartLangToggle language={language} setLanguage={setLanguage} />
                </div>
                {step === 1 && (
                  <QuickThemePicker
                    theme={theme}
                    language={language}
                    setLanguage={setLanguage}
                    onPick={(t) => { setTheme(t); handleThemePicked(); }}
                  />
                )}
                {step === 2 && (
                  <BookCreationCard
                    character={character}
                    setCharacter={setCharacter}
                    onNext={handleCharacterDone}
                    onQuick={(c) => handleCharacterDone(c, 'quick')}
                    stepCurrent={2}
                    finishLabel="이야기 시작!"
                    onBack={handleBackToStep1}
                    language={language}
                    setLanguage={setLanguage}
                  />
                )}
                {/* [2026-10-10 피드백 «아이 안전 콘텐츠 배지만으론 부족 — 구체 약속을 보여라»] 시작 카드 바로 아래 한 줄. */}
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground break-keep">
                  <Lock aria-hidden className="h-3.5 w-3.5 shrink-0" />
                  {language === 'en' ? 'Photos are never stored · Your books are private' : '사진은 저장하지 않아요 · 만든 책은 나만 봐요'}
                </p>
              </div>

            </div>

            {/* [2026-10-08 랜딩 재배치] 데스크탑 오른쪽 칸 = 표지 + 속마음 카드(종전 폼 자리). 폼은 맨 아래 «시작» 섹션으로. */}
              <div className="hidden lg:flex w-fit flex-col items-center justify-self-start lg:col-start-1 lg:row-start-2 lg:self-start">
                <div className="flex w-fit flex-col items-center">
                  {/* [2026-10-08 편집장] 표지를 누르면 **그 책이 바로 열린다**(샘플 팝업) — 종전 「샘플 동화책 보기」 버튼(아래 섹션으로
                      스크롤)을 걷었다. 가운데 권엔 손 배지로 «눌러도 된다»를 말한다. */}
                  <div className="flex items-end -space-x-5 xl:-space-x-6">
                    {SAMPLE_BOOKS.map((book, i) => (
                      <button
                        key={book.id}
                        type="button"
                        aria-label={`${book.authorName} 작가의 동화책 「${book.title}」 읽어보기`}
                        onPointerEnter={() => { const im = new Image(); im.src = book.coverImageUrl; }}
                        onClick={(e) => {
                          const r = e.currentTarget.getBoundingClientRect();
                          openSampleBook(book, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                        }}
                        className={cn(
                          'relative block rounded-xl transition-transform duration-300 ease-out hover:-translate-y-1.5 active:scale-[.97] motion-reduce:transition-none',
                          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                          i === 1 ? 'z-10 scale-[1.06]' : i === 0 ? '-rotate-6' : 'rotate-6',
                        )}
                      >
                        <SampleCoverArt book={book} sizeClassName="w-[148px] h-[148px] xl:w-[176px] xl:h-[176px]" />
                        {i === 1 && (
                          <>
                            <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl motion-reduce:hidden">
                              <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                            </span>
                            <span aria-hidden className="pointer-events-none absolute top-1 right-1 z-20 flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full bg-primary shadow-[0_6px_16px_rgba(0,0,0,.22)]">
                              <Pointer className="h-[15px] w-[15px] sm:h-[17px] sm:w-[17px] text-primary-foreground" strokeWidth={2.2} />
                            </span>
                          </>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
                {/* [2026-10-09 편집장] 데스크탑 표지 아래 속마음 카드는 걷는다(«히어로가 너무 많다»). 폰의 간단 카드는 그대로. */}
                {/* [2026-10-09 편집장] 표지 아래 한 줄 — «누르면 읽힌다»를 글로. 🔴 「아이들이 만든 책」이라고 쓰지 않는다:
                    샘플은 우리가 만든 것이고 작가 이름도 샘플용이다(표시광고 — 옛 「1,200+명」 배지를 걷은 것과 같은 이유).
                    「아이가 만들면 이런 책」은 «당신 아이의 책이 이렇게 된다»는 참인 말이다. */}
                <p className="mt-4 text-sm text-muted-foreground break-keep">
                  우리 아이가 주인공이면 이런 책이 돼요 · <span className="font-bold text-primary">눌러 보세요</span>
                </p>
              </div>
          </div>
        </div>
      </section>

      {/* [2026-10-10 편집장 «폰에서 샘플이 ①② 카드에 너무 붙어 답답하다 — 샘플이란 게 더 분명히, 완전히 새로운 섹션처럼»]
          폰에서는 샘플을 히어로에서 빼 **자기 섹션**(다른 바탕 띠 + 제목)으로 둔다. 표지 부채(겹침·기울임)는 그대로 —
          겹침은 문제가 아니었다(편집장). 데스크탑은 히어로 왼쪽 칸 그대로. */}
      <section className="lg:hidden border-y border-border/50 bg-[hsl(var(--muted)/0.45)] px-4 py-12" aria-label="샘플 동화책">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">샘플 동화책</span>
          <h2 className="mt-3 font-sans text-2xl font-bold tracking-tight text-foreground break-keep">
            우리 아이가 주인공이면{' '}<br />이런 책이 돼요
          </h2>
          <div className="mt-7 flex items-end -space-x-7">
            {SAMPLE_BOOKS.map((book, i) => (
              <button
                key={book.id}
                type="button"
                aria-label={`${book.authorName} 작가의 동화책 「${book.title}」 읽어보기`}
                onPointerEnter={() => { const im = new Image(); im.src = book.coverImageUrl; }}
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  openSampleBook(book, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
                }}
                className={cn(
                  'relative block rounded-xl transition-transform duration-300 ease-out hover:-translate-y-1.5 active:scale-[.97] motion-reduce:transition-none',
                  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  i === 1 ? 'z-10 scale-[1.06]' : i === 0 ? '-rotate-6' : 'rotate-6',
                )}
              >
                <SampleCoverArt book={book} sizeClassName="w-[34vw] h-[34vw] max-w-[140px] max-h-[140px]" />
                {i === 1 && (
                  <>
                    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl motion-reduce:hidden">
                      <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                    </span>
                    <span aria-hidden className="pointer-events-none absolute bottom-1 right-1 z-20 flex h-7 w-7 items-center justify-center rounded-full bg-primary shadow-[0_6px_16px_rgba(0,0,0,.22)]">
                      <Pointer className="h-[15px] w-[15px] text-primary-foreground" strokeWidth={2.2} />
                    </span>
                  </>
                )}
              </button>
            ))}
          </div>
          <p className="mt-5 text-sm text-muted-foreground break-keep">
            표지를 <span className="font-bold text-primary">눌러서 읽어 보세요</span>
          </p>
        </div>
      </section>

      {/* ========== 부모의 고민 → 우리가 푸는 방식 — [2026-10-08 랜딩] ==========
          타깃 고민 하나: «아이 마음을 알고 싶은데, 물어보면 대화가 안 된다.»
          «그냥 물으면 vs 아이가 만든 동화로 물으면»(LandingTalkSpread) → «“몰라” 대신, 아이 이야기가 나와요.» → 3단계.
          ⚠️ 아이 대답은 편집장 결정으로 지어낸 문안이다(실제 대답 수집 전) — 각 컴포넌트 머리 주석. */}
      {/* [2026-10-08 편집장 «모바일에서 히어로와 그 아래가 구분이 안 된다»] 크림(히어로) → 흰 물결 → 흰 «몰라» 섹션. */}
      <WaveDivider fillClass="fill-card" />
      <section className="bg-card px-4 sm:px-6 pb-14 sm:pb-16 pt-[37px] sm:pt-[46px]">
        <div className="max-w-[1000px] mx-auto">
          <h2 className="ww-hero-weight text-center font-sans text-3xl sm:text-4xl font-bold tracking-tight text-foreground break-keep">
            “몰라” 한마디에,{' '}<br className="sm:hidden" /><span className="bg-[linear-gradient(transparent_58%,hsl(var(--peach)/.55)_58%,hsl(var(--peach)/.55)_92%,transparent_92%)]">대화가 끝나죠?</span>
          </h2>

          {/* [2026-10-08 편집장] 대비는 아래 «그냥 물으면 vs 아이가 만든 동화로 물으면»이 진다 — 취소선 줄은 걷었다. */}
          <div className="mt-8">
            <LandingTalkSpread />
          </div>

          {/* [2026-10-08 편집장] 제목(고민) → 카드 두 장(장면) → 이 줄(해결). 제목 아래 설명 줄은 걷었다 — 답은 카드 뒤에 한 번. */}
          <div className="mt-10 text-center break-keep">
            <p className="ww-hero-weight font-sans text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {/* [2026-10-09 편집장] 폰에서는 「“몰라” 대신,」 / 「아이 이야기가 나와요.」 두 줄 — 쉼표 뒤에서 끊는다. sm+는 한 줄 그대로. */}
              “몰라” 대신,<br className="sm:hidden" />{' '}<span className="bg-[linear-gradient(transparent_58%,hsl(var(--peach)/.55)_58%,hsl(var(--peach)/.55)_92%,transparent_92%)]">아이 이야기가 나와요.</span>
            </p>
            <p className="mt-3 text-base sm:text-lg text-muted-foreground">
              자기가 주인공인 이야기니까,{' '}<br className="sm:hidden" />아이가 먼저 말을 꺼내요.
            </p>
          </div>

        </div>
      </section>

      {/* [2026-10-10 피드백 2건 «1분과 15분의 차이가 결과물인지 과정인지 헷갈린다» · «바쁜 평일 밤 vs 주말 교감»]
          [2026-10-10 편집장 «“같은 책” 이면 항상 같은 거 같다 · 아래 3단계 섹션이랑 똑같이 생겨 재미없다»]
          → «같은 책» 문구를 걷고 **누가 이야기를 고르는지**로 가른다. 흰 카드 격자(아래 3단계와 같은 모양) 대신
            밤하늘 판(1분) · 햇살 판(15분) 두 장 + 큰 숫자. 버튼은 위 시작 카드로 올라간다. */}
      <section className="bg-card px-4 sm:px-6 py-14 sm:py-16">
        <div className="max-w-[1000px] mx-auto">
          <h2 className="ww-hero-weight text-center font-sans text-2xl sm:text-3xl font-bold tracking-tight text-foreground break-keep">
            바쁜 밤엔 1분,{' '}<br className="sm:hidden" />주말엔 아이와 함께 15분
          </h2>
          <p className="mt-2 text-center text-sm sm:text-base text-muted-foreground break-keep">
            1분이면 부모님이, 15분이면 아이가 이야기를 골라요.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {([
              {
                night: true, Icon: Moon, when: '평일 밤 · 부모님 혼자', min: '1', title: '지금 바로 동화 받기',
                body: '아이 이름과 모습만 고르면(사진은 선택) 그림 동화책이 바로 나와요. 잠들기 전에 읽어 주세요.',
              },
              {
                night: false, Icon: Sun, when: '주말 · 아이와 함께', min: '15', title: '아이와 함께 만들기',
                body: '아이가 질문 10개에 답할 때마다 이야기가 갈라져요. 같은 아이도 고를 때마다 다른 이야기가 돼요.',
              },
            ] as const).map(({ night, Icon, when, min, title, body }) => (
              <button
                key={title}
                type="button"
                onClick={() => creationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                className={`group relative overflow-hidden rounded-3xl p-6 sm:p-7 text-left transition-transform hover:-translate-y-0.5 ${
                  night
                    ? 'bg-[linear-gradient(160deg,hsl(234_45%_24%),hsl(250_40%_32%))] text-white'
                    : 'bg-[linear-gradient(160deg,hsl(42_95%_86%),hsl(24_90%_84%))] text-[hsl(24_40%_18%)]'
                }`}
              >
                {night && (
                  <span aria-hidden className="pointer-events-none absolute inset-0 opacity-70 [background-image:radial-gradient(1.5px_1.5px_at_18%_22%,#fff,transparent),radial-gradient(1px_1px_at_72%_14%,#fff,transparent),radial-gradient(1.5px_1.5px_at_86%_58%,#fff,transparent),radial-gradient(1px_1px_at_40%_70%,#fff,transparent),radial-gradient(1px_1px_at_60%_38%,#fff,transparent)]" />
                )}
                <div className="relative flex items-start justify-between gap-4">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${night ? 'bg-white/15 text-white' : 'bg-white/60 text-[hsl(24_60%_30%)]'}`}>{when}</span>
                  <Icon aria-hidden className={`h-9 w-9 shrink-0 ${night ? 'text-[hsl(48_95%_75%)]' : 'text-[hsl(30_95%_50%)]'}`} />
                </div>
                <p className="relative mt-4 flex items-baseline gap-1 font-sans font-black leading-none tracking-tight">
                  <span className="text-6xl sm:text-7xl">{min}</span><span className="text-2xl sm:text-3xl">분</span>
                </p>
                <p className="relative mt-3 text-xl font-bold break-keep">{title}</p>
                <p className={`relative mt-1.5 text-sm leading-relaxed break-keep ${night ? 'text-white/80' : 'text-[hsl(24_30%_28%)]'}`}>{body}</p>
                <span className={`relative mt-4 inline-flex items-center gap-1 text-sm font-bold ${night ? 'text-[hsl(48_95%_75%)]' : 'text-[hsl(24_70%_35%)]'}`}>
                  시작하기 <ChevronRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* [2026-10-08 편집장 «위 섹션과 구분이 안 된다»] 3단계를 «몰라» 섹션에서 떼어 자기 띠에 둔다.
          바탕 = 따뜻한 모래색 — 위(크림)보다 한 톤 짙고 아래 시작 섹션(살구)보다 옅어, 크림 → 모래 → 살구로 저녁 톤이 이어진다. */}
      <section className="bg-[hsl(34_42%_93%)] px-4 sm:px-6 py-14 sm:py-16">
        <div className="max-w-[1000px] mx-auto">
            {/* [2026-10-08 편집장] «아이가 만든»을 보이는 자리 — 그림 없는 글 카드 셋(주어는 전부 «아이가»). */}
            <div>
              <h2 className="ww-hero-weight text-center font-sans text-2xl sm:text-3xl font-bold tracking-tight text-foreground break-keep">
                {/* [2026-10-09 ADR-0067] 「동화는 아이가 직접 만들어요」 → 지금의 두 길(1분 받기 · 함께 만들기)에 맞춘 순서. */}
                오늘 밤, 이렇게 읽어요
              </h2>
              <ol className="mt-7 grid gap-3 sm:gap-4 md:grid-cols-3">
                {([
                  ['아이 이름과 모습을 골라요', '사진을 넣으면 우리 아이 얼굴로 그려요(선택). 아이가 바로 그 책의 주인공이 돼요.'],
                  ['동화를 함께 읽어요', '바로 받아 읽어도 되고, 아이가 고르는 대로 이야기를 함께 만들 수도 있어요.'],
                  ['마지막 장에서 속마음을 나눠요', '완성된 책 끝에 속마음 질문이 있어요. 부모님은 아이 대답을 들으면 돼요.'],
                ] as const).map(([t, d], n) => (
                  <li key={t} className="flex gap-3 rounded-2xl bg-card p-4 sm:p-5 shadow-sm ring-1 ring-border/50 md:flex-col">
                    <span aria-hidden className="step-badge grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[hsl(var(--peach)/.5)] text-sm font-bold text-primary-ink">{n + 1}</span>
                    <div className="min-w-0">
                      <p className="font-bold text-foreground break-keep">{t}</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground break-keep">{d}</p>
                    </div>
                  </li>
                ))}
              </ol>
              {/* [2026-10-09 편집장] 이 섹션 아래 「오늘 밤 이야기 만들기」 버튼과 「15분이면 한 권 완성 · 미리보기 무료 · 완성할 때 9,900원」 줄을 걷었다 —
                  시작 폼이 첫 화면에 있고 맨 아래 「오늘 밤, 아이 속마음을 들어볼까요?」가 같은 역할(가격 고지 포함)을 한다. */}
            </div>
        </div>
      </section>

      {/* ========== 선언문 + 선택 시연 — 구 후기 자리(민트 블록)의 준법 대체 ========== */}
      {/* [2026-08-01] **히어로 바로 다음 자리**다(편집장 판정). 민트 배경과 위아래
          WaveDivider가 이 블록에 붙어 있으므로 배경도 함께 움직인다.

          현재 순서: 히어로 → **선언문+1단계(챗)** → 2단계(게임) → 3단계(책) → 4단계(낱말놀이)
          → 왜 → FAQ  [2026-09-23 과정 섹션 은퇴로 갱신 — 종전엔 시연 사이에 「과정(3단계)」이 끼었다]
          두 번에 걸쳐 올라왔다 — 7/31에 "왜"보다 위로, 8/1에 "과정"과 자리를 바꿨다.

          왜 이 자리인가: Meta 콜드 트래픽 부모의 첫 질문은 "이게 뭐 하는 건데?"인데,
          3단계 다이어그램보다 **시연이 그걸 훨씬 빨리 증명**한다.
          [2026-09-23] 그 다이어그램(HOW IT WORKS)은 **은퇴했다** — 시연 넷이 단계 번호를
          가져가면서 같은 4단계를 두 번 말하는 상태가 끝났다(아래 은퇴 주석). 이제 계단은
          주장(선언문) → 단계 넷(시연) → 근거(왜)다.
          대가: "3단계·15분"이라는 불안 해소 정보가 아래로 밀린다. 종전엔 **"약 15분 소요"가
          히어로 배지에 있어** 손실이 작다고 봤는데, 2026-08-30에 그 배지가 「모바일·PC」로
          교체되면서 **첫 화면의 시간 신호는 0이 됐다**(근거는 그 배지 주석 — 첫 질문이
          «얼마나 걸리나»에서 «내 기기에서 되나»로 바뀌었다는 편집장 판단). 시간 약속은 이제
          **FAQ 하나만** 진다([2026-10-08] 1단계 StepMark는 시연 섹션과 함께 빠졌다) — 그것마저 빼면
          제품이 소요 시간을 어디서도 말하지 않게 되므로, 손대기 전에 여기를 먼저 읽을 것.

          논지 순서도 맞다: 선언문이 **주장**이고 "왜"의 4카드가 **근거**인데,
          구 순서는 근거가 먼저 나오고 주장이 나중이라 거꾸로였다.

          ⚠️ 감사 F7("벤핏 주장 앞에 메커니즘을 먼저 보여줘야 믿긴다")과 표면상 부딪힌다 —
          주장이 메커니즘 섹션보다 앞서기 때문이다. 그런데 이 블록은 주장만 있는 게 아니라
          **바로 옆에 선택 시연**을 달고 있다. 즉 주장과 그 증거가 같이 도착하므로
          F7이 막으려던 것("근거 없는 클레임이 먼저 오는 것")은 일어나지 않는다.
          시연을 이 블록에서 떼어내면 그때는 F7 위반이 되므로, 떼지 말 것. */}
      {/* 🔴 후기 형식 금지: 별점·이름·나이·"후기"·"진짜" 라벨을 쓰면 표시광고법 리스크가
          되돌아온다(감사 F1). 약속 프레임으로만 쓴다.
          실사용자 후기(기명 동의) 확보 시 MomentsList 자리를 실후기로 교체. */}
      {/* [2026-10-08 편집장] 채팅 시연 섹션(«아이가 정하는 대로…»)은 뺐다. 모래(3단계) → 살구(시작) 물결 하나 —
          물결의 바탕을 위 띠와 같은 모래색으로 칠해야 사이에 크림 실금이 안 선다. */}
      <WaveDivider fillClass="fill-peach/50" className="bg-[hsl(34_42%_93%)]" />
      {/* ========== FINAL CTA ========== */}
      <section className="px-4 sm:px-6 py-14 sm:py-20 bg-peach/50">
        <div className="max-w-2xl mx-auto text-center">

          {/* [2026-08-14] **폰에서는 이 제목을 감춘다**(편집장 지시). `whitespace-nowrap`이라
              390px에서 한 줄이 지면보다 길었고, 바로 아래 문장과 버튼이 할 말을 이미 한다.
              nowrap을 푸는 대신 감추는 이유: 두 줄로 접으면 최종 CTA가 제목·부제·버튼 3층이
              되어 폰에서 버튼이 접힌 화면 밖으로 밀린다. */}
          {/* [실험 1-A · 2026-09-17] 첫 줄만 군에 따라 갈린다 — control 「무료로 시작해보세요.」 /
              price 「시작은 무료, 완성된 책 한 권 ₩9,900.」 둘째 줄은 같다. 문구·근거 = `landingPriceCopy.ts`.
              🔴 히어로는 두 군 모두 손대지 않는다(실험 레지스트리 주석).
              💡 `{' '}` 하나를 더했다 — 종전엔 `.<br/>카드`가 붙어 있어 데스크탑(`sm:hidden`으로 br이
                 사라지는 구간)에서 「시작해보세요.카드 등록」으로 마침표 뒤 공백 없이 이어졌다(1280 실측).
                 폰에서는 br이 줄을 바꾸므로 끝 공백은 보이지 않는다. */}
          {/* 버튼만 남긴다 — 하단 아이콘 캡션(시계·카드)과 우측 화살표 제거(2026-07-30 사용자 판정).
              "무료·결제 나중" 메시지는 바로 위 본문과 FAQ 가격 문항이 이미 전달한다. */}
          {/* [2026-10-09 한 단계 시작] 종전(10-08)엔 시작 폼이 여기 있었다 — 이제 첫 화면에 있고(creationRef),
              여기와 TopNav 「시작하기」는 그리로 올라간다. */}
          <h2 className="ww-hero-weight font-sans text-2xl sm:text-4xl font-bold tracking-tight mb-2 text-foreground break-keep">
            오늘 밤, <span className="bg-[linear-gradient(transparent_58%,hsl(var(--peach)/.55)_58%,hsl(var(--peach)/.55)_92%,transparent_92%)]">아이 속마음</span>을 들어볼까요?
          </h2>
          <p className="mb-6 text-sm sm:text-base text-muted-foreground break-keep">
            {/* [2026-10-09 ADR-0067] 두 길 모두에 참인 말 — 무료 범위는 길마다 달라 FAQ가 나눠 말한다. */}
            무료로 시작해요.{' '}<br className="sm:hidden" />전체 동화책은 9,900원이에요.
          </p>
          {/* [2026-10-09 한 단계 시작] 시작 폼은 첫 화면으로 올라갔다 — 여기선 그리로 데려간다(폼은 한 곳에만 둔다). */}
          <Button size="lg" variant="hero" onClick={scrollToCreation} className="text-lg px-8">
            <BookOpen className="w-5 h-5 mr-2" />
            오늘 밤 이야기 만들기
          </Button>
        </div>
      </section>
      <WaveDivider fillClass="fill-peach/50" flip />
      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-2xl mx-auto">
          <h2 className="font-sans text-3xl sm:text-4xl font-semibold text-center mb-8 text-foreground">자주 묻는 질문</h2>
          <div className="space-y-3">
            {/* 반론 해소 순서로 배열 — 가격·환불·데이터·중단이 빠져 있던 것을 확장(2026-07-29 마케팅 감사 F12·F6).
                🔒 무료 미리보기 "페이지 수"는 숫자로 쓰지 않는다(수량은 화면이 진실 — TermsConsent 불변식과 동일).
                가격은 DIGITAL_PRICE_LABEL 단일 소스만 사용. 환불 답변은 약관 제8조 요지와 일치해야 한다. */}
            {[
              /* [영어 챗 2026-09-01] 4~8세는 **한국어 기준**이다 — 늘어나는 것은 이야기 난이도가
                 아니라 «용도»다. 영어 본문은 같은 4~8세 이야기를 옮긴 것이라 오히려 쉽고(짧은 문장·
                 기초 어휘), 한국 아이에게는 그게 외국어라서 초등까지 열린다. 뒤집어 쓰면 안 된다 —
                 「영어판은 더 높은 연령용」은 없는 것을 파는 말이다.
                 ⚠️ 마지막 두 문장은 `EN_CHAT` 플래그와 **한 몸**이다(StoryDetailsCard.tsx:156과 같은 짝).
                    플래그를 끄면 챗이 한국어로 돌아가 「대화부터 책까지 모두 영어」가 거짓이 된다. */
              {
                q: '어떤 연령대에 적합한가요?',
                a: '한국어는 4~8세 아이들에게 가장 잘 맞아요. AI 친구가 쉬운 말로 질문하고, 아이가 직접 선택하며 이야기를 만들어가요. 영어를 선택하면 대화부터 책까지 모두 영어로 진행돼요. 초등 수준의 단어와 표현으로 구성해, 영어를 처음 시작한 초등학생도 부담 없이 읽을 수 있어요.',
              },
              {
                q: '어디까지 무료이고, 언제 결제하나요?',
                /**
                 * [Q3 페이월 Fix round 2 · Finding 2] 재검토가 "가장 소비자 영향이 큰 미방
                 * 오류"로 지목한 자리 — ON에서 "질문 전부/표지 미리보기까지 무료"가 남으면
                 * 부모가 "챗 전체가 공짜"로 오해하는데, 실제로는 대화 앞부분만 무료다
                 * (Terms §2 ON — 무료 구간 = 대화 앞부분). 8조 어휘를 그대로 재사용한다.
                 */
                a: isChatPaywallCopyEnabled()
                  /* [2026-10-09 ADR-0067] 두 길을 나눠 말한다 — 「지금 바로 받기」는 책 앞부분, 「함께 만들기」는 대화 앞부분.
                     🔒 장 수는 숫자로 쓰지 않는다(위 머리 주석 — 수량은 화면이 진실). */
                  ? `「지금 바로 동화 받기」는 동화책 앞부분을, 「아이와 함께 만들기」는 이야기 만들기 대화의 앞부분까지 무료로 즐길 수 있어요. 마음에 들면 그때 완성될 동화책 전체(모든 그림·읽어주기·책장 저장·링크 공유)를 ${DIGITAL_PRICE_LABEL}에 열 수 있어요. 카드 등록 없이 시작해요.`
                  : `캐릭터 만들기부터 이야기 만들기(질문 전부), 표지와 앞부분 미리보기까지 무료예요. 마음에 들면 그때 전체 동화책(모든 그림·읽어주기·책장 저장·링크 공유)을 ${DIGITAL_PRICE_LABEL}에 열 수 있어요. 카드 등록 없이 시작해요.`,
              },
              // [2026-08-07] 부모-아이 연결 축 보강. 구 답은 "혼자서도"에서 끝나 카드뉴스가 파는
              // 부모-아이 대화 프레임과 끊겼다(인스타 유입 부모가 "부모는 빠지세요"로 읽는다).
              // "그래서 어떻게 됐어?"는 마케팅 시그니처 질문(여러 편 반복·각인) — 랜딩 첫 상륙.
              // [2026-10-10] 두 길(부모님 혼자 1분 · 아이와 함께 15분)을 FAQ도 같은 말로.
              { q: '부모가 함께해야 하나요?', a: '「지금 바로 동화 받기」는 부모님 혼자 1분이면 끝나요. 「아이와 함께 만들기」는 곁에서 함께하면 가장 좋아요 — "그래서 어떻게 됐어?" 한마디만 보태 주면 아이의 이야기가 훨씬 커져요. 아이 혼자서도 할 수 있도록 AI 친구가 질문을 읽어주고 선택을 도와줘요.' },
              { q: '책이 완성되기까지 얼마나 걸리나요?', a: '「지금 바로 동화 받기」는 1분 안팎, 「아이와 함께 만들기」는 약 15분이에요. 어느 쪽이든 같은 그림 동화책(속마음 질문 포함)이 나와요. 함께 만들기는 중간에 멈춰도 답할 때마다 자동으로 저장되니, 책장의 "만들던 이야기"에서 언제든 이어서 만들 수 있어요.' },
              /* [TRU-P0-002] 구 답변("안전한 콘텐츠만 생성되도록 설계되어 있어요")은 경쟁사가 전부
                 쓰는 문장이라 정보량이 0이었다 — 무엇을 막는지 말하지 않으면 "구체적으로 못 말하는
                 건 없다는 뜻인가"로 읽힌다. 우리가 가진 가장 강한 카드는 **아이가 자유 텍스트를
                 못 넣는다**는 사실인데(선택형 버튼 + 구조화 질문 10개) 랜딩 어디에도 없었다.
                 Signal의 교훈 — 신뢰는 "우리가 무엇을 안 하는지"를 말할 때 생긴다. */
              /* [CS-P0-008] 마지막 절은 **링크여야 한다.** 종전엔 "알려주세요"라고 써 놓고
                 평문이라 알릴 곳이 없었다(제품 내 신고 경로 0건 · 푸터까지 스크롤해야 이메일).
                 지키지 못하는 약속은 신뢰를 **더** 깎는다 — 부모가 실제로 이상한 그림을 보고
                 "알려달라더니 알릴 데가 없네"를 겪는 순간 그 앞의 안전 설명 전체가 의심된다.
                 그래서 `a` 필드를 노드로 바꿔 이 한 절만 mailto로 만든다. */
              {
                q: 'AI가 만드는 내용이 안전한가요?',
                a: (
                  <>
                    이야기는 준비된 질문과 그림 카드로 진행돼요. 아이가 직접 쓰는 칸은 이름이나 "별 목걸이" 같은
                    짧은 말 몇 개뿐이고, 이야기의 방향은 고르는 방식이에요. 그림도 폭력·공포·무서운 장면이 나오지
                    않도록 차단해 두었고요. 그래도{" "}
                    <a
                      href={supportMailtoUrl({ topic: "content" })}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      이상한 부분을 보시면 알려주세요
                    </a>
                    {" "}— 바로 확인하고 고칩니다.
                  </>
                ),
              },
              /* ⚠️ **질문 길이 예산 = 약 20자** (편집장 2026-08-23). h3를 16px로 올린 뒤 이 질문만
                 25자여서 9장 중 한 장만 2줄로 접혔고, 그 카드만 82px(나머지 58px)이라 목록의
                 리듬이 깨졌다 — 편집장 반려. [2026-09-17 +1단] 질문이 **18px**(폰)·20px(데스크탑)이
                 됐고, 390px 실측으로 9장 전부 **60px 1줄**을 다시 확인했다(가장 긴 21자 포함).
                 18px에서의 안전 예산도 20자로 본다 — 21자가 아직 1줄이지만 여유는 16px 때보다 작다. 원문은 "그림 속 주인공이 페이지마다 달라지지 않나요?".
                 ⚠️ **20은 안전 예산이지 임계값이 아니다.** 아래 "만든 동화책은 어디에서 볼 수
                 있나요?"는 21자인데 한 줄로 든다(실측). 진짜 임계는 글자수가 아니라 **렌더 폭**이고
                 공백·문장부호가 좁아 글자수는 대리지표일 뿐이다. 20자 이내면 안 재도 되고,
                 넘기면 390px에서 직접 재라 — 카드가 58px면 한 줄, 82px면 두 줄이다.
                 🔴 "얼굴"이 아니라 **"모습"**이다. 답변 본문이 "주인공의 **모습**을 참조 그림으로
                 고정"이고, 캐릭터 일관성(절대룰 #8 characterLock)은 얼굴이 아니라 **옷·색까지**
                 포함한다 — 얼굴로 좁히면 질문이 우리 차별점을 과소진술한다(reviewer 2건 독립 지적).
                 편집장이 재가한 것은 "16px 유지 + 길이를 줄인다"이고 길이는 20자로 동일하다. */
              {
                q: '주인공 모습이 페이지마다 달라지나요?',
                // [Q3 페이월 Fix round 2] "무료 미리보기"는 결제 후에나 있는 화면이라
                // ON에선 확인할 곳이 없다 — 실제로 존재하는 무료 구간(대화 앞부분)을 가리킨다.
                a: isChatPaywallCopyEnabled()
                  ? '주인공의 모습을 참조 그림으로 고정해, 모든 페이지에서 같은 모습으로 그려지도록 만들고 있어요. 이야기 만들기 대화의 앞부분에서 직접 확인해 보세요.'
                  : '주인공의 모습을 참조 그림으로 고정해, 모든 페이지에서 같은 모습으로 그려지도록 만들고 있어요. 무료 미리보기에서 직접 확인해 보세요.',
              },
              {
                q: '환불이 되나요?',
                /**
                 * [Q3 페이월 2026-08-30] Terms.tsx 8조와 같은 사실을 말해야 한다 — 결제 즉시
                 * 열리는 건 "전체 책"이 아니라 "남은 이야기"다(ON). 8조 ON 문장과 같은 어휘
                 * ("남은 이야기 만들기와 완성될 동화책 전체" / "이야기 만들기 대화의 앞부분")를
                 * 그대로 재사용 — 새 표현을 만들지 않는다.
                 */
                a: isChatPaywallCopyEnabled()
                  ? '책이 완성되지 않거나 페이지가 누락되는 등 회사의 문제로 정상 열람이 어려운 경우에는 전액 환불해 드려요. 결제 즉시 남은 이야기 만들기와 완성될 동화책 전체의 이용 권한이 열리는 상품이라 그 외에는 환불이 제한되니, 이야기 만들기 대화의 앞부분에서 충분히 확인한 뒤 결제해 주세요.'
                  : '책이 완성되지 않거나 페이지가 누락되는 등 회사의 문제로 정상 열람이 어려운 경우에는 전액 환불해 드려요. 결제 즉시 전체 책이 열리는 디지털 상품이라 그 외에는 환불이 제한되니, 무료 미리보기로 충분히 확인한 뒤 결제해 주세요.',
              },
              { q: '아이의 개인정보는 안전한가요?', a: isChildPhotoEnabled()
                ? '아이 사진은 넣고 싶을 때만 써요. 폰에서 작게 줄이고 위치·촬영 정보를 지운 뒤 주인공 그림을 그리는 데만 쓰고, 그림이 나오면 바로 지워요 — 서버에 저장하지 않아요. 만든 동화책은 내 책장에서 나만 보고, 링크를 직접 보낼 때만 다른 사람이 볼 수 있어요. 광고·행태 추적 도구는 쓰지 않아요. 자세한 내용은 하단의 개인정보 처리방침에 있어요.'
                : '수집하는 정보를 최소한으로 유지하고, 광고·행태 추적 도구는 사용하지 않아요. 자세한 내용은 하단의 개인정보 처리방침에서 확인할 수 있어요.' },
              { q: '만든 동화책은 어디에서 볼 수 있나요?', a: '완성된 동화책은 언제든 내 책장에서 다시 읽을 수 있어요. 원하는 목소리를 선택해 읽거나 들을 수도 있어요.' },
            ]
              /* [2026-10-08 랜딩 개편 시연] 구매 판단 순서로 정렬 — 목록에 없는 문항은 뒤로. */
              .map((faq, idx) => ({ faq, rank: FAQ_ORDER.indexOf(faq.q) === -1 ? 100 + idx : FAQ_ORDER.indexOf(faq.q) }))
              .sort((a, b) => a.rank - b.rank)
              .map(({ faq }) => faq)
              .map((faq, i) => (
              <details key={i} className="group bg-card rounded-xl border border-border/60 overflow-hidden">
                <summary className="flex items-center justify-between gap-3 cursor-pointer list-none p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
                  {/* `text-sm`(14) → `text-base`(16) [2026-08-23]. h3가 18·16·14 세 크기로
                      갈려 있었고 FAQ만 14였다 — 같은 레벨이 세 크기면 크기가 위계를 못 말한다.
                      질문은 부모가 결제 직전에 훑는 줄이라 가장 작을 이유가 없다.
                      ⚠️ 16px는 2026-08-23 편집장 확정값이었고, [2026-09-17 조율판 회신 «+1단»]으로
                      **18px(`text-lg`)·데스크탑 20px**이 됐다. 조건은 그대로다 — 질문 길이 예산 약 20자
                      (위 배열 주석에 근거와 반례). 예산을 넘기면 카드 하나만 2줄이 되어 반려
                      사유가 되살아나므로, 문구를 늘릴 때는 390px에서 카드 높이를 직접 재라(1줄 = 60px). */}
                  <h3 className="font-semibold text-foreground text-lg sm:text-xl">{faq.q}</h3>
                  <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <p className="text-lg text-muted-foreground leading-relaxed px-4 sm:px-5 pb-4 sm:pb-5 -mt-1">{faq.a}</p>
              </details>
            ))}
          </div>
          {/* [2026-10-08] 다 읽고 내려온 부모의 마지막 행동 — 첫 화면과 같은 버튼·같은 문구로 시작 폼에 데려간다. */}
          <div className="mt-10 flex justify-center">
            <Button size="lg" variant="hero" onClick={scrollToCreation} className="text-lg px-8">
              <BookOpen className="w-5 h-5 mr-2" />
              오늘 밤 이야기 만들기
            </Button>
          </div>
        </div>
      </section>


      </main>

      <Footer />

      {/* 샘플북 팝업 — 열려 있을 때만 마운트되므로 닫힌 동안 책 데이터·이미지가 0바이트다. */}
      <SampleBookDialog
        book={sampleBook}
        open={sampleOpen}
        origin={sampleOrigin}
        onClose={() => setSampleOpen(false)}
      />
    </div>
  );
};

export default HomePage;
