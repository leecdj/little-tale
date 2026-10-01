import { AvatarPortrait } from "@/components/ui/AvatarPortrait";
import { cn } from "@/lib/utils";

interface TypingIndicatorProps {
  className?: string;
  /** [ADR-0048] 화자(밀리) 얼굴. 이미 얼굴 컷이라 **줌 없이** 쓴다 — ChatBubble의 AI 분기와 같은 규칙. */
  avatarUrl?: string;
  /**
   * 무대 모드(장면 배경 있음) — 말풍선을 AI 버블과 **같은 유리**로. ChatBubble의 onStage와 같은 의미.
   * ⚠️ 넘겨주지 않으면 불투명 카드로 떨어져 장면 위에서 혼자 튄다(2026-08-01 CEO: "…만 배경이 다르다").
   */
  onStage?: boolean;
  /**
   * [살아 있는 무대] 띠 안인가 — **찢은 종이** 한 장으로 그린다(아바타·유리 없음).
   *
   * 🔴 이 prop 이 없어서 편집장이 띠에서 **옛 모습**(아바타 + 회색 알약)을 봤다(2026-10-01).
   *    같은 띠에서 말풍선은 종이인데 「…」만 옛 유리라, 같은 화자의 같은 자리가
   *    «기다릴 때»와 «말할 때» 다른 물건이 됐다 — `onStage` 주석이 2026-08-01 에
   *    이미 경고한 바로 그 결함의 재발이고, 이번엔 띠 때문에 더 크게 드러났다.
   *
   * ⚠️ `onStage` 와 다르다: `onStage` = 장면 배경 위(유리) · `paper` = 띠 안(종이).
   *    `paper` 가 켜지면 `onStage`·`avatarUrl` 은 **보지 않는다**(띠에는 아바타가 없다 —
   *    밀리 본인이 아래에 선다). ChatBubble 의 같은 이름 prop 과 한 규칙이다.
   */
  paper?: boolean;
}

/** 종이 위 점 셋 — 글자 한 줄과 **같은 높이**를 차지해야 「…」→첫 줄에서 종이가 안 들썩인다. */
const PaperDots = () => (
  <span
    aria-label="입력 중"
    className="flex h-[29px] items-center gap-[7px] md:h-[32px]"
  >
    {[0, 150, 300].map((d) => (
      <span
        key={d}
        className="block h-[9px] w-[9px] rounded-full bg-[#33291d]/45 animate-bounce motion-reduce:animate-none"
        style={{ animationDelay: `${d}ms` }}
      />
    ))}
  </span>
);

/**
 * AI 응답 대기 — 캐릭터 초상 있으면 그걸(ChatBubble과 동일 크롬), 없으면 Mascot bob + 말풍선 점 3개
 *
 * ⚠️ 탭-공개 어포던스(revealable)는 **의도적으로 없다**. 이 아바타는 다음 AI 버블이 들어설
 * 자리에 같은 크롬으로 떴다 사라지므로, 링을 걸면 "첫 버블에서 켜졌다 꺼지는" 깜빡임이 된다
 * (2026-08-01 제거). 링은 턴이 끝난 마지막 버블 아바타 하나만 — StudioChatLog가 소유.
 */
export const TypingIndicator = ({
  className,
  avatarUrl,
  onStage = false,
  paper = false,
}: TypingIndicatorProps) => {
  /* [살아 있는 무대] 띠 안 — 말풍선과 **같은 종이**. 여백도 ChatBubble 의 `paper` 분기와
     한 글자도 다르지 않게(19/14/22) 둔다. 다르면 「…」이 열릴 때 종이가 한 번 들썩인다. */
  if (paper) {
    return (
      <div
        data-stage-paper
        data-stage-paper-dots
        className={cn(
          "w-fit max-w-full px-[19px] pt-[14px] pb-[22px]",
          "stage-paper stage-paper-torn stage-paper-new",
          className,
        )}
      >
        <PaperDots />
      </div>
    );
  }

  return (
  <div className={cn("flex items-center justify-start py-4 gap-2.5", className)}>
    {/* [S10] breathe: 대기 인디케이터는 항상 "지금 살아있는" 활성 아바타 — 숨쉬기 대상 */}
    <AvatarPortrait imageUrl={avatarUrl} zoom={false} breathe />
    {/* [2026-08-01] 말풍선 면을 ChatBubble(AI)와 **한 규칙으로** 맞춘다 — 재질·테두리·라운드 3개 전부.
        종전엔 무대에서 AI 버블만 유리(material-thick)고 이 "…"은 불투명 bg-card라, 같은 화자의
        같은 면이 "…"→첫 버블로 넘어가는 순간 배경이 바뀌었다. 라운드도 12/6이라 버블(18/5)과 달랐다.
        ⚠️ 값을 바꾸려면 ChatBubble.tsx의 AI 분기와 **함께** 바꿀 것 — 두 곳이 같아야 하는 게 요점이다.
        [편집장 2026-08-31] 밀리 말풍선이 크림이 되면서 이 "…"만 흰 유리로 남아 있었다 —
        같은 화자의 같은 면이 "…"→첫 버블에서 **색이 바뀌는** 그 결함이 다시 난 것이다.
        그래서 `material-thick-milli`로 함께 옮긴다. */}
    <div
      className={cn(
        "px-4 py-3 shadow-sm border rounded-[18px_18px_18px_5px]",
        onStage
          ? "material-thick-milli border-white/60 shadow-[inset_0_1px_0_hsl(var(--card)/.7)]"
          : "bg-card border-border/60",
      )}
    >
      <div className="flex gap-1.5" aria-label="입력 중">
        <div
          className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce"
          style={{ animationDelay: "0ms" }}
        />
        <div
          className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce"
          style={{ animationDelay: "150ms" }}
        />
        <div
          className="w-2 h-2 rounded-full bg-muted-foreground/40 animate-bounce"
          style={{ animationDelay: "300ms" }}
        />
      </div>
    </div>
  </div>
  );
};
