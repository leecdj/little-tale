/**
 * Login — 기존 회원 로그인 (이메일+비밀번호). 카카오는 Phase 3B-2.
 * 신규 유저는 로그인 불필요 — "그냥 만들기 시작하기"로 익명 시작.
 */
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Mail, ArrowRight, BookOpen } from "lucide-react";
import { Mascot } from "@/components/ui/Mascot";
import { z } from "zod";
import { signInWithEmail, requestPasswordReset, ensureChildProfileForCurrentUser } from "@/lib/auth";
import { sanitizeReturnTo } from "@/lib/loginReturnTo";
import { Footer } from "@/components/Footer";

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  // 결제 시트 등에서 ?returnTo=<내부경로>로 진입한 유저는 로그인 후 그 화면으로 복귀
  // (과거엔 무조건 /my-library 착지 → 결제 의사 유저가 미리보기로 돌아갈 길이 없었다. 감사 P0-2②)
  const [searchParams] = useSearchParams();
  const returnTo = sanitizeReturnTo(searchParams.get("returnTo"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mode, setMode] = useState<"login" | "forgot">("login");

  const handleLogin = async () => {
    const emailOk = z.string().trim().email().safeParse(email).success;
    if (!emailOk) { setError("올바른 이메일 주소를 입력해주세요"); return; }
    if (!password) { setError("비밀번호를 입력해주세요"); return; }
    setError("");
    setIsSubmitting(true);
    const res = await signInWithEmail(email, password);
    if (!res.ok) {
      setError(/invalid|credential/i.test(res.error || "") ? "이메일 또는 비밀번호가 올바르지 않아요" : (res.error || "로그인에 실패했어요"));
      setIsSubmitting(false);
      return;
    }
    // 로그인 계정의 child_profile id를 localStorage에 적재 (옛 익명 id 잔존 방지)
    await ensureChildProfileForCurrentUser();
    setIsSubmitting(false);
    toast({ title: "로그인 완료!", description: returnTo ? "보던 화면으로 돌아가요." : "내 책장으로 이동해요." });
    // replace: 뒤로가기가 로그인 폼으로 되돌아가지 않게
    navigate(returnTo ?? "/my-library", { replace: true });
  };

  const handleForgot = async () => {
    const emailOk = z.string().trim().email().safeParse(email).success;
    if (!emailOk) { setError("올바른 이메일 주소를 입력해주세요"); return; }
    setError("");
    setIsSubmitting(true);
    const res = await requestPasswordReset(email);
    setIsSubmitting(false);
    if (!res.ok) { setError(res.error || "메일 발송에 실패했어요"); return; }
    toast({ title: "메일을 보냈어요", description: "비밀번호 재설정 링크를 이메일에서 확인해주세요." });
    setMode("login");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 w-9 p-0 rounded-xl">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <h1 className="text-base font-bold text-foreground">{mode === "login" ? "로그인" : "비밀번호 찾기"}</h1>
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 py-8 space-y-5">
        {/* [6-4] 브랜드 — 구 화면은 로고·마스코트 없이 폼만이라 랜딩과 같은 제품으로 안 읽혔다 */}
        {mode === "login" && (
          <div className="flex flex-col items-center gap-2 pb-1">
            <Mascot size={56} tone="warm" />
            <p className="text-sm text-muted-foreground break-keep text-center">
              로그인하면 만든 동화책을 책장에 보관할 수 있어요
            </p>
          </div>
        )}

        {/* [6-3] 제품 기본 경로 = 로그인 없이 만들기. 구 화면은 이게 맨 아래 작은 링크였고,
            화면에서 가장 크고 밝은 요소가 **비활성 카카오 버튼**이었다(감사 A·1·A·2).
            위계를 제품 구조에 맞춘다 — 주 CTA는 "로그인 없이 시작". */}
        {mode === "login" && (
          <Button
            variant="hero"
            size="lg"
            className="w-full"
            onClick={() => navigate("/")}
          >
            {/* Sparkles(✨) 금지 — 서비스 전역 미사용(2026-07-30 판정). 만들기 CTA는 BookOpen으로 통일. */}
            <BookOpen className="w-4 h-4 mr-1.5" aria-hidden />
            로그인 없이 바로 만들기
            <ArrowRight className="w-4 h-4 ml-1" aria-hidden />
          </Button>
        )}

        {mode === "login" && (
          <div className="flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">또는</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        )}

        <div className="bg-card rounded-xl border border-border/60 p-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">이메일</Label>
            <Input
              id="email" type="email" inputMode="email" placeholder="example@email.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
              maxLength={255} autoComplete="email"
            />
          </div>

          {mode === "login" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">비밀번호</Label>
              <Input
                id="password" type="password" placeholder="비밀번호"
                value={password}
                onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
                autoComplete="current-password"
                onKeyDown={(e) => { if (e.key === "Enter") handleLogin(); }}
              />
            </div>
          )}

          {error && <p className="text-xs text-destructive">{error}</p>}

          <Button
            onClick={mode === "login" ? handleLogin : handleForgot}
            disabled={isSubmitting}
            variant="hero" className="w-full h-11 rounded-xl font-bold"
          >
            {isSubmitting ? "처리 중..." : mode === "login" ? "로그인" : (<><Mail className="w-4 h-4 mr-1.5" />재설정 메일 받기</>)}
          </Button>

          <div className="flex items-center justify-between text-xs">
            {mode === "login" ? (
              <button onClick={() => { setError(""); setMode("forgot"); }} className="text-muted-foreground hover:text-foreground">
                비밀번호를 잊으셨나요?
              </button>
            ) : (
              <button onClick={() => { setError(""); setMode("login"); }} className="text-muted-foreground hover:text-foreground">
                로그인으로 돌아가기
              </button>
            )}
          </div>
        </div>

        {/* 카카오 (Phase 3B-2 준비 중) — 아직 못 쓰는 버튼이므로 **조용한 위치·조용한 톤**으로.
            구 화면은 이게 화면 최상단 최대 요소여서, 첫인상이 "지금 누를 수 없는 버튼"이었다.
            ⚠️ #FEE500 하드코딩은 카카오 브랜드 가이드 값이라 팔레트 토큰으로 못 바꾼다.
               런칭(활성화) 시점에 가이드 준수 여부와 함께 재검토한다. */}
        {mode === "login" && (
          <p className="text-center text-xs text-muted-foreground">
            카카오 로그인은 준비 중이에요
          </p>
        )}
      </div>

      <Footer />
    </div>
  );
};

export default Login;
