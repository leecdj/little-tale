/**
 * Login — 기존 회원 로그인 (이메일+비밀번호). 카카오는 Phase 3B-2.
 * 신규 유저는 로그인 불필요 — "그냥 만들기 시작하기"로 익명 시작.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNightChrome } from '@/hooks/useNightChrome';
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Mail, Check } from "lucide-react";
import { BrandFace } from "@/components/ui/BrandFace";
import { z } from "zod";
import {
  signInWithEmail, requestPasswordReset, ensureChildProfileForCurrentUser,
  signUpWithEmail, isEmailAlreadyRegistered,
} from "@/lib/auth";
import { validatePaymentAccountForm, validateTermsConsent } from "@/lib/payments";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";
import { markTermsConsentPending, clearPendingTermsConsent } from "@/lib/pendingTermsConsent";
import { recordTermsAgreement } from "@/lib/legalConsent";
import { TermsAgreementCheckbox, TermsClickNotice } from "@/components/TermsConsent";
import { handOffToKakaoTalk, prefetchKakaoSdk } from "@/lib/kakaoTalkLogin";
import { inAppBrowserName, shouldHandOffToKakaoTalk, KAKAO_TALK_DIRECT_ENABLED } from "@/lib/kakaoTalkLoginCore";
import { PasswordInput } from "@/components/ui/PasswordInput";
import {
  passwordLengthHint, passwordMatchHint, PASSWORD_MIN_LENGTH, type FieldHint,
} from "@/lib/passwordFeedback";
import { trackFunnel } from "@/lib/funnelClient";
import { sanitizeReturnTo, classifyLoginIntent } from "@/lib/loginReturnTo";
import { resetSentNotice } from "@/lib/resetPasswordErrors";
import { CHAT_ENTRY_RETURN_TO } from "@/lib/chatEntryGate";
import { CHAT_LOGIN_RETURN_KEY, parseChatLoginReturn } from "@/lib/chatLoginReturn";
import { getSavedStory } from "@/lib/storyStorage";
import { readPendingHeroName } from "@/lib/pendingStoryStart";
import { withSubjectParticle } from "@/lib/libraryCardArt";
import { Footer } from "@/components/Footer";
import { KakaoLoginButton } from "@/components/KakaoLoginButton";
import { isKakaoLoginEnabled, classifyLinkError, kakaoLinkMessage } from "@/lib/kakaoAccount";
import { isGoogleLoginEnabled, googleLinkMessage } from "@/lib/googleAccount";
import { GoogleLoginButton } from "@/components/GoogleLoginButton";
import { supabase } from "@/integrations/supabase/client";
import {
  socialReturnMessage, readSocialLoginMark,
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
  useNightChrome(); // 🌙 밤 테마 «틀» 화면 — DESIGN.md §3-N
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

  /**
   * **왜 이 사람이 여기 섰는가.** 판정을 `returnTo`로 하는 이유: 그 값이 **이미 그 맥락을
   * 담고 있고** 별도 상태를 만들면 두 소스가 어긋난다. 분류 규칙은 `loginReturnTo.ts`가
   * 단일 소스다(테스트 동반) — 새 진입점이 생겨도 그 파일만 고친다.
   */
  const intent = classifyLoginIntent(returnTo, CHAT_ENTRY_RETURN_TO);
  const isChatEntry = intent === "chat";

  /**
   * 챗 진입자가 방금 만든 **주인공 이름**. 없으면 `null`이고 문구가 이름 없이 폴백한다.
   *
   * ⚠️ `useState` 초기화로 **한 번만** 읽는다. 렌더마다 읽으면 소셜 왕복 중 세션이
   * 비는 순간에 문구가 깜빡인다. 이름은 이 화면에 서 있는 동안 바뀌지 않는다.
   * 이름이 아니라 **환영 문구 하나**를 위한 값이라 실패는 전부 조용한 폴백이다.
   */
  const [heroName] = useState<string | null>(() =>
    isChatEntry
      ? readPendingHeroName(
          typeof sessionStorage !== "undefined" ? sessionStorage : null,
          Date.now(),
        )
      : null,
  );

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  /**
   * [실사고 2026-08-04] 자격 실패 에러 **옆에** 재설정 문을 여는가.
   *
   * 왜 별도 상태인가 — 화면 하단의 "비밀번호를 잊으셨나요?"는 이미 있었지만,
   * 회색 작은 글씨라 바로 옆 굵은 밑줄 "이메일로 가입하기"에 시선을 뺏긴다.
   * 실제로 그 순환이 났다: 로그인 실패 → 가입 클릭 → "이미 가입된 이메일" → 로그인 실패…
   * 링크의 존재가 아니라 **에러와의 연결**이 없던 것이 결함이라, 에러 옆에서 연다.
   */
  const [offerReset, setOfferReset] = useState(false);

  // 소셜 버튼이 화면에 실제로 있는가. 문구가 "위 버튼으로"라고 가리키는데 버튼이 없으면
  // 그게 더 나쁜 안내라, 안내 문구를 이 값으로 갈라 쓴다.
  const kakaoEnabled = isKakaoLoginEnabled();
  const googleEnabled = isGoogleLoginEnabled();
  /* [2026-10-10] 앱 안 브라우저(인스타·페북…) 이름 — 구글 버튼 대신 안내를 띄운다. */
  const inAppName = typeof navigator !== "undefined" ? inAppBrowserName(navigator.userAgent) : null;
  const socialAvailable = kakaoEnabled || googleEnabled;
  const [emailOpened, setEmailOpened] = useState(false);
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
  const showEmailForm = !socialAvailable || mode !== "login" || emailOpened;
  const setShowEmailForm = setEmailOpened;
  /* [2026-10-10] 폰 + 카카오면 SDK를 미리 받아 둔다 — 버튼을 누른 뒤 카카오톡이 열리기까지 기다림이 준다. */
  useEffect(() => {
    if (KAKAO_TALK_DIRECT_ENABLED && kakaoEnabled && typeof navigator !== "undefined" && shouldHandOffToKakaoTalk(navigator.userAgent)) prefetchKakaoSdk();
  }, [kakaoEnabled]);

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
   * 🔴 여기 **익명 소실 경고**가 있었다(2026-08-02 제거, ADR-0031).
   *
   * "익명 상태에서 기존 계정으로 로그인하면 이 기기의 책이 영구히 사라진다"를 막던 다이얼로그다.
   * 익명 세션이 없어졌으므로 사라질 책도, 교체될 uid도 없다 — ADR-0026이 이미 "대상이 없어져
   * 삭제 대상"으로 예고했다. 함께 사라진 것: `pendingLoss`·`pendingSocial` 상태,
   * `currentIsAnonymous` 조회, 세 핸들러의 `lossAcknowledged` 인자, `chooseSocialFlow` 판정.
   *
   * ⚠️ 그 판정 테스트들은 **프로덕션에 없는 경로를 검증하고 있었다** — 게이트가 켜진 뒤
   * `shouldWarn`은 이미 항상 false였고, 테스트 환경에만 flag가 없어 초록이었다(#833에서 확인).
   */

  /**
   * 🔴 소셜 왕복 **실패** 안내. `useOAuthReturn`(앱 루트)이 표식에 남긴 것을 여기서 소비한다.
   *
   * 이게 없던 동안 실패는 완전히 침묵했다 — 사용자는 "로그인을 눌렀는데 아무 말 없이
   * 원래 화면, 여전히 로그아웃"만 봤다.
   *
   * ⚠️ `forceSignIn`도 함께 사라졌다 — `identity_already_exists`를 받으면 "다음 탭은 link가
   * 아니라 signin"으로 전환하던 플래그인데, 이제 **처음부터 언제나 signin**이라 전환할 것이 없다.
   * 배너는 그대로 남긴다(사용자는 여전히 그 실패를 알아야 한다).
   */
  const [socialNotice, setSocialNotice] = useState("");
  /** 재설정 메일 발송 확인 — 모드가 login으로 돌아가도 남아야 한다(위 렌더 주석 참조). */
  const [resetNotice, setResetNotice] = useState("");
  useEffect(() => {
    const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
    const mark = readSocialLoginMark(store, Date.now());
    if (!mark?.failure) return;
    setSocialNotice(socialReturnMessage(mark.failure, mark.provider));
    // 1회 소비 — 남기면 다음 방문에도 같은 배너가 되살아난다(pendingTermsConsent와 같은 규율).
    clearSocialLoginMark(store);
  }, []);

  /**
   * 🔴 [ADR-0053 §2.4] **챗에서 시작한 로그인의 착지 — 여기서 이야기를 되돌려 보낸다.**
   *
   * Q3 페이월에서 부모가 로그인하면 카카오는 전면 리다이렉트로 사이트를 떠났다 돌아온다.
   * 그때 `/story-studio/<id>`로 바로 착지시키면 **빈 챗**이 뜬다 — `StoryStudio`에
   * `useParams`가 0건이고, `storyResume.ts:20-22`가 하드 내비게이션(`locationKey === 'default'`)의
   * 자동복원 마커를 무조건 무시하며, `location.state`도 없기 때문이다.
   * (이 함정은 `StoryStudio.tsx:3163-3182`에 2026-08-31에 이미 기록돼 있다.)
   *
   * 되는 방식은 하나뿐이고 **토스 결제 복귀가 이미 그것을 하고 있다** — 앱 내부 페이지에
   * 내려앉은 뒤 **클라 내비게이션으로 `state.resumeStory`를 실어 보낸다**
   * (`PaymentSuccess.tsx:104-117`). 이 화면이 그 «앱 내부 페이지» 역할을 한다.
   *
   * state 모양은 책장의 「이어 만들기」와 **같다**(`MyLibrary.handleContinue`) — 복원 입구를
   * 하나로 유지해야 한쪽만 낡지 않는다.
   * ⚠️ `clearPerStorySession`은 **부르지 않는다.** 그건 «다른 책으로 갈아탈 때» 필요한
   *    정리이고, 여기서는 방금 떠난 **같은 이야기**로 돌아온다(마커가 그것을 보증한다).
   *    부르면 이 탭의 진행 상태를 스스로 지운다 — `PaymentSuccess`가 같은 이유로 안 부른다.
   *
   * 실패는 전부 조용히 통과한다(표식 없음·저장분 없음·손상). 로그인은 이미 끝났으므로
   * 표식 하나 때문에 화면을 죽이지 않는다 — 그 경우 아래 일반 경로가 `returnTo`로 보낸다.
   */
  /**
   * 챗 복귀 표식이 있고 세션이 섰으면 **그 이야기로 되돌린다.** 처리했으면 `true`.
   *
   * 🔴 [검수 지적 2026-09-03] **왜 effect 하나로는 안 되는가 — 이메일 경로가 죽은 끝에 빠진다.**
   * 아래 마운트 effect는 deps가 `[navigate]`(안정 참조)라 **마운트 시 1회만** 돈다.
   * 그런데 이메일로 로그인하면 `handleLogin`이 `navigate(returnTo …)`를 부르고, 그
   * `returnTo`는 `/login?chat-return=1`(이 화면 자신)이다 — **같은 라우트로의 SPA
   * 내비게이션이라 컴포넌트가 리마운트되지 않는다.** 그러면 세션은 방금 생겼는데
   * 그것을 볼 사람이 없고, 로그인에 성공한 부모가 **같은 로그인 화면에 그대로 남는다.**
   * (카카오는 전면 리다이렉트라 리마운트가 일어나 우연히 동작한다 — 그 우연에 기대지 않는다.)
   *
   * 그래서 판정을 함수로 뽑아 **마운트 effect와 두 handler가 같은 것을 부른다.**
   * 소셜은 `onAuthStateChange` 구독으로도 되지만, 그러면 handler의 명시적 `navigate`와
   * 경합해 두 번 이동하는 창이 생긴다 — 호출 지점을 늘리는 쪽이 흐름이 보인다.
   */
  const resumeChatLoginIfPending = useCallback(async (): Promise<boolean> => {
    const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
    const marker = store ? parseChatLoginReturn(store.getItem(CHAT_LOGIN_RETURN_KEY)) : null;
    /**
     * 🔴 [브라우저 실측 2026-09-03] **표식이 없어도 이 화면이 «챗 복귀 착지»면 책임진다.**
     *
     * 실측에서 표식이 안 써진 세션을 만났다 — 아직 답이 하나도 없어 `saveProgress`가
     * 로컬 기록을 만들지 않았고(`hasResumableProgress`), 그러면 `goToLoginForChat`이
     * 심을 `savedId`가 없다. 그 상태로 로그인하면 `returnTo`가 **이 화면 자신**이라
     * 호출부의 기본 낙하가 같은 자리로 돌아와 **인증된 사용자가 로그인 화면에 갇힌다.**
     *
     * 실제 페이월은 Q3까지 답한 뒤에 뜨므로 그 조합은 드물다. 하지만 원인은 하나가
     * 아니다 — sessionStorage가 막힌 브라우저, 저장 실패, 표식 형식 변경도 같은 자리로 온다.
     * 그래서 «표식이 있나»가 아니라 **«여기가 챗 복귀 착지인가»**로 책임 범위를 잡는다.
     */
    const isChatReturnLanding =
      intent === "chat-return" ||
      // 🔴 [검수 3차] **카카오 왕복의 두 번째 착지는 `returnTo=` 래핑이 없다.**
      //    `goToLoginForChat`이 보내는 첫 주소는 `/login?returnTo=%2Flogin%3Fchat-return%3D1`이라
      //    `intent`가 정확히 잡힌다. 그런데 `startSocial`의 `redirectTo`는 그 **returnTo 값을
      //    그대로 목적지로** 쓰므로, OAuth에서 돌아오는 주소는 `/login?chat-return=1`(bare)다.
      //    그 착지에서는 `searchParams.get("returnTo")`가 null이고 — `markReturnToRef` 폴백은
      //    **실패 표식일 때만** 쓰이므로(:94) 성공 왕복에는 안 걸린다 — `intent`가 `"library"`로
      //    떨어진다. 표식이 있으면 아래 복원이 그대로 돌지만, 표식이 없는 세션은 여기서 갇힌다.
      //    그래서 의도뿐 아니라 **주소 자체**도 본다.
      searchParams.get("chat-return") === "1";
    if (!marker && !isChatReturnLanding) return false;
    const { data } = await supabase.auth.getSession();
    // 세션이 아직 없다 = 이 사람은 이제 로그인하러 왔다. 표식은 그대로 두고 기다린다.
    if (!data.session?.user || data.session.user.is_anonymous) return false;
    const saved = marker ? getSavedStory(marker.savedId) : null;
    // 표식은 1회용 — 남기면 다음 로그인이 엉뚱한 이야기로 끌려간다.
    store?.removeItem(CHAT_LOGIN_RETURN_KEY);
    if (!saved) {
      // 이어할 이야기가 없으면 책장으로. **여기 두고 return하지 않는다** — 그러면 갇힌다.
      navigate("/my-library", { replace: true });
      return true;
    }
    void trackFunnel("chat_paywall_login_done");
    navigate("/story-studio/new", {
      replace: true,
      state: {
        character: saved.customCharacter || saved.character,
        title: saved.storyTitle,
        theme: saved.storyTheme,
        language: saved.storyLanguage,
        resumeStory: saved,
        /**
         * 🔴 **복귀하면 벽이 다시 선다** (편집장 결정 A · 2026-10-06).
         *
         * 종전엔 돌아와도 벽이 **안 떴다** — `chatPaywallOpen` 의 초기값이 dev 하네스뿐이라
         * 부모가 **카드를 다시 탭해 403 을 다시 받아야** 벽이 섰다. 로그인하러 나갔다 온
         * 사람에게 「왜 또 눌러야 하지」를 묻는 자리이고, 설계검토가 센 **열 걸음 중 7번**이다.
         *
         * 표식의 `q`(= 벽을 만난 질문 번호)를 그대로 넘긴다 — 새 필드를 만들지 않는다.
         * `q` 는 원래 「계측과 복원 검증용」으로 실려 있었고, 여기서 **쓰임이 하나 늘었다.**
         *
         * ⚠️ 표식이 없는 세션(`marker === null`)엔 `undefined` 가 가고, 받는 쪽은 아무 일도
         *    하지 않는다 — 벽을 **억지로 띄우지 않는다.** 표식 없이 온 사람은 아직 답이
         *    하나도 없어 벽을 만난 적이 없을 수 있다(위 주석의 그 경로).
         */
        reopenPaywallAtQ: marker?.q,
      },
    });
    return true;
  }, [navigate, intent, searchParams]);

  /** 카카오 왕복 착지 — 전면 리다이렉트라 여기서 리마운트된다. */
  useEffect(() => {
    void resumeChatLoginIfPending();
  }, [resumeChatLoginIfPending]);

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
        /**
         * 🔴 [실사고 2026-08-04] 옛 문구는 "비밀번호로 로그인해 주세요"였다.
         *
         * **구글·카카오로 가입한 사람에게 이건 불가능한 지시다** — 소셜 계정에는
         * 비밀번호가 아예 없어서(GoTrue는 비밀번호 없는 identity를 만든다) 무엇을 넣어도
         * `Invalid login credentials`가 돌아온다. 편집장이 실제로 이 상태에 갇혔다:
         * 구글로 가입 → 같은 메일로 이메일 로그인 시도 → 영원히 실패.
         *
         * 어느 쪽으로 가입했는지 클라이언트는 알 수 없다(계정 열거 방지로 GoTrue가
         * identity 목록을 익명에게 주지 않는다 — 그게 맞다). 그러니 **문 두 개를 다 가리킨다.**
         */
        setError(
          socialAvailable
            ? "이미 가입된 이메일이에요. 구글·카카오로 가입했다면 위 버튼으로, 아니면 비밀번호로 로그인해 주세요."
            : "이미 가입된 이메일이에요. 비밀번호로 로그인해 주세요.",
        );
        // 여기 온 사람은 **정의상 비밀번호를 모른다**(알았으면 가입을 누르지 않았다).
        // 로그인 탭으로만 보내면 실패 → 가입 → 실패 순환의 출발점이 된다.
        setOfferReset(true);
      } else {
        setError(up.error || "가입에 실패했어요");
        // [운영 계기판 2026-08-04] 진짜 가입 실패만 센다 — 위 "이미 가입된 이메일"은
        // 장애가 아니라 정상 상황이라 여기 밖이다(경보 노이즈 방지).
        trackFunnel("err_login");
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
      // 위 주석의 "침묵하는 실패" — 화면엔 문구가 뜨지만 우리는 여전히 모른다. 계기판에도 올린다.
      trackFunnel("err_login");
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
    // [검수 지적] 챗 복귀 표식이 있으면 그쪽이 이긴다 — `returnTo`가 이 화면 자신이라
    // 그냥 두면 로그인에 성공하고도 같은 화면에 남는다(위 `resumeChatLoginIfPending` 주석).
    if (await resumeChatLoginIfPending()) return;
    navigate(returnTo ?? "/my-library", { replace: true });
  };

  const handleLogin = async () => {
    const emailOk = z.string().trim().email().safeParse(email).success;
    if (!emailOk) { setError("올바른 이메일 주소를 입력해주세요"); return; }
    if (!password) { setError("비밀번호를 입력해주세요"); return; }
    setError("");
    setOfferReset(false); // 재시도할 땐 이전 실패의 안내를 걷는다

    beginAction("email");
    const res = await signInWithEmail(email, password);
    if (!res.ok) {
      const wrongCredential = /invalid|credential/i.test(res.error || "");
      setError(wrongCredential ? "이메일 또는 비밀번호가 올바르지 않아요" : (res.error || "로그인에 실패했어요"));
      // 자격 실패일 때만 재설정을 권한다. 서버·네트워크 오류에 재설정을 권하면
      // 멀쩡한 비밀번호를 바꾸게 만드는 **잘못된 처방**이다.
      // ⚠️ GoTrue는 "오타"와 "미확인 계정"을 같은 메시지로 준다 — 앱은 둘을 구분할 수
      //    없으므로, 두 경우 모두에게 통하는 문(재설정)을 여는 것이 유일하게 옳은 행동이다.
      setOfferReset(wrongCredential);
      // 비밀번호 오타는 장애가 아니다 — 그것까지 세면 경보가 매일 울려 무시하게 된다.
      // 여기 잡히는 건 서버·네트워크 쪽 실패뿐이고, 그게 곧 "로그인이 통째로 죽었다"의 신호다.
      if (!wrongCredential) trackFunnel("err_login");
      endAction();
      return;
    }
    // 로그인 계정의 child_profile id를 localStorage에 적재 (옛 익명 id 잔존 방지)
    await ensureChildProfileForCurrentUser();
    endAction();
    toast({ title: "로그인 완료!", description: returnTo ? "보던 화면으로 돌아가요." : "내 책장으로 이동해요." });
    // replace: 뒤로가기가 로그인 폼으로 되돌아가지 않게
    // [검수 지적] 챗 복귀 표식이 있으면 그쪽이 이긴다 — `returnTo`가 이 화면 자신이라
    // 그냥 두면 로그인에 성공하고도 같은 화면에 남는다(위 `resumeChatLoginIfPending` 주석).
    if (await resumeChatLoginIfPending()) return;
    navigate(returnTo ?? "/my-library", { replace: true });
  };

  /**
   * 소셜 로그인 = **계정이 지금 생기는 것**이므로 동의를 먼저 받는다 (ADR-0028).
   *
   * 리다이렉트로 떠나기 전에 표식을 남긴다 — 복귀 착지점이 이 화면이 아니라 `returnTo`라,
   * 기록은 앱 루트(`usePendingTermsConsent`)가 세션 확정 후에 마무리한다.
   * 표식이 유실되면 결제 화면이 다시 묻는다(중복 질문 ≫ 누락 — 안전한 실패 방향).
   */
  const requireSocialConsent = (): boolean => {
    /* [2026-10-10 편집장 «로그인이 병목 — 원탭으로»] 체크박스 → 버튼 아래 «계속하면 동의» 안내(`TermsClickNotice`).
       소셜 버튼을 누른 것이 곧 동의다 — 판정·표식·기록은 종전과 같은 길을 탄다(ADR-0028). */
    const v = validateTermsConsent({ agreedTerms: true, requiresConsent: true });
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
   * 소셜 로그인/가입 — 카카오·구글 **공통**. 언제나 `signInWithOAuth`다.
   *
   * 🔴 옛 코드는 `linkIdentity`(익명 세션에 소셜을 덧붙이기) 고정이었고, 그건 **이미 그 소셜로
   * 가입한 사람을 GoTrue가 항상 거절**하게 만들었다(`identity_already_exists`) — 소셜 가입자
   * 전원이 로그인 불가였다(2026-08-01 프로덕션 실측). ADR-0029가 그걸 `chooseSocialFlow` 판정으로
   * 바꿨고, 판정의 두 갈래는 "익명이 만들던 책을 지킬 것인가"였다.
   *
   * **익명 세션이 사라진 지금 그 판정은 상수다**(ADR-0031). 지킬 익명 작업물이 없으므로 `link`
   * 갈래는 도달하지 않고, 남는 것은 `signInWithOAuth` 하나다 — 신규 가입과 재로그인이 둘 다
   * 이 흐름으로 된다. 판정 함수와 소실 경고를 여기서 걷어낸 이유다.
   *
   * `redirectTo`는 **항상** 지정한다. 안 주면 GoTrue가 Site URL(랜딩)로 보내서 성공해도
   * 엉뚱한 화면에 떨어진다 — TopNav 로그인이 정확히 그 상태였다.
   */
  const startSocial = async (provider: SocialProvider) => {
    if (!requireSocialConsent()) return;
    setSocialError("");
    setSocialNotice("");

    beginAction(provider);
    const store = typeof sessionStorage !== "undefined" ? sessionStorage : undefined;
    // 복귀 주소는 provider도 returnTo도 알려주지 않는다(에러 파라미터뿐) —
    // 떠나기 전에 남겨야 돌아와서 "무엇이 실패했고 어디로 돌려보낼지"를 안다.
    writeSocialLoginMark(store, { provider, returnTo, at: Date.now() });

    const message = provider === "kakao" ? kakaoLinkMessage : googleLinkMessage;
    const redirectTo = `${window.location.origin}${returnTo ?? "/my-library"}`;
    try {
      /* [2026-10-10 «카카오 로그인이 병목»] 폰에서 카카오는 **카카오톡 앱으로 바로**(웹 로그인 화면 건너뜀 · `kakaoTalkLogin.ts`).
         주소만 받아(skipBrowserRedirect — PKCE 검증값은 그대로 저장됨) 앱으로 넘기고, 어느 단계든 실패하면 그 주소로 종전 웹 로그인. */
      if (KAKAO_TALK_DIRECT_ENABLED && provider === "kakao" && shouldHandOffToKakaoTalk(navigator.userAgent)) {
        const { data: talk, error: talkErr } = await supabase.auth.signInWithOAuth({
          provider, options: { redirectTo, skipBrowserRedirect: true },
        });
        if (!talkErr && talk?.url) {
          if (await handOffToKakaoTalk(talk.url)) return;
          window.location.assign(talk.url);
          return;
        }
      }
      const { error: err } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (err) {
        console.error(`[${provider}] signin failed:`, err.message);
        abandonSocialConsent();      // 떠나지 못했다 — 고아 표식을 남기지 않는다
        clearSocialLoginMark(store); // 같은 이유(왕복이 시작되지 않았다)
        setSocialError(message(classifyLinkError(err)));
        // 소셜 로그인은 오타가 있을 수 없다 — 실패는 전부 우리 쪽 또는 provider 쪽 장애다.
        trackFunnel("err_login");
        endAction();
      }
      // 성공이면 브라우저가 provider로 이동한다 — 이후 코드는 실행되지 않는다.
    } catch (e) {
      console.error(`[${provider}] signin threw:`, e instanceof Error ? e.message : e);
      abandonSocialConsent();
      clearSocialLoginMark(store);
      setSocialError(message("unknown"));
      trackFunnel("err_login");
      endAction();
    }
  };

  /**
   * 재설정 메일 발송.
   *
   * 🔴 여기 소실 경고가 하나 더 있었다(2026-07-31 검수가 "이 경로가 게이트를 우회한다"고 잡아
   * 추가한 것). 근거는 "링크를 열면 Supabase가 그 계정 세션을 세워 **익명 세션을 대체**한다"였다.
   * 익명 세션이 사라졌으므로 대체될 것이 없다 — 경고의 대상이 소멸했다(ADR-0031).
   */
  const handleForgot = async () => {
    const emailOk = z.string().trim().email().safeParse(email).success;
    if (!emailOk) { setError("올바른 이메일 주소를 입력해주세요"); return; }
    setError("");

    beginAction("email");
    const res = await requestPasswordReset(email);
    endAction();
    if (!res.ok) { setError(res.error || "메일 발송에 실패했어요"); return; }
    // `sentTo`(정규화된 주소)를 쓴다 — 화면 state를 그대로 쓰면 앞뒤 공백이 섞여 보인다.
    setResetNotice(resetSentNotice(res.sentTo ?? email));
    toast({ title: "메일을 보냈어요", description: "비밀번호 재설정 링크를 이메일에서 확인해주세요." });
    setMode("login");
  };

  return (
    <div className="theme-night min-h-screen bg-background">
      <header className="sticky top-0 z-10 bg-card/90 backdrop-blur-xl border-b border-border/50">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center gap-3">
          {/* `touch-target`(min 44) — 로그인은 챗과 결제 **둘 다의 관문**이라 여기 36px은
              여정 전체를 좁힌다(mobile-flow 재실측 2026-08-13, 감사 부록 C 미등재분). */}
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 w-9 p-0 rounded-xl touch-target">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          {/*
            🔴 [BACKLOG 전환 · 실주행 2026-08-03] **헤드라인이 문맥과 어긋났다.**
            2026-08-03에 아래 BrandFace 문구는 `intent`로 분기시켰는데(⑴~⑷) **이 h1은
            그대로 남았다** — 채팅 게이트에 막혀 온 사람이 화면 맨 위에서 읽는 첫 단어가
            여전히 "로그인"이다. 그 사람은 볼 책이 없고 **만들려고** 왔으므로, 화면 제목이
            "지금 하려던 일"이 아니라 "지금 해야 하는 절차"를 말하고 있는 상태다.
            `returnTo`가 이미 그 맥락을 들고 있고(`classifyLoginIntent`) 문구 판정에도
            이미 쓰이고 있으므로, 같은 판정을 제목에도 적용한다.

            ⚠️ `mode === "login"`일 때만 갈린다 — 가입 폼·재설정 폼은 **그 화면이 정확히
            무엇인지**가 제목의 일이고(뒤로가기 옆 라벨), 거기서 "이야기 만들기"라고 하면
            지금 무엇을 하고 있는지가 사라진다.
          */}
          <h1 className="text-base font-bold text-foreground">
            {mode === "login"
              ? (isChatEntry ? "이야기 만들기" : "로그인")
              : mode === "signup" ? "회원가입" : "비밀번호 찾기"}
          </h1>
        </div>
      </header>

      {/* 본문 랜드마크 — App.tsx "본문으로 건너뛰기"의 착지점(2026-08-23). 상단 헤더·Footer는 밖. */}
      <main id="main" className="max-w-md mx-auto px-4 py-8 space-y-5">
        {/* 🔴 재설정 메일 발송 확인 — **토스트로만 두지 않는다.**
            이 제품은 확인 메일을 강제하지 않기로 했으므로(ADR-0031 §이메일 검증) 오타 난 가입
            주소를 사용자가 자각할 수 있는 지점이 **여기 하나뿐**이다. 그런데 부모는 이 문구를
            읽고 곧바로 브라우저를 떠나 메일함으로 간다 — 5초 뒤 사라지는 토스트는 "어디로
            보냈는지"를 되돌아볼 근거를 남기지 않는다. 돌아왔을 때도 남아 있어야 한다.
            ⚠️ 소셜 카드 안의 `socialNotice` 슬롯을 재사용하지 않는다 — 그 블록은
            `kakaoEnabled || googleEnabled`에 걸려 있어서 소셜을 끄면 안내가 통째로 사라진다. */}
        {resetNotice && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-lg bg-primary/10 px-3 py-2.5 text-sm font-medium leading-relaxed text-foreground break-keep"
          >
            {resetNotice}
          </p>
        )}
        {/* [6-4] 브랜드 — 구 화면은 로고·마스코트 없이 폼만이라 랜딩과 같은 제품으로 안 읽혔다 */}
        {mode === "login" && (
          <div className="flex flex-col items-center gap-2 pb-1">
            <BrandFace size={56} />
            <p className="text-sm text-muted-foreground break-keep text-center">
              {/* [감사 P1-1] "만든 동화책을 보관"은 이 기기의 책까지 옮겨준다고 읽힌다 —
                  옮기는 기능이 없으므로 **계정에 있는 책**으로 범위를 좁힌다.
                  🔴 [실주행 2026-08-03] 그런데 이 화면에 오는 경로는 하나가 아니다.
                  챗 진입 게이트(ADR-0026)에 막혀 온 사람은 **볼 책이 없고 만들려고**
                  왔는데 "계정에 있는 동화책을 볼 수 있어요"를 읽는다 — 자기 얘기가
                  아니라서 로그인할 이유가 전달되지 않는다. `returnTo`가 이미 그 맥락을
                  들고 있으므로(이동에만 쓰이고 있었다) 문구도 같이 분기한다. */}
              {/* ⚠️ 문구는 **그 시점에 실재하는 것**만 말한다. 이 사람은 챗 진입 전이라
                  이야기를 아직 한 줄도 만들지 않았다 — "만드는 이야기"는 과장이다.
                  세션에 실제로 보존되는 것은 `pending_story_start`의 주인공·테마·언어다.

                  🔴 [편집장 2026-08-03] **말투가 제품과 어긋났다.** 제품의 목소리는
                  "별이가 기다리고 있어요"·"거의 다 왔어요"인데 이 화면만 "계정에 있는
                  동화책을 책장에서 볼 수 있어요"라는 안내문이었다(DESIGN.md §339
                  "카피는 아이 눈높이·다정한 말투"). 세 경우로 나눠 리듬을 맞춘다.

                  ⑴ 챗 진입 + 주인공 이름 있음 → **그 이름을 부른다.** 톡! 시작 화면과
                     같은 문장이라 벽이 아니라 이어짐으로 읽힌다.
                  ⑵ 챗 진입 + 이름 없음(TTL 만료·프라이빗 모드) → 이름 없이 같은 리듬.
                  ⑶ **결제 경로**(`/story-studio/preview`·`/preview/{id}`) → 가장 비싼 자리다.
                     ⚠️ 익명 로그인이 꺼진 뒤로(ADR-0031) 미리보기까지 온 사람은 이미 로그인
                     상태였다 — 즉 여기 서 있다는 건 **세션이 끊겼거나 링크로 직접 들어온**
                     것이다. 그래서 "저장해 줄게요"가 아니라 **"돌아가요"**가 맞다.
                     "만들던"(미완료)을 쓰는 것도 같은 이유 — 소유를 단정하지 않는다.
                  ⑷ 그 외(헤더 로그인·재설정 복귀) → 책 보러 온 사람.

                  ⚠️ 감사 P1-1 제약은 ⑶⑷ 모두에 유효하다 — "만든 동화책을 보관"류는
                  **이 기기의 책까지 옮겨준다**고 읽혀 기각됐다. "내 책장"은 계정의 책장을
                  가리키고(헤더 라벨과 같은 말), ⑶은 `returnTo`가 실제로 그 화면으로
                  되돌리므로 "돌아가요"가 빈말이 아니다. */}
              {isChatEntry
                ? heroName
                  ? `${withSubjectParticle(heroName)} 기다리고 있어요 · 로그인하면 바로 시작해요`
                  : "주인공이 기다리고 있어요 · 로그인하면 바로 시작해요"
                : intent === "chat-return"
                  /* 🔴 [편집장 확정 2026-10-06] 결제 벽에서 넘어온 사람에게 **금액과 함께
                     「지금은 결제하지 않는다」**를 말한다. 카카오 로그인은 사이트를 완전히
                     떠났다 돌아오는 길이라 그 사이가 가장 위험한데, 종전엔 이 화면에
                     금액이 0건이라 부모가 **얼마인지 모른 채** 떠났다.
                     ⚠️ 금액만 적으면 「로그인하면 바로 빠져나가나」로 읽힌다 —
                        뒷말이 본체다. 떼지 말 것. */
                  ? `만들던 이야기는 그대로 있어요 · 동화책 한 권 ${DIGITAL_PRICE_LABEL} · 지금은 결제하지 않아요`
                  : intent === "pay"
                    ? "만들던 책이 기다리고 있어요 · 로그인하면 이어서 볼게요"
                    : "내 책장이 기다리고 있어요"}
            </p>
          </div>
        )}

        {/* 🔴 "로그인 없이 바로 만들기" CTA가 여기 있었다 (2026-08-02 제거, ADR-0031).
            게이트가 켜진 뒤로는 **막다른 길**이었다 — 누르면 홈 → 캐릭터 재선택 → 시작 →
            다시 이 화면으로 돌아오는 무한 루프이고, 하필 화면에서 가장 크고 밝은 버튼이
            그 함정이었다(2026-07-31 편집장 실사용 지적). 그래서 flag로 숨겨 뒀는데,
            익명 진입 자체가 사라졌으므로 되살아날 flag가 없다 — 조건째 걷어낸다. */}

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

            {socialError && <p className="text-xs text-destructive" aria-live="polite">{socialError}</p>}

            {/* 카카오 1탭 — `startSocial`이 언제나 `signInWithOAuth`로 보낸다(신규 가입·재로그인 공통).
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
            {/* [2026-10-10] 인스타·페북 앱 안 브라우저에서는 구글이 로그인을 막는다(disallowed_useragent) —
                누르면 실패하는 버튼 대신 안내. 카카오는 그 안에서도 된다(카카오톡 앱으로 넘어간다). */}
            {googleEnabled && !inAppName && (
              <GoogleLoginButton
                onClick={() => { void startSocial("google"); }}
                loading={pendingAction === "google"}
                disabled={isSubmitting}
              />
            )}
            {googleEnabled && inAppName && (
              <p className="rounded-lg bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground break-keep">
                {inAppName} 앱 안에서는 구글 로그인이 막혀 있어요. 카카오로 계속하거나, 오른쪽 위 ⋯ 메뉴에서 외부 브라우저로 열기를 눌러 주세요.
              </p>
            )}
            <TermsClickNotice />
          </div>
        )}

        {/* [2026-10-10 편집장 «로그인이 병목 — 일일이 입력해야 하는 것처럼 보인다»] 소셜이 있으면 이메일 칸은 접어 두고
            «이메일로 계속하기» 한 줄로만 — 화면 절반이 입력칸이라 «입력해야 하는 곳»으로 읽혔다. 가입·재설정 모드는 늘 펼친다. */}
        {showEmailForm ? (
        <>
        {/* 🔴 `socialAvailable`이 조건에 반드시 들어간다 (2026-08-23). 위 소셜 블록은
            `(kakaoEnabled || googleEnabled)`를 보는데 이 구분선만 `mode`만 봐서, 두 프로바이더가
            꺼지면 **앞이 빈 "또는"**이 홀로 남았다(로컬 재현). 같은 변수를 :252·:658은 이미
            쓰고 있었고 여기만 빠져 있었다 — 프로바이더 설정이 흔들리는 순간 프로덕션에서도 같다. */}
        {mode === "login" && socialAvailable && (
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

          {/* [실사고 2026-08-04] 에러에 붙은 복구 행동. 문구가 "무엇이 잘못됐나"만 말하고
              "그래서 무엇을 하나"를 말하지 않아 사용자가 가입↔로그인 사이를 돌았다.
              이메일은 이미 입력돼 있으므로 다시 타이핑시키지 않는다. */}
          {offerReset && mode === "login" && (
            <div className="flex flex-col gap-1.5">
              {/* 소셜 가입자에게는 이게 **유일하게 통하는 문**이다 — 그 계정엔 비밀번호가 없다.
                  재설정보다 먼저 놓는 이유: 재설정은 비밀번호를 새로 만드는 우회로이고,
                  소셜 버튼은 이미 가진 열쇠를 쓰는 정공법이라 그쪽이 먼저다. */}
              {socialAvailable && (
                <p className="text-xs text-muted-foreground break-keep">
                  구글·카카오로 가입하셨다면 <b className="text-foreground">위 버튼</b>으로 로그인하세요.
                  소셜 계정에는 비밀번호가 없어요.
                </p>
              )}
              <button
                type="button"
                data-testid="reset-offer"
                onClick={() => { setOfferReset(false); setError(""); setPassword(""); setMode("forgot"); }}
                className="min-h-11 w-full rounded-xl border border-destructive/40 px-4 text-xs font-bold text-destructive hover:bg-destructive/5"
              >
                비밀번호가 기억나지 않으면 재설정 메일을 받으세요
              </button>
            </div>
          )}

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

          {/* 🔴 이 줄의 글자 버튼들은 실효 탭 영역이 116×**16** / 89×**16**이었다. 글씨는
              작게 두는 게 설계지만(주 CTA를 이기면 안 된다), **소셜이 둘 다 없는 사용자의
              유일한 문**이 안 눌리면 그건 조용한 게 아니라 막힌 것이다 — `min-h-[44px]`로
              상자만 연다. `justify-between`이라 글자 위치는 그대로다. */}
          <div className="flex items-center justify-between gap-3 text-xs">
            {mode === "login" && (
              <>
                <button onClick={() => { setError(""); setMode("forgot"); }} className="inline-flex min-h-[44px] items-center text-muted-foreground hover:text-foreground">
                  비밀번호를 잊으셨나요?
                </button>
                {/* 소셜이 둘 다 없는 사용자의 유일한 문 — 있는 줄 모르면 없는 것과 같으므로
                    로그인 폼 안에 둔다(별도 화면으로 빼면 게이트에서 온 사용자가 못 찾는다). */}
                <button
                  onClick={() => { setError(""); setSocialError(""); setPassword(""); setMode("signup"); }}
                  className="inline-flex min-h-[44px] items-center font-semibold text-foreground underline underline-offset-2"
                >
                  이메일로 가입하기
                </button>
              </>
            )}
            {mode !== "login" && (
              <button onClick={() => { setError(""); setSocialError(""); setMode("login"); }} className="inline-flex min-h-[44px] items-center text-muted-foreground hover:text-foreground">
                로그인으로 돌아가기
              </button>
            )}
          </div>
        </div>
        </>
        ) : (
          <button
            type="button"
            onClick={() => setShowEmailForm(true)}
            className="mx-auto inline-flex min-h-[44px] items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            이메일로 계속하기
          </button>
        )}

        {/* 카카오 (Phase 3B-2 준비 중) — 아직 못 쓰는 버튼이므로 **조용한 위치·조용한 톤**으로.
            구 화면은 이게 화면 최상단 최대 요소여서, 첫인상이 "지금 누를 수 없는 버튼"이었다.
            ⚠️ #FEE500 하드코딩은 카카오 브랜드 가이드 값이라 팔레트 토큰으로 못 바꾼다.
               런칭(활성화) 시점에 가이드 준수 여부와 함께 재검토한다. */}

      </main>

      {/* 🔴 익명 소실 경고 다이얼로그가 여기 있었다 (2026-08-02 제거, ADR-0031).
          로그인·소셜·재설정 세 경로를 멈춰 세우고 "이 기기의 책이 사라진다"를 알리던 화면이다.
          익명 세션이 사라져 사라질 책이 없다 — 세 경로 모두 이제 곧장 실행된다. */}

      <Footer />
    </div>
  );
};

export default Login;
