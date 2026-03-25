import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "@/contexts/CartContext";
import { ScrollToTop } from "@/components/ScrollToTop";
import HomePage from "./pages/HomePage";
import StoryDetail from "./pages/StoryDetail";
import AnimationView from "./pages/AnimationView";
import VoiceReader from "./pages/VoiceReader";
import Cart from "./pages/Cart";
import StoryStudio from "./pages/StoryStudio";
import PreviewStory from "./pages/PreviewStory";
import Checkout from "./pages/Checkout";
import OrderTracking from "./pages/OrderTracking";
import BookShop from "./pages/BookShop";
import GoodsShop from "./pages/GoodsShop";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <CartProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/story/:id" element={<StoryDetail />} />
            <Route path="/animation/:id" element={<AnimationView />} />
            <Route path="/voice-reader/:id" element={<VoiceReader />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/story-studio/:id?" element={<StoryStudio />} />
            <Route path="/preview/:id" element={<PreviewStory />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/order-tracking" element={<OrderTracking />} />
            <Route path="/book-shop" element={<BookShop />} />
            <Route path="/goods-shop" element={<GoodsShop />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </CartProvider>
  </QueryClientProvider>
);

export default App;
