import { Button } from "@/components/ui/button";
import { ArrowLeft, Package, Truck, CheckCircle, BookOpen } from "lucide-react";
import { useNavigate } from "react-router-dom";

const OrderTracking = () => {
  const navigate = useNavigate();

  const trackingSteps = [
    { status: "주문 완료", date: "2024년 12월 15일", completed: true, icon: Package },
    { status: "인쇄 중", date: "2024년 12월 16일", completed: true, icon: BookOpen },
    { status: "배송 중", date: "2024년 12월 18일", completed: true, icon: Truck },
    { status: "배송 완료", date: "2024년 12월 20일", completed: true, icon: CheckCircle },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/my-library')} className="h-9 w-9 p-0 rounded-xl">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-base font-bold text-foreground">주문 추적</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Order info */}
        <div className="bg-card rounded-2xl p-5 border border-border/50 shadow-card">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-muted-foreground">송장 번호</span>
            <span className="text-xs text-muted-foreground">예상 배송일</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-foreground">TRK-123456789</span>
            <span className="text-sm font-bold text-secondary-foreground">배송 완료!</span>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="bg-card rounded-2xl p-5 border border-border/50 shadow-card">
          <div className="space-y-0">
            {trackingSteps.map((step, index) => {
              const Icon = step.icon;
              return (
                <div key={index} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      step.completed
                        ? "bg-secondary/15 text-secondary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    {index < trackingSteps.length - 1 && (
                      <div className={`w-0.5 h-10 my-1 rounded-full ${
                        step.completed ? "bg-secondary/30" : "bg-muted"
                      }`} />
                    )}
                  </div>
                  <div className="pt-2">
                    <span className={`text-sm font-semibold block ${
                      step.completed ? "text-foreground" : "text-muted-foreground"
                    }`}>
                      {step.status}
                    </span>
                    <span className="text-xs text-muted-foreground">{step.date}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Success message */}
        <div className="bg-gradient-to-br from-secondary/10 to-mint/10 rounded-2xl p-5 border border-secondary/20">
          <h3 className="font-bold text-foreground text-sm mb-1">
            🎉 책이 배송되었습니다!
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            동화책이 마음에 드시길 바랍니다. 아이와 함께 읽어보세요!
          </p>
        </div>
      </div>
    </div>
  );
};

export default OrderTracking;
