/**
 * GoogleLoginButton — 구글 로그인 버튼 (Google Identity 브랜딩 가이드 준수).
 *
 * 🔴 하드코딩 hex는 **디자인 토큰으로 옮기지 않는다** — `KakaoLoginButton`과 같은 판단이다.
 * 이 값들은 우리 브랜드가 아니라 구글이 정한 값이라, 우리 팔레트가 바뀔 때 **같이 바뀌면 안 된다.**
 * 특히 **G 로고의 4색은 변경 금지**다(가이드 명시 — 단색화·색상 변경 불가).
 * 규격: 흰 배경 + 1px 테두리(#747775) + 글자 #1F1F1F. 높이·모서리만 앱 폼에 맞춘다.
 */
import { Loader2 } from "lucide-react";

/** 구글 공식 "G" 마크. 4색 고정 — 색을 바꾸거나 currentColor로 만들면 가이드 위반이다. */
function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function GoogleLoginButton({
  onClick,
  loading = false,
  disabled = false,
  label = "Google로 계속하기",
  className,
}: {
  onClick: () => void;
  /** 이 버튼이 처리 중(스피너). 다른 버튼 때문에 잠긴 것과 구분한다. */
  loading?: boolean;
  /** 다른 동작이 처리 중이라 잠김 — 스피너는 돌지 않는다. */
  disabled?: boolean;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading || disabled}
      // 테두리 대신 **그림자**로 띄운다(편집장 판정 2026-07-31 — #747775 스트로크가 크림 배경에서
      // 너무 진하게 읽혔다). 가이드는 light 버튼에 stroke **또는** shadow를 허용하므로 준수 유지.
      // ⚠️ G 로고 4색은 그대로 — 그건 변경 불가다.
      style={{ backgroundColor: "#FFFFFF", color: "#1F1F1F" }}
      className={[
        "w-full h-12 rounded-xl font-bold text-[15px] shadow-md",
        "inline-flex items-center justify-center gap-2",
        "transition-opacity hover:opacity-90 active:opacity-80",
        "disabled:opacity-60 disabled:cursor-not-allowed",
        "touch-target-lg",
        className ?? "",
      ].join(" ")}
    >
      {loading ? (
        <Loader2 className="w-[18px] h-[18px] animate-spin" aria-hidden />
      ) : (
        <GoogleMark className="w-[18px] h-[18px]" />
      )}
      {loading ? "연결 중…" : label}
    </button>
  );
}
