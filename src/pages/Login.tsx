/**
 * Login — 기존 회원 로그인 (이메일+비밀번호). 카카오는 Phase 3B-2.
 * 신규 유저는 로그인 불필요 — "그냥 만들기 시작하기"로 익명 시작.
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Mail, ArrowRight, BookOpen, Check } from "lucide-react";
import { Mascot } from "@/components/ui/Mascot";
import { z } from "zod";
import {
  signInWithEmail, requestPasswordReset, ensureChildProfileForCurrentUser,
  signUpWithEmail, isEmailAlreadyRegistered,
} from "@/lib/auth";
import { validatePaymentAccountForm, validateTermsConsent } from "@/lib/payments";
import { markTermsConsentPending, clearPendingTermsConsent } from "@/lib/pendingTermsConsent";
import { recordTermsAgreement } from "@/lib/legalConsent";
import { TermsAgreementCheckbox } from "@/components/TermsConsent";
import { PasswordInput } from "@/components/ui/PasswordInput";
import {
  passwordLengthHint, passwordMatchHint, PASSWORD_MIN_LENGTH, type FieldHint,
} from "@/lib/passwordFeedback";
import { trackFunnel } from "@/lib/funnelClient";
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
import {
  chooseSocialFlow, socialReturnMessage, readSocialLoginMark,
  writeSocialLoginMark, clearSocialLoginMark, type SocialProvider,
} from "@/lib/socialAuthFlow";

/**
 * 입력 중 피드백 한 줄. `idle`이면 **아무것도 렌더하지 않는다** — 빈 줄이 남으면 폼이
 * 입력마다 흔들린다(레이아웃 시프트). 판정은 `passwordFeedback.ts`가 한다.
 * `aria-live="polite"`: 스크린리더가 타이핑을 끊지 않고 상태 변화를 읽어준다.
 */
