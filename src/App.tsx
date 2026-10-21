import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Suspense, lazy, type ComponentType } from "react";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { MotionProvider } from "@/components/MotionProvider";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { ScrollToTop } from "@/components/ScrollToTop";
import { LoadingAnimation } from "@/components/LoadingAnimation";
import { useOAuthReturn } from "@/hooks/useOAuthReturn";
import { usePendingTermsConsent } from "@/hooks/usePendingTermsConsent";
import { useAuth } from "@/hooks/useAuth";
import { resolveChatEntryGate, CHAT_ENTRY_RETURN_TO } from "@/lib/chatEntryGate";
import { isWallLifted, readServerGateOn } from "@/lib/wallLifted";
import { isChatPaywallCopyEnabled } from "@/lib/chatPaywallFlag";
import { ENABLE_PHYSICAL_GOODS } from "@/lib/storyConstants";
import { shouldReloadForChunkError, CHUNK_RELOAD_KEY } from "@/lib/chunkReloadCore";

/**
 * 🔴 route-lazy 청크를 못 받았을 때 **그 자리에서** 복구한다.
 *
 * 배포가 나가면 열려 있던 탭이 참조하는 옛 청크 URL이 사라진다. 그것도 404가 아니라
 * SPA fallback이 `200 + text/html`을 돌려주므로(프로덕션 실측 4/4) JS 자리에 HTML이 와서
 * 모듈 로드가 깨진다. 로컬 재현에서 확인한 결과:
 *   `Failed to fetch dynamically imported module: …/Terms-XXXX.js` → AppErrorBoundary 고착
 * 그리고 거기 "다시 해보기"로는 **회복되지 않는다** — React의 `lazy`가 거부된 promise를
 * 물고 있어 boundary만 리셋해봐야 같은 에러가 다시 난다. 실탈출구는 전체 재적재뿐이다.
 *
 * 위험의 크기: main 머지가 최근 24시간 78회(≈18분 간격)인데 책 만들기 세션은 5~15분이다.
 * 세션과 배포가 겹치는 것이 예외가 아니라 정상이다.
 *
 * ⚠️ **왜 `window`의 `vite:preloadError`에 전역으로 걸지 않는가** (검수에서 잡힌 설계 결함):
 *    그 이벤트는 라우트 청크뿐 아니라 **모든** 동적 import 실패에 발화한다 — 게임 프리페치
 *    (`registry.ts`: "실패는 조용히 통과 — 프리페치는 가산점")·홈 idle 프리로드·Toss SDK까지.
 *    전역으로 걸면 아이가 아무것도 안 눌렀는데 **챗 도중 화면이 통째로 재적재된다.**
 *    그 경로들의 계약은 "조용히 실패하고 이야기는 계속"이므로 건드리면 안 된다.
 *    그래서 개입 지점을 **라우트 청크 로드 실패 한 곳**으로 좁힌다.
 *
 * 재적재를 결정하면 **던지지 않고 영영 pending인 promise를 돌려준다.** 던지면 재적재가
 * 시작되기 전 한 프레임 동안 에러 화면이 번쩍인다 — Suspense를 유지하면 사용자는
 * `RouteFallback`(브랜드 로딩)을 보다가 그대로 새 화면에 착지한다.
 * 판정(억제 창·오프라인·fail-closed)은 `chunkReloadCore.ts`가 진다.
 */
const lazyRoute = <T extends ComponentType<unknown>>(factory: () => Promise<{ default: T }>) =>
  lazy(() =>
    factory().catch((err: unknown) => {
      const ok = shouldReloadForChunkError({
        now: () => Date.now(),
        read: () => sessionStorage.getItem(CHUNK_RELOAD_KEY),
        write: (v) => sessionStorage.setItem(CHUNK_RELOAD_KEY, v),
        isOnline: () => navigator.onLine,
      });
      // 재적재하지 않기로 했으면 원래 에러를 그대로 올린다 — AppErrorBoundary가 받아
      // "처음으로" 탈출구를 준다(기존 동작). 삼키면 진단 정보까지 사라진다.
      if (!ok) throw err;
      window.location.reload();
      return new Promise<{ default: T }>(() => {});
    }),
  );
