/**
 * ResetPassword — 비밀번호 재설정 메일 링크 착지 페이지.
 * Supabase가 URL recovery 토큰으로 임시 세션을 설정(detectSessionInUrl) → 새 비번 저장.
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Footer } from "@/components/Footer";

const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // recovery 토큰으로 세션이 설정되면 폼 활성화
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const handleReset = async () => {
    if (password.length < 6) { setError("비밀번호는 6자 이상이어야 해요"); return; }
    if (password !== confirm) { setError("비밀번호가 일치하지 않아요"); return; }
    setError("");
    setSubmitting(true);
    const { error: updErr } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (updErr) { setError(updErr.message); return; }
    toast({ title: "비밀번호가 변경됐어요", description: "새 비밀번호로 로그인해주세요." });
    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center">
          <h1 className="text-base font-bold text-foreground">비밀번호 재설정</h1>
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 py-8">
        {!ready ? (
          <div className="text-center text-sm text-muted-foreground space-y-3 py-10">
            <p>재설정 링크를 확인하는 중이에요…</p>
            <p className="text-xs">이메일의 재설정 링크로 접속했는지 확인해주세요.</p>
            <Button variant="ghost" onClick={() => navigate("/login")} className="text-foreground">로그인으로</Button>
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
              className="w-full h-11 rounded-xl bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold"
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
