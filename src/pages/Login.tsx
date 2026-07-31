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
import { isChatLoginGateEnabled } from "@/lib/chatEntryGate";
import { Footer } from "@/components/Footer";
import { KakaoLoginButton } from "@/components/KakaoLoginButton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { anonymousLossWarning, type AnonymousLossWarning, type AnonymousLossTrigger } from "@/lib/anonymousLossWarning";
import { isKakaoLoginEnabled, classifyLinkError, kakaoLinkMessage } from "@/lib/kakaoAccount";
import { isGoogleLoginEnabled, googleLinkMessage } from "@/lib/googleAccount";
import { GoogleLoginButton } from "@/components/GoogleLoginButton";
import { getSavedStories } from "@/lib/storyStorage";
import { supabase } from "@/integrations/supabase/client";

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

  /**
   * [감사 §B P0-2] 익명 상태에서 기존 계정으로 로그인하면 이 기기의 책이 **영구히** 사라진다
   * (uid 교체 + `anon_child_profile_id` 덮어쓰기, 옛 익명 계정 재로그인 불가). 결제한 책도 포함된다.
   *
   * 경고를 **진입점이 아니라 로그인 화면 자체**에 둔다. 진입점은 지금 3곳이고(TopNav·StoryStudio
   * 저장 다이얼로그·결제 시트 링크) 앞으로 늘어난다 — 링크마다 경고를 달면 새 링크가 조용히
   * 우회한다. 도착지 한 곳에 두면 "경고를 안 거치는 경로"가 구조적으로 생기지 않는다.
   */
  const [pendingLoss, setPendingLoss] = useState<
    (AnonymousLossWarning & { trigger: AnonymousLossTrigger }) | null
  >(null);

  /** 현재 세션이 익명인가. 조회 실패는 `null`(판정 불가) — 판정 로직이 경고 쪽으로 기운다. */
  const currentIsAnonymous = async (): Promise<boolean | null> => {
    try {
      const { data, error: authErr } = await supabase.auth.getUser();
      if (authErr || !data?.user) return null;
      return data.user.is_anonymous === true;
    } catch {
      return null;
    }
  };

  const handleLogin = async (opts?: { lossAcknowledged?: boolean }) => {
    const emailOk = z.string().trim().email().safeParse(email).success;
    if (!emailOk) { setError("올바른 이메일 주소를 입력해주세요"); return; }
    if (!password) { setError("비밀번호를 입력해주세요"); return; }
    setError("");

    if (!opts?.lossAcknowledged) {
      const warning = anonymousLossWarning({
        isAnonymous: await currentIsAnonymous(),
        localStoryCount: getSavedStories().length,
      });
      if (warning.shouldWarn) { setPendingLoss({ ...warning, trigger: "login" }); return; }
    }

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

  const kakaoEnabled = isKakaoLoginEnabled();
  /**
   * 채팅 진입 게이트가 켜져 있으면 "로그인 없이 만들기"는 **거짓말이자 무한 루프**다
   * (아래 CTA 주석 참조). 같은 flag를 읽으므로 롤백 시 자동으로 원상복구된다.
   */
  const chatGateEnabled = isChatLoginGateEnabled();
  const googleEnabled = isGoogleLoginEnabled();

  /**
   * 카카오로 로그인/가입 — **`linkIdentity`**를 쓴다(`signInWithOAuth`가 아니다).
   *
   * 🔴 이유: 이 화면에 오는 사람은 대부분 **익명 세션을 갖고 있다**(채팅 진입 게이트가 보낸 경우 포함).
   * `signInWithOAuth`는 **새 계정**을 만들어 그 익명 uid를 갈아치우므로 만들던 것이 남의 것이 된다.
   * `linkIdentity`는 현재 유저에 카카오 신원을 덧붙여 **uid를 보존**한다 — 그래서 이 경로에는
   * 소실 자체가 없고, 이메일 경로에 붙은 소실 경고도 필요 없다.
   * (결제 화면의 카카오 1탭과 같은 함수·같은 이유 — ADR-0026 §2.)
   *
   * 이미 그 카카오가 **다른 계정**에 연결돼 있으면(=진짜 재로그인) 실패한다. 그때는 안내만 하고
   * 아래 이메일 경로로 보낸다 — 그 경로에는 소실 경고가 이미 걸려 있다.
   */
  const handleKakao = async () => {
    setError("");
    setIsSubmitting(true);
    try {
      const { error: linkErr } = await supabase.auth.linkIdentity({
        provider: "kakao",
        options: returnTo ? { redirectTo: `${window.location.origin}${returnTo}` } : undefined,
      });
      if (linkErr) {
        console.error("[kakao] linkIdentity failed:", linkErr.message);
        setError(kakaoLinkMessage(classifyLinkError(linkErr)));
        setIsSubmitting(false);
      }
      // 성공이면 브라우저가 카카오로 이동한다 — 이후 코드는 실행되지 않는다.
    } catch (e) {
      console.error("[kakao] linkIdentity threw:", e instanceof Error ? e.message : e);
      setError(kakaoLinkMessage("unknown"));
      setIsSubmitting(false);
    }
  };

  /**
   * 구글로 로그인/가입 — 위 카카오와 **같은 함수·같은 이유**다(`linkIdentity`, uid 보존).
   *
   * 왜 두 번째 문이 필요한가: 채팅 진입 게이트가 켜진 뒤로 이 화면의 신규 가입 경로가
   * **카카오 하나뿐**이었다(`/signup` 라우트 없음 · 이메일 계정 생성은 결제 화면에만 존재).
   * 카카오가 없는 신규 사용자는 제품을 아예 쓸 수 없었다.
   */
  const handleGoogle = async () => {
    setError("");
    setIsSubmitting(true);
    try {
      const { error: linkErr } = await supabase.auth.linkIdentity({
        provider: "google",
        options: returnTo ? { redirectTo: `${window.location.origin}${returnTo}` } : undefined,
      });
      if (linkErr) {
        console.error("[google] linkIdentity failed:", linkErr.message);
        setError(googleLinkMessage(classifyLinkError(linkErr)));
        setIsSubmitting(false);
      }
      // 성공이면 브라우저가 구글로 이동한다 — 이후 코드는 실행되지 않는다.
    } catch (e) {
      console.error("[google] linkIdentity threw:", e instanceof Error ? e.message : e);
      setError(googleLinkMessage("unknown"));
      setIsSubmitting(false);
    }
  };

  /**
   * ⚠️ 재설정 메일도 **같은 소실 경로**다(검수 지적 2026-07-31). 링크를 열면 Supabase가
   * `detectSessionInUrl`로 그 계정 세션을 세워 익명 세션을 대체한다 — 그 시점엔 우리 코드가
   * 실행되기 전이라 **막을 수 없다.** 그래서 메일 요청이 제품 안에서의 마지막 방어 지점이다.
   */
  const handleForgot = async (opts?: { lossAcknowledged?: boolean }) => {
    const emailOk = z.string().trim().email().safeParse(email).success;
    if (!emailOk) { setError("올바른 이메일 주소를 입력해주세요"); return; }
    setError("");

    if (!opts?.lossAcknowledged) {
      const warning = anonymousLossWarning({
        isAnonymous: await currentIsAnonymous(),
        localStoryCount: getSavedStories().length,
        trigger: "password-reset",
      });
      if (warning.shouldWarn) { setPendingLoss({ ...warning, trigger: "password-reset" }); return; }
    }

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
              {/* [감사 P1-1] "만든 동화책을 보관"은 이 기기의 책까지 옮겨준다고 읽힌다 —
                  옮기는 기능이 없으므로 **계정에 있는 책**으로 범위를 좁힌다. */}
              로그인하면 계정에 있는 동화책을 책장에서 볼 수 있어요
            </p>
          </div>
        )}

        {/* 🔴 [2026-07-31] 채팅 진입 게이트가 켜지면 이 버튼은 **막다른 길**이다.
            게이트가 보낸 사용자가 이걸 누르면 홈으로 갔다가 캐릭터를 다시 고르고 시작을 눌러
            **다시 이 화면으로 돌아온다** — 무한 루프이고, 하필 화면에서 가장 크고 밝은 버튼이
            그 함정이다(편집장 실사용 지적). 게이트가 켜진 동안 "로그인 없이"는 사실도 아니다.

            flag OFF(롤백) 상태에서는 익명 우선 진입이 여전히 제품 기본 경로이므로 그대로 둔다 —
            [6-3]의 위계 판단(주 CTA가 비활성 카카오 버튼이면 안 된다)은 그 경로에서 유효하다. */}
        {mode === "login" && !chatGateEnabled && (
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

        {/* 카카오 1탭 — **linkIdentity**라 익명 세션의 uid가 보존된다(소실 없음).
            채팅 진입 게이트가 보낸 사용자가 여기 도착하므로, 이게 없으면 게이트가 곧 타이핑 벽이 된다. */}
        {mode === "login" && kakaoEnabled && (
          <KakaoLoginButton onClick={() => { void handleKakao(); }} loading={isSubmitting} />
        )}

        {/* 구글 = **두 번째 문**. 게이트가 켜진 뒤 이 화면의 신규 가입 경로가 카카오 하나뿐이라
            카카오가 없는 사용자가 제품에 못 들어왔다. 카카오 아래에 둔다 — 주 사용자가 국내 부모다. */}
        {mode === "login" && googleEnabled && (
          <GoogleLoginButton onClick={() => { void handleGoogle(); }} loading={isSubmitting} />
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
                onKeyDown={(e) => { if (e.key === "Enter") void handleLogin(); }}
              />
            </div>
          )}

          {error && <p className="text-xs text-destructive">{error}</p>}

          <Button
            onClick={() => { void (mode === "login" ? handleLogin() : handleForgot()); }}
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

      </div>

      {/* 소실 경고 — 승계가 생기기 전까지의 유일한 방어(감사 §E 순위 3).
          기본 동작은 **취소**다: 바깥 클릭·ESC로 닫히면 로그인은 진행되지 않는다. */}
      <Dialog open={pendingLoss !== null} onOpenChange={(open) => { if (!open) setPendingLoss(null); }}>
        <DialogContent className="max-w-md rounded-2xl" data-anon-loss-warning>
          <DialogHeader>
            {/* pr-8 — 닫기(✕)가 우상단 절대배치라 긴 제목이 그 밑으로 파고든다(브라우저 실측) */}
            <DialogTitle className="text-xl font-bold break-keep pr-8">{pendingLoss?.title}</DialogTitle>
            <DialogDescription className="text-sm mt-2 leading-relaxed break-keep">
              {pendingLoss?.description}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
            {/* 주 행동 = **사용자가 하려던 일**(2026-07-31 편집장 지적). 이전에는 "돌아가기"가
                가장 크고 밝은 버튼이라, 평범한 로그인을 막아 세우는 화면이 됐다. 사실은 알리되
                길은 막지 않는다 — 되돌리기는 바로 아래 있다. */}
            <Button
              variant="hero" size="lg" className="w-full font-bold"
              onClick={() => {
                const trigger = pendingLoss?.trigger;
                setPendingLoss(null);
                void (trigger === "password-reset"
                  ? handleForgot({ lossAcknowledged: true })
                  : handleLogin({ lossAcknowledged: true }));
              }}
            >
              {pendingLoss?.confirmLabel}
            </Button>
            <Button
              variant="ghost" size="lg" className="w-full text-muted-foreground"
              onClick={() => setPendingLoss(null)}
            >
              {pendingLoss?.cancelLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default Login;
