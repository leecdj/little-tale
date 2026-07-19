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
import Cart from "./pages/Cart";
import StoryStudio from "./pages/StoryStudio";
import PreviewStory from "./pages/PreviewStory";
import Checkout from "./pages/Checkout";
import OrderTracking from "./pages/OrderTracking";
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
              <Route path="/cart" element={<Cart />} />
              <Route path="/story-studio/:id?" element={<StoryStudio />} />
              <Route path="/story-studio/preview" element={<PreviewStory />} />
              <Route path="/preview/:id" element={<PreviewStory />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order-tracking" element={<OrderTracking />} />
              {/* v2(실물책·굿즈)는 MVP 비노출 (절대룰 #1). ENABLE_PHYSICAL_GOODS로 게이트 — 오픈 시 flip */}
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