const FieldHintLine = ({ hint }: { hint: FieldHint }) => {
  if (hint.tone === "idle") return null;
  const ok = hint.tone === "ok";
  return (
    <p
      aria-live="polite"
      className={[
        "flex items-center gap-1 text-xs",
        ok ? "font-medium text-mint-foreground" : "text-destructive",
      ].join(" ")}
    >
      {/* ⚠️ 색에만 의존하지 않는다 — `--mint-foreground`는 거의 검정이라 성공이 색으로는 안 읽히고
          (실측 2026-07-31), 색맹 사용자에게는 애초에 신호가 되지 못한다. 아이콘이 의미를 진다. */}
      {ok ? <Check className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
      {hint.message}
    </p>
  );
};

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  // 결제 시트 등에서 ?returnTo=<내부경로>로 진입한 유저는 로그인 후 그 화면으로 복귀
  // (과거엔 무조건 /my-library 착지 → 결제 의사 유저가 미리보기로 돌아갈 길이 없었다. 감사 P0-2②)
  const [searchParams] = useSearchParams();
  /**
   * 소셜 왕복이 **실패해서** 이 화면으로 되돌아온 경우 주소에 returnTo가 없을 수 있다
   * (`useOAuthReturn`이 표식에서 복원해 붙이지만, 착지가 이미 /login이면 주소를 갈아끼우지 않는다).
   * 그래서 표식을 폴백으로 읽는다 — 이게 없으면 결제 화면에서 출발한 사람이 로그인 후
   * 책으로 못 돌아가고 /my-library에 떨어진다.
   *
   * ⚠️ 렌더 시점에 읽는다. `failure`는 아직 없을 수 있지만(수신부 effect가 나중에 쓴다)
   * `returnTo`는 **떠나기 전에** 기록된 값이라 첫 렌더부터 성하다.
   */
  const markReturnToRef = useRef<string | null>(null);
  if (markReturnToRef.current === null) {
    const m = readSocialLoginMark(
      typeof sessionStorage !== "undefined" ? sessionStorage : undefined,
      Date.now(),
    );
    // 🔴 **실패 표식일 때만** 폴백으로 쓴다(reviewer 지적 2026-08-01).
    // 성공한 왕복의 표식은 착지가 이 화면이 아니라 `returnTo`라 아래 소비 effect가 돌지 않아
    // TTL(15분)까지 남는다. 그걸 무조건 폴백으로 쓰면, 같은 탭에서 returnTo 없이 `/login`에
    // 온 사람이 **옛 시도의 목적지로** 끌려간다(StoryStudio의 `navigate("/login")` 등).
    markReturnToRef.current = (m?.failure ? m.returnTo : null) ?? "";
  }
  const returnTo =
    sanitizeReturnTo(searchParams.get("returnTo")) ?? sanitizeReturnTo(markReturnToRef.current);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * **어느 버튼을 눌렀는가.** `isSubmitting`은 "지금 뭔가 처리 중"(=전부 비활성)이고,
   * 스피너는 **누른 버튼에만** 돌아야 한다.
   *
   * 🔴 실사용 관측(2026-07-31): 구글을 눌렀는데 카카오·로그인 버튼까지 동시에 "연결 중…"이
   * 됐다 — 셋이 `isSubmitting` 하나를 보고 있었다. 사용자는 자기가 뭘 눌렀는지 잃어버리고,
   * 카카오가 눌린 줄 알고 취소하러 간다.
   */
  const [pendingAction, setPendingAction] = useState<"kakao" | "google" | "email" | null>(null);

  /** 처리 시작 — 눌린 버튼을 기억하고 전체를 잠근다. */
  const beginAction = (which: "kakao" | "google" | "email") => {
    setPendingAction(which);
    setIsSubmitting(true);
  };
  /** 처리 끝(실패·복귀) — 잠금과 스피너를 함께 푼다. 한쪽만 풀면 유령 스피너가 남는다. */
  const endAction = () => {
    setPendingAction(null);
    setIsSubmitting(false);
  };
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");

  /**
   * 이메일 직접 회원가입 — 카카오·구글이 **둘 다 없는** 사용자의 유일한 문.
   *
   * 왜 여기 있어야 하는가: 채팅 진입 게이트가 켜진 뒤 이 화면의 신규 가입 경로가 소셜뿐이었고
   * (`/signup` 라우트 없음), 이메일 계정 생성은 **결제 화면에만** 있었다. 결제 화면에 가려면
   * 책을 만들어야 하고 책을 만들려면 로그인해야 한다 — 소셜이 없으면 제품에 못 들어왔다.
   */
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);

  /**
   * 소셜 영역 전용 에러. 이메일 폼의 `error`와 **분리한다** — 하나로 쓰면 소셜 버튼에서 난
   * 오류가 폼 카드 안(체크박스에서 한참 아래)에 떠서, 사용자가 자기가 뭘 잘못했는지 못 찾는다.
   */
  const [socialError, setSocialError] = useState("");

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
  /** 소실 경고를 띄운 원인이 소셜 버튼이면 어느 provider였는가(확인 시 그 흐름을 이어간다). */
  const [pendingSocial, setPendingSocial] = useState<SocialProvider | null>(null);

  /**
   * 🔴 소셜 왕복 **실패** 안내. `useOAuthReturn`(앱 루트)이 표식에 남긴 것을 여기서 소비한다.
   *
   * 이게 없던 동안 실패는 완전히 침묵했다 — 사용자는 "로그인을 눌렀는데 아무 말 없이
   * 원래 화면, 여전히 로그아웃"만 봤다. `identity_already_exists`면 그 사람은 **이미 계정이
   * 있는 사람**이므로 다음 탭은 연결(link)이 아니라 로그인(signin)이어야 한다.
   */
  const [socialNotice, setSocialNotice] = useState("");
  const [forceSignIn, setForceSignIn] = useState(false);
  useEffect(() => {
    const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
    const mark = readSocialLoginMark(store, Date.now());
    if (!mark?.failure) return;
    setSocialNotice(socialReturnMessage(mark.failure, mark.provider));
    setForceSignIn(mark.failure === "identity_already_exists");
    // 1회 소비 — 남기면 다음 방문에도 같은 배너가 되살아난다(pendingTermsConsent와 같은 규율).
    clearSocialLoginMark(store);
  }, []);

  /**
   * 채팅 진입 게이트가 켜져 있는가. 같은 flag를 읽으므로 롤백 시 아래 전부가 자동 원상복구된다.
   *
   * 두 가지를 동시에 지배한다 —
   * ⑴ "로그인 없이 만들기" CTA는 게이트가 켜지면 **거짓말이자 무한 루프**다(아래 CTA 주석).
   * ⑵ 게이트가 켜지면 익명은 이야기를 만들 수 없으므로 **소실 경고·`link` 흐름의 전제가 무너진다**
   *    (`anonymousLossWarning` / `chooseSocialFlow`의 `gateEnabled` 주석).
   * 세 핸들러(`handleLogin`·`startSocial`·`handleForgot`)보다 **위**에 둔다 — 셋 다 이걸 읽는다.
   */
  const chatGateEnabled = isChatLoginGateEnabled();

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

  /**
   * 이메일로 회원가입 — **`signUpWithEmail`**(signUp).
   *
   * 🔴 옛 코드는 `upgradeToEmailAccount`(updateUser)였다(2026-08-02 전환, ADR-0031).
   * 근거는 "이 화면에 오는 사람은 익명 세션을 갖고 있고 `signUp`은 그 uid를 갈아치운다"였는데,
   * **익명 세션이 사라지면 얹을 세션이 없어 `updateUser`가 실패**하고 보존할 익명 작업물도 없다.
   * 아래 220행 주석이 이미 그 사실을 적고 있었다 — "게이트 단계에는 아직 만들어진 책이 없고".
   *
   * 검증(`validatePaymentAccountForm`)과 동의 기록(`recordTermsAgreement`)은 결제 화면 것을
   * **그대로 재사용**한다 — 규칙을 복제하면 두 화면의 기준이 조용히 어긋난다. 특히 동의 기록은
   * "계정이 실제로 생긴 뒤"에만 남겨야 한다(먼저 남기면 존재하지 않는 계정의 동의가 된다).
   */
  const handleSignup = async () => {
    const v = validatePaymentAccountForm({
      isAnonymous: true, // 이 폼은 항상 신규 계정 생성이다 — 비번·확인·동의를 전부 검사한다
      email, password, passwordConfirm, agreedTerms, requiresConsent: true,
    });
    if (!v.ok) { setError(v.error ?? "입력을 확인해주세요"); return; }
    setError("");
    beginAction("email");

    const up = await signUpWithEmail(email, password);
    if (!up.ok) {
      // 이미 가입된 이메일이면 **로그인 탭으로 보낸다.** 여기서는 결제 화면과 달리 승계가 필요 없다 —
      // 게이트 단계에는 아직 만들어진 책이 없고, 있더라도 아래 로그인 경로에 소실 경고가 걸려 있다.
      if (isEmailAlreadyRegistered(up)) {
        setMode("login");
        setError("이미 가입된 이메일이에요. 비밀번호로 로그인해 주세요.");
      } else {
        setError(up.error || "가입에 실패했어요");
      }
      endAction();
      return;
    }
    // 🔴 가입은 됐는데 **세션이 없으면** 게이트를 못 넘는다 — 다음 화면에서 다시 로그인을 요구받는
    // 상태이고, 그건 "성공했는데 아무 일도 안 일어난 것처럼 보이는" 침묵하는 실패다.
    // 현재는 `mailer_autoconfirm: true`라 도달하지 않지만(실측 2026-08-02), 이메일 확인이
    // 켜지는 순간 전원이 이 경로로 온다. 그때 조용히 깨지는 대신 사실을 말한다.
    if (!up.hasSession) {
      setError("가입은 됐지만 로그인이 완료되지 않았어요. 메일함에서 확인 메일을 열어주세요.");
      endAction();
      return;
    }
    trackFunnel("account_created");

    // 동의 이력은 **계정이 생긴 뒤**에만 남긴다. 기록 실패로 가입을 되돌리지는 않는다 —
    // 유저는 실제로 동의했고, 기록 실패는 우리 쪽 사정이다(legalConsent.ts와 같은 판단).
    const rec = await recordTermsAgreement();
    if (!rec.ok) console.error("[legal] 동의 이력 기록 실패(가입은 계속):", rec.error);

    await ensureChildProfileForCurrentUser();
    endAction();
    toast({ title: "가입 완료!", description: returnTo ? "보던 화면으로 돌아가요." : "내 책장으로 이동해요." });
    navigate(returnTo ?? "/my-library", { replace: true });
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
        gateEnabled: chatGateEnabled,
      });
      if (warning.shouldWarn) { setPendingLoss({ ...warning, trigger: "login" }); return; }
    }

    beginAction("email");
    const res = await signInWithEmail(email, password);
    if (!res.ok) {
      setError(/invalid|credential/i.test(res.error || "") ? "이메일 또는 비밀번호가 올바르지 않아요" : (res.error || "로그인에 실패했어요"));
      endAction();
      return;
    }
    // 로그인 계정의 child_profile id를 localStorage에 적재 (옛 익명 id 잔존 방지)
    await ensureChildProfileForCurrentUser();
    endAction();
    toast({ title: "로그인 완료!", description: returnTo ? "보던 화면으로 돌아가요." : "내 책장으로 이동해요." });
    // replace: 뒤로가기가 로그인 폼으로 되돌아가지 않게
    navigate(returnTo ?? "/my-library", { replace: true });
  };

  const kakaoEnabled = isKakaoLoginEnabled();
  const googleEnabled = isGoogleLoginEnabled();

  /**
   * 소셜 로그인 = **계정이 지금 생기는 것**이므로 동의를 먼저 받는다 (ADR-0028).
   *
   * 리다이렉트로 떠나기 전에 표식을 남긴다 — 복귀 착지점이 이 화면이 아니라 `returnTo`라,
   * 기록은 앱 루트(`usePendingTermsConsent`)가 세션 확정 후에 마무리한다.
   * 표식이 유실되면 결제 화면이 다시 묻는다(중복 질문 ≫ 누락 — 안전한 실패 방향).
   */
  const requireSocialConsent = (): boolean => {
    const v = validateTermsConsent({ agreedTerms, requiresConsent: true });
    if (!v.ok) { setSocialError(v.error ?? "약관에 동의해주세요"); return false; }
    markTermsConsentPending(
      typeof sessionStorage !== "undefined" ? sessionStorage : undefined,
      Date.now(),
    );
    return true;
  };

  /**
   * 리다이렉트로 **떠나지 못했을 때** 표식을 버린다.
   *
   * 🔴 `linkIdentity`는 리다이렉트 없이 즉시 실패할 수 있다 — 가장 흔한 것이
   * `already_linked_elsewhere`(이미 다른 계정에 연결된 소셜로 재로그인 시도)다.
   * 표식이 남으면 같은 탭에서 이후 정식 세션이 서고 새로고침이 한 번 더 나는 순간,
   * 앱 루트가 그걸 소비해 **이미 동의한 사용자의 동의 시각을 지금으로 덮어쓴다**
   * (그 값은 분쟁 시 유일한 증거다). `PreviewStory`가 `KAKAO_RESUME_KEY`를
   * 실패 분기마다 지우는 것과 같은 규율. — reviewer 지적 2026-07-31
   */
  const abandonSocialConsent = () => {
    clearPendingTermsConsent(typeof sessionStorage !== "undefined" ? sessionStorage : undefined);
  };

  /**
   * 소셜 로그인/가입 — 카카오·구글 **공통**. 흐름은 `chooseSocialFlow`가 고른다.
   *
   * 🔴 옛 코드는 `linkIdentity` 고정이었다. 그건 "이 익명 유저에게 이 소셜을 **새로 붙여라**"라서
   * **이미 그 소셜로 가입한 사람은 GoTrue가 항상 거절**한다(`identity_already_exists`).
   * 그 거절은 OAuth 왕복 뒤 **서버 콜백**에서 나므로 아래 `err`로는 절대 안 잡히고, 앱은 그걸
   * 읽지도 않아 완전히 침묵했다 → 소셜 가입자 전원이 로그인 불가(2026-08-01 프로덕션 실측).
   * 전말과 실측 주소는 `socialAuthFlow.ts` 헤더에 있다.
   *
   * - 만들던 책이 **있으면** `link`(uid 보존). 실패하면 `useOAuthReturn`이 잡아 이 화면으로
   *   되돌리고, 그때 `forceSignIn`이 켜져 다음 탭이 `signin`이 된다.
   * - 잃을 것이 **없으면** 처음부터 `signin` — 신규 가입과 재로그인이 **둘 다** 이 흐름으로 된다.
   *
   * `redirectTo`는 **항상** 지정한다. 안 주면 GoTrue가 Site URL(랜딩)로 보내서 성공해도
   * 엉뚱한 화면에 떨어진다 — TopNav 로그인이 정확히 그 상태였다.
   */
  const startSocial = async (
    provider: SocialProvider,
    opts?: { lossAcknowledged?: boolean },
  ) => {
    if (!requireSocialConsent()) return;
    setSocialError("");
    setSocialNotice("");

    const flow = chooseSocialFlow({
      localStoryCount: getSavedStories().length,
      forceSignIn,
      gateEnabled: chatGateEnabled,
    });

    // `signin`은 세션을 **교체**한다 — 이 기기에서 만들던 책이 그 계정에서 보이지 않게 된다.
    // 이메일 로그인에 이미 걸려 있는 것과 **같은 경고·같은 판정**을 쓴다(경로마다 다른 기준 금지).
    // `link`에는 소실이 없으므로 묻지 않는다.
    if (flow === "signin" && !opts?.lossAcknowledged) {
      const warning = anonymousLossWarning({
        isAnonymous: await currentIsAnonymous(),
        localStoryCount: getSavedStories().length,
        gateEnabled: chatGateEnabled,
      });
      if (warning.shouldWarn) {
        abandonSocialConsent(); // 아직 떠나지 않는다 — 고아 표식을 남기지 않는다
        setPendingSocial(provider);
        setPendingLoss({ ...warning, trigger: "login" });
        return;
      }
    }

    beginAction(provider);
    const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
    // 복귀 주소는 provider도 returnTo도 알려주지 않는다(에러 파라미터뿐) —
    // 떠나기 전에 남겨야 돌아와서 "무엇이 실패했고 어디로 돌려보낼지"를 안다.
    writeSocialLoginMark(store, { provider, returnTo, at: Date.now() });

    const message = provider === "kakao" ? kakaoLinkMessage : googleLinkMessage;
    const redirectTo = `${window.location.origin}${returnTo ?? "/my-library"}`;
    try {
      const { error: err } =
        flow === "signin"
          ? await supabase.auth.signInWithOAuth({ provider, options: { redirectTo } })
          : await supabase.auth.linkIdentity({ provider, options: { redirectTo } });
      if (err) {
        console.error(`[${provider}] ${flow} failed:`, err.message);
        abandonSocialConsent();      // 떠나지 못했다 — 고아 표식을 남기지 않는다
        clearSocialLoginMark(store); // 같은 이유(왕복이 시작되지 않았다)
        setSocialError(message(classifyLinkError(err)));
        endAction();
      }
      // 성공이면 브라우저가 provider로 이동한다 — 이후 코드는 실행되지 않는다.
    } catch (e) {
      console.error(`[${provider}] ${flow} threw:`, e instanceof Error ? e.message : e);
      abandonSocialConsent();
      clearSocialLoginMark(store);
      setSocialError(message("unknown"));
      endAction();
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
        gateEnabled: chatGateEnabled,
      });
      if (warning.shouldWarn) { setPendingLoss({ ...warning, trigger: "password-reset" }); return; }
    }

    beginAction("email");
    const res = await requestPasswordReset(email);
    endAction();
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
          <h1 className="text-base font-bold text-foreground">
            {mode === "login" ? "로그인" : mode === "signup" ? "회원가입" : "비밀번호 찾기"}
          </h1>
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

        {/* 🔴 [ADR-0028] 소셜 = **계정이 지금 생기는 것**이므로 동의를 여기서 받는다.
            예전엔 결제 화면에서만 받아, 소셜 가입자가 **동의 기록 0건**으로 서비스를 썼다.

            버튼 **위**에 두는 이유는 결제 화면이 이미 택한 것과 같다 — 아래에 두면 1탭의 이점이
            "스크롤해서 체크 → 다시 위로"로 사라진다.
            이메일 **로그인** 폼에는 붙이지 않는다(이미 동의한 계정으로 들어오는 경로).
            이메일 **가입** 폼은 아래에 자기 체크박스를 따로 갖는다 — 같은 state를 공유한다. */}
        {/* 소셜 블록 — 동의와 버튼을 **한 카드로 묶는다** (편집장 판정 2026-08-01).
            예전엔 체크박스가 위아래 같은 간격으로 떠 있어 무엇에 붙는 동의인지 안 읽혔고,
            아래 이메일 **로그인**에도 걸리는 것처럼 보였다(그 경로는 동의가 필요 없다).
            묶어두면 "이 동의는 이 두 버튼에 적용된다"가 보기만 해도 읽히고,
            아래 이메일 카드와 대칭 구조가 되어 두 문(門)이 나란히 선다.

            🔴 [ADR-0028] 소셜 = **계정이 지금 생기는 것**이므로 동의를 여기서 받는다.
            예전엔 결제 화면에서만 받아, 소셜 가입자가 **동의 기록 0건**으로 서비스를 썼다.
            체크박스가 버튼 **위**인 이유는 결제 화면이 이미 택한 것과 같다 — 아래에 두면
            1탭의 이점이 "스크롤해서 체크 → 다시 위로"로 사라진다.
            이메일 **가입** 폼은 아래 카드에 자기 체크박스를 갖는다(같은 state 공유). */}
        {mode === "login" && (kakaoEnabled || googleEnabled) && (
          <div className="bg-card rounded-xl border border-border/60 p-5 space-y-3">
            {/* 🔴 소셜 왕복 **실패 안내**. 이 배너가 없던 동안 실패는 완전히 침묵했고,
                사용자는 "눌렀는데 아무 말 없이 원래 화면, 여전히 로그아웃"만 봤다.
                버튼 바로 **위**여야 "한 번 더 누르면 로그인돼요"가 지시로 읽힌다. */}
            {socialNotice && (
              <p
                role="status"
                aria-live="polite"
                className="rounded-lg bg-primary/10 px-3 py-2.5 text-sm font-medium leading-relaxed text-foreground break-keep"
              >
                {socialNotice}
              </p>
            )}

            <TermsAgreementCheckbox
              checked={agreedTerms}
              onChange={(checked) => { setAgreedTerms(checked); if (socialError) setSocialError(""); }}
            />
            {socialError && <p className="text-xs text-destructive" aria-live="polite">{socialError}</p>}

            {/* 카카오 1탭 — 흐름(연결/로그인)은 `startSocial`이 `chooseSocialFlow`로 고른다.
                채팅 진입 게이트가 보낸 사용자가 여기 도착하므로, 이게 없으면 게이트가 곧 타이핑 벽이 된다. */}
            {kakaoEnabled && (
              <KakaoLoginButton
                onClick={() => { void startSocial("kakao"); }}
                loading={pendingAction === "kakao"}
                disabled={isSubmitting}
              />
            )}

            {/* 구글 = **두 번째 문**. 게이트가 켜진 뒤 이 화면의 신규 가입 경로가 카카오 하나뿐이라
                카카오가 없는 사용자가 제품에 못 들어왔다. 카카오 아래 — 주 사용자가 국내 부모다. */}
            {googleEnabled && (
              <GoogleLoginButton
                onClick={() => { void startSocial("google"); }}
                loading={pendingAction === "google"}
                disabled={isSubmitting}
              />
            )}
          </div>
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

          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="password">비밀번호</Label>
              <PasswordInput
                id="password"
                placeholder={mode === "signup" ? `${PASSWORD_MIN_LENGTH}자 이상` : "비밀번호"}
                value={password}
                onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                onKeyDown={(e) => { if (e.key === "Enter") void (mode === "signup" ? handleSignup() : handleLogin()); }}
              />
              {/* 길이 힌트는 가입에만 — 로그인은 이미 있는 비밀번호라 규칙을 물을 이유가 없다. */}
              {mode === "signup" && <FieldHintLine hint={passwordLengthHint(password)} />}
            </div>
          )}

          {mode === "signup" && (
            <div className="space-y-1.5">
              <Label htmlFor="password-confirm">비밀번호 확인</Label>
              <PasswordInput
                id="password-confirm" placeholder="한 번 더 입력해주세요"
                value={passwordConfirm}
                onChange={(e) => { setPasswordConfirm(e.target.value); if (error) setError(""); }}
                autoComplete="new-password"
                onKeyDown={(e) => { if (e.key === "Enter") void handleSignup(); }}
              />
              {/* 치는 도중 일치 여부를 바로 알려준다 — 제출해야 아는 구조는 오타를 재시도 비용으로 만든다. */}
              <FieldHintLine hint={passwordMatchHint(password, passwordConfirm)} />
            </div>
          )}

          {/* 동의는 **가입 폼에만** 붙는다 — 로그인은 이미 동의한 계정으로 들어오는 경로다.
              기록(recordTermsAgreement)은 계정이 실제로 생긴 뒤에만 남긴다(handleSignup 주석). */}
          {mode === "signup" && (
            <TermsAgreementCheckbox
              checked={agreedTerms}
              onChange={(checked) => { setAgreedTerms(checked); if (error) setError(""); }}
            />
          )}

          {error && <p className="text-xs text-destructive">{error}</p>}

          <Button
            onClick={() => {
              void (mode === "login" ? handleLogin() : mode === "signup" ? handleSignup() : handleForgot());
            }}
            disabled={isSubmitting}
            variant="hero" className="w-full h-11 rounded-xl font-bold"
          >
            {pendingAction === "email"
              ? "처리 중..."
              : mode === "login"
                ? "로그인"
                : mode === "signup"
                  ? "가입하고 시작하기"
                  : (<><Mail className="w-4 h-4 mr-1.5" />재설정 메일 받기</>)}
          </Button>

          <div className="flex items-center justify-between gap-3 text-xs">
            {mode === "login" && (
              <>
                <button onClick={() => { setError(""); setMode("forgot"); }} className="text-muted-foreground hover:text-foreground">
                  비밀번호를 잊으셨나요?
                </button>
                {/* 소셜이 둘 다 없는 사용자의 유일한 문 — 있는 줄 모르면 없는 것과 같으므로
                    로그인 폼 안에 둔다(별도 화면으로 빼면 게이트에서 온 사용자가 못 찾는다). */}
                <button
                  onClick={() => { setError(""); setSocialError(""); setPassword(""); setMode("signup"); }}
                  className="font-semibold text-foreground underline underline-offset-2"
                >
                  이메일로 가입하기
                </button>
              </>
            )}
            {mode !== "login" && (
              <button onClick={() => { setError(""); setSocialError(""); setMode("login"); }} className="text-muted-foreground hover:text-foreground">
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
      <Dialog
        open={pendingLoss !== null}
        onOpenChange={(open) => { if (!open) { setPendingLoss(null); setPendingSocial(null); } }}
      >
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
                // 소셜이 원인이면 **그 provider의 흐름을 이어간다.** 여기서 handleLogin으로
                // 떨어뜨리면 이메일·비번이 빈 채로 검증 에러가 떠서, 확인을 눌렀는데
                // 아무 일도 안 일어난 것처럼 보인다.
                const social = pendingSocial;
                setPendingLoss(null);
                setPendingSocial(null);
                if (social) { void startSocial(social, { lossAcknowledged: true }); return; }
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
