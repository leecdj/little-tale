/**
 * [게임화 1단계] 그림 선택지 카드 — ChoiceButtons 대체 (스펙 §3.1)
 * 카드 크롬(배경·테두리·라벨 띠)은 CSS, 일러스트는 /assets/choice-cards/{id}.webp.
 * 에셋 없음/로드 실패 → 테마 글리프 SVG(GameGlyph) 색상 카드. 절대 깨지지 않음 (이모지 금지).
 * 등장 = 스프링 오버슛 + stagger, 탭 = 스프링 스쿼시 (MotionProvider 전제).
 */
import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChoiceOption } from "@/lib/choiceOptions";
import { choiceCardArt, stripLeadingEmoji } from "@/lib/choiceCardArt";
import { cardTone, type CardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import type { SfxCue } from "@/lib/sfxCore";

interface ChoiceCardsProps {
  options: ChoiceOption[];
  onSelect: (option: ChoiceOption) => void;
  /** 카드 크롬 테마 톤 (스펙 §6 매핑) — 없으면 sky */
  theme?: string;
  disabled?: boolean;
  /** 선택 표시 — option.value 기준 */
  selectedValue?: string | null;
  playSfx?: (cue: SfxCue) => void;
}

export const ChoiceCards = ({
  options,
  onSelect,
  theme,
  disabled = false,
  selectedValue = null,
  playSfx,
}: ChoiceCardsProps) => {
  const tone = cardTone(theme);

  // 등장 SFX — 같은 옵션 세트에 1회만
  const appearKeyRef = useRef("");
  useEffect(() => {
    const key = options.map((o) => o.value).join("|");
    if (options.length < 2 || key === appearKeyRef.current) return;
    appearKeyRef.current = key;
    playSfx?.("card-appear");
    // playSfx는 useCallback로 안정 — options 변화에만 반응
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {options.map((option, index) => (
        <ChoiceCard
          key={`${option.value}-${index}`}
          option={option}
          tone={tone}
          theme={theme}
          index={index}
          disabled={disabled}
          isSelected={selectedValue === option.value}
          onPick={() => {
            playSfx?.("card-select");
            onSelect(option);
          }}
        />
      ))}
    </div>
  );
};

const ChoiceCard = ({
  option,
  tone,
  theme,
  index,
  disabled,
  isSelected,
  onPick,
}: {
  option: ChoiceOption;
  tone: CardTone;
  theme?: string;
  index: number;
  disabled: boolean;
  isSelected: boolean;
  onPick: () => void;
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const art = choiceCardArt(option);
  const showImage = art.kind === "image" && !imgFailed;

  return (
    <m.button
      disabled={disabled}
      onClick={onPick}
      initial={{ opacity: 0, scale: 0.7, y: 24 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 22, delay: index * 0.07 }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.92, rotate: index % 2 === 0 ? -1.5 : 1.5 }}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border-2 bg-card shadow-lg text-left touch-target",
        isSelected ? "border-primary ring-2 ring-primary/20" : tone.border,
        disabled && "opacity-50 cursor-not-allowed",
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
          <GameGlyph name={themeGlyphName(theme)} className="h-16 w-16 drop-shadow-sm" />
        )}
        {isSelected && (
          <span className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-4 w-4" />
          </span>
        )}
      </span>
      <span
        className={cn(
          "flex-1 w-full px-2.5 py-2 text-[13px] sm:text-sm font-semibold leading-snug break-keep text-foreground",
          tone.band,
        )}
      >
        {stripLeadingEmoji(option.display)}
      </span>
    </m.button>
  );
};