/**
 * 🔴 [2026-08-05] **세션 안에서 눌러서 가는 화면은 정적, 밖에서 착지하는 화면은 lazy.**
 *
 * 전엔 페이지 13개가 전부 정적이라, 어느 화면에 착지하든 자기가 안 볼 페이지까지 다 받았다 —
 * 실물책 게이트로 라우트조차 없는 Cart·BookShop·GoodsShop과 DEV 전용 DesignPreview까지
 * 프로덕션 번들에 실려 있었다. 3G급(400kbps·RTT 300ms·CPU 4x) 실측: 엔트리 JS 295KB가 다
 * 내려오는 데 **8,260ms**, 그동안 **Supabase 요청 0건** — 화면이 데이터를 부르지도 못하고 기다린다.
 *
 * ## 가르는 기준은 "엔트리 크기"가 아니라 **동선**이다 (실측이 직관을 두 번 뒤집었다)
 * "많이 뺄수록 좋다"로 시작해 MyLibrary·Login까지 lazy로 돌렸다. 엔트리는 실제로 더 줄었다
 * (242KB → 215KB). 그런데 같은 하네스로 **탭 전이**를 재니 둘 다 참사였다:
 *
 *   3G급 · 세션 안 전이          정적일 때    lazy로 뺐을 때
 *   홈 → "내 책장"                  27ms       4,186ms
 *   홈 → "로그인"                   27ms   6,955~11,854ms   ← 로그아웃 신규 유입 전원이 지난다
 *
 * 원인은 청크 크기가 아니다(Login 청크군은 20KB뿐). **느린 회선에서는 홈의 idle 프리로드
 * (StoryStudio·PreviewStory, 합쳐 250KB)가 대역을 다 먹고 있어서, 그 뒤에 줄 선 청크는
 * 크기와 무관하게 초 단위로 밀린다.** 그래서 프리로드로 상쇄하려는 시도도 실패했다.
 *
 * 👉 **규칙: 세션 안에서 탭으로 가는 뜨거운 라우트를 lazy로 돌리기 전에 그 전이를 재라.**
 *    엔트리 바이트만 보고 판단하면 반드시 틀린다. (수치·하네스 = PR 본문)
 *
 * 정적으로 남긴 셋 — 홈(유입 최상단) · 내 책장(헤더에서 상시 눌림) · 로그인(게이트가 여정
 * 한복판에서 부른다). 나머지는 전부 **밖에서 착지**하는 화면이라 세션 내 전이가 없다:
 * 결제 복귀 2종(Toss 리다이렉트) · 비밀번호 재설정(메일 링크) · 실물책 3종·디자인 검수(라우트
 * 자체가 없음) · 404.
 *
 * 약관·처리방침은 경계선이라 따로 확인했다: 퍼널 안(가입 동의)에서는 `target="_blank"`로
 * 열려 **새 탭 콜드 로드**이므로 이 전이 비용이 안 붙는다(`TermsConsent.tsx`). 같은 탭
 * 이동은 둘뿐이다 — 푸터(실측 2.1s)와 약관 본문 안의 처리방침 링크(`Terms.tsx`, 이때는
 * `LegalLayout`이 이미 로드돼 있어 증분이 4.6KB뿐). 둘 다 "문서를 연다"는 의도적 행동이라 감수한다.
 * ⚠️ 이 둘을 퍼널 안에서 **같은 탭 이동**으로 바꾸는 순간 이 판단이 깨진다.
 *
 * ⚠️ lazy 라우트는 **반드시 Suspense 안**이어야 한다(아래 `<Routes>`를 감싼다) —
 *    없으면 청크 받는 동안 React가 던져 흰 화면이 된다(감사 C-3이 막아온 바로 그 화면).
 */
