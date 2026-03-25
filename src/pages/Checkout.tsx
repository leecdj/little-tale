/**
 * Checkout Page — Mobile-optimized
 * 게스트 주문: 배송지 입력 + 결제
 */

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, BookOpen, Package, Mail, Shield, CheckCircle2 } from "lucide-react";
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

const FormField = ({
  id, label, required, hint, error, children,
}: {
  id: string; label: string; required?: boolean; hint?: string; error?: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id} className="text-sm font-medium text-foreground">
      {label} {required && <span className="text-destructive">*</span>}
      {hint && <span className="text-xs text-muted-foreground font-normal ml-1">({hint})</span>}
    </Label>
    {children}
    {error && <p className="text-xs text-destructive mt-1">{error}</p>}
  </div>
);

const Checkout = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const location = useLocation();
  const storyContext = location.state?.storyContext;

  const [form, setForm] = useState<ShippingForm>({
    recipientName: "", phone: "", email: "",
    zipCode: "", address: "", addressDetail: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof ShippingForm, string>>>({});
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const updateField = (field: keyof ShippingForm, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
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
      // Scroll to first error
      const firstErrorField = Object.keys(fieldErrors)[0];
      document.getElementById(firstErrorField)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setIsProcessing(true);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    sessionStorage.setItem('hasPaid', 'true');

    toast({ title: "주문 완료! 🎉", description: "PDF 다운로드 링크가 이메일로 발송됩니다." });
    setIsProcessing(false);

    if (storyContext) {
      navigate('/story-studio/new', { state: { ...storyContext, hasPaid: true } });
    } else {
      navigate("/order-tracking");
    }
  };

  const price = "₩29,900";

  return (
    <div className="min-h-screen bg-background">
      {/* Sticky header */}
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 w-9 p-0 rounded-xl">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-base font-bold text-foreground">주문하기</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        {/* Order Summary — compact card */}
        <div className="bg-card rounded-2xl p-4 border border-border/50 shadow-card">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-peach flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-6 h-6 text-primary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-foreground text-sm">맞춤 동화책 패키지</h3>
              <p className="text-xs text-muted-foreground">실물 책 + PDF 다운로드</p>
            </div>
            <span className="text-lg font-bold text-primary flex-shrink-0">{price}</span>
          </div>
          <div className="mt-3 pt-3 border-t border-border/30 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Package className="w-3 h-3 text-primary" />
              <span>3~5일 내 배송</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Mail className="w-3 h-3 text-primary" />
              <span>PDF 즉시 발송</span>
            </div>
          </div>
        </div>

        {/* Shipping Form */}
        <div className="bg-card rounded-2xl p-5 border border-border/50 shadow-card space-y-4">
          <h2 className="text-base font-bold text-foreground">배송 정보</h2>

          <FormField id="recipientName" label="수령인" required error={errors.recipientName}>
            <Input
              id="recipientName"
              placeholder="홍길동"
              value={form.recipientName}
              onChange={(e) => updateField("recipientName", e.target.value)}
              className={errors.recipientName ? "border-destructive focus-visible:ring-destructive/30" : ""}
              maxLength={50}
              autoComplete="name"
            />
          </FormField>

          <FormField id="phone" label="전화번호" required error={errors.phone}>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              placeholder="010-1234-5678"
              value={form.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              className={errors.phone ? "border-destructive focus-visible:ring-destructive/30" : ""}
              maxLength={15}
              autoComplete="tel"
            />
          </FormField>

          <FormField id="email" label="이메일" required hint="PDF 발송용" error={errors.email}>
            <Input
              id="email"
              type="email"
              inputMode="email"
              placeholder="example@email.com"
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              className={errors.email ? "border-destructive focus-visible:ring-destructive/30" : ""}
              maxLength={255}
              autoComplete="email"
            />
          </FormField>

          <div className="grid grid-cols-[110px,1fr] gap-3">
            <FormField id="zipCode" label="우편번호" required error={errors.zipCode}>
              <Input
                id="zipCode"
                inputMode="numeric"
                placeholder="12345"
                value={form.zipCode}
                onChange={(e) => updateField("zipCode", e.target.value)}
                className={errors.zipCode ? "border-destructive focus-visible:ring-destructive/30" : ""}
                maxLength={10}
                autoComplete="postal-code"
              />
            </FormField>
            <FormField id="address" label="주소" required error={errors.address}>
              <Input
                id="address"
                placeholder="서울시 강남구 테헤란로 123"
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
                className={errors.address ? "border-destructive focus-visible:ring-destructive/30" : ""}
                maxLength={200}
                autoComplete="street-address"
              />
            </FormField>
          </div>

          <FormField id="addressDetail" label="상세주소" error={errors.addressDetail}>
            <Input
              id="addressDetail"
              placeholder="아파트 동/호수 등"
              value={form.addressDetail}
              onChange={(e) => updateField("addressDetail", e.target.value)}
              className={errors.addressDetail ? "border-destructive focus-visible:ring-destructive/30" : ""}
              maxLength={100}
              autoComplete="address-line2"
            />
          </FormField>
        </div>

        {/* What's included */}
        <div className="bg-muted/30 rounded-2xl p-4 border border-border/30">
          <h3 className="text-xs font-semibold text-foreground mb-2.5">포함된 내용</h3>
          <ul className="space-y-2">
            {[
              '20페이지 풀컬러 하드커버 동화책',
              'AI 맞춤 삽화 포함',
              'PDF 다운로드 (이메일 발송)',
              '전국 무료 배송',
            ].map((item, i) => (
              <li key={i} className="flex items-center gap-2 text-xs text-foreground/70">
                <CheckCircle2 className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Trust badge */}
        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Shield className="w-3.5 h-3.5" />
          <span>안전한 결제 • 개인정보 보호</span>
        </div>

        {/* Spacer for sticky button */}
        <div className="h-20" />
      </div>

      {/* Sticky checkout button */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur-xl border-t border-border/50 safe-bottom">
        <div className="max-w-lg mx-auto px-4 py-3">
          <Button
            className="w-full h-13 text-base font-bold shadow-md bg-gradient-to-r from-primary to-peach hover:brightness-105 text-primary-foreground rounded-xl"
            onClick={handleCheckout}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin" />
                결제 처리 중...
              </span>
            ) : (
              `${price} 결제하기`
            )}
          </Button>
          <p className="text-[11px] text-center text-muted-foreground mt-2">
            결제 완료 시 PDF 다운로드 링크가 이메일로 발송됩니다
          </p>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
