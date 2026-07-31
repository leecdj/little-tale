/**
 * KakaoLoginButton — 카카오 로그인 버튼 (브랜드 가이드 준수).
 *
 * 왜 공용 컴포넌트인가: 카카오 버튼이 두 곳(로그인 화면·결제 시트)에 있고, 브랜드 규격은
 * **우리 팔레트가 아니라 카카오가 정한다.** 각자 스타일하면 한쪽만 가이드에서 어긋나고,
 * 그건 심사 지적 사유가 된다.
 *
 * 🔴 하드코딩 hex 3개(#FEE500·rgba(0,0,0,.85))는 **디자인 토큰으로 옮기지 않는다** —
 * DESIGN.md의 "토큰만" 규율에 대한 의도적 예외다. 이 값들은 우리 브랜드가 아니라
 * 카카오 브랜드 가이드 값이라, 우리 팔레트가 바뀔 때 **같이 바뀌면 안 된다.**
 * (기존 Login.tsx 주석이 같은 판단을 이미 적어 두었다.)
 */
import { Loader2 } from "lucide-react";

/** 카카오 심볼(말풍선). 공식 가이드의 단색 심볼 형태. */
function KakaoSymbol({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      <path
        fill="currentColor"
        d="M12 3C6.477 3 2 6.463 2 10.735c0 2.756 1.86 5.174 4.653 6.538-.205.73-.74 2.64-.848 3.05-.132.508.187.5.393.364.162-.107 2.578-1.73 3.625-2.432.71.1 1.443.152 2.177.152 5.523 0 10-3.463 10-7.735S17.523 3 12 3z"
      />
    </svg>
  );
}

export function KakaoLoginButton({
  onClick,
  loading = false,
  disabled = false,
  label = "카카오로 계속하기",
  className,
}: {
  onClick: () => void;
  /** 이 버튼이 처리 중(스피너). 다른 버튼 때문에 잠긴 것과 구분한다 — 섞으면 구글을 눌렀는데
   *  카카오도 "연결 중…"이 된다(실사용 관측 2026-07-31). */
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
      // 규격: 배경 #FEE500 · 글자 검정 85% · 심볼 좌측. 높이·모서리는 앱 폼과 맞춘다.
      style={{ backgroundColor: "#FEE500", color: "rgba(0,0,0,0.85)" }}
      className={[
        "w-full h-12 rounded-xl font-bold text-[15px]",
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
        <KakaoSymbol className="w-[18px] h-[18px]" />
      )}
      {loading ? "연결 중…" : label}
    </button>
  );
}
