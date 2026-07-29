/**
 * [S9] 조각 회상 — Q10 요약 대기(여정 최장 무방비 대기, ~27s+)를 채우는 프런트 전용 연출.
 *
 * 요약 fetch 동안 하단 점 3개(TypingIndicator) 자리에서 아이가 챗에서 고른 힌트 카드를
 * 한 장씩 되짚는다("네가 고른 조각들로…"). 새 데이터·새 요청 없음 — 이미 로그에 있는
 * 카드(아트 = /assets/choice-cards/{id}.webp)만 순환한다. 카드가 0장이면 호출부
 * (StudioChatLog)가 기존 점 3개를 유지하므로 이 컴포넌트는 cards.length ≥ 1을 전제.
 *
 * - 무대 모드(onStage): ChatBubble AI 버블과 같은 유리 머티리얼(material-thick).
 * - reduced-motion: 순환·전환 애니메이션 정지 — 정적 썸네일 줄로 대체.
 * - 이미지 로드 실패: ChoiceCards와 같은 테마 글리프 폴백(절대 깨지지 않음).
 */
import { useEffect, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import type { RecallCard } from "@/lib/summaryRecall";
import { choiceCardArt } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import { AvatarPortrait } from "@/components/ui/AvatarPortrait";

/** 카드 1장 노출 시간 — 4-8세가 그림+글귀를 알아보는 호흡(버블 낭독 페이싱과 유사대) */
const CARD_CYCLE_MS = 2600;

interface SummaryRecallProps {
  /** 아이가 고른 카드 (summaryRecallCards 결과, 1장 이상) */
  cards: RecallCard[];
  /** 캐릭터 초상 — TypingIndicator와 동일하게 발화 주체를 유지 */
  avatarUrl?: string;
  /** 카드 크롬 톤·글리프 폴백용 스토리 테마 */
  theme?: string;
  /** 무대 모드 — 버블을 유리 머티리얼로 */
  onStage?: boolean;
}

export const SummaryRecall = ({ cards, avatarUrl, theme, onStage = false }: SummaryRecallProps) => {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  // 로드 실패한 카드 id 기록 — 해당 카드만 글리프 폴백 (다른 카드는 계속 이미지)
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (reduced || cards.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % cards.length), CARD_CYCLE_MS);
    return () => clearInterval(t);
  }, [reduced, cards.length]);

  const tone = cardTone(theme);
  const glyph = themeGlyphName(theme);

  const renderArt = (card: RecallCard, className: string) => {
    const art = choiceCardArt(card);
    // art.kind === "image"는 id가 truthy일 때만 나온다(choiceCardArt 계약) — failed 키로 안전
    const failedKey = card.id ?? "";
    return (
      <span className={cn("flex items-center justify-center overflow-hidden", tone.tile, className)}>
        {art.kind === "image" && !failed[failedKey] ? (
          <img
            src={art.src}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setFailed((f) => ({ ...f, [failedKey]: true }))}
          />
        ) : (
          <GameGlyph name={glyph} className="h-1/2 w-1/2 drop-shadow-sm" />
        )}
      </span>
    );
  };

  // index는 cards가 바뀌어도 범위 안에 머물러야 함 (대기 중 cards는 사실상 불변이지만 방어)
  const current = cards[index % cards.length];

  return (
    <div className="flex items-start justify-start gap-2.5 py-4" role="status" aria-label="이야기를 정리하는 중">
      <AvatarPortrait imageUrl={avatarUrl} fallbackTone="warm" />
      <div
        className={cn(
          "rounded-[18px_18px_18px_5px] border px-4 py-3.5 shadow-sm",
          onStage
            ? "material-thick border-white/60 shadow-[inset_0_1px_0_hsl(var(--card)/.7)]"
            : "bg-card border-border/60",
        )}
      >
        <p className="text-[16px] sm:text-[17px] font-medium leading-relaxed break-keep text-card-foreground">
          네가 고른 조각들로 이야기를 엮고 있어…
        </p>

        {reduced ? (
          /* reduced-motion: 순환 없이 정적 썸네일 줄(최대 5장) — 정보는 유지, 움직임은 0 */
          <div className="mt-2.5 flex gap-1.5" aria-hidden>
            {cards.slice(0, 5).map((card, i) => (
              <span key={`${card.id ?? "glyph"}-${i}`} className="h-10 w-10 overflow-hidden rounded-lg border border-border/60">
                {renderArt(card, "h-full w-full")}
              </span>
            ))}
          </div>
        ) : (
          /* aria-hidden: role="status"(aria-live) 안에서 2.6s마다 라벨이 바뀌면 스크린리더가
             매 사이클 재낭독한다 — 낭독은 위 고정 캡션 1회로 충분, 순환은 시각 연출만. */
          <div className="relative mt-2.5 h-36 w-28" aria-hidden>
            <AnimatePresence initial={false}>
              <m.span
                key={index}
                initial={{ opacity: 0, scale: 0.92, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className={cn(
                  "absolute inset-0 flex flex-col overflow-hidden rounded-xl border-2 bg-card shadow-md",
                  tone.border,
                )}
              >
                {renderArt(current, "aspect-square w-full")}
                <span
                  className={cn(
                    "flex flex-1 items-center justify-center px-1.5 py-1 text-center text-[13px] font-semibold leading-tight break-keep text-foreground",
                    tone.band,
                  )}
                >
                  {current.label}
                </span>
              </m.span>
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
};
