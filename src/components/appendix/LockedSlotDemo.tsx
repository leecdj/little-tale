import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { pieceColor } from "@/lib/rewardPieces";

export interface LockedSlotDemoProps {
  /** 잠긴 장 번호(2~4). 이 값이 무슨 데모를 돌릴지 정한다. */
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

  /** 공통 껍데기 — 데모는 전부 같은 크기의 무대 위에서 돈다(장마다 높이가 뛰면 넘길 때 흔들린다). */
  const stage = (children: React.ReactNode) => (
    <div
      data-testid="locked-slot-demo"
      data-slot={String(slotIndex)}
      aria-hidden
      className={cn(
        /* 점선 상자 → **옅은 채움 한 장**(부록 재마감 2026-08-06 — 점선·테두리 언어 폐지). */
        "pointer-events-none relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-muted/40",
        /* 🔴 무대가 커졌다(2026-08-14) — 위에서 설명 한 줄(`lockedTeaser`)이 사라진 세로를
              여기가 받는다. 빈칸으로 두지 말라는 지시이고, 실제로 필요하다: 슬롯 2가 이제
              뜻 **다섯**을 돌리는데 뜻 문장은 낱말보다 길어 두 줄이 나기 때문이다. */
        roomy ? "h-28" : "h-24",
      )}
    >
      {children}
    </div>
  );

  if (!w) return null;

  /*
    ── 2 뜻 알기 — **다섯 뜻이 차례로** 들어왔다 나간다 ──
    🔴 그림을 뺐다(편집장 지시 2026-08-06 — "뜻과 그림이 또 하단에 있어서 같은 이미지가
       중복되잖아. 하단에는 같은 이미지 없이 이쁘게 그냥 뜻만 있으면 돼").
       바로 위 낱말 카드 줄(`AppendixLockedCard`)에 같은 그림이 이미 서 있었다.

    🔴 **다섯을 다 돈다**(편집장 지시 2026-08-14 — "뜻 배지가 1개만 뜬다, 5개 다 떠야해").
       종전엔 `words[0]` 하나만 무한 반복했다. 바로 위에 낱말 카드가 **다섯** 서 있는데
       뜻은 첫 낱말 것만 돌고 있었으니, 파는 물건이 1/5로 보이던 셈이다.
    ⚠️ 동시에 세우지 않고 **한 자리에서 차례로** 세운다(편집장 선택). 뜻은 문장이라 다섯을
       한꺼번에 깔면 96px 안에서 글자가 9~10px로 내려간다 — 파는 화면에서 안 읽히는 글씨는
       없는 글씨다. 겹쳐 두고 `animation-delay`로 순서만 어긋내면 크기를 그대로 지킨다.
    ⚠️ 순수 CSS 그대로다(이 파일의 안전 규율 — 상태·타이머 0). 지연 = 자기 차례(주기/5).
  */
  if (slotIndex === 2) {
    const five = words.slice(0, 5);
    return stage(
      <div className="relative flex h-full w-full items-center justify-center px-3">
        {five.map((word, i) => (
          <span
            key={word.id}
            /* 주기 10s ÷ 5 = 2s마다 다음 뜻. `apx-demo-gloss`의 기본 상태가 opacity 0이라
               자기 차례 전에는 안 보인다(reduced-motion 처리는 index.css). */
            style={{ animationDelay: `${i * 2}s` }}
            className="apx-demo-gloss absolute max-w-[17rem] rounded-full bg-primary/10 px-3.5 py-1 text-center text-xs font-semibold leading-snug text-primary"
          >
            {word.gloss}
          </span>
        ))}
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
            /* 색 테두리 → 조각색 옅은 채움(부록 재마감 — 실제 슬롯 3의 채워진 빈칸과 같은 언어). */
            style={{
              animationDelay: `${i * 260}ms`,
              backgroundColor: `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`,
            }}
            className={cn(
              "apx-demo-stack grid place-items-center rounded-lg font-bold shadow-sm",
              roomy ? "h-10 w-10 text-lg" : "h-8 w-8 text-base",
            )}
          >
            {s}
          </span>
        ))}
      </div>,
    );
  }

  // ── 4 질문하기 — 말풍선 둘이 번갈아 뜬다(부모와 아이) ──
  return stage(
    <div className="flex w-full max-w-[15rem] flex-col gap-1.5 px-4">
      {/* 버블 마감 = 시연 `TalkBeat`·실제 슬롯 4와 같은 언어(부모 = 중립 · 아이 = primary). */}
      <span className="apx-demo-ask self-start rounded-[16px] rounded-bl-[4px] bg-muted/70 px-3 py-1 text-[11px] font-semibold">
        {w.word}, 어디서 봤더라?
      </span>
      <span className="apx-demo-answer self-end rounded-[16px] rounded-br-[4px] bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
        내 책에서!
      </span>
    </div>,
  );
}

/** 그림이 없으면 조용히 빠진다 — 데모가 깨진 아이콘을 보여주면 안 사는 이유가 된다. */
function hide(e: React.SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.style.display = "none";
}
