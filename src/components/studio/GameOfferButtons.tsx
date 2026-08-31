/**
 * [ADR-0042] 게임 제안 버튼 — companion 한마디("좋아! 그럼 지금 진짜로 같이 해 볼까?") 아래에 뜬다.
 *
 * 편집장 결정 2-B(2026-08-28): **UI어** `[게임하기]` `[건너뛰기]`, 크기 대칭. 아이가 못 읽는 말이지만
 * 부모가 한눈에 읽는 것이 목적이다(사전 거절권은 부모의 것이기도 하다). 세계 안 말("놀자!")은 기각.
 *
 * 정렬 규약은 재시도 버튼(StudioChatLog "응, 다시!")과 같다 — ChatBubble의 AI 행 구조
 * (`flex gap-2.5 sm:gap-3` + 아바타 폭 스페이서)를 미러해 말풍선 왼쪽 모서리에 맞춘다.
 * 가운데 정렬 금지: 넓은 뷰포트에서 아이 말풍선 영역(우측)으로 흘러가 "이미 말한 것"으로 읽힌다.
 *
 * `decided`가 true면 둘 다 잠긴다 — 더블탭이 게임과 Q6를 동시에 여는 사고를 막는다(D9).
 * 건너뛰기는 `outline`이다(ghost 아님) — 무대 배경(사진) 위에서 글자만 있으면 부모 눈에 안 띈다.
 */
import { memo } from "react";
import { Button } from "@/components/ui/button";
import { AVATAR_SIZE } from "@/components/ui/AvatarPortrait";
import { chatShellCopy } from "@/lib/chatShellCopy";

type Props = {
  /** 이미 골랐나 — true면 둘 다 disabled */
  decided: boolean;
  onPlay: () => void;
  onSkip: () => void;
  /**
   * [영어 챗 2026-09-01] 이 판의 언어 — **서버가 정한 값**이다.
   * 편집장 정정: 「버튼은 한국어로 둬도 된다」였다가 이 두 개를 보고 뒤집혔다.
   * 경계는 «버튼이냐»가 아니라 **«누가 읽느냐»** — 이건 아이가 누른다.
   */
  language?: string;
};

export const GameOfferButtons = memo(({ decided, onPlay, onSkip, language }: Props) => {
  const c = chatShellCopy(language);
  return (
  <div className="flex gap-2.5 sm:gap-3" data-game-offer="buttons">
    <div aria-hidden className="shrink-0" style={{ width: AVATAR_SIZE }} />
    <div className="flex flex-wrap gap-2">
      <Button
        type="button"
        size="lg"
        disabled={decided}
        onClick={onPlay}
        className="touch-target animate-pop shadow-md hover:shadow-lg"
      >
        {c.playGame}
      </Button>
      <Button
        type="button"
        size="lg"
        variant="outline"
        disabled={decided}
        onClick={onSkip}
        className="touch-target animate-pop"
      >
        {c.skipGame}
      </Button>
    </div>
    </div>
  );
});
GameOfferButtons.displayName = "GameOfferButtons";
