/**
 * HiddenMilli.tsx — 삽화 위에 숨은 밀리와, 아이에게 거는 한마디.
 *
 * ## 무엇을 하나
 * 규칙(`@/lib/hiddenMilli`)이 준 자리에 밀리를 얹고, 쪽 아래에 「숨은 밀리를 찾아보세요!」를
 * 띄운다. 아이가 밀리를 누르면 「찾았다!」가 되고, 그 사실은 부모가 아니라 **책이 기억한다**
 * (상태는 호출부가 들고 있다 — 쪽을 넘겼다 와도 찾은 밀리는 찾은 채다).
 *
 * ## 왜 그림을 얹나(생성하지 않고)
 * `hiddenMilli.ts` 머리말 참조 — 「찾아보세요」라고 써 놓고 없는 쪽이 나오는 것이 최악이라,
 * 확률(생성)이 아니라 결정(합성)을 골랐다(편집장 D3-a).
 *
 * ## 화면에서 조심한 것
 * - **찾기 전에는 움직이지 않는다.** 숨쉬기·반짝임을 달면 그게 곧 정답 표시가 된다.
 *   이 컴포넌트에서 애니메이션이 도는 유일한 순간은 **찾은 다음**이다.
 * - **터치 타깃**이 스프라이트보다 크다. 밀리는 그림의 8~10%라 폰에서 ~35px인데, 그건
 *   4~8세 손가락에 작다. 보이는 크기는 그대로 두고 **누를 수 있는 범위만** 넓힌다.
 * - `alt`/`aria-label`은 한국어 리터럴이다 — a11y 문구는 `bookShellCopy` 밖이 규약이다
 *   (그 파일 머리말).
 */
import { cn } from "@/lib/utils";
import { bookShellCopy } from "@/lib/bookShellCopy";
import type { MilliSpot } from "@/lib/hiddenMilli";

/** 스프라이트 경로 — `scripts/gen_milli_sprite.ts`가 굽는다(손으로 바꾸지 말 것). */
export const MILLI_SPRITE_SRC = "/characters/milli-sprite.png";

/**
 * 누를 수 있는 범위의 최소 지름(px). 보이는 밀리는 더 작아도 된다 —
 * 아이 손가락이 닿아야 하는 것은 이쪽이다.
 */
const MIN_TAP_PX = 44;

export function HiddenMilli({
  spot,
  found,
  onFound,
  language,
  className,
}: {
  spot: MilliSpot;
  found: boolean;
  onFound: () => void;
  /** 그 책의 언어(ADR-0052) — 말 거는 문구가 이걸 따른다. */
  language?: string;
  className?: string;
}) {
  const shell = bookShellCopy(language);

  return (
    <div className={cn("absolute inset-0 pointer-events-none z-20", className)}>
      <button
        type="button"
        onClick={found ? undefined : onFound}
        aria-label={found ? "밀리를 찾았어요" : "숨은 밀리"}
        aria-pressed={found}
        className={cn(
          "absolute pointer-events-auto grid place-items-center",
          "-translate-x-1/2 -translate-y-1/2 rounded-full",
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          found ? "cursor-default" : "cursor-pointer",
        )}
        style={{
          left: `${spot.xPct}%`,
          top: `${spot.yPct}%`,
          width: `${spot.sizePct}%`,
          height: `${spot.sizePct}%`,
        }}
      >
        {/* 🔴 **transform을 세 겹으로 나눠 놨다.** 한 요소에 몰면 서로 덮어쓴다 —
            버튼이 가운데 맞춤(-50%), 이 span이 기울기, img가 「찾았다」 팝.
            하나로 합치면 팝이 도는 순간 기울기가 0으로 튄다. */}
        <span
          aria-hidden
          className="block w-full h-full"
          style={{ transform: `rotate(${spot.rotateDeg}deg)` }}
        >
          <img
            src={MILLI_SPRITE_SRC}
            alt=""
            draggable={false}
            className={cn(
              "w-full h-full object-contain select-none",
              /* 찾기 전: 장면에 앉은 듯한 그림자만(움직이지 않는다 — 움직이면 그게 정답 표시다).
                 찾은 뒤: 한 번 튀고 금빛이 번진다. 끝 크기는 원래대로 — 이유는 index.css. */
              found
                ? "drop-shadow-[0_0_10px_rgba(255,214,102,0.95)] animate-milli-found motion-reduce:animate-none"
                : "drop-shadow-[0_2px_5px_rgba(0,0,0,0.35)]",
            )}
          />
        </span>

        {/* 🔴 **손가락이 닿는 범위만 넓힌다.** 밀리는 그림의 8~10%라 폰에서 ~30px인데 그건
            4~8세 손에 작다(접근성 기준 44px). 보이는 크기를 키우면 난이도가 달라지므로,
            버튼 밖으로 삐져나오는 투명 판을 하나 둔다 — 클릭은 부모(button)로 올라간다.
            (버튼에 overflow가 없어야 이게 성립한다 — 위 className에 overflow-hidden 금지.) */}
        <span
          aria-hidden
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ width: `max(100%, ${MIN_TAP_PX}px)`, height: `max(100%, ${MIN_TAP_PX}px)` }}
        />
      </button>

      <div className="absolute inset-x-0 bottom-0 flex justify-center pb-2.5 px-3">
        <span
          className={cn(
            "max-w-full truncate rounded-full border px-3 py-1 text-[11px] font-semibold shadow-sm break-keep",
            found
              ? "bg-gold/90 border-gold/70 text-foreground"
              : "bg-card/85 border-border/60 text-foreground",
          )}
        >
          {found ? shell.foundMilli : shell.findMilli}
        </span>
      </div>
    </div>
  );
}
