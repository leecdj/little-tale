import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { MotionProvider } from "@/components/MotionProvider";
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
import GameDemo from "./pages/GameDemo";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function AnonAuthInitializer() {
  useAnonAuth();
  return null;
}

const App = () => (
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
              <Route path="/game-demo" element={<GameDemo />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </MotionProvider>
      </TooltipProvider>
    </CartProvider>
  </QueryClientProvider>
);

export default App;
