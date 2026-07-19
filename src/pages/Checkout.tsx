/**
 * Checkout Page — 디지털 동화책(PDF)만 판매
 */

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, BookOpen, Mail, Shield, CheckCircle2 } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { DIGITAL_STORY_PRODUCT } from "@/lib/checkoutProduct";
import { confirmPayment } from "@/lib/storyPersistence";
import { Footer } from "@/components/Footer";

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
  const selectedProduct = DIGITAL_STORY_PRODUCT;

  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const handleCheckout = async () => {
    const emailResult = z.string().trim().email("올바른 이메일 주소를 입력해주세요").safeParse(email);
    if (!emailResult.success) {
      setEmailError("올바른 이메일 주소를 입력해주세요");
      document.getElementById("email")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setEmailError("");

    setIsProcessing(true);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    sessionStorage.setItem("hasPaid", "true");
    // 결제상태를 서버측 confirm-payment(service role)로 내구 기록 — 클라 직접 UPDATE는 RLS REVOKE로 봉쇄됨.
    // dbStoryId 있으면 그 row, 없으면 서버가 유저의 in-progress row를 해석해 마킹한다.
    const paidStoryId = sessionStorage.getItem("dbStoryId");
    await confirmPayment(paidStoryId ?? undefined);

    toast({
      title: "주문 완료! 🎉",
      description: "PDF 다운로드 링크가 이메일로 발송됩니다.",
    });
    setIsProcessing(false);

    if (storyContext) {
      navigate("/story-studio/new", { state: { ...storyContext, hasPaid: true } });
    } else {
      navigate("/order-tracking");
    }
  };

  const price = `₩${selectedProduct.price.toLocaleString()}`;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-lg mx-auto px-4 h-14 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 w-9 p-0 rounded-xl">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-base font-bold text-foreground">주문하기</h1>
        </div>
      </header>

      <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
        <div className="bg-card rounded-xl p-4 border border-border/60 ">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-peach flex items-center justify-center flex-shrink-0">
              <BookOpen className="w-6 h-6 text-primary-foreground" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-foreground text-sm">{selectedProduct.name}</h3>
              <p className="text-xs text-muted-foreground">{selectedProduct.description}</p>
            </div>
            <span className="text-lg font-bold text-primary flex-shrink-0">{price}</span>
          </div>
          <div className="mt-3 pt-3 border-t border-border/30 grid gap-2 text-[11px] text-muted-foreground grid-cols-1">
            <div className="flex items-center gap-1.5">
              <Mail className="w-3 h-3 text-primary" />
              <span>PDF 링크 이메일 발송</span>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-xl p-5 border border-border/60  space-y-4">
          <h2 className="text-base font-bold text-foreground">이메일 정보</h2>

          <FormField id="email" label="이메일" required hint="PDF 발송용" error={emailError}>
            <Input
              id="email"
              type="email"
              inputMode="email"
              placeholder="example@email.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError("");
              }}
              className={emailError ? "border-destructive focus-visible:ring-destructive/30" : ""}
              maxLength={255}
              autoComplete="email"
            />
          </FormField>
        </div>

        <div className="bg-muted/30 rounded-xl p-4 border border-border/60">
          <h3 className="text-xs font-semibold text-foreground mb-2.5">포함된 내용</h3>
          <ul className="space-y-2">
            {[
              "AI 맞춤 삽화 포함",
              "PDF 다운로드 (이메일 발송)",
              "디지털 파일만 제공 (실물 인쇄 없음)",
            ].map((item, i) => (
              <li key={i} className="flex items-center gap-2 text-xs text-foreground/70">
                <CheckCircle2 className="w-3.5 h-3.5 text-secondary flex-shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Shield className="w-3.5 h-3.5" />
          <span>안전한 결제 • 개인정보 보호</span>
        </div>

        <div className="h-20" />
      </div>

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

      <Footer />

      {/* fixed 결제 바(위 z-40, 약 88px)가 문서 최하단을 덮는다. 이 스페이서가 없으면
          가려지는 대상이 하필 Footer의 약관·처리방침 링크다 — 이 PR이 노출하려는 바로 그것. */}
      <div className="h-24" aria-hidden />
    </div>
  );
};

export default Checkout;
