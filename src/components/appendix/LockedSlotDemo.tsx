import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { pieceColor } from "@/lib/rewardPieces";

export interface LockedSlotDemoProps {
  /** 잠긴 장 번호(2~5). 이 값이 무슨 데모를 돌릴지 정한다. */
  slotIndex: number;
  /** 이 책의 낱말 — 데모도 **아이의 낱말**로 돈다(견본 데이터 금지). */
  words: readonly WordEntry[];
  roomy: boolean;
}

/**
 * **잠긴 장이 자기가 뭘 하는 곳인지 보여준다** — 3초 무음 데모(개선안 ②).
 *
 * ## 왜
 * 잠긴 네 장이 **전부 같은 화면**이었다. 넘겨도 낱말 다섯 + 같은 버튼이 네 번 반복되니
 * 넷을 사는 이유가 하나로 뭉개졌고, 넘길 이유도 없었다. 잠금 화면이 보통 하는 일은 *가리는*
 * 것인데 여기서는 *돌려 보여준다* — 부모가 "9,900원에 뭐가 더 오나"를 글이 아니라 움직임으로
 * 판단한다.
 *
 * ## 안전 규율
 * - **보기만 한다.** `pointer-events-none` — 잠긴 것을 만지게 하면 막다른 길이 된다(결정 A-1).
 * - **새 게임 로직 0.** 실제 활동 컴포넌트를 자동재생으로 돌리지 않는다(상태·오디오·버스가
 *   딸려 와 잠긴 장이 진행을 기록해 버린다). 여기 있는 건 **순수 CSS 루프**뿐이다.
 * - 소리 0 · 새 에셋 0 · `prefers-reduced-motion`이면 정지 화면(첫 프레임)으로 선다.
 * - 실패해도 조용하다 — 그림이 없으면 글자가 남는다(`wordArt.ts`와 같은 규율).
 *
 * ⚠️ 데모는 **약속이다.** 여기서 보여준 것과 결제 후 나오는 활동이 다르면 그건 거짓말이 된다.
 *    활동을 바꾸면 이 파일도 같이 바꾼다.
 */
export function LockedSlotDemo({ slotIndex, words, roomy }: LockedSlotDemoProps) {
  const w = words[0];
  const box = roomy ? "h-14 w-14" : "h-11 w-11";

  /** 공통 껍데기 — 데모는 전부 같은 크기의 무대 위에서 돈다(장마다 높이가 뛰면 넘길 때 흔들린다). */
  const stage = (children: React.ReactNode) => (
    <div
      data-testid="locked-slot-demo"
      data-slot={String(slotIndex)}
      aria-hidden
      className={cn(
        "pointer-events-none relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl",
        "border-2 border-dashed border-border bg-card/50",
        roomy ? "h-24" : "h-20",
      )}
    >
      {children}
    </div>
  );

  if (!w) return null;

  // ── 2 뜻 알기 — 낱말이 서고, 그 아래로 뜻이 들어왔다 나간다(teach→test) ──
  if (slotIndex === 2) {
    return stage(
      <div className="flex flex-col items-center gap-1">
        <img src={wordArtSrc(w.id)} alt="" onError={hide} className={cn(box, "rounded-xl border-2 object-cover")} style={{ borderColor: pieceColor(0) }} />
        <span className="apx-demo-gloss max-w-[14rem] truncate rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
          {w.gloss}
        </span>
      </div>,
    );
  }

  // ── 3 글자 쌓기 — 음절 조각이 차례로 쌓였다 흩어진다 ──
  if (slotIndex === 3) {
    const syl = (w.syllables?.length ? w.syllables : w.word.split("")).slice(0, 4);
    return stage(
      <div className="flex items-end gap-1.5">
        {syl.map((s, i) => (
          <span
            key={`${s}-${i}`}
            style={{ animationDelay: `${i * 260}ms`, borderColor: pieceColor(i) }}
            className={cn(
              "apx-demo-stack grid place-items-center rounded-lg border-2 bg-card font-bold",
              roomy ? "h-10 w-10 text-lg" : "h-8 w-8 text-base",
            )}
          >
            {s}
          </span>
        ))}
      </div>,
    );
  }

  // ── 4 기억하기 — 낱말이 덮였다가 다시 나타난다 ──
  if (slotIndex === 4) {
    return stage(
      <div className={cn("relative", box)}>
        <img src={wordArtSrc(w.id)} alt="" onError={hide} className="h-full w-full rounded-xl border-2 object-cover" style={{ borderColor: pieceColor(3) }} />
        <span className="apx-demo-cover absolute inset-0 rounded-xl bg-lilac/70" />
      </div>,
    );
  }

  // ── 5 질문하기 — 말풍선 둘이 번갈아 뜬다(부모와 아이) ──
  return stage(
    <div className="flex w-full max-w-[15rem] flex-col gap-1.5 px-4">
      <span className="apx-demo-ask self-start rounded-2xl rounded-bl-sm bg-sky/30 px-3 py-1 text-[11px] font-semibold">
        {w.word}, 어디서 봤더라?
      </span>
      <span className="apx-demo-answer self-end rounded-2xl rounded-br-sm bg-primary/15 px-3 py-1 text-[11px] font-semibold">
        내 책에서!
      </span>
    </div>,
  );
}

/** 그림이 없으면 조용히 빠진다 — 데모가 깨진 아이콘을 보여주면 안 사는 이유가 된다. */
function hide(e: React.SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.style.display = "none";
}
