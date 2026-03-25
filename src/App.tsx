import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { EmotionProvider } from "@/contexts/EmotionContext";
import { CartProvider } from "@/contexts/CartContext";
import { ChildProfileProvider } from "@/contexts/ChildProfileContext";
import { ScrollToTop } from "@/components/ScrollToTop";
import HomePage from "./pages/HomePage";
import EmotionPage from "./pages/EmotionPage";
import CreateJournalBook from "./pages/CreateJournalBook";
import StoryDetail from "./pages/StoryDetail";
import AnimationView from "./pages/AnimationView";
import VoiceReader from "./pages/VoiceReader";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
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
      <EmotionProvider>
        <ChildProfileProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/emotion" element={<EmotionPage />} />
                <Route path="/emotion/create-book" element={<CreateJournalBook />} />
                <Route path="/story/:id" element={<StoryDetail />} />
                <Route path="/animation/:id" element={<AnimationView />} />
                <Route path="/voice-reader/:id" element={<VoiceReader />} />
                <Route path="/signup" element={<Signup />} />
                <Route path="/login" element={<Login />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/my-books" element={<Dashboard />} />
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
        </ChildProfileProvider>
      </EmotionProvider>
    </CartProvider>
  </QueryClientProvider>
);

export default App;