import QuestHome from "./pages/QuestHome";
import MyLibrary from "./pages/MyLibrary";
import Login from "./pages/Login";
const Cart = lazyRoute(() => import("./pages/Cart"));
const BookShop = lazyRoute(() => import("./pages/BookShop"));
const GoodsShop = lazyRoute(() => import("./pages/GoodsShop"));
const ResetPassword = lazyRoute(() => import("./pages/ResetPassword"));
const PrivacyPolicy = lazyRoute(() => import("./pages/PrivacyPolicy"));
const Terms = lazyRoute(() => import("./pages/Terms"));
/* 판매 상품 안내 — 약관·처리방침과 같은 성격(푸터에서 들어가는 고지 문서)이라 같은 취급. */
const ProductInfo = lazyRoute(() => import("./pages/ProductInfo"));
const DesignPreview = lazyRoute(() => import("./pages/DesignPreview"));
/* [2026-10-18] 광고 진입 상품 — 「당신은 상위 몇 % 엄마인가요?」 양육 습관 테스트(리드 마그넷). 랜딩 번들에 안 섞는다. */
const ParentingTest = lazyRoute(() => import("./pages/ParentingTest"));
const ChildReport = lazyRoute(() => import("./pages/ChildReport"));
const PaymentSuccess = lazyRoute(() => import("./pages/PaymentSuccess"));
const PaymentFail = lazyRoute(() => import("./pages/PaymentFail"));
const NotFound = lazyRoute(() => import("./pages/NotFound"));

/**
 * 게임 데모는 **어디서도 링크되지 않는 정성 판정용 라우트**다.
 * 정적 임포트면 게임 코드가 전 사용자의 메인 번들에 들어간다 —
 * 실제로 `registry.ts`의 lazy를 무력화하고 있었다(vite 경고, 2026-07-19).
 */
/* 공유 뷰어(F9) — 링크를 받은 사람만 여는 화면이라 본 번들에서 분리한다(lazy). */
const SharedStory = lazyRoute(() => import("./pages/SharedStory"));
const GameDemo = lazyRoute(() => import("./pages/GameDemo"));
const PlayIndex = lazyRoute(() => import("./pages/PlayIndex"));
/**
 * 운영 계기판 — 관리자 1명만 여는 화면. **반드시 lazy**여야 한다:
 * recharts가 정적 임포트로 들어오면 차트 라이브러리가 전 사용자의 랜딩 번들에 실린다
 * (GameDemo가 같은 이유로 lazy — 위 주석의 vite 경고 사례).
 * 데이터 방벽은 이 lazy가 아니라 DB의 `assert_admin()`이다(AdminDashboard.tsx 상단 참조).
 */
const AdminDashboard = lazyRoute(() => import("./pages/AdminDashboard"));
const AdminPlanner = lazyRoute(() => import("./pages/AdminPlanner"));

/**
 * [감사 C-3] 주요 여정 무거운 페이지 2종 route-lazy — 초기(랜딩) 번들에서 분리해
 * 저속 모바일 첫 방문 체감을 줄인다. 홈이 idle에 프리로드(HomePage 참조)하므로
 * 정상 동선(홈→생성→챗)에선 청크 fetch 대기가 사실상 0. StudioChatLog의
 * `import type { Message }`는 타입 전용이라 lazy와 무관(빌드에서 소거).
 */
const StoryStudio = lazyRoute(() => import("./pages/StoryStudio"));
const PreviewStory = lazyRoute(() => import("./pages/PreviewStory"));
/* [2026-10-09] 부모 1분 모드(A) «만드는 중» 화면 — 챗을 건너뛰고 책을 조립해 책 화면으로 넘긴다. */
const QuickBook = lazyRoute(() => import("./pages/QuickBook"));
/* [2026-10-10 별 퀘스트] 시험용 새 입구 — 랜딩(`/`)은 그대로 둔다. */
const HomePage = lazyRoute(() => import("./pages/HomePage"));

