import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { MotionProvider } from "@/components/MotionProvider";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { ScrollToTop } from "@/components/ScrollToTop";
import { useAnonAuth } from "@/hooks/useAnonAuth";
import { ENABLE_PHYSICAL_GOODS } from "@/lib/storyConstants";
import HomePage from "./pages/HomePage";
import StoryStudio from "./pages/StoryStudio";
import PreviewStory from "./pages/PreviewStory";
import Cart from "./pages/Cart";
import BookShop from "./pages/BookShop";
import GoodsShop from "./pages/GoodsShop";
import MyLibrary from "./pages/MyLibrary";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms from "./pages/Terms";
import DesignPreview from "./pages/DesignPreview";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFail from "./pages/PaymentFail";
import NotFound from "./pages/NotFound";

/**
 * 게임 데모는 **어디서도 링크되지 않는 정성 판정용 라우트**다.
 * 정적 임포트면 게임 코드가 전 사용자의 메인 번들에 들어간다 —
 * 실제로 `registry.ts`의 lazy를 무력화하고 있었다(vite 경고, 2026-07-19).
 */
/* 공유 뷰어(F9) — 링크를 받은 사람만 여는 화면이라 본 번들에서 분리한다(lazy). */
const SharedStory = lazy(() => import("./pages/SharedStory"));
const GameDemo = lazy(() => import("./pages/GameDemo"));
const PlayIndex = lazy(() => import("./pages/PlayIndex"));

const queryClient = new QueryClient();

function AnonAuthInitializer() {
  useAnonAuth();
  return null;
}

const App = () => (
  // [감사 W2-5] 최상위 안전망 — 이게 없으면 게임 밖 어디서든 렌더 예외가 나는 순간
  // React 트리가 통째로 언마운트되어 아이가 **흰 화면**을 본다(돌아갈 길 없음).
  // 기존 boundary는 GameErrorBoundary(게임 오버레이 전용) 하나뿐이었다.
  <AppErrorBoundary>
  <QueryClientProvider client={queryClient}>
    <CartProvider>
      <TooltipProvider>
        <MotionProvider>
          <AnonAuthInitializer />
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/my-library" element={<MyLibrary />} />
              <Route path="/login" element={<Login />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/story-studio/:id?" element={<StoryStudio />} />
              <Route path="/story-studio/preview" element={<PreviewStory />} />
              <Route path="/preview/:id" element={<PreviewStory />} />
              {/* 공유 링크(F9) — 무인증 읽기 전용. 인증 가드 없음이 의도다(링크 수신자는 로그인 안 함). */}
              <Route
                path="/s/:token"
                element={
                  /* lazy 라우트는 Suspense로 감싼다 — /game-demo·/play와 같은 관례.
                     직접 URL 진입만 있는 지금은 없어도 동작하지만, 앱 내부에서 이 경로로
                     이동하는 코드가 생기면 경계 없이는 예외가 된다. */
                  <Suspense fallback={null}>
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
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </MotionProvider>
      </TooltipProvider>
    </CartProvider>
  </QueryClientProvider>
  </AppErrorBoundary>
);

export default App;
