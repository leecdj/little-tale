/**
 * ResetPassword — 비밀번호 재설정 메일 링크 착지 페이지.
 * Supabase가 URL recovery 토큰으로 임시 세션을 설정(detectSessionInUrl) → 새 비번 저장.
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useNightChrome } from "@/hooks/useNightChrome";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Footer } from "@/components/Footer";
import { resetPasswordErrorMessage } from "@/lib/resetPasswordErrors";

const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  useNightChrome(); // 🌙 밤 테마 «틀» 화면 — 로그인과 한 흐름(2026-10-09 전수조사)

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  /**
   * [감사 PRD-P0-002] 활성화 조건에서 **익명 세션을 제외한다.**
   *
   * 종전 조건은 `event === "PASSWORD_RECOVERY" || session` 이었는데, 이 앱은 익명 인증을 쓰므로
   * **모든 방문자에게 session이 있다** → 토큰 없이 `/reset-password`에 들어가도 폼이 그대로 떴다.
   * 그 상태로 제출하면 Supabase 원문이 화면에 노출된다(실측 2026-08-01):
   *   "Updating password of an anonymous user without an email or phone is not allowed"
   *
   * 이 화면은 결제 고객의 **유일한 계정 복구 경로**다(책은 계정에 묶여 있고 "평생 소장"을 약속한다).
   * 링크가 만료된 부모가 여기서 막히면 산 물건에 못 들어간다 → 폼을 아예 안 여는 것이 맞다.
   */
  /**
   * 만료된 링크로 들어왔는가. GoTrue가 `#error=access_denied&error_code=otp_expired`를 달아
   * 이 주소로 되돌려보낸다(실측 2026-08-03 재현). **첫 렌더에 한 번만** 읽는다 — 해시는
   * 이후 바뀌지 않고, 매 렌더 파싱하면 문구가 깜빡일 이유만 생긴다.
   */
  const [expired] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const h = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash;
    return new URLSearchParams(h).get("error_code") === "otp_expired";
  });

  useEffect(() => {
    const isRecoverySession = (session: { user?: { is_anonymous?: boolean } } | null): boolean =>
      !!session && session.user?.is_anonymous !== true;

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || isRecoverySession(session)) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (isRecoverySession(data.session)) setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleReset = async () => {
    if (password.length < 6) { setError("비밀번호는 6자 이상이어야 해요"); return; }
    if (password !== confirm) { setError("비밀번호가 일치하지 않아요"); return; }
    setError("");
    setSubmitting(true);
    const { error: updErr } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (updErr) {
      // [PRD-P0-002] 공급자 원문(영문)은 화면에 내보내지 않는다 — 콘솔로만.
      // Login.tsx:201이 이미 같은 정책이고 이 페이지만 누락돼 있었다.
      console.error("[reset-password] updateUser failed:", updErr.message);
      setError(resetPasswordErrorMessage(updErr.message));
      return;
    }
    toast({ title: "비밀번호가 변경됐어요", description: "새 비밀번호로 로그인해주세요." });
    navigate("/login");
  };

  return (
    <div className="theme-night min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center">
          <h1 className="text-base font-bold text-foreground">비밀번호 재설정</h1>
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 py-8">
        {!ready ? (
          /* [PRD-P0-002] 막다른 화면을 만들지 않는다 — 여기서 나가는 길이 곧 계정 복구 경로다.
             🔴 이 화면은 2026-08-03까지 **도달 불가능한 죽은 코드**였다 — 만료 링크가 달고 오는
             `#error=`를 `useOAuthReturn`이 소셜 실패로 오분류해 /login으로 밀어냈기 때문이다. */
          <div className="text-center text-sm text-muted-foreground space-y-3 py-10">
            <p className="text-foreground font-semibold">
              {expired ? "링크가 만료됐어요" : "재설정 링크를 확인할 수 없어요"}
            </p>
            <p className="text-xs leading-relaxed">
              {expired ? (
                <>비밀번호 재설정 링크는 한 시간 동안만 열려요.<br />아래에서 새 링크를 받으시면 돼요.</>
              ) : (
                <>메일로 받은 링크로 다시 들어와주세요.<br />링크는 한 시간이 지나면 만료돼요.</>
              )}
            </p>
            <Button
              variant="hero"
              onClick={() => navigate("/login")}
              className="h-11 rounded-xl font-bold px-6"
            >
              새 링크 받기
            </Button>
          </div>
        ) : (
          <div className="bg-card rounded-xl border border-border/60 p-5 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-password">새 비밀번호</Label>
              <Input
                id="new-password" type="password" placeholder="6자 이상"
                value={password}
                onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
                autoComplete="new-password"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm-password">새 비밀번호 확인</Label>
              <Input
                id="confirm-password" type="password" placeholder="한 번 더 입력"
                value={confirm}
                onChange={(e) => { setConfirm(e.target.value); if (error) setError(""); }}
                autoComplete="new-password"
                onKeyDown={(e) => { if (e.key === "Enter") handleReset(); }}
              />
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button
              onClick={handleReset}
              disabled={submitting}
              variant="hero" className="w-full h-11 rounded-xl font-bold"
            >
              {submitting ? "변경 중..." : "비밀번호 변경"}
            </Button>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
};

export default ResetPassword;