/**
 * [2026-10-10 편집장 실기 «1분을 누르면 밝은 «책방으로 가요» 화면이 갑자기 뜬다 — 바로 이야기 쓰기로»]
 * 1분 대기 화면·책 화면은 밤하늘이다 — 그 사이 청크를 받는 순간에 크림색 «책방으로 가는 중»이 끼면 번쩍였다.
 * 두 라우트는 같은 밤하늘 바탕에 글자 없이 기다린다(보통 0.x초 · 홈이 미리 받아 둔다).
 */
const NightRouteFallback = () => (
  <div className="theme-night flex min-h-screen items-center justify-center bg-[hsl(var(--background))]" role="status" aria-label="불러오는 중">
    <span aria-hidden className="h-8 w-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary motion-reduce:animate-none" />
  </div>
);

/** lazy 라우트 청크 로딩 폴백 — 흰 화면 금지(스플래시와 같은 이유), 토큰은 이 시점엔 로드됨 */
const RouteFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <LoadingAnimation text="책방으로 가는 중…" />
  </div>
);

/**
 * 채팅 진입 로그인 게이트의 **라우트 레벨 집행**.
 *
 * 🔴 게이트는 원래 홈 화면의 "시작하기" 클릭에만 걸려 있었다(`HomePage.tsx`) — 즉
 * `/story-studio/new`를 주소창에 직접 치면 익명으로 그대로 들어갔다. 그러면 "저장되는 것은
 * 로그인한 사람만"이라는 게이트의 계약이 **가정일 뿐 불변식이 아니다.**
 *
 * ⚠️ 익명 세션이 사라진 지금(ADR-0031) 그 구멍의 결과가 바뀌었다 — 세션이 아예 없어
 * `profileId()`가 null이라, 새어 들어가도 **아무것도 저장되지 않는 조용한 붕괴**가 된다.
 * 막아야 할 이유는 오히려 더 강해졌다.
 *
 * **새 이야기 진입만** 막는다. 기존 `:id` 재개는 그대로 둔다 — 게이트를 켜기 전에 만든
 * 진행분에 닿는 유일한 통로이고, 그걸 막으면 이미 있는 것을 접근 불가로 만든다.
 *
 * 🔴 `authLoading` 동안 판정하지 않는다(`resolveChatEntryGate`가 `wait`를 준다) — 그때
 * `isLoggedIn`은 `false`로 계산되므로, 믿고 리다이렉트하면 **이미 로그인한 사용자가
 * 매번 로그인 화면으로 튕긴다**(감사 P0-5가 결제 시트에서 낸 사고와 같은 창).
 */
const StoryStudioRoute = () => {
  const { id } = useParams();
  const { isLoggedIn, loading } = useAuth();
  // `:id?`라 `/story-studio`(id 없음)도 새 이야기다 — 둘 다 게이트 대상.
  const isNewStory = !id || id === "new";
  const gate = isNewStory
    ? resolveChatEntryGate({
        authLoading: loading,
        isLoggedIn,
        // [ADR-0053] 벽 제거는 **프런트 플래그 AND 서버 확인**일 때만(fail-closed).
        // 프런트 플래그를 여기 직접 넣으면 「프런트 ON + Edge 미설정」에서 Q5~Q10이
        // 무인증·무료로 열린다 — 근거는 `wallLifted.ts`.
        wallLifted: isWallLifted({
          frontFlag: isChatPaywallCopyEnabled(),
          serverGateOn: readServerGateOn(),
        }),
      })
    : "proceed";

  /* [2026-10-11 편집장 실기 «15분 채팅 시작할 때 밝은 화면이 잠깐»] 1분(`/quick`)과 같은 이유 —
     밤하늘 퀘스트와 밤하늘 무대 사이에 크림색 «책방으로 가는 중»이 끼면 번쩍인다. */
  if (gate === "wait") return <NightRouteFallback />;
  if (gate === "login") {
    return <Navigate to={`/login?returnTo=${encodeURIComponent(CHAT_ENTRY_RETURN_TO)}`} replace />;
  }
  return (
    <Suspense fallback={<NightRouteFallback />}>
      <StoryStudio />
    </Suspense>
  );
};

