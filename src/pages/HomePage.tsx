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
import { backMatterHeadline } from '@/lib/backMatterCopy';
import { isBookTalkEnabled } from '@/lib/bookTalkFlag';
import { trackFunnel, captureFunnelSource, experimentArm } from '@/lib/funnelClient';
import { finalCtaLead, midCtaCaption } from '@/lib/landingPriceCopy';
import { TopNav } from '@/components/TopNav';
import { BookCreationCard } from '@/components/BookCreationCard';
import { StoryDetailsCard } from '@/components/StoryDetailsCard';
import { StoryVarietyShowcase } from '@/components/StoryVarietyShowcase';
import { WaveDivider } from '@/components/WaveDivider';
import { StepMark, PlusMark } from '@/components/StepMark';
import { MomentsList } from '@/components/MomentsList';
import { ChoiceDemo } from '@/components/ChoiceDemo';
import { GamePlayDemo } from '@/components/GamePlayDemo';
import { GAME_DEMO_COPY } from '@/lib/gamePlayDemoCopy';
import { AppendixDemo } from '@/components/AppendixDemo';
import { HeroTalkCard } from '@/components/HeroTalkCard';
import { SampleBookDialog, type CoverOrigin } from '@/components/sample/SampleBookDialog';
import { SAMPLE_BOOKS, type SampleBook } from '@/lib/sampleBooks';
import { SampleCoverArt } from '@/components/sample/SampleCoverArt';
import { Footer } from '@/components/Footer';
import { useInViewOnce } from '@/hooks/useInViewOnce';

import { Button } from '@/components/ui/button';
import { BookOpen, ChevronRight, ChevronDown, Shield, MonitorSmartphone, Languages, MessagesSquare, ImageIcon, GraduationCap, BookOpenCheck } from 'lucide-react';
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

