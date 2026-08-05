import { cn } from "@/lib/utils";
import type { AppendixSlot } from "@/lib/appendix/appendixJourney";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { WordArtZoom } from "./WordArtZoom";
import { LockedSlotDemo } from "./LockedSlotDemo";
import { pieceColor } from "@/lib/rewardPieces";
import { DIGITAL_PRICE_LABEL } from "@/lib/checkoutProduct";

export interface AppendixLockedCardProps {
  /** 잠긴 이 장. 이름은 셸 머리글이 쓴다 — 여기서는 **낱말**을 맡는다. */
  slot: AppendixSlot;
  /** 이 책의 낱말 다섯 — 파는 것이 남의 그림이 아니라 **내 낱말**이라는 증거. */
  words: readonly WordEntry[];
  /** 잠긴 장이 몇 개 남았는가. */
  lockedCount: number;
  /** 아직 안 열린 **본문** 쪽수 — 문구가 "책이랑 같이"를 수량으로 말하는 근거. */
  lockedPageCount: number;
  onPayClick: () => void;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준. */
  roomy: boolean;
}

/**
 * 잠긴 낱말놀이 한 장 — **내 낱말이 여기서 또 논다**를 보여주고 한 번에 연다.
 *
 * ## 왜 두 번 바뀌었나
 * ① 처음엔 `AppendixMap`(글자 문 5개 + 세 번 두드리기)였다. 보여주는 게 없고, 눌러도 아무 일이
 *    없는 버튼이 두 번 있었다 — 아이에겐 고장, 어른에겐 다크패턴이다.
 * ② 그래서 **여정 삽화**를 넣었는데 편집장이 잡았다(2026-08-05): 데스크탑은 한 펼침의
 *    **왼쪽 면이 이미 그 삽화**다. 같은 그림이 한 화면에 두 번 뜨면 파는 게 뭔지 흐려진다.
 *
 * ## 그래서 지금 (편집장 지시 "그림 필요없잖아 · 낱말 카드가 빛나거나")
 * 화면에 남는 건 **아이의 낱말 다섯**뿐이다. 잠금은 자물쇠(금지)가 아니라 **아직 안 켜진 불**로
 * 말한다 — 빛이 카드를 왼쪽부터 하나씩 훑고 지나간다(§6 `twinkle`, stagger). 예고지 거부가 아니다.
 *
 * 문구도 부록만 팔지 않는다: `낱말놀이 4개 열기 · ₩9,900`은 **부록이 9,900원**으로 읽혔는데
 * 실제로는 책과 한 묶음이다. 남은 쪽수와 낱말놀이 수를 **둘 다** 세어 준다.
 *
 * ⚠️ 흐리지 않는다(스펙 §7.2 ③) — 흐림은 "품질이 낮다"는 신호다.
 * ⚠️ 그림이 없으면 조용히 빠진다(`WordArtZoom`) — 낱말은 글자로 남는다.
 */
export function AppendixLockedCard({
  slot, words, lockedCount, lockedPageCount, onPayClick, roomy,
}: AppendixLockedCardProps) {
  const five = words.slice(0, 5);
  return (
    <div className={cn("flex h-full min-h-0 flex-col justify-center", roomy ? "gap-5" : "gap-3")} data-testid="appendix-locked-card">
      {/*
        ① 내 낱말 다섯 — **이게 화면의 주인공**이다. 삽화를 뺀 자리를 카드가 크게 먹는다.
           빛은 왼쪽부터 차례로 지나간다(stagger) — 다섯이 한꺼번에 깜빡이면 그냥 소음이다.
      */}
      {/*
        ⚠️ **다섯이 한 줄이어야 한다.** flex-wrap이면 좁은 페이지에서 4+1로 접혀 마지막 하나가
           남은 것처럼 보인다(브라우저 실측 2026-08-05) — "다섯 낱말"이라는 말이 화면과 어긋난다.
           5칸 그리드는 칸 폭이 페이지를 따라 줄어들 뿐 줄이 접히지 않는다.
      */}
      <ul className={cn("grid shrink-0 grid-cols-5 items-center", roomy ? "gap-2.5" : "gap-1.5")}>
        {five.map((w, i) => (
          <li
            key={w.id}
            data-testid="locked-word-art"
            style={{ animationDelay: `${i * 260}ms` }}
            className="relative aspect-square rounded-xl animate-twinkle motion-reduce:animate-none"
          >
            <WordArtZoom wordId={w.id} word={w.word} className="h-full w-full" borderColor={pieceColor(i)} />
          </li>
        ))}
      </ul>

      {/*
        ② **이 장이 무슨 곳인지 3초 무음으로 돌린다**(2026-08-05). 잠긴 넷이 전부 같은 화면이라
           넘길 이유가 없었고, 넷을 사는 이유도 하나로 뭉개져 있었다. 잠금 화면이 보통 하는 일은
           *가리는* 것인데 여기서는 *돌려 보여준다*. 보기만 한다(`pointer-events-none`).
      */}
      <LockedSlotDemo slotIndex={slot.index} words={words} roomy={roomy} />

      {/*
        문구도 장마다 다르다 — 종전 `이 낱말들이 여기서 또 놀아요`는 네 장이 돌려 쓰던 한 문장이고
        무엇을 하는 곳인지 말하지 않았다(편집장 지적). 이제 위 데모가 보여주는 것과 같은 말을 한다.
      */}
      <p className={cn("shrink-0 text-center font-bold leading-snug break-keep", roomy ? "text-base" : "text-sm")}>
        {slot.lockedTeaser}
      </p>

      {/*
        ② 한 번에 연다 — 두드림 횟수 없음. **책과 한 묶음**이라는 것이 버튼 위아래로 읽힌다.
           수량을 둘 다 세는 이유: 부록만 9,900원으로 읽히면 비싸 보이고, 책만 세면 이 장이 덤이 된다.
      */}
      <div className="flex shrink-0 flex-col items-center gap-1.5">
        <button
          type="button"
          data-testid="appendix-unlock-cta"
          onClick={onPayClick}
          className={cn(
            "w-full rounded-full bg-primary px-4 font-extrabold text-primary-foreground",
            "min-h-[44px] transition-transform duration-200 active:scale-[.98]",
            roomy ? "text-sm" : "text-[13px]",
          )}
        >
          책이랑 같이 열기 · {DIGITAL_PRICE_LABEL}
        </button>
        <p className="text-center text-[11px] leading-snug text-muted-foreground break-keep">
          남은 {lockedPageCount}쪽이랑 낱말놀이 {lockedCount}개가 한 번에 열려요
        </p>
      </div>
      {/* 슬롯 이름은 셸 머리글이 이미 말한다 — 화면에 또 쓰지 않고 보조기기에만 남긴다. */}
      <span className="sr-only">{slot.title}는 아직 잠겨 있어요</span>
    </div>
  );
}