/**
 * 🔴 여기 `const queryClient = new QueryClient()`와 `<QueryClientProvider>`가 있었다
 * — 2026-08-15 제거.
 *
 * 스캐폴딩이 깔아 둔 배선인데 **`useQuery`·`useMutation` 호출이 리포 전체에 0건**이었다
 * (producer만 있고 consumer가 없는 자리 — CLAUDE.md가 orphan이라 부르는 것).
 * 그 상태로 엔트리 번들에서 **brotli 6,581 B**를 먹고 있었다. 쓰지 않는 코드가 첫 진입
 * 비용을 내고 있었던 셈이다. 빌드 A/B 실측(`npm install` 왕복을 포함한 깨끗한 전/후,
 * brotli quality 11 · 독립 검수에서 동일 재현):
 *     raw     867,268 B → 840,369 B   (−26,899)
 *     brotli  223,059 B → 216,478 B   (− 6,581)
 *
 * ## 왜 "쓰기"가 아니라 "빼기"인가 (편집장 판정 2026-08-15)
 * 원안은 책장 두 조회를 `useQuery`로 옮겨 **재방문 스켈레톤**을 없애는 것이었다.
 * 재본 결과 그 증상은 왕복 185ms(p90 452ms) + gzip 31 KB로, PR#1216이 페이로드를
 * 이미 절반으로 줄인 뒤라 체감이 0.2~0.6초짜리 깜빡임이다. 반면 `MyLibrary`는
 * 이 리포에서 회귀 이력이 가장 두꺼운 파일이고(가짜 빈 상태·스켈레톤 2배·삭제 후
 * 카드 잔존·입고 연출 소멸), 캐시 도입은 "오래된 목록을 보여준다"는 뜻이라 **그 네
 * 결함과 같은 계열의 위험**을 새로 만든다. 런칭 창을 앞두고 그 교환은 맞지 않는다.
 *
 * 대신 판단 근거를 먼저 세웠다 — 지연 SLI(`lat_library_*`, PR#1213)가 재방문 지연이
 * 실사용자에게 실제로 문제인지 알려준다. **데이터가 필요하다고 하면 그때 의도적으로
 * 다시 넣는다**(이 주석이 그 복구 지점이다). 지금은 안 쓰는 무게만 내려놓는다.
 */

/**
 * 앱 루트에서 한 번만 도는 인증 부수효과들.
 *
 * 🔴 `useAnonAuth()`가 여기 있었다(2026-08-02 제거, ADR-0031). 방문자마다 익명 세션을 만들고
 * 그 계정의 `child_profiles` row를 하나씩 남겼는데, 게이트 세상에서 **그 row는 아무도 쓰지
 * 않는다** — 로그인 유저의 프로필 적재는 `useAuth`의 `onAuthStateChange`(실로그인마다)와
 * `Login.tsx`의 가입·로그인 성공 직후가 각각 독립적으로 한다. 즉 제거로 잃는 것은 없고,
 * 비로그인 방문자가 세션을 갖지 않게 된다.
 */
function AuthEffectsInitializer() {
  // 🔴 **가장 먼저** 돈다(트리에서 BrowserRouter보다 앞) — 소셜 왕복 실패를 여기서 잡아
  // 표식에 남겨야 로그인 화면이 그걸 읽고 배너를 띄운다. 순서가 뒤집히면 다시 침묵한다.
  useOAuthReturn();
  // 소셜 로그인 왕복 후 동의 기록 마무리 (ADR-0028). 복귀 착지점이 로그인 화면이 아니라
  // returnTo(대개 /story-studio/new)라서 **앱 루트**여야 한다. 표식이 없으면 아무것도 안 한다.
  usePendingTermsConsent();
  return null;
}

