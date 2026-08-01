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
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { CARD_CYCLE_MS, recallGateHoldMs, type RecallCard } from "@/lib/summaryRecall";
import { choiceCardArt, nextImgRetryDelayMs } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import { AvatarPortrait } from "@/components/ui/AvatarPortrait";

interface SummaryRecallProps {
  /** 아이가 고른 카드 (summaryRecallCards 결과, 1장 이상) */
  cards: RecallCard[];
  /** 캐릭터 초상 — TypingIndicator와 동일하게 발화 주체를 유지 */
  avatarUrl?: string;
  /** 카드 크롬 톤·글리프 폴백용 스토리 테마 */
  theme?: string;
  /** 무대 모드 — 버블을 유리 머티리얼로 */
  onStage?: boolean;
  /**
   * 회상이 **한 바퀴(최대 RECALL_GATE_MAX_CARDS장)를 돈** 시점에 1회 발화.
   * 호출부(StoryStudio)가 제목 다이얼로그 게이트를 여는 신호 — 회상이 팝업을 부른다.
   * ⚠️ 이 컴포넌트가 언마운트되면 발화하지 않는다. 호출부는 반드시 fail-open 백스톱을
   *    함께 걸어야 한다(안 그러면 여정이 제목 앞에서 영구히 멈춘다).
   */
  onFirstPassDone?: () => void;
}

export const SummaryRecall = ({ cards, avatarUrl, theme, onStage = false, onFirstPassDone }: SummaryRecallProps) => {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  // [T3 2026-07-30] 카드별 로드 실패 횟수 — 일회성 실패(모바일 순단)를 즉시 리마운트
  // 재시도로 흡수하고, 소진 후에만 글리프 폴백(해당 카드만 — 다른 카드는 계속 이미지).
  // 이 컴포넌트는 몇 초짜리 대기 연출이라 타이머 지연 없이 즉시 재시도가 적절하다.
  const [failCounts, setFailCounts] = useState<Record<string, number>>({});
  // 로드 성공한 카드 id — 성공 전 img는 투명(깨진 아이콘 은폐, ChoiceCards와 동일 기법).
  // 한 번 성공한 카드는 순환이 돌아와도 즉시 표시(캐시 히트).
  const [loadedIds, setLoadedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (reduced || cards.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % cards.length), CARD_CYCLE_MS);
    return () => clearInterval(t);
  }, [reduced, cards.length]);

  // 한 바퀴 완료 신호 — 마운트 시점 기준 1회만. ref 가드는 StrictMode 이중 실행과
  // 부모 리렌더로 인한 중복 발화를 함께 막는다(게이트는 멱등이지만 신호는 1회가 계약).
  const passDoneRef = useRef(false);
  useEffect(() => {
    if (!onFirstPassDone || passDoneRef.current) return;
    const holdMs = recallGateHoldMs({ cardCount: cards.length, reduced: !!reduced });
    // 0ms(카드 0장·모션 감소)도 setTimeout으로 통과시킨다 — 렌더 중 부모 setState 금지.
    const t = setTimeout(() => {
      passDoneRef.current = true;
      onFirstPassDone();
    }, holdMs);
    return () => clearTimeout(t);
  }, [cards.length, reduced, onFirstPassDone]);

  const tone = cardTone(theme);
  const glyph = themeGlyphName(theme);

  const renderArt = (card: RecallCard, className: string) => {
    const art = choiceCardArt(card);
    // art.kind === "image"는 id가 truthy일 때만 나온다(choiceCardArt 계약) — failed 키로 안전
    const failedKey = card.id ?? "";
    const fails = failCounts[failedKey] ?? 0;
    const exhausted = nextImgRetryDelayMs(fails) === null; // 재시도 소진 → 글리프 확정
    return (
      <span className={cn("flex items-center justify-center overflow-hidden", tone.tile, className)}>
        {art.kind === "image" && !exhausted ? (
          <img
            key={fails} // 실패마다 리마운트 → 브라우저 재요청(즉시 재시도)
            src={art.src}
            alt=""
            className={cn(
              "h-full w-full object-cover transition-opacity duration-200",
              loadedIds[failedKey] ? "opacity-100" : "opacity-0",
            )}
            onLoad={() => setLoadedIds((m) => (m[failedKey] ? m : { ...m, [failedKey]: true }))}
            onError={() => setFailCounts((f) => ({ ...f, [failedKey]: (f[failedKey] ?? 0) + 1 }))}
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
