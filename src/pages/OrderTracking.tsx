import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Package, Truck, CheckCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";

const OrderTracking = () => {
  const navigate = useNavigate();

  const trackingSteps = [
    { status: "주문 완료", date: "2024년 12월 15일", completed: true },
    { status: "인쇄 중", date: "2024년 12월 16일", completed: true },
    { status: "배송 중", date: "2024년 12월 18일", completed: true },
    { status: "배송 완료", date: "2024년 12월 20일", completed: true },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      <header className="bg-card/80 backdrop-blur-sm border-b border-border">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => navigate("/my-books")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            내 책으로 돌아가기
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-foreground mb-4">
              주문 추적
            </h1>
            <p className="text-xl text-muted-foreground">
              용의 비밀 정원
            </p>
          </div>

          <Card className="p-8 rounded-[32px] shadow-xl mb-8">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="text-sm text-muted-foreground mb-1">
                  송장 번호
                </div>
                <div className="text-lg font-bold text-foreground">
                  TRK-123456789
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground mb-1">
                  예상 배송일
                </div>
                <div className="text-lg font-bold text-mint">
                  배송 완료!
                </div>
              </div>
            </div>

            {/* Progress Steps */}
            <div className="space-y-6">
              {trackingSteps.map((step, index) => (
                <div key={index} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center ${
                        step.completed
                          ? "bg-gradient-to-br from-mint to-secondary shadow-lg"
                          : "bg-muted"
                      }`}
                    >
                      {index === 0 && (
                        <Package
                          className={`w-6 h-6 ${
                            step.completed ? "text-white" : "text-muted-foreground"
                          }`}
                        />
                      )}
                      {index === 2 && (
                        <Truck
                          className={`w-6 h-6 ${
                            step.completed ? "text-white" : "text-muted-foreground"
                          }`}
                        />
                      )}
                      {index === 3 && (
                        <CheckCircle
                          className={`w-6 h-6 ${
                            step.completed ? "text-white" : "text-muted-foreground"
                          }`}
                        />
                      )}
                      {index === 1 && (
                        <div
                          className={`w-3 h-3 rounded-full ${
                            step.completed ? "bg-white" : "bg-muted-foreground"
                          }`}
                        />
                      )}
                    </div>
                    {index < trackingSteps.length - 1 && (
                      <div
                        className={`w-0.5 h-16 ${
                          step.completed ? "bg-mint" : "bg-muted"
                        }`}
                      />
                    )}
                  </div>
                  <div className="flex-1 pt-2">
                    <div
                      className={`text-lg font-bold ${
                        step.completed ? "text-foreground" : "text-muted-foreground"
                      }`}
                    >
                      {step.status}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {step.date}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 rounded-[24px] shadow-lg bg-gradient-to-br from-mint/20 to-sky/20">
            <h3 className="font-bold text-foreground mb-2">
              🎉 책이 배송되었습니다!
            </h3>
            <p className="text-muted-foreground">
              인쇄된 동화책이 마음에 드시길 바랍니다! 친구와 가족에게 마법 같은 창작물을 공유하세요.
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
};

export default OrderTracking;