const App = () => (
  // [감사 W2-5] 최상위 안전망 — 이게 없으면 게임 밖 어디서든 렌더 예외가 나는 순간
  // React 트리가 통째로 언마운트되어 아이가 **흰 화면**을 본다(돌아갈 길 없음).
  // 기존 boundary는 GameErrorBoundary(게임 오버레이 전용) 하나뿐이었다.
  <AppErrorBoundary>
    <CartProvider>
      <TooltipProvider>
        <MotionProvider>
          <AuthEffectsInitializer />
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ScrollToTop />
            {/* 🔴 본문으로 건너뛰기 [신설 2026-08-23] — 키보드·스크린리더 사용자가 매 페이지
                TopNav를 통과하지 않게. 평소엔 `sr-only`라 보이지 않고 **탭 첫 스톱**에서만 뜬다.
                착지점 `#main`은 랜딩·책장·로그인·법정 3종(LegalLayout)에 심었다.
                ⚠️ 아직 `<main>`이 없는 라우트가 남아 있다(챗·뷰어·결제 등) — 그 화면에서는
                이 링크가 아무 데도 안 간다. 잔여는 docs/charter/BASELINE.md가 추적한다. */}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-card focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-foreground focus:shadow-lg focus:ring-2 focus:ring-ring"
            >
              본문으로 건너뛰기
            </a>
            {/* 라우트 공통 Suspense 경계 — 위 lazy 페이지들이 청크를 받는 동안 걸린다.
                이게 없으면 React가 던져 **흰 화면**이 된다. 폴백은 개별 라우트가 이미 쓰던
                `RouteFallback`과 같은 것을 쓴다(감사 C-3: 잠깐이라도 비면 흰 화면 재발).
                안쪽 라우트가 각자 가진 Suspense는 그대로 둔다 — 최근접 경계가 이기므로
                게임 라우트의 의도적 `fallback={null}`이 이 폴백으로 바뀌지 않는다. */}
            <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* [2026-10-11 편집장] 새 랜딩(별 퀘스트)이 본 주소. 옛 랜딩은 비교·복구용으로 /classic에 남긴다. /quest는 이미 나간 링크용. */}
              {/* [2026-10-21 편집장] `/`는 항상 한국어, 영어 랜딩은 `/en`(빌드 때 둘 다 HTML로 굽는다 — `scripts/prerender.ts`).
                  key가 다른 이유: 같은 자리의 같은 컴포넌트라 key 없이 오가면 처음 언어(useState)가 안 바뀐다. */}
              <Route path="/" element={<QuestHome key="ko" />} />
              <Route path="/en" element={<QuestHome key="en" initialLang="en" />} />
              <Route path="/quest" element={<QuestHome />} />
              <Route path="/classic" element={<HomePage />} />
              <Route path="/my-library" element={<MyLibrary />} />
              <Route path="/login" element={<Login />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/product" element={<ProductInfo />} />
              {/* 리드 마그넷 — 광고 링크는 `/parenting-test?src=…`. 붙여 쓴 주소도 받는다(광고 문안에 하이픈이 빠져도 404가 아니게). */}
              <Route path="/parenting-test" element={<ParentingTest />} />
              <Route path="/parentingtest" element={<ParentingTest />} />
              {/* [ADR-0070 피봇] 「우리 아이 기질 리포트」 스모크 — 광고 링크는 `/child-report?src=…`. 동화책 입구 0(별도 주소라 측정을 안 흐린다). */}
              <Route path="/child-report" element={<ChildReport />} />
              <Route path="/childreport" element={<ChildReport />} />
              {/* [감사 C-3] 폴백은 RouteFallback(브랜드 로딩) — Suspense가 잠깐이라도 비면 흰 화면 재발.
                  게이트 집행은 StoryStudioRoute 안(위 주석) — Suspense도 거기서 감싼다. */}
              <Route path="/story-studio/:id?" element={<StoryStudioRoute />} />
              <Route
                path="/quick"
                element={
                  <Suspense fallback={<NightRouteFallback />}>
                    <QuickBook />
                  </Suspense>
                }
              />
              <Route
                path="/story-studio/preview"
                element={
                  <Suspense fallback={<NightRouteFallback />}>
                    <PreviewStory />
                  </Suspense>
                }
              />
              <Route
                path="/preview/:id"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <PreviewStory />
                  </Suspense>
                }
              />
              {/* 공유 링크(F9) — 무인증 읽기 전용. 인증 가드 없음이 의도다(링크 수신자는 로그인 안 함).
                  폴백은 위 C-3 관례대로 RouteFallback — 남에게 보여주는 화면이라 흰 화면이 더 나쁘다. */}
              <Route
                path="/s/:token"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <SharedStory />
                  </Suspense>
                }
              />
              {/* Toss 결제창 리다이렉트 착지 — successUrl/failUrl(payments.ts). 항상 등록:
                  키 미주입(mock) 단계에선 도달 경로가 없고, 도달해도 confirm이 서버에서 거부한다. */}
              <Route path="/payment/success" element={<PaymentSuccess />} />
              <Route path="/payment/fail" element={<PaymentFail />} />
              {/* v2(실물책·굿즈)는 MVP 비노출 (절대룰 #1). ENABLE_PHYSICAL_GOODS로 게이트 — 오픈 시 flip.
                  ⚠️ /cart도 이 게이트 안에 있어야 한다 — 장바구니는 실물상품 전용 경로다.
                  디지털 동화책의 유일한 판매 경로는 PreviewStory 인라인 결제(Model C)이며,
                  과거 /cart→/checkout 체인은 라우트만 항상 등록돼 있어 URL 직접 입력으로 살아 있었다.
                  그 /checkout이 동의 게이트·환불 고지 없이 결제를 마킹해 삭제했다. */}
              {ENABLE_PHYSICAL_GOODS && <Route path="/cart" element={<Cart />} />}
              {ENABLE_PHYSICAL_GOODS && <Route path="/book-shop" element={<BookShop />} />}
              {ENABLE_PHYSICAL_GOODS && <Route path="/goods-shop" element={<GoodsShop />} />}
              {import.meta.env.DEV && <Route path="/_design" element={<DesignPreview />} />}
              {/* [게임 프로토타입] 정성 판정용 — 어디서도 링크되지 않는 URL.
                  DEV 게이트를 두지 않는 이유: 아이와 실기기(프리뷰 배포)에서 열어봐야 답이 나온다.
                  스펙 docs/superpowers/specs/2026-07-18-story-game-prototype.md */}
              <Route
                path="/game-demo"
                element={
                  <Suspense fallback={null}>
                    <GameDemo />
                  </Suspense>
                }
              />
              {/* [실기기 검증] 놀이 인덱스 — 24슬롯을 폰에서 골라 들어가는 입구.
                  game-demo와 같은 이유로 DEV 게이트 없음: 아이와 실기기에서 열어봐야 답이 나온다.
                  어디서도 링크되지 않는다. 스펙: PlayIndex.tsx 상단 주석 */}
              <Route
                path="/play"
                element={
                  <Suspense fallback={null}>
                    <PlayIndex />
                  </Suspense>
                }
              />
              {/* [운영 계기판] 관리자 전용. DEV 게이트를 두지 않는 이유: 폰으로 프로덕션 숫자를
                  봐야 하는 화면이라 DEV에서만 열리면 존재 의미가 없다. 주소를 알아도 데이터는
                  DB가 막는다(assert_admin — 이메일 allowlist). 폴백은 RouteFallback: 본인만
                  보는 화면이라 흰 화면이어도 되지만, 60초 자동 갱신 중 청크 재요청이 있어
                  깜빡임을 없애는 편이 판독에 낫다. */}
              <Route
                path="/admin"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <AdminDashboard />
                  </Suspense>
                }
              />
              {/* [2026-10-11] 플래너를 계기판에서 따로 뺐다(편집장 «Things 3처럼»). 표는 같은 admin_tasks(RLS 관리자만). */}
              <Route
                path="/admin/planner"
                element={
                  <Suspense fallback={<RouteFallback />}>
                    <AdminPlanner />
                  </Suspense>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </Suspense>
          </BrowserRouter>
        </MotionProvider>
      </TooltipProvider>
    </CartProvider>
  </AppErrorBoundary>
);

export default App;
