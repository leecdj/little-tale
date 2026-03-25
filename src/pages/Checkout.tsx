/**
 * Checkout Page
 * 권별 구매 vs 구독 선택 및 결제 흐름
 * 권별: ₩12,900 / 구독: ₩19,900/월
 */

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Check, BookOpen, Crown, Sparkles } from "lucide-react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

type PlanType = 'single' | 'subscription';

const Checkout = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  
  // Get plan from URL or state
  const urlPlan = searchParams.get('plan') as PlanType | null;
  const [selectedPlan, setSelectedPlan] = useState<PlanType | null>(urlPlan);

  // Store pending purchase info for after login
  const storyContext = location.state?.storyContext;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // If user is not logged in, redirect to login with return URL
  const handleCheckout = () => {
    if (!selectedPlan) return;
    
    if (!user) {
      // Store checkout intent and redirect to login
      const returnUrl = `/checkout?plan=${selectedPlan}`;
      navigate('/login', { 
        state: { 
          returnUrl,
          storyContext,
          planType: selectedPlan 
        } 
      });
      return;
    }

    // User is logged in - proceed with checkout
    processPayment();
  };

  const processPayment = () => {
    // TODO: Integrate with actual payment system
    toast({
      title: "결제 완료! 🎉",
      description: selectedPlan === 'subscription' 
        ? "구독이 활성화되었어요! 멋진 동화책을 만들어보세요!"
        : "구매가 완료되었어요! 동화책을 완성해볼까요?",
    });
    
    // If coming from story creation, go back to continue
    if (storyContext) {
      navigate('/story-studio', { state: storyContext });
    } else {
      navigate("/dashboard");
    }
  };

  const plans = [
    {
      id: 'single' as PlanType,
      name: '이 동화책만 구매',
      price: '₩12,900',
      priceNote: '1권',
      icon: BookOpen,
      description: '지금 만들고 있는 동화책 1권을 완성해요',
      features: [
        '20개 질문으로 완성된 스토리',
        '20페이지 AI 삽화 동화책',
        'TTS 읽어주기 기능',
        '디지털 책장 영구 보관',
      ],
      buttonText: '동화책 구매하기',
    },
    {
      id: 'subscription' as PlanType,
      name: '월간 구독',
      price: '₩19,900',
      priceNote: '/월',
      icon: Crown,
      description: '매달 새로운 동화책을 만들고 그림일기도 써요',
      features: [
        '월 3권 동화책 제작',
        '무제한 그림일기',
        '모든 동화책 TTS 읽어주기',
        '디지털 책장 영구 보관',
      ],
      buttonText: '구독 시작하기 ✨',
      popular: true,
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10 py-8 px-4">
      <div className="container mx-auto max-w-3xl">
        {/* Header */}
        <Button 
          variant="ghost" 
          onClick={() => navigate(-1)} 
          className="mb-6 hover:bg-muted/50"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          돌아가기
        </Button>

        {/* Title */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <Sparkles className="w-10 h-10 text-primary animate-pulse" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">
            동화책을 완성해볼까요? 📖
          </h1>
          <p className="text-muted-foreground">
            아이와 함께 만든 이야기를 멋진 동화책으로 만들어요
          </p>
        </div>

        {/* Plan Cards */}
        <div className="grid md:grid-cols-2 gap-5 mb-8">
          {plans.map((plan) => {
            const Icon = plan.icon;
            const isSelected = selectedPlan === plan.id;
            
            return (
              <Card
                key={plan.id}
                className={cn(
                  "relative p-6 rounded-2xl cursor-pointer transition-all duration-300 border-2 flex flex-col",
                  isSelected
                    ? "border-primary shadow-xl scale-[1.02] bg-gradient-to-br from-primary/5 to-lilac/5"
                    : plan.popular
                    ? "border-primary/30 shadow-lg hover:shadow-xl hover:border-primary/50"
                    : "border-border/50 hover:border-border hover:shadow-lg"
                )}
                onClick={() => setSelectedPlan(plan.id)}
              >
                {/* Popular Badge */}
                {plan.popular && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-r from-peach via-primary to-lilac text-white px-4 py-1 rounded-full text-xs font-bold shadow-md">
                    추천 💖
                  </div>
                )}

                {/* Icon & Title */}
                <div className="flex items-start gap-4 mb-4">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0",
                    plan.popular 
                      ? "bg-gradient-to-br from-primary to-lilac"
                      : "bg-primary/10"
                  )}>
                    <Icon className={cn(
                      "w-6 h-6",
                      plan.popular ? "text-white" : "text-primary"
                    )} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold">{plan.name}</h3>
                    <p className="text-sm text-muted-foreground">{plan.description}</p>
                  </div>
                </div>

                {/* Price */}
                <div className="mb-4">
                  <span className="text-3xl font-bold bg-gradient-to-r from-primary to-lilac bg-clip-text text-transparent">
                    {plan.price}
                  </span>
                  <span className="text-sm text-muted-foreground ml-1">
                    {plan.priceNote}
                  </span>
                </div>

                {/* Features */}
                <div className="space-y-2.5 flex-1 py-4 border-t border-border/50">
                  {plan.features.map((feature, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="text-sm">{feature}</span>
                    </div>
                  ))}
                </div>

                {/* Select Button */}
                <Button
                  className={cn(
                    "w-full mt-4 font-bold transition-all",
                    isSelected
                      ? "bg-gradient-to-r from-primary to-lilac hover:from-primary/90 hover:to-lilac/90 text-white shadow-md"
                      : plan.popular
                      ? "bg-gradient-to-r from-primary to-lilac hover:from-primary/90 hover:to-lilac/90 text-white"
                      : ""
                  )}
                  variant={!plan.popular && !isSelected ? "outline" : "default"}
                >
                  {isSelected ? "✓ 선택됨" : plan.buttonText}
                </Button>
              </Card>
            );
          })}
        </div>

        {/* Info Note */}
        <div className="text-center mb-6">
          <p className="text-sm text-muted-foreground">
            ✨ 실물 동화책은 디지털 동화책 완성 후 별도로 주문할 수 있어요
          </p>
        </div>

        {/* Checkout Button */}
        <div className="max-w-md mx-auto">
          <Button
            className="w-full h-14 text-lg font-bold shadow-xl bg-gradient-to-r from-primary to-lilac hover:from-primary/90 hover:to-lilac/90"
            disabled={!selectedPlan}
            onClick={handleCheckout}
          >
            {!selectedPlan 
              ? "플랜을 선택해주세요"
              : user 
                ? "결제하기 🎉" 
                : "로그인하고 결제하기"
            }
          </Button>
          
          {!user && selectedPlan && (
            <p className="text-center text-sm text-muted-foreground mt-3">
              결제를 위해 로그인이 필요해요
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Checkout;
