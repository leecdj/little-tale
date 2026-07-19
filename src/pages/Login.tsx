/**
 * Login — 기존 회원 로그인 (이메일+비밀번호). 카카오는 Phase 3B-2.
 * 신규 유저는 로그인 불필요 — "그냥 만들기 시작하기"로 익명 시작.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Mail } from "lucide-react";
import { z } from "zod";
import { signInWithEmail, requestPasswordReset, ensureChildProfileForCurrentUser } from "@/lib/auth";
import { Footer } from "@/components/Footer";

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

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
    toast({ title: "로그인 완료!", description: "내 책장으로 이동해요." });
    navigate("/my-library");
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
        {/* 카카오 (Phase 3B-2 준비 중) */}
        {mode === "login" && (
          <Button disabled className="w-full h-12 rounded-xl bg-[#FEE500] text-black/80 font-semibold opacity-60">
            카카오로 로그인 (준비 중)
          </Button>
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
            className="w-full h-11 rounded-xl bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold"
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

        {/* 신규 유저 탈출구 — 회원가입 강요 0 */}
        <div className="text-center">
          <p className="text-sm text-muted-foreground">처음이세요?</p>
          <Button variant="ghost" onClick={() => navigate("/")} className="text-foreground font-semibold">
            그냥 만들기 시작하기 →
          </Button>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Login;
