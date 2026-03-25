/**
 * Checkout Page
 * 게스트 주문: 배송지 입력 + 결제
 * 실물 책 배송 + PDF 다운로드 링크 이메일 발송
 */

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, BookOpen, Package, Mail, Sparkles } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

const shippingSchema = z.object({
  recipientName: z.string().trim().min(1, "수령인 이름을 입력해주세요").max(50, "이름은 50자 이내로 입력해주세요"),
  phone: z.string().trim().min(10, "전화번호를 정확히 입력해주세요").max(15, "전화번호를 정확히 입력해주세요").regex(/^[0-9-]+$/, "숫자와 하이픈만 입력 가능합니다"),
  email: z.string().trim().email("올바른 이메일 주소를 입력해주세요").max(255),
  zipCode: z.string().trim().min(5, "우편번호를 입력해주세요").max(10),
  address: z.string().trim().min(1, "주소를 입력해주세요").max(200, "주소는 200자 이내로 입력해주세요"),
  addressDetail: z.string().trim().max(100, "상세주소는 100자 이내로 입력해주세요").optional().default(""),
});

type ShippingForm = z.infer<typeof shippingSchema>;

const Checkout = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const location = useLocation();
  const storyContext = location.state?.storyContext;

  const [form, setForm] = useState<ShippingForm>({
    recipientName: "",
    phone: "",
    email: "",
    zipCode: "",
    address: "",
    addressDetail: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ShippingForm, string>>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const updateField = (field: keyof ShippingForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    // Clear error on edit
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleCheckout = async () => {
    const result = shippingSchema.safeParse(form);
    if (!result.success) {
      const fieldErrors: Partial<Record<keyof ShippingForm, string>> = {};
      result.error.errors.forEach((err) => {
        const field = err.path[0] as keyof ShippingForm;
        if (!fieldErrors[field]) fieldErrors[field] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsProcessing(true);

    // TODO: Integrate with actual payment system (Stripe / Korean PG)
    // For now, simulate payment processing
    await new Promise((resolve) => setTimeout(resolve, 1500));

    // Mark as paid
    sessionStorage.setItem('hasPaid', 'true');

    toast({
      title: "주문 완료! 🎉",
      description: "결제가 완료되었습니다. PDF 다운로드 링크가 이메일로 발송됩니다.",
    });

    setIsProcessing(false);

    // If coming from story creation, go back to continue the story
    if (storyContext) {
      navigate('/story-studio/new', { state: { ...storyContext, hasPaid: true } });
    } else {
      navigate("/order-tracking");
    }
  };

  const price = "₩29,900";

  return (
    <div className="min-h-screen bg-gradient-to-br from-lilac/10 via-background to-mint/10 py-8 px-4">
      <div className="container mx-auto max-w-2xl">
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
            주문 & 배송 정보 📦
          </h1>
          <p className="text-muted-foreground">
            실물 동화책이 집으로 찾아가고, PDF도 이메일로 보내드려요
          </p>
        </div>

        {/* Order Summary */}
        <Card className="p-5 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 to-lilac/5 mb-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-lilac flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-7 h-7 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-bold text-foreground">맞춤 동화책 패키지</h3>
              <p className="text-sm text-muted-foreground">실물 책 배송 + PDF 다운로드</p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-bold bg-gradient-to-r from-primary to-lilac bg-clip-text text-transparent">
                {price}
              </span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t border-border/50 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-primary" />
              <span>실물 책 3~5일 내 배송</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-primary" />
              <span>PDF 이메일 즉시 발송</span>
            </div>
          </div>
        </Card>

        {/* Shipping Form */}
        <Card className="p-6 rounded-2xl border border-border/50">
          <h2 className="text-lg font-bold text-foreground mb-5">배송 정보</h2>
          <div className="space-y-4">
            {/* Recipient Name */}
            <div className="space-y-1.5">
              <Label htmlFor="recipientName">수령인 이름 *</Label>
              <Input
                id="recipientName"
                placeholder="홍길동"
                value={form.recipientName}
                onChange={(e) => updateField("recipientName", e.target.value)}
                className={errors.recipientName ? "border-destructive" : ""}
                maxLength={50}
              />
              {errors.recipientName && (
                <p className="text-xs text-destructive">{errors.recipientName}</p>
              )}
            </div>

            {/* Phone */}
            <div className="space-y-1.5">
              <Label htmlFor="phone">전화번호 *</Label>
              <Input
                id="phone"
                placeholder="010-1234-5678"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                className={errors.phone ? "border-destructive" : ""}
                maxLength={15}
              />
              {errors.phone && (
                <p className="text-xs text-destructive">{errors.phone}</p>
              )}
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email">이메일 * <span className="text-xs text-muted-foreground font-normal">(PDF 다운로드 링크 발송용)</span></Label>
              <Input
                id="email"
                type="email"
                placeholder="example@email.com"
                value={form.email}
                onChange={(e) => updateField("email", e.target.value)}
                className={errors.email ? "border-destructive" : ""}
                maxLength={255}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email}</p>
              )}
            </div>

            {/* Zip Code + Address */}
            <div className="grid grid-cols-[120px,1fr] gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="zipCode">우편번호 *</Label>
                <Input
                  id="zipCode"
                  placeholder="12345"
                  value={form.zipCode}
                  onChange={(e) => updateField("zipCode", e.target.value)}
                  className={errors.zipCode ? "border-destructive" : ""}
                  maxLength={10}
                />
                {errors.zipCode && (
                  <p className="text-xs text-destructive">{errors.zipCode}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="address">주소 *</Label>
                <Input
                  id="address"
                  placeholder="서울시 강남구 테헤란로 123"
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  className={errors.address ? "border-destructive" : ""}
                  maxLength={200}
                />
                {errors.address && (
                  <p className="text-xs text-destructive">{errors.address}</p>
                )}
              </div>
            </div>

            {/* Address Detail */}
            <div className="space-y-1.5">
              <Label htmlFor="addressDetail">상세주소</Label>
              <Input
                id="addressDetail"
                placeholder="아파트 동/호수 등"
                value={form.addressDetail}
                onChange={(e) => updateField("addressDetail", e.target.value)}
                className={errors.addressDetail ? "border-destructive" : ""}
                maxLength={100}
              />
              {errors.addressDetail && (
                <p className="text-xs text-destructive">{errors.addressDetail}</p>
              )}
            </div>
          </div>
        </Card>

        {/* Checkout Button */}
        <div className="mt-6">
          <Button
            className="w-full h-14 text-lg font-bold shadow-xl bg-gradient-to-r from-primary to-lilac hover:from-primary/90 hover:to-lilac/90"
            onClick={handleCheckout}
            disabled={isProcessing}
          >
            {isProcessing ? "결제 처리 중..." : `${price} 결제하기 🎉`}
          </Button>
          <p className="text-xs text-center text-muted-foreground mt-3">
            결제 완료 시 PDF 다운로드 링크가 이메일로 발송됩니다
          </p>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
