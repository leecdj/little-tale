import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Trash2, Plus, Minus, ShoppingBag } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import { Footer } from "@/components/Footer";

const Cart = () => {
  const navigate = useNavigate();
  const { items, removeItem, updateQuantity, totalPrice, clearCart } = useCart();

  const handleRemove = (id: string, title: string) => {
    removeItem(id);
    toast.success(`${title}이(가) 삭제되었습니다`);
  };

  const handleClearCart = () => {
    clearCart();
    toast.success("장바구니가 비워졌습니다");
  };

  if (items.length === 0) {
    return (
      // Footer를 문서 흐름에 두기 위해 세로 스택 — 빈 상태 카드는 flex-1 안에서 중앙 정렬한다.
      <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10 flex flex-col">
        <div className="flex flex-1 items-center justify-center p-4">
          <Card className="p-12 text-center max-w-md">
            <ShoppingBag className="w-20 h-20 mx-auto mb-4 text-muted-foreground/50" />
            <h2 className="text-2xl font-bold mb-2">장바구니가 비어있어요</h2>
            <p className="text-muted-foreground mb-6">마음에 드는 상품을 담아보세요</p>
            <Button onClick={() => navigate("/")} size="lg">쇼핑 계속하기</Button>
          </Card>
        </div>

        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10">
        <div className="container mx-auto max-w-5xl px-4 py-4 flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate(-1)} className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            돌아가기
          </Button>
          <h1 className="text-xl font-bold">장바구니</h1>
          <Button variant="outline" size="sm" onClick={handleClearCart}>
            전체 삭제
          </Button>
        </div>
      </div>

      <div className="container mx-auto max-w-5xl px-4 py-8">
        {/* Items Count */}
        <div className="mb-6">
          <p className="text-lg font-medium">
            총 <span className="text-primary font-bold">{items.length}</span>개 상품
          </p>
        </div>

        {/* Cart Items */}
        <div className="space-y-4 mb-8">
          {items.map((item) => (
            <Card key={item.id} className="overflow-hidden hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex gap-6">
                  {/* Thumbnail */}
                  {item.image && (
                    <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-xl overflow-hidden bg-muted flex-shrink-0 shadow-md ring-2 ring-border">
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  
                  {/* Item Details */}
                  <div className="flex-1 flex flex-col">
                    <div className="flex-1">
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div>
                          <h3 className="font-bold text-lg mb-1 line-clamp-2">{item.title}</h3>
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                            {item.type === 'book' ? '책' : '굿즈'}
                          </span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemove(item.id, item.title)}
                          className="flex-shrink-0 hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="w-5 h-5" />
                        </Button>
                      </div>

                      {/* Price per item */}
                      <p className="text-sm text-muted-foreground mb-3">
                        개당 가격: <span className="font-medium text-foreground">₩{item.price.toLocaleString()}</span>
                      </p>
                    </div>

                    {/* Quantity Controls & Total */}
                    <div className="flex items-center justify-between gap-4 pt-3 border-t">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-muted-foreground">수량</span>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-10 w-10 rounded-lg hover:bg-primary hover:text-primary-foreground transition-colors"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          >
                            <Minus className="w-5 h-5" />
                          </Button>
                          <div className="w-16 h-10 flex items-center justify-center bg-muted rounded-lg">
                            <span className="text-lg font-bold">{item.quantity}</span>
                          </div>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-10 w-10 rounded-lg hover:bg-primary hover:text-primary-foreground transition-colors"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          >
                            <Plus className="w-5 h-5" />
                          </Button>
                        </div>
                      </div>
                      
                      <div className="text-right">
                        <p className="text-sm text-muted-foreground mb-1">소계</p>
                        <p className="text-2xl font-bold text-primary">
                          ₩{(item.price * item.quantity).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Total & Checkout */}
        <Card className="sticky bottom-4 shadow-2xl">
          <CardContent className="p-6">
            <div className="bg-gradient-to-br from-primary/5 to-secondary/5 rounded-lg p-6 mb-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-medium text-muted-foreground">상품 금액</span>
                <span className="text-xl font-bold">₩{totalPrice.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between mb-4">
                <span className="text-lg font-medium text-muted-foreground">배송비</span>
                <span className="text-xl font-bold">무료</span>
              </div>
              <div className="border-t pt-4 flex items-center justify-between">
                <span className="text-xl font-bold">총 결제금액</span>
                <span className="text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  ₩{totalPrice.toLocaleString()}
                </span>
              </div>
            </div>
            {/* 🚧 실물상품 결제 seam — v2에서 채운다.
                구 `/checkout`은 이메일만 받는 **디지털 전용** 체크아웃이라 실물엔 쓸 수 없었고,
                동의 게이트·환불 고지 없이 결제를 마킹해 삭제했다. 실물 결제는 배송지·POD 배선이
                필요해 어차피 새로 짜야 한다(절대룰 #1 — MVP 단계에선 그 코드를 만들지 않는다).
                디지털 동화책의 결제는 PreviewStory 인라인 결제(Model C)가 유일 경로다. */}
            <Button
              className="w-full h-14 text-lg font-bold shadow-lg"
              size="lg"
              disabled
            >
              결제 준비 중 ({items.length}개)
            </Button>
          </CardContent>
        </Card>
      </div>

      <Footer />
    </div>
  );
};

export default Cart;