const HomePage = () => {
  const navigate = useNavigate();
  const { navigateTo } = useAppNavigation();
  const creationRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [character, setCharacter] = useState<Character | null>(null);
  const [theme, setTheme] = useState('');
  const [language, setLanguage] = useState('ko');
  /** UI에서 레벨 선택 제거 — 기본 sprout(4-6세). StoryStudio·API는 storyLevel || 'sprout' 폴백. */
  const defaultStoryLevel = 'sprout';
  /** 책 뒤 시연 섹션 제목 — 두 절 전부가 단일 소스에서 온다(`backMatterCopy.ts` · Task 17). */
  const backMatterHead = backMatterHeadline(isBookTalkEnabled());
  /**
   * 랜딩 가격 실험의 군(편집장 결정 1-A, 2026-09-17) — 마운트에 한 번 읽는다. 계측(`trackFunnel`)이
   * 찍는 `variant`와 **같은 함수**라 «본 문구»와 «집계된 군»이 어긋날 수 없다. 활성 실험이 없으면
   * `'none'` → 두 소비자(`finalCtaLead`·`midCtaCaption`)가 현행 문구를 돌려준다.
   */
  const [priceArm] = useState(() => experimentArm());

  const scrollToCreation = () => {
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
    setSampleOrigin(origin);
    setSampleBook(book);
    setSampleOpen(true);
  };
  /* 🔴 닫을 때 `sampleBook`을 비우지 않는다 — 비우면 퇴장 애니메이션과 포커스 복귀가
     같이 죽는다(`SampleBookDialog` 헤더 주석에 실측). `open`만 내린다. */

  const samplesRef = useRef<HTMLElement>(null);
  const scrollToSamples = () => {
    samplesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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

  const handleStep1Complete = useCallback(() => setStep(2), []);
  const { isLoggedIn, loading: authLoading } = useAuth();
  /**
   * 세션 해석이 끝나기 전에 시작을 누른 경우의 **예약**. 죽은 버튼으로 만들지 않고,
   * 확정되는 즉시 아래 effect가 이어서 진행한다(결제 시트의 `payModalPendingRef`와 같은 문법).
   */
  const pendingStartRef = useRef<{ finalTheme: string; finalLanguage: string } | null>(null);

  const handleStartStory = useCallback((finalTheme: string, finalLanguage: string) => {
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
    prefetchQ1Voice({ character, theme: finalTheme, level: defaultStoryLevel, variationSeed, language: finalLanguage });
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
  }, [navigate, character, authLoading, isLoggedIn]);
  // 세션이 확정되면 예약된 시작을 이어서 진행한다(체감 지연 없이).
  useEffect(() => {
    if (authLoading || !pendingStartRef.current) return;
    const p = pendingStartRef.current;
    pendingStartRef.current = null;
    handleStartStory(p.finalTheme, p.finalLanguage);
  }, [authLoading, handleStartStory]);

  const handleBackToStep1 = useCallback(() => setStep(1), []);

  return (
    <div className="min-h-screen bg-background">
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
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 sm:pt-10 lg:pt-6 pb-10 sm:pb-16 lg:pb-20">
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
          <div className="grid lg:grid-cols-[1fr,1.1fr] gap-8 lg:gap-14 items-start lg:items-center lg:min-h-[880px]">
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
            <div>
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
              <h1 className="font-sans text-4xl/[1.25] lg:text-5xl/[1.25] xl:text-[54px]/[1.25] font-bold tracking-tight text-foreground text-center sm:text-left">
                <span
                  className="ww-hero-weight inline-block animate-fade-in motion-reduce:animate-none"
                  style={{ animationDelay: '0ms', animationFillMode: 'backwards' }}
                >
                  동화를 읽는 아이에서,
                </span>
                <span
                  className="ww-hero-weight-grad block animate-fade-in motion-reduce:animate-none bg-gradient-to-r from-primary via-peach to-primary bg-clip-text text-transparent"
                  style={{ animationDelay: '150ms', animationFillMode: 'backwards' }}
                >
                  동화를 만드는 아이로.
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
                    🔴 시간 약속이 사라진 것은 아니다: **1단계 `StepMark`의 meta(「약 15분」)**와
                       FAQ(「약 15분 정도」)가 그대로 들고 있다. 종전엔 그 값을 HOW IT WORKS 섹션의
                       1단계 메타 칩이 졌는데, 그 섹션이 2026-09-23에 은퇴하면서 값이 시연 1단계
                       라벨로 **이관**됐다(그 은퇴 주석). 다만 **첫 화면에는 없어졌다** —
                       이 페이지 순서 주석(선언문/시연을 3단계보다 위로 올린 대목)이 "약 15분 소요는
                       히어로 배지에 이미 있어 손실이 작다"고 적어 두었던 근거라, 그 주석도 같이 고쳤다.
                    🔴 「데스크탑」이 아니라 **「PC」**다(편집장 선택 2026-08-30) — 뜻은 같은데
                       두 자가 짧아 아래 폭 예산이 산다. 「모바일·데스크탑」은 390px에서도 2줄이었다.
                    ⚠️ 아이콘은 `MonitorSmartphone` — 한 아이콘 안에 모니터와 폰이 같이 있어
                       «둘 다»를 글자보다 먼저 말한다(`Smartphone` 하나면 PC 쪽이 안 읽힌다). */}
                <div className="flex items-center gap-1.5">
                  <MonitorSmartphone className="w-4 h-4 text-primary-ink" />
                  <span>모바일·PC</span>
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
              <div className="lg:hidden mx-auto sm:mx-0 mt-9 flex w-fit flex-col items-center">
                <button
                  type="button"
                  onClick={scrollToSamples}
                  aria-label="Little Tale로 만든 샘플 동화책 보기"
                  className="group flex w-fit flex-col items-center rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                >
                  <div className="flex items-end -space-x-5">
                    {SAMPLE_BOOKS.map((book, i) => (
                      <span
                        key={book.id}
                        className={cn(
                          'relative block rounded-xl',
                          i === 1 ? 'z-10 scale-[1.06]' : i === 0 ? '-rotate-6' : 'rotate-6',
                        )}
                      >
                        <SampleCoverArt book={book} sizeClassName="w-[108px] h-[108px] sm:w-[132px] sm:h-[132px]" />
                        {i === 1 && (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl motion-reduce:hidden"
                          >
                            <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                  <span className="mt-5 flex w-fit items-center gap-1.5 rounded-full bg-peach/20 px-5 py-2.5 text-lg font-semibold text-hero-ink transition-colors group-hover:bg-peach/35">
                    Little Tale로 만든 샘플 동화책 보기
                    <ChevronRight className="w-[18px] h-[18px]" aria-hidden />
                  </span>
                </button>
                <HeroTalkCard />
              </div>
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
              <div className="hidden lg:flex mt-[88px] w-fit flex-col items-center">
                <button
                  type="button"
                  onClick={scrollToSamples}
                  aria-label="완성된 동화책 샘플 보기"
                  className="group block rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 focus-visible:ring-offset-4 focus-visible:ring-offset-background"
                >
                  {/* 겹침은 아래 섹션과 **같은 값**(−20px, 편집장이 조율판에서 고름 2026-09-04).
                      조율판은 세 칸 크기에 같은 겹침을 걸어 보여 주므로 여기만 다르면 «본 것»과
                      화면이 갈린다. ⚠️ 148px 칸에서 −20px은 비율이 커서 양옆 제목 끝이 가려진다
                      — 되돌릴 때는 섹션과 함께 움직일 것. */}
                  <div className="flex items-end -space-x-5">
                    {SAMPLE_BOOKS.map((book, i) => (
                      <span
                        key={book.id}
                        className={cn(
                          "relative block rounded-xl transition-transform duration-300 ease-out motion-reduce:transition-none",
                          i === 1
                            ? "z-10 scale-[1.06] group-hover:scale-[1.10] group-hover:-translate-y-[11px]"
                            : i === 0
                              ? "-rotate-6 group-hover:-rotate-[11deg] group-hover:-translate-x-4 group-hover:-translate-y-[7px]"
                              : "rotate-6 group-hover:rotate-[11deg] group-hover:translate-x-4 group-hover:-translate-y-[7px]",
                        )}
                      >
                        {/* 아래 섹션의 표지와 **같은 물건**이다 — 제목·작가명까지 같이 온다.
                            [2026-09-04] 종전엔 마케팅용으로 따로 만든 sample-5·3·2 였다. 그 셋은
                            여는 책이 없는 장식이라 «여기서 본 표지가 아래에도 없는» 상태였고,
                            아래 섹션이 진짜 책으로 바뀌면서 첫 화면만 다른 책을 보여주게 됐다.
                            ⚠️ 클릭 동작은 그대로 «아래 섹션으로 데려가기»다 — 히어로에서 팝업을
                               여는 안(3-C)은 편집장이 기각했다(시작 버튼과 클릭이 갈린다). */}
                        {/* 히어로도 제목·작가를 켠다 — 편집장이 조율판에서 「글자 켜는 최소 칸 96px」로
                            판정했다(2026-09-04).

                            🔴 **148 → 163px (1.1배)** — 편집장 2026-10-07.
                               같은 날 **1.3배(192px)로 한 번 갔다가 되돌린 값**이다(「동화책은 1.1배로
                               다시 바꾸자 … hero section만 바꾸는 거야」). 1.3배는 1024px(lg 시작점)에서
                               스택이 왼쪽 칼럼과 **폭이 같아져**(536 = 536) 여유가 0이었다 — 1.1배는
                               그 경계에 44px을 돌려준다. 되돌릴 때는 이 숫자 하나만 보면 된다.
                            ⚠️ **글자는 따로 안 건드린다.** `SampleCoverArt` 는 활자·배치를 전부
                               `cqw`(칸 폭 비례)로 잡고 `containerType: inline-size` 를 인라인으로
                               건다 — 칸만 키우면 제목·작가명이 **같은 비율로** 따라 커진다
                               (그 파일 머리말). px 를 따로 올리면 두 자가 갈린다.
                            ⚠️ 겹침(`-space-x-5` = −20px)은 **그대로 둔다.** 그 값은 아래
                               「이런 동화책이 완성돼요」 섹션과 **한 세트**로 편집장이 조율판에서
                               고른 것이다(2026-09-04) — 여기만 바꾸면 「본 것」과 화면이 갈린다.
                            💡 `StoryVarietyShowcase` 는 **안 건드렸다** — 그쪽은 자체 반응형 치수를
                               쓰고(112/148/124/236/264) 편집장 지시가 **「hero section만」**이었다. */}
                        <SampleCoverArt book={book} sizeClassName="w-[163px] h-[163px]" />
                        {i === 1 && (
                          <span
                            aria-hidden
                            className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl motion-reduce:hidden"
                          >
                            <span className="ww-card-shimmer absolute -inset-y-2 -left-1/2 w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                  {/* 코랄은 유지하되 **글자용 토큰**으로 (2026-08-23). `text-primary`는 면 색이라
                      12px 글자로 쓰면 종이 위 2.83:1이었다 — 클릭 어포던스를 주려던 색이
                      정작 안 읽혔다. `--primary-ink`는 같은 코랄 계열의 어두운 값이다. */}
                  <p className="mt-8 inline-flex items-center gap-1.5 rounded-full bg-peach/20 px-5 py-2.5 text-lg sm:text-xl font-semibold text-hero-ink transition-colors group-hover:bg-peach/35">
                    Little Tale로 만든 샘플 동화책 보기
                    <ChevronRight className="w-[18px] h-[18px] transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </p>
                </button>
                <HeroTalkCard />
              </div>

            </div>

            {/* Hero: 실제 캐릭터 생성 카드 (퍼널을 hero로) */}
            <div ref={creationRef} id="create" className="scroll-mt-20">
              {step === 1 && (
                <BookCreationCard character={character} setCharacter={setCharacter} onNext={handleStep1Complete} />
              )}
              {step === 2 && character && (
                <StoryDetailsCard
                  character={character}
                  theme={theme} setTheme={setTheme}
                  language={language} setLanguage={setLanguage}
                  onBack={handleBackToStep1}
                  onStartStory={handleStartStory}
                />
              )}
            </div>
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
          **바로 아래 1단계 `StepMark`의 meta**와 FAQ **둘만** 진다 — 그 둘 중 하나라도 빼면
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
      <WaveDivider fillClass="fill-mint/50" />
      <section className="py-12 sm:py-16 bg-mint/50 overflow-hidden">
        {/* ========== 브랜드 선언문 — 2026-09-23 삭제 (편집장 지시) ==========
            지운 것 = ①「AI가 정답을 만드는 시대, 아이에게 필요한 건 스스로 생각하는 힘이에요.」
                      ②「Little Tale은 아이의 상상이 펼쳐지는 순간을 만들어요.」(편집장 확정 2026-08-07)
            ②는 2026-07-31에 구 헤더(「이런 순간을 만들어요」)를 대신해 들어온 뒤 한 번 재저작(08-07)·
            한 번 폭 재조정(09-17, max-w 760→880)을 거친 문장이다. 지운 이유는 **문장의 결함이 아니라
            역할 충돌**이다: 시연 넷에 단계 번호가 붙으면서 이 자리가 「1단계」가 됐는데, 선언은 공정
            설명이 아니라 그 자리에서 읽히지 않는다. 편집장이 «역할 분리»(제목을 따로 세우기)를
            먼저 택했다가 같은 날 «삭제»로 다시 판정했다.

            🔴 **딸려 죽은 것**: 이 블록 전용 등장 모션 훅(`stmtRef`/`stmtInView` + 90ms 간격
               `animate-rise-in`)도 함께 걷었다 — 클래스만 지우면 관찰자가 남아 헛돈다(같은 사고를
               「왜」 그리드에서 2026-08-14에 이미 밟았고, 그때 훅째 걷어냈다).
            🔴 **논지 구조가 바뀐다**: 이 섹션 위쪽 순서 주석이 "주장(선언문) → 결과물 → 방법 → 근거"로
               계단을 설명했는데, **주장 층이 사라졌다.** 이제 랜딩은 히어로가 주장을 지고 시연 넷이
               곧바로 증명으로 들어간다. 되살릴 일이 생기면 문구·폭 계산·모션이 이 커밋 이력에
               통째로 남아 있다.
            ⚠️ 아래 순간 리스트(`MomentsList`)는 그대로다 — 「그래서 이런 게 남아요」는 선언문이 아니라
               시연의 짝이다. */}
        {/* [2026-07-31] 마퀴 → **좌 시연 · 우 순간** 2열.
            구 상태는 이 자리가 "약속 6줄"뿐이라 증거가 0이었다. 왼쪽이 아이가 실제로
            무엇을 하는지를 **재생해서 보여주고**(질문 → 카드 두 장 → 선택 → 그 선택이 만든
            문장), 오른쪽이 "그래서 뭐가 남는지"를 말한다. 시연 자산은 전부 실제 제품 것이다.

            2열은 **lg부터** — 데모가 최대 420px, 리스트가 ~380px라 md(768)에서 2열로 쪼개면
            둘 다 찌그러진다.
            **모바일은 순간 리스트를 아예 감춘다**(편집장 판정) — 세로가 길어지고,
            데모 하나만으로 이 섹션의 일이 성립한다. */}
        {/* 🔴 여기 있던 `h-9 sm:h-11` 간격자는 **걷었다**(편집장 2026-09-23 「step 2·3에 비해
            step 1 글자 위의 공백이 너무 크다」). 그건 삭제된 브랜드 선언문과 시연 사이의
            간격이었는데, 선언문이 사라지자 섹션 패딩 위에 그대로 얹혀 이 단계만 36~44px 더
            내려가 있었다. 지금은 형제 둘과 같이 섹션 `py-12 sm:py-16`만 진다. */}
        {/* [2026-09-23] 1단계 머리. 선언문이 삭제되면서 이 제목이 **이 섹션의 h2**가 됐다 —
            형제 셋(2·3·4단계)과 태그도 크기도 같다(`text-3xl sm:text-4xl`). 잠깐 h3·24/30px이었던
            것은 위에 선언문 h2가 서 있던 동안의 조치이고, 그 h2가 사라진 지금은 예외를 둘 근거가
            없다(같은 파일 「섹션 제목 여덟 개 중 하나만 크면 그건 위계가 아니라 예외」와 같은 규율). */}
        <div className="max-w-[880px] mx-auto px-6 text-center">
          <StepMark num={1} />
          {/* 제목은 **쉼표(절 경계)**에서 끊는다 — 그냥 두면 폰에서 어절 아무 데서나 감긴다
                (편집장 2026-09-23). span을 `block↔inline`으로 토글하는 방식은 이 파일이 줄곧 쓰던
                것이다: 문장은 하나로 유지되어 낭독도 안 끊기고, 넓은 화면에서는 사이 공백이
                자연스럽게 살아난다(`<br class="hidden">`은 브라우저마다 취급이 달라 쓰지 않는다).
                🔴 전환점이 `sm`(640)이 아니라 **`md`(768)**인 이유: 640~767 구간에서도 제목은 이미
                   36px(`sm:text-4xl`)인데 컨테이너 텍스트 폭이 592px라 한 줄에 못 든다 — `sm`으로
                   끊으면 그 구간이 다시 어절에서 감긴다. */}
          {/* 🔴 `leading-[1.5]`·`tracking-tight`을 걷었다 — 삭제된 브랜드 선언문 h2가 쓰던 값이
              이 제목에 딸려 와 있었다. 그 결과 폰에서 이 제목만 줄높이 45px(형제 셋은 36px)로
              벌어져 있었다(실측 2026-09-23). 형제와 **같은 토큰**이어야 넷이 한 줄로 읽힌다. */}
          <h2 className="mt-4 font-sans text-3xl sm:text-4xl font-semibold text-foreground break-keep">
            <span className="block md:inline">아이가 고른 대로,</span>{' '}
            <span className="block md:inline">이야기가 달라져요.</span>
          </h2>
        </div>
        <div className="h-7 sm:h-9" aria-hidden />
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-9 lg:gap-14 items-center">
          <ChoiceDemo />
          <div className="hidden lg:block">
            <MomentsList />
          </div>
        </div>
      </section>
      <WaveDivider fillClass="fill-mint/50" flip />

      {/* ========== SAMPLE SPREADS — 완성되면 이런 동화 (스택 회전/스와이프) ========== */}
      {/* 귀속 카피 수정: pre-launch라 "아이들이 직접 만든"은 허위 귀속 — 결과물 약속형으로 전환.
          깨진 표지(sample-1·4)·중복(sample-2 2회) 제거 → 클린 2장 (2026-07-29 마케팅 감사 F1·F2). */}
      {/* scroll-mt-20 = 히어로 샘플북 버튼으로 내려올 때 sticky TopNav 아래로 파묻히지 않게 하는 여백 */}
      <section ref={samplesRef} id="samples" className="scroll-mt-20 px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-[1100px] mx-auto">
          <div className="text-center mb-8 sm:mb-12">
            {/* `mb-2`가 있었다 — 부제와의 간격이었고, 그 부제를 걷어낸 지금은 빈 여백이다 */}
            <StepMark num={2} />
            {/* [2026-09-23 편집장 확정] 「이런 동화책이 완성돼요.」 → 현행.
                구 제목은 **지시어로 시작**해(「이런」) 바로 아래 표지 스택을 가리키는 캡션에 가까웠다.
                단계 번호가 붙으면서 이 자리는 «3단계가 무엇인가»를 말해야 하므로, 앞 단계(대화)와
                결과(책 한 권)를 한 문장으로 잇는 쪽으로 다시 썼다. */}
            {/* 제목은 **쉼표(절 경계)**에서 끊는다 — 그냥 두면 폰에서 어절 아무 데서나 감긴다
                (편집장 2026-09-23). span을 `block↔inline`으로 토글하는 방식은 이 파일이 줄곧 쓰던
                것이다: 문장은 하나로 유지되어 낭독도 안 끊기고, 넓은 화면에서는 사이 공백이
                자연스럽게 살아난다(`<br class="hidden">`은 브라우저마다 취급이 달라 쓰지 않는다).
                🔴 전환점이 `sm`(640)이 아니라 **`md`(768)**인 이유: 640~767 구간에서도 제목은 이미
                   36px(`sm:text-4xl`)인데 컨테이너 텍스트 폭이 592px라 한 줄에 못 든다 — `sm`으로
                   끊으면 그 구간이 다시 어절에서 감긴다. */}
            <h2 className="mt-4 font-sans text-3xl sm:text-4xl font-semibold text-foreground break-keep">
              <span className="block md:inline">대화가 끝나면,</span>{' '}
              <span className="block md:inline">동화책 한 권이 남아요.</span>
            </h2>
            {/* 🔴 부제 없음 — **두 번 지웠다.** [2026-08-06] 표지 스택이 곧 증거라 설명이
                겹쳐서, [2026-08-29] 되살렸다가 편집장이 다시 걷어냈다("이거 삭제").
                수(6·24)는 사라진 게 아니라 **자리를 옮겼다** — 테마 목록 바로 위, 그 수가
                가리키는 물건 옆으로(`StoryVarietyShowcase`의 `StoryVarietyCounts`).
                제목 아래에 세 번째로 되살리지 말 것. */}
          </div>
          {/* [2026-08-29 개편] 5권 회전 스택 → **좌 표지 3권 / 우 다양성 워딩 + 테마 6종** 2단.
              5→3은 2026-07-30 「5권 스택 유지」 판정을 뒤집는다. 근거: 이 섹션이 2단이 되면
              표지가 받는 폭이 절반(≈460px)인데 그 스택은 **최소 1008px**를 요구해
              (SampleSpreadStagger.tsx 실측 주석) 구조적으로 양립하지 않는다.
              표지 3장 = 신규 생성 클린 세트(5·6·7). 2·3은 히어로 스택이 계속 쓴다. */}
          {/* 표지를 누르면 팝업으로 **그 책**이 열린다(라우트 이동 없음). 근거·주의 = 그 파일 헤더. */}
          <StoryVarietyShowcase books={SAMPLE_BOOKS} onOpen={openSampleBook} />
        </div>
      </section>

      {/* ========== APPENDIX DEMO — 책을 덮은 다음에 남는 것 ========== */}
      {/* [2026-08-06] 랜딩의 세 번째 시연. 순서가 곧 제품의 순서다:
          ①민트 섹션 = 아이가 **말한다**(ChoiceDemo) → ②위 섹션 = 그게 **책이 된다** →
          ③여기 = 그 책에서 **낱말이 남는다**. 부록은 그전까지 랜딩 노출이 0건이었다.

          🔴 형식이 ①과 달라야 한다(편집장 결정 1-B). ①은 세로로 자라고 여기는 제자리에서
             갈아 끼워진다 — 근거·구현은 `AppendixDemo.tsx` 헤더 주석.

          배경 = **sky(파랑)**. 종전 크림이었는데 편집장 색 재배치(2026-08-06)로 과정 섹션이
          쓰던 파랑을 이 섹션이 받았다 — 과정은 피치, "왜"는 보라로 내려간다. wave fill은
          반드시 인접 섹션 배경과 같은 값(이 파일 공통 규칙). */}
      <WaveDivider fillClass="fill-sky/50" />
      <section className="px-4 sm:px-6 py-12 sm:py-16 bg-sky/50">
        <div className="max-w-[1100px] mx-auto">
          {/* 제목-시연 간격 +50%(32/40 → 48/60px, 편집장 2026-08-06). 부제가 없어 제목이
              바로 시연에 붙었고, 그래서 시연이 제목의 일부처럼 읽혔다. */}
          <div className="text-center mb-12 sm:mb-[60px]">
            {/* 부제 없음 — 설명은 시연이 한다(편집장 2026-08-06: 부제 삭제, 제목은 "덮어도").
                🔴 이 섹션 카피에 "책에 나온 낱말" 금지 — 부록 낱말은 본문 추출이 아니라
                   테마·배경 기반 선택(`selectAppendixWords`). 승인 표현은 "이 책 전용",
                   금지어 원본 = `checkoutProduct.ts`의 `APPENDIX_WORD_BANNED_PHRASES`. */}
            <StepMark num={3} />
            {/* 제목은 **쉼표(절 경계)**에서 끊는다 — 그냥 두면 폰에서 어절 아무 데서나 감긴다
                (편집장 2026-09-23). span을 `block↔inline`으로 토글하는 방식은 이 파일이 줄곧 쓰던
                것이다: 문장은 하나로 유지되어 낭독도 안 끊기고, 넓은 화면에서는 사이 공백이
                자연스럽게 살아난다(`<br class="hidden">`은 브라우저마다 취급이 달라 쓰지 않는다).
                🔴 전환점이 `sm`(640)이 아니라 **`md`(768)**인 이유: 640~767 구간에서도 제목은 이미
                   36px(`sm:text-4xl`)인데 컨테이너 텍스트 폭이 592px라 한 줄에 못 든다 — `sm`으로
                   끊으면 그 구간이 다시 어절에서 감긴다. */}
            {/* 제목 **두 절 전부** = `backMatterHeadline()`(Task 10 → Task 17) — OFF는
                「책을 덮어도, 낱말놀이가 남아요.」로 오늘과 byte-identical, ON은
                「책이 끝나도, 아이의 이야기는 계속돼요.」(편집장 2026-10-01 확정 문구).
                🔴 첫 절을 여기 리터럴로 되돌리지 말 것 — ON은 **문장째** 다르다(그 근거는
                   `backMatterCopy.ts`의 함수 주석). 한 문장이 두 파일에 반씩 살면 플래그를
                   켜는 날 앞뒤 절이 서로 다른 세대의 문구로 붙는다. */}
            <h2 className="mt-4 font-sans text-3xl sm:text-4xl font-semibold text-foreground break-keep">
              <span className="block md:inline">{backMatterHead[0]}</span>{' '}
              <span className="block md:inline">{backMatterHead[1]}</span>
            </h2>
          </div>
          <AppendixDemo />
        </div>
      </section>

      {/* [4-2 섹션 리듬] 팔레트를 섹션마다 나눠 준다 — 구 상태는 3개 섹션이 전부 같은
          bg-secondary/15(민트) 하나여서 "색을 다루는 제품이 색이 없다"로 읽혔다(감사 L·4).
          wave fill은 반드시 인접 섹션 배경과 같은 값이어야 이음매가 안 보인다.
          [2026-08-06 색 재배치] 낱말놀이=파랑 · 과정=크림+피치 포인트 · 왜=초록(민트).
          [2026-09-23] **과정 섹션 은퇴** — 크림 한 구간이 통째로 빠져 낱말놀이(파랑) 다음이
          바로 왜(민트)다. 그래서 하늘색→민트를 물결 하나가 혼자 잇는다(바로 아래).
          왜 섹션은 보라로 한 차례 갔다가 같은 날 초록으로 정정됐다(그쪽 주석 참조). */}
      {/* 하늘(낱말놀이) → 크림(게임) 이음매. **2026-09-23에 두 번 움직였다**: 은퇴한 과정
          섹션의 것이라 한 번 걷었다가, 같은 날 게임 시연이 그 자리로 오면서 되살렸다.
          ⚠️ 종전의 `hidden sm:block`은 **붙이지 않는다** — 과정 섹션은 폰에서 숨었지만 게임
             시연은 전 구간에 뜬다. 폰에서만 물결을 빼면 하늘색이 크림으로 맨살로 끊긴다. */}
      <WaveDivider fillClass="fill-sky/50" flip />
      {/* ========== PLUS — 게임 시연 (번호 밖 · 번외) ========== */}
      {/* [2026-08-29] 랜딩의 시연 하나. 그전까지 랜딩에 «게임»이라는 말이 **0건**이었다.

          🔴 **자리 = 낱말놀이 다음, 번호 밖**(편집장 2026-09-23 「부모들한테는 게임이 후순위일
             것 같아서」). 시연은 Step. 1 챗 → Step. 2 책 → Step. 3 낱말놀이로 **셋만** 번호를
             달고, 게임은 `PlusMark`가 받는다.
          🔴 **이 재편이 오래된 사실 충돌을 같이 푼다.** 제품의 실제 시간 순서는 챗 → 게임 → 책이다
             (24슬롯이 전부 `afterQuestion: 5`라 아이는 책이 만들어지기 훨씬 전에 게임을 만난다).
             그래서 게임에 번호를 달면 **책이 게임보다 먼저**라고 말하게 되는데 그건 거짓이었다.
             번호에서 빼면 그 주장 자체가 사라진다 — 번외는 순서를 주장하지 않는다.
          ⚠️ **배치는 2026-08-29에 한 번 뒤로 옮겼다가 되돌린 적이 있다**(같은 날 두 판정). 옮긴
             이유는 «게임이 앞에 나오면 교육적인 것이 묻힌다»였고, 되돌린 뒤에는 그 부담을
             **카피가 졌다**(그래서 제목이 «게임이 있다»가 아니었다). 이번 이동은 그때와 달리
             **카피가 아니라 위계**가 진다 — `PlusMark`가 번호 밖에 선다. 되돌릴 일이 생기면
             그 세 판정을 같이 읽을 것.

          🔴 형식이 형제들과 달라야 한다 — 챗은 세로로 자라고, 부록은 제자리에서 장을 넘기고,
             여기는 화면 하나가 통째로 갈린다. 근거·구현은 `GamePlayDemo.tsx` 헤더.

          🔴 카피는 `gamePlayDemoCopy.ts`가 단일 출처다. **여기서 문구를 새로 쓰지 말 것** —
             금칙 4종(배경 선택·학습효과·후기형식·무조건 종료 약속)을 `gamePlayDemoCopy.test.ts`가
             지키는데, 그 가드는 이 파일의 한글 리터럴까지 훑는다.

          배경 = **기본(크림)**. 위(낱말놀이)가 하늘색이고 아래(왜)가 민트라 **위아래 물결을 둘 다
          이웃이 진다** — 위는 `fill-sky/50 flip`, 아래는 민트 물결이다.
          ⚠️ 종전에는 이 섹션이 챗 바로 다음(크림↔크림 사이)이라 **물결이 하나도 없었다.** 자리를
             되돌리면 그 두 물결도 같이 정리해야 한다. */}
      <section className="px-4 sm:px-6 py-12 sm:py-16">
        <div className="max-w-[1100px] mx-auto">
          <div className="text-center mb-8 sm:mb-12">
            {/* 제목은 **문장 경계**에서 끊는다 — 그냥 두면 폰에서 «직접 문제를 / 해결해요»로
                어절에서 감긴다(실측 390). span을 block↔inline으로 토글하는 방식은 선언문 h2가
                쓰는 것과 같다: 문장은 하나로 유지되어 낭독도 안 끊기고, 넓은 화면에서는 사이
                공백이 자연스럽게 살아난다. 조각의 원본은 `gamePlayDemoCopy.ts`다. */}
            <PlusMark />
            <h2 className="mt-4 font-sans text-3xl sm:text-4xl font-semibold text-foreground break-keep">
              {/* 🔴 `block sm:inline`이 아니라 **전 구간 `block`**이다 — 편집장 2026-09-23
                  「모바일 데스크탑 다」. 형제 셋(Step 제목)은 md부터 한 줄로 붙지만 이 제목만
                  넓은 화면에서도 두 줄로 선다. 번외라 형제와 같은 리듬일 이유가 없다. */}
              {GAME_DEMO_COPY.titleParts.map((part, i) => (
                <span key={part} className="block">
                  {i > 0 ? ' ' : ''}{part}
                </span>
              ))}
            </h2>
            {/* 보증 줄 — 부모가 "게임"에서 뒷걸음질 치는 것을 **빈도**로 막는다: 한 권에 게임이
                정확히 하나다(24슬롯 전부 `afterQuestion: 5`). 효과("집중력이 는다")는 주장하지
                않는다 — 근거를 요구한다. 문구 근거·고친 자리는 `gamePlayDemoCopy.ts` 주석. */}
            {/* [2026-09-20] 보증 줄(«딱 한번, 24종 게임이 아이 선택에 따라 나와요.») 제거 —
                **편집장이 직접 거뒀다**(모바일·데스크탑 둘 다). 그 문장은 2026-08-29에 편집장이
                저작하고 「임의로 고치지 말 것」으로 못박았던 것이라, 누가 조용히 지운 것으로
                읽히지 않게 여기 적어 둔다. 되살리려면 `gamePlayDemoCopy.ts`의 git 이력에 원문과
                판정 경위가 남아 있다(가드 예외도 함께 되살릴 것). */}
          </div>
          <GamePlayDemo />
        </div>
      </section>

      {/* ========== 과정 섹션(구 「우리 아이가 동화책을 만드는 과정」) — 2026-09-23 은퇴 ==========
          편집장 결정1 「C3 은퇴·흡수」. **랜딩이 4단계를 두 번 말하고 있었다:**
          시연 넷(챗·게임·책·낱말놀이)은 연속으로 서 있는데 번호가 없었고, 여기 있던 과정 섹션만
          번호 원 1~4를 달고 있었다. 그런데 두 순서가 어긋났다 — 시연 2번은 «게임», 과정 2번은
          «책 완성»이라 한 페이지에서 「2단계」가 두 가지를 가리켰다. 게다가 이 섹션은
          `hidden sm:block`이라 **폰에서 안 보였다**: 주 트래픽인 폰 부모는 번호 붙은 4단계를
          한 번도 못 봤다.
          ⇒ 번호는 시연 넷이 독점한다(`StepMark`). 자산은 복제가 아니라 **이동**했다 —
             피치 링 + 코랄 숫자라는 어휘가 그대로 시연 제목 위로 갔다.

          🔴 **이 섹션이 지고 있던 값이 어디로 갔는지** (하나라도 빠지면 은퇴가 아니라 소실이다):
             - 「약 15분」  → **1단계 `StepMark` meta**. 히어로 배지가 2026-08-30에 「모바일·PC」로
                             교체되면서 첫 화면의 시간 신호가 0이 됐으므로, 지금 이 값을 지는 것은
                             **그 라벨과 FAQ 둘뿐**이다. 둘 중 하나라도 빼면 제품이 소요 시간을
                             어디서도 말하지 않게 된다.
             - 「자동 생성」 → **3단계 `StepMark` meta**.
             - 「한국어·영어」→ 이관 불필요. **히어로 배지가 두 뷰포트 모두에 이미 들고 있다**
                             (편집장 확정 2026-08-24, 같은 파일 위쪽 배지 주석).
             - 「교육 부록」  → 이관 불필요. 4단계 제목이 「낱말놀이」를 직접 말한다.
             - 구 3단계 「읽고, 듣고, 영어로도 즐겨요」 → **3단계(책) 섹션이 흡수**. 그 섹션의
                             `LANDING_VALUE_STACK`이 「N가지 목소리로 끝까지 읽어주기」를 이미 센다.

          🔴 물결 **두 개**가 이 섹션과 함께 움직였다:
             ① 위쪽 `fill-sky/50 flip hidden sm:block` — 이 섹션 전용 이음매라 **같이 걷었다**.
             ② 아래 민트 물결의 `sm:bg-transparent` — 과정이 폰에서만 숨던 시절의 분기였다.
                이제 위가 **전 구간 하늘색**이므로 `bg-sky/50`을 전 구간으로 되돌렸다(2026-08-14
                상태와 같다). 되살릴 일이 생기면 이 둘을 **같이** 되돌릴 것.
          되살리는 법: 이 커밋의 git 이력에 섹션 본문과 판정 경위(2026-08-14·09-17·09-20의
          숨김/되살림 3회)가 통째로 남아 있다. */}
      {/* 물결의 **투명한 위쪽은 그 자리의 페이지 배경을 그대로 보여준다.**
          [2026-08-14] 폰에서 과정 섹션이 없던 동안은 위가 하늘색 부록 섹션이라, 폰에서만 이
          물결 블록에 하늘색 바탕(`bg-sky/20 sm:bg-transparent`)을 깔아 **하늘색 → 민트**를
          한 번에 이었다. [2026-09-23 두 번째] 과정 섹션 은퇴로 위가 하늘색이 돼 `bg-sky/50`을
          전 구간으로 깔았다가, **같은 날 게임 시연이 그 자리로 오면서 위가 다시 크림**이 됐다.
          크림 = 페이지 바탕이므로 바탕 클래스가 아예 필요 없다 — 그래서 걷었다.
          🔴 위 게임 섹션을 다른 데로 옮기면 여기 바탕도 같이 다시 봐야 한다.

          🔴 채움이 `fill-mint/50`(반투명)이 **아니다.** 반투명 민트는 폰에서 그 하늘색 바탕과 섞여
             민트 섹션과 다른 색이 됐다(2026-08-14 실측, 당시 틴트 20%: 물결 rgb(215,233,229) vs
             섹션 rgb(229,240,231) — 편집장 "사이 공간에 섞인 색이 있어"). 대신 민트 섹션이 실제로
             렌더되는 색(mint **50%** + 크림 — 2026-09-17 틴트 상향, 섹션 `bg-mint/50`과 같은 비율)을
             `color-mix`로 계산해 **불투명하게** 칠한다. 🔴 섹션 틴트를 바꾸면 이 퍼센트도 같이 바꾼다. 지금은 뒤가 전 구간
             크림이라 두 방식의 결과가 같지만, 불투명 채움을 유지한다 — 되돌릴 때 같이 살아야 한다. */}
      <WaveDivider
        fillStyle="color-mix(in srgb, hsl(var(--mint)) 50%, hsl(var(--background)))"
      />
      {/* ========== WHY LITTLE TALE — 차별 메커니즘 × 부모 벤핏 통합 ========== */}
      {/* "AI 동화" 클레임은 이미 흔하다 — 벤핏 주장 앞에 "어떻게"(메커니즘)를 먼저 보여줘야
          믿긴다(2026-07-29 마케팅 감사 F7). 카피는 전부 실구현 이내: 캐릭터 일관성=참조 그림
          방식(Vision appearance lock 미배선이라 언급 금지), 질문=대화식 책읽기 프레임 실적용,
          구조=5장면 팔레트.
          배경 = **mint(초록)** — "AI가 정답을 만드는 시대" 섹션(bg-mint/50, 2026-09-17 20→50)과 동일(편집장
          재지시 2026-08-06: 보라(lilac/20)로 한 차례 갔다가 같은 날 초록으로 정정).
          내부 강조(룰·아이브로우·아이콘·칩)도 초록 계열(mint-foreground)로 통일.
          구 "왜 부모님들이 선택할까요?" 벤핏 4카드는 이 카드들에 결과 문장으로 녹였다:
          창의력→카드1 · 읽기습관/언어→카드3 · 가족추억→카드4 · 안전보장→그리드 하단 노트. */}
      {/* [2026-07-31] 섹션 세로 패딩 64 → 88(데스크탑). "답답하다" 판정의 절반은 섹션 자체가
          숨 쉴 곳이 없다는 것이었다 — 실측 밀도 0.94(세로 624px 중 584px가 텍스트 블록). */}
      <section className="px-4 sm:px-6 py-12 sm:py-[88px] bg-mint/50">
        <div className="max-w-[1100px] mx-auto">
          <div className="text-center mb-6 sm:mb-8">
            {/* [2026-08-30] 부제(「그냥 "AI가 만들어 주는 동화"가 아니에요.」)를 걷어냈다 — 편집장
                지시, 두 뷰포트 모두. h2의 `mb-2`도 같이 뗀다: 그 부제와의 간격이었으므로 남기면
                빈 여백이 된다(같은 파일 「이런 동화책이 완성돼요.」에서 이미 밟은 자리다). */}
            <h2 className="font-sans text-3xl sm:text-4xl font-semibold text-foreground">
              왜 Little Tale인가요?
            </h2>
          </div>

          {/* [2026-07-31 개편] 박스 카드 → **무박스**. 카드 배경·테두리·그림자·상단 코랄 바·
              46px 아이콘 타일을 전부 걷어내고, 남긴 그래픽은 좌측 코랄 세로 룰 하나뿐이다.
              위쪽 20px만 진하고 아래로 흐려져 "문단이 여기서 시작한다"만 말한다.

              **층 5→3**: 구 상태는 아이브로우/제목/리드/서포트/칩 5층이었는데, 한글은 굵기축이
              없어(Gowun Dodum, DESIGN.md §2) font-semibold가 가짜 볼드로 렌더된다. 굵기로 갈라야
              할 5층이 크기·색만으로 갈리니 전부 뭉개져 보였다. 서포트 줄을 없애 3층으로 줄인다.

              **[2026-08-14] 등장 모션 없음** — 구 상태는 선이 그려지고(draw-in) 글이 따라
              올라왔다(rise-in). 편집장 지시로 제거: 스크롤이 이 섹션에 닿는 순간 네 항목이
              지연을 두고 나타나 읽기 시작이 늦어졌다. 지금은 처음부터 그려진 상태다.
              모션을 다시 얹고 싶으면 여기가 아니라 DESIGN.md §6부터 고친다.

              **[2026-07-31] 좌측 쏠림 해소** — 섹션이 max-w-[1100px]이라 컬럼이 526px인데 리드는
              가독성 때문에 max-w-[38ch](=339px)로 잠겨 있어 **오른쪽 169px가 매 행마다 버려졌다**(실측).
              글이 왼쪽에 몰려 보이던 원인이 이것. 텍스트를 늘리면 한 줄이 길어져 가독이 깨지므로,
              **텍스트 폭은 두고 그리드를 텍스트에 맞춰 좁혀 가운데 정렬**한다.
              880 = (리드 339 + 룰·간격 18 + 좌우 숨 ~60) × 2 + gap 48. 헤더는 섹션 폭 기준으로
              가운데 그대로라, 좁아진 그리드가 헤더 아래 자연스럽게 앉는다. */}
          {/* [2026-07-31] "답답하다" 해소 — 실측 진단: **간격이 거꾸로였다.**
              구 상태 row-gap 32 < column-gap 48. 무박스라 카드 경계가 없어 간격이 유일한 구분
              수단인데 위아래가 좌우보다 좁아 4개가 한 덩어리로 뭉쳤다(항목 높이 146px 대비 4.6:1).
              → row-gap을 걷어내고 **항목마다 상하 패딩 + 행 사이 1px 선**으로 바꾼다.
              패딩 28/32 × 2 = 실질 행 간격 56/64px(열 간격 48보다 크다) + 선이 덩어리를 쪼갠다.
              선을 다시 긋는 게 무박스 결정과 반쯤 충돌하지만, 여백만으로 가면 섹션이 130px
              길어져 하단 FAQ·최종 CTA 도달률을 깎는다 — 선은 그 비용 없이 같은 분리를 준다. */}
          <div className="grid sm:grid-cols-2 gap-x-12 max-w-[880px] mx-auto">
            {[
              {
                eyebrow: '공동 저자',
                title: '아이가 대답하며 만들어요',
                // [2026-08-07] "세상에 하나뿐인 이야기가 돼요" → "아이의 대답에서 이야기가 자라요".
                // "세상에 하나뿐인"은 이 시장 전 경쟁사가 쓰는 상투구라 차별 문장에서 역효과.
                // "이야기가 자라요"는 마케팅 콘텐츠의 시그니처 문형(카드뉴스 "이야기가 저 혼자 자라요")과 동일 축.
                lead: '부모가 대신 입력하지 않아요. 아이가 답하고 고를 때마다 그 대답에서 이야기가 자라요.',
                // [TRU-P0-004 A안 · 편집장 확정 2026-08-07] "창의력 발달" → 행동 서술.
                // 효과 단언은 근거(연구 인용·전문가 감수·자체 데이터)가 0건이라, 검증하려는
                // 부모 앞에서 이 카드뿐 아니라 나머지 주장까지 함께 무너진다. 게다가 효과 약속은
                // 경쟁사도 전부 하는 말이라 변별력이 없다 — 우리 차별점은 **아이가 저자가 되는
                // 행위** 자체이고, 그건 근거가 필요 없다(제품이 그렇게 동작한다).
                benefit: '아이가 짓는 이야기',
                icon: <MessagesSquare className="w-[14px] h-[14px] text-mint-foreground" strokeWidth={1.75} />,
              },
              {
                eyebrow: '그림 일관성',
                title: '주인공 모습이 한결같아요',
                // "참조 그림으로 고정해"가 딱딱하다는 판정 → "기준으로 삼아"로 평이하게.
                // [2026-08-14 편집장 확정 · A-2] 쉼표로 이어붙인 45자 한 문장 → 두 문장.
                // 한글은 굵기축이 없어(Gowun Dodum, DESIGN.md §2) **길이가 유일한 가독 수단**이다 —
                // 쪼개야 숨이 는다. 그리고 구 리드의 "기준으로 삼아"는 우리 쪽 메커니즘 설명이라
                // 부모가 타 서비스에서 겪은 불만(장마다 얼굴이 바뀐다)과 만나지 않았다.
                // 새 첫 문장은 북극성("만드는 아이")을 곧바로 치고, "한 사람으로"가 '일관성'이라는
                // 기술어를 사람 말로 옮긴다.
                lead: '주인공 얼굴은 아이가 정해요. 그 얼굴 그대로 첫 장부터 마지막 장까지 한 사람으로 나와요.',
                benefit: '그림책 완성도',
                icon: <ImageIcon className="w-[14px] h-[14px] text-mint-foreground" strokeWidth={1.75} />,
              },
              {
                // 칩 두 조각(읽기 습관 / 언어)을 리드가 각각 책임진다 — "더 자주 펼치고" · "다른 언어로도".
                // 구 리드는 표현·상상을 말하는데 칩은 읽기 습관을 말해 서로 어긋나 있었다.
                // [TRU-P0-004 A안 · 편집장 확정 2026-08-07] "발달심리 설계" → "대화식 책읽기".
                // 구 아이브로우는 **학문이 이 설계를 뒷받침한다**는 주장인데 감수·인용이 0건이었다.
                // 의심이 기본값인 학부모는 "무슨 이론? 누가 감수?"를 묻고, 답이 없으면 이 카드
                // 하나가 아니라 페이지 전체의 신뢰가 깎인다. 새 아이브로우는 주장이 아니라
                // **방식의 이름**이라 리드가 그대로 책임진다 — 질문 형식이 대화식 책읽기인 건 사실이다.
                eyebrow: '대화식 책읽기',
                // [2026-08-14 편집장 확정 · B-1] "질문이 곧 성장이에요" → "자꾸 다시 펼쳐요". 이유 둘.
                //  ① '성장'은 바로 위 아이브로우를 내린 것과 **같은 종류의 효과 단언**이었다.
                //     TRU-P0-004가 '발달심리 설계'와 칩 '읽기 습관·언어'를 근거 0건으로 판정해 내렸는데
                //     제목만 살아남아 **처방이 절반만 반영**돼 있었다(2026-08-14 발견).
                //  ② 이 카드의 칩은 '다시 펼치는 책'(재독)인데 제목만 성장을 말해 아이브로우·제목·칩
                //     셋이 따로 놀았다. 새 제목은 단언이 아니라 **아이가 하는 행동**이라 "무슨 근거?"를
                //     부르지 않으면서 칩과 같은 축에 선다 — 방식(아이브로우)→결과(제목)→이유(리드).
                title: '자꾸 다시 펼쳐요',
                // [2026-08-07] "발달심리의 대화식 책읽기를 반영한" → 평이하게. 전문용어 나열은
                // 브랜드 톤 금지(부모를 존중하되 논문처럼 말하지 않는다). "내가 만든 책"은 아이
                // 목소리라 따옴표를 입힌다(부모 대상 카피 한복판에서 화자가 점프하던 문제).
                // [2026-08-14 편집장 확정 · C-3] 두 곳을 고친다.
                //  ① 구 첫 문장 "아이와 나누는 대화식 책읽기 방식의 질문이에요"는 **아이브로우를 그대로
                //     되풀이**해 3층(방식/결과/이유) 중 한 층이 비어 있었다 → 질문의 성격을 말하게 한다.
                //  ② 🔴 "다른 언어로도 즐겨요" 삭제 — **라이브 근거가 없다.** 라이브 책 본문을 조립하는
                //     결정론 저작 `_shared/prompts/companionBook.ts`(515줄)에 언어 분기가 **0건**이고,
                //     `LANGUAGE_CONFIG`(constants.ts)를 소비하는 곳은 폴백 LLM 프롬프트 3곳뿐이다
                //     (`prompts/storybook.ts:108`·`summary.ts:100`·`storybook/toolDefinition.ts:17`).
                //     라이브 텍스트는 LLM이 만들지 않으므로 그 경로는 부모가 보는 결과가 아니다.
                //     대신 **실기능인 목소리 선택**으로 바꾼다(`PersonaPicker.tsx` → `PreviewStory.tsx:3335`
                //     → `generate-tts` resolveVoice).
                //     ⚠️ 같은 다국어 주장이 이 페이지 :360 배지와 :657 3단계에도 있었다 — **셋 다 닫혔다**
                //        (2026-08-24). 편집장 지시 "동화책 언어는 한국어랑 영어만 우선 두자"로 문구뿐 아니라
                //        **고르는 자리부터** 닫았다: 배지 "5개 언어 지원"→"한국어·영어" · 3단계 desc를
                //        "영어로도 즐겨요"로 · `StoryDetailsCard.LANGUAGES`·`LANGUAGE_CONFIG`에서 ja/zh/es 제거.
                //        근거 = 프로덕션 `stories` 실측(ko 19·en 1·**ja/zh/es 0권**).
                // [2026-08-15 편집장 지시 · 2줄 맞춤] "들을 수도 있어요" → "들어요".
                // 3줄째에 "있어요." 한 낱말만 남는 **위도우**였다(마지막 줄 채움 13% — 실측).
                // 실은 정보 3개(대답할 자리·재독·목소리 선택)를 하나도 안 버렸다 — 사라진 건
                // "수도"의 '그것도' 뉘앙스뿐이다. 316px·339px 양쪽에서 2줄·채움 83%(실측).
                lead: '아이가 대답할 자리를 남겨 둔 질문이에요. "내가 만든 책"이라 자주 펼치고 목소리를 골라 들어요.',
                benefit: '다시 펼치는 책',
                icon: <GraduationCap className="w-[14px] h-[14px] text-mint-foreground" strokeWidth={1.75} />,
              },
              {
                // 구 칩 "가족 추억"의 근거는 삭제된 서포트 줄에만 있었다("오래도록 간직할 가족의 특별한
                // 추억"). 서포트를 없앤 이상 칩도 리드에서 나와야 한다 → "끝까지 읽는 재미".
                // "만남에서 위기, 절정과 여운까지 … 얹혀"는 어렵다는 판정 → 평이한 말로 바꿨다.
                eyebrow: '5막 구조',
                title: '이야기 구조가 탄탄해요',
                // 구 문장은 병렬이 깨져 있었다 — "시작되고 / 생기고"는 절인데 "잘 풀리는"은
                // 관형어라, 독자가 세 번째 절을 기다리는 자리에 수식어가 왔다.
                // 셋을 전부 절로 맞추고 종결어미로 닫는다. "함께"가 공동 저자 프레임도 받는다.
                // [2026-08-07] "탄탄해서" → "이어져" — 제목("구조가 탄탄해요")과 같은 낱말을
                // 리드가 반복하고 있었다. 제목이 판정을, 리드가 이유(연결)를 나눠 진다.
                // [2026-08-14 편집장 확정 · D-1 수정본] "끝까지 지루하지 않아요" 삭제 — 부정 프레임이라
                // 부모 머릿속에 '지루함'을 먼저 심었다. 구 후반절 "다섯 장면이 이어져"도 구조 사실일 뿐
                // 부모가 얻는 것이 아니어서, 오르막·내리막(=긴장 곡선)과 "따라와요"(=칩 '끝까지 읽는 재미')로
                // 바꿨다. 세 절의 병렬(만나고/부딪히고/넘어요)은 2026-08-07 판정 그대로 지킨다.
                // ⚠️ 편집장이 "다섯 장면" → "5막 구조"로 고쳐 넣었다(아이브로우와 같은 말). 위 C-3에서
                //    아이브로우 반복을 결함으로 판정해 걷어낸 것과 같은 자리라 AI 초안은 "다섯 장면"이었다.
                //    편집장 확정이 우선하므로 그대로 둔다 — 되돌리려면 이 낱말 하나만 바꾸면 된다.
                // [2026-08-15 편집장 확정 · 2줄 맞춤] "만나고," 삭제.
                // 3줄째에 "따라와요." 한 낱말만 남는 위도우였다(채움 17% — 실측). 지금 2줄·채움 91%.
                // 🔴 **이 리드는 이제 2절이고, 2026-08-07의 3절 병렬 판정은 여기서 끝난다.**
                //    AI는 대신 "위기를"을 지워 3절을 지키는 안을 냈고 렌더는 동일했지만(둘 다 2줄·91%),
                //    편집장이 "만나고" 삭제로 재확정했다. 되살리는 것은 병렬 복원이 아니라 이 결정을
                //    뒤집는 일이다 — "왜 2절인가"를 모른 채 만남 비트를 도로 넣지 말 것.
                lead: '이야기 속에서 부딪히고 위기를 넘어요. 오르막과 내리막이 있는 5막 구조라 끝까지 따라와요.',
                benefit: '끝까지 읽는 재미',
                icon: <BookOpenCheck className="w-[14px] h-[14px] text-mint-foreground" strokeWidth={1.75} />,
              },
            ].map((item, i) => (
              <div
                key={i}
                className={cn(
                  'grid grid-cols-[auto,1fr] gap-x-4 py-7 sm:py-8',
                  // 행 구분선 — **1열(모바일)과 2열(sm+)의 "마지막 행"이 다르다.**
                  //   모바일: 4개가 세로로 쌓이므로 0·1·2에 선(3은 마지막이라 없음)
                  //   sm+   : 2열이라 0·1이 첫 행 → 여기까지만 선, 2·3은 둘째 행이라 없음
                  // 그래서 i===2만 "모바일엔 있고 데스크탑엔 없는" 분기를 탄다.
                  i < 2 && 'border-b border-border',
                  i === 2 && 'border-b border-border sm:border-b-0',
                )}
              >
                {/* 좌측 코랄 룰 — 무박스에서 유일한 그래픽.
                    self-stretch가 없으면 콘텐츠 높이로 줄어 그라데이션이 안 보인다.
                    [2026-08-14] 등장 모션(draw-in) 제거 — 처음부터 그려진 상태로 둔다. */}
                <span
                  aria-hidden
                  className={cn(
                    'w-0.5 self-stretch rounded-full origin-top',
                    /* 룰도 초록 — mint-foreground(진초록)가 이 섹션의 강조색이다. */
                    'bg-[linear-gradient(hsl(var(--mint-foreground))_0_20px,hsl(var(--mint-foreground)/0.16)_20px_100%)]',
                  )}
                />
                <div>
                  <p className="flex items-center gap-1.5 text-base font-medium text-mint-foreground mb-1">
                    {item.icon}
                    {item.eyebrow}
                  </p>
                  {/* 🔴 `text-3xl`(30px) → `text-2xl`(24px) — 한 단 낮춤(편집장 2026-09-23).
                      이 넷은 **섹션 제목이 아니라 카드 제목**인데 30px이라 섹션 h2(30/36)와
                      거의 같은 크기였다 — 위계가 아니라 평평함이 됐다. 24px이면 바로 위
                      h2와 한 단 벌어지고, 아래 리드(18/20)와도 한 단 벌어진다.
                      ⚠️ 칸 폭은 416px이라 24px에서도 「주인공 모습이 한결같아요」가 한 줄에 든다. */}
                  <h3 className="text-2xl text-foreground leading-snug break-keep">{item.title}</h3>
                  {/* leading-relaxed(1.625) → 1.78. 행간이 좁으면 짧은 단락도 빽빽해 보인다. */}
                  <p className="mt-3 text-lg sm:text-xl text-foreground/80 leading-[1.78] break-keep max-w-[38ch]">
                    {item.lead}
                  </p>
                  {/* [2026-08-06] 칩도 초록 계열 — 섹션이 mint가 되며 "한 섹션 한 색" 규율을
                      초록으로 통일한다(룰·아이브로우·칩 전부 mint-foreground/mint 톤).
                      이력: 세이지 칩 → 중립 --muted(07-31) → 보라 → 초록(같은 날 정정).
                      토큰만 사용(DESIGN.md 하드코딩 hex 금지). */}
                  <span className="inline-block mt-3.5 text-base rounded-full bg-mint/30 text-mint-foreground px-2.5 py-1">
                    {item.benefit}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* [2026-07-31] 안전 보장 한 줄 제거(편집장 판정).
              안심 메시지는 히어로 "아이 안전 콘텐츠" 배지와 FAQ "AI가 만드는 내용이 안전한가요?"에
              이미 있어 이 자리는 세 번째 반복이었다. 안전 주장 자체가 사라진 게 아니다. */}

          {/* 중간 CTA — 히어로 폼과 최종 CTA 사이 전환 진입점(감사 F13) */}
          <div className="text-center mt-7">
            <Button variant="outline" onClick={scrollToCreation}>
              지금 무료로 시작하기
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
            {/* [실험 1-A · 2026-09-17] price 군에만 서는 캡션 — 「이야기 만들기는 무료 · 완성된 책 한 권 ₩9,900」.
                control은 `null`이라 이 노드 자체가 없다(빈 여백 0). 문구·근거 = `landingPriceCopy.ts`.
                잉크는 이 초록 섹션의 짝 잉크(`--mint-foreground`, 10.78:1 실측 — MomentsList 킥커와 같은 값). */}
            {midCtaCaption(priceArm) && (
              <p className="mt-3 text-base text-mint-foreground break-keep">{midCtaCaption(priceArm)}</p>
            )}
          </div>
        </div>
      </section>
      <WaveDivider fillClass="fill-mint/50" flip />

      {/* ========== FAQ ========== */}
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
                q: '얼마인가요? 어디까지 무료인가요?',
                /**
                 * [Q3 페이월 Fix round 2 · Finding 2] 재검토가 "가장 소비자 영향이 큰 미방
                 * 오류"로 지목한 자리 — ON에서 "질문 전부/표지 미리보기까지 무료"가 남으면
                 * 부모가 "챗 전체가 공짜"로 오해하는데, 실제로는 대화 앞부분만 무료다
                 * (Terms §2 ON — 무료 구간 = 대화 앞부분). 8조 어휘를 그대로 재사용한다.
                 */
                a: isChatPaywallCopyEnabled()
                  ? `캐릭터 만들기부터 이야기 만들기 대화의 앞부분까지 무료예요. 마음에 들면 그때 남은 이야기 만들기와 완성될 동화책 전체(모든 그림·읽어주기·책장 저장·링크 공유)를 ${DIGITAL_PRICE_LABEL}에 열 수 있어요. 카드 등록 없이 시작해요.`
                  : `캐릭터 만들기부터 이야기 만들기(질문 전부), 표지와 앞부분 미리보기까지 무료예요. 마음에 들면 그때 전체 동화책(모든 그림·읽어주기·책장 저장·링크 공유)을 ${DIGITAL_PRICE_LABEL}에 열 수 있어요. 카드 등록 없이 시작해요.`,
              },
              // [2026-08-07] 부모-아이 연결 축 보강. 구 답은 "혼자서도"에서 끝나 카드뉴스가 파는
              // 부모-아이 대화 프레임과 끊겼다(인스타 유입 부모가 "부모는 빠지세요"로 읽는다).
              // "그래서 어떻게 됐어?"는 마케팅 시그니처 질문(여러 편 반복·각인) — 랜딩 첫 상륙.
              { q: '부모가 함께해야 하나요?', a: '아이 혼자서도 즐길 수 있어요. AI 친구가 질문을 읽어주고 선택을 도와줘요. 곁에서 "그래서 어떻게 됐어?" 한마디만 보태 주면, 아이의 이야기가 훨씬 커져요.' },
              { q: '책이 완성되기까지 얼마나 걸리나요?', a: '약 15분 정도 걸려요. 중간에 멈춰도 답할 때마다 자동으로 저장되니, 책장의 "만들던 이야기"에서 언제든 이어서 만들 수 있어요.' },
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
              { q: '아이의 개인정보는 안전한가요?', a: '수집하는 정보를 최소한으로 유지하고, 광고·행태 추적 도구는 사용하지 않아요. 자세한 내용은 하단의 개인정보 처리방침에서 확인할 수 있어요.' },
              { q: '만든 동화책은 어디에서 볼 수 있나요?', a: '완성된 동화책은 언제든 내 책장에서 다시 읽을 수 있어요. 원하는 목소리를 선택해 읽거나 들을 수도 있어요.' },
            ].map((faq, i) => (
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
        </div>
      </section>

      <WaveDivider fillClass="fill-peach/50" />
      {/* ========== FINAL CTA ========== */}
      <section className="px-4 sm:px-6 py-14 sm:py-20 bg-peach/50">
        <div className="max-w-2xl mx-auto text-center">

          {/* [2026-08-14] **폰에서는 이 제목을 감춘다**(편집장 지시). `whitespace-nowrap`이라
              390px에서 한 줄이 지면보다 길었고, 바로 아래 문장과 버튼이 할 말을 이미 한다.
              nowrap을 푸는 대신 감추는 이유: 두 줄로 접으면 최종 CTA가 제목·부제·버튼 3층이
              되어 폰에서 버튼이 접힌 화면 밖으로 밀린다. */}
          <h2 className="hidden sm:block font-sans text-3xl sm:text-4xl font-semibold mb-3 text-foreground whitespace-nowrap">
            아이의 상상이 한 권의 동화책이 되는 순간
          </h2>
          {/* [실험 1-A · 2026-09-17] 첫 줄만 군에 따라 갈린다 — control 「무료로 시작해보세요.」 /
              price 「시작은 무료, 완성된 책 한 권 ₩9,900.」 둘째 줄은 같다. 문구·근거 = `landingPriceCopy.ts`.
              🔴 히어로는 두 군 모두 손대지 않는다(실험 레지스트리 주석).
              💡 `{' '}` 하나를 더했다 — 종전엔 `.<br/>카드`가 붙어 있어 데스크탑(`sm:hidden`으로 br이
                 사라지는 구간)에서 「시작해보세요.카드 등록」으로 마침표 뒤 공백 없이 이어졌다(1280 실측).
                 폰에서는 br이 줄을 바꾸므로 끝 공백은 보이지 않는다. */}
          <p className="text-lg sm:text-xl text-foreground/80 mb-6 leading-relaxed">
            {finalCtaLead(priceArm)}{' '}<br className="sm:hidden" />카드 등록 없이 바로 시작할 수 있어요.
          </p>
          {/* 버튼만 남긴다 — 하단 아이콘 캡션(시계·카드)과 우측 화살표 제거(2026-07-30 사용자 판정).
              "무료·결제 나중" 메시지는 바로 위 본문과 FAQ 가격 문항이 이미 전달한다. */}
          <Button
            size="lg"
            variant="hero"
            onClick={scrollToCreation}
          >
            <BookOpen className="w-4 h-4 mr-2" />
            동화책 만들기
          </Button>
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
