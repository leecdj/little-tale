import { useState } from "react";
import { cn } from "@/lib/utils";
import { Mascot } from "@/components/ui/Mascot";
import { choiceCardArt, stripLeadingEmoji } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";

/** ChatBubble 아바타 — 기본 대비 ~1.2× */
const AVATAR_BOX = "flex-shrink-0 w-11 h-11 sm:w-12 sm:h-12";
const MASCOT_SIZE = 48;

interface ChatBubbleProps {
  message: string;
  isAI?: boolean;
  className?: string;
  characterName?: string;
  characterImageUrl?: string;
  aiName?: string;
  aiImageUrl?: string;
  /** 힌트 카드로 답한 사용자 메시지 — 텍스트 버블 대신 선택한 카드(사진+글귀)를 그대로 렌더 */
  hintCard?: { id?: string };
  /** 카드 크롬 톤·글리프 폴백용 스토리 테마 (hintCard 렌더에만 사용) */
  theme?: string;
}

/** 선택지 카드(ChoiceCard)와 동일 크롬의 미니 카드 — 채팅 히스토리용 (탭 불가·체크 없음) */
const HintCardBody = ({ id, theme, label }: { id?: string; theme?: string; label: string }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const tone = cardTone(theme);
  const art = choiceCardArt({ id });
  const showImage = art.kind === "image" && !imgFailed;

  return (
    <div
      className={cn(
        // 선택 결과 카드는 아이가 "내가 고른 것"을 확인하는 대상 — 기존 w-36/w-52 대비 +20%
        "w-[173px] sm:w-[250px] self-end overflow-hidden rounded-2xl border-2 bg-card shadow-lg",
        tone.border,
      )}
    >
      <span className={cn("relative flex aspect-square w-full items-center justify-center", tone.tile)}>
        {showImage ? (
          <img
            src={art.src}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <GameGlyph name={themeGlyphName(theme)} className="h-12 w-12 drop-shadow-sm" />
        )}
      </span>
      <span
        className={cn(
          "block w-full px-2.5 py-2 text-center text-[15px] sm:text-base font-semibold leading-snug break-keep text-foreground",
          tone.band,
        )}
      >
        {stripLeadingEmoji(label)}
      </span>
    </div>
  );
};

export const ChatBubble = ({
  message,
  isAI = false,
  className,
  characterName,
  characterImageUrl,
  aiName,
  aiImageUrl,
  hintCard,
  theme,
}: ChatBubbleProps) => {
  const displayName = isAI ? (aiName ?? "이야기 친구") : characterName;

  return (
    <div
      className={cn(
        "flex gap-2.5 sm:gap-3 animate-fade-in",
        isAI ? "justify-start" : "justify-end",
        className,
      )}
    >
      {isAI &&
        (aiImageUrl ? (
          <div
            className={cn(
              AVATAR_BOX,
              "rounded-xl overflow-hidden border border-border/50 bg-white shadow-sm",
            )}
          >
            <img
              src={aiImageUrl}
              alt={aiName || "이야기 친구"}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        ) : (
          <Mascot size={MASCOT_SIZE} tone="companion" />
        ))}

      <div className="flex flex-col gap-1 max-w-[85%] sm:max-w-[75%]">
        {displayName && (
          <span
            className={cn(
              "text-sm font-medium px-1 text-foreground",
              !isAI && "text-right",
            )}
          >
            {displayName}
          </span>
        )}

        {!isAI && hintCard ? (
          <HintCardBody id={hintCard.id} theme={theme} label={message} />
        ) : (
          <div
            className={cn(
              "px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm transition-all",
              isAI
                ? "bg-card text-card-foreground rounded-[18px_18px_18px_5px] border border-border/60"
                : "bg-primary text-primary-foreground rounded-[20px_20px_6px_20px] shadow-[0_4px_12px_hsl(12_80%_60%/.25)]",
            )}
          >
            <p className="text-[18px] sm:text-[20px] leading-relaxed break-keep font-medium">{message}</p>
          </div>
        )}
      </div>

      {!isAI &&
        (characterImageUrl ? (
          <div
            className={cn(
              AVATAR_BOX,
              "rounded-xl overflow-hidden border border-border/50 bg-white shadow-sm",
            )}
          >
            <img
              src={characterImageUrl}
              alt={characterName || "캐릭터"}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        ) : (
          <Mascot size={MASCOT_SIZE} tone="warm" />
        ))}
    </div>
  );
};
