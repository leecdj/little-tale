import { useEffect, useState } from "react";
import { BackCoverFace, PAGE_SHELL } from "@/components/book/BookPages";
import { cn } from "@/lib/utils";

/**
 * 책이 덮이는 연출 — 마지막 펼침에 닿으면 **오른쪽 장이 왼쪽으로 접히고 한 권으로 남는다.**
 *
 * ## 왜 필요한가 [편집장 2026-08-15 "책이 아예 닫혀야지, 지금은 양쪽으로 펼쳐져 있잖아"]
 * 뒤표지 한 장을 아무리 잘 그려도 **화면은 펼쳐진 채로 끝났다.** 다 읽고 덮는 자리인데
 * 마지막 프레임이 "빈 종이 + 뒤표지"라 책이 열려 있었다. 이 컴포넌트가 그 마지막 한 동작
 * ─ 덮기 ─ 을 맡는다. 덮인 뒤에는 다시 열리지 않는다(편집장 결정: "닫힌 채로 끝").
 *
 * ## 왜 라이브러리가 아니라 오버레이인가
 * react-pageflip에도 `showCover`가 있지만, 그건 **첫 장과 끝 장을 hard 낱장으로 바꾸는**
 * 전역 스위치다. 이 뷰어는 `showCover={false}`를 전제로 리프 짝·인덱스 계산
 * (`flipIndexToStoryPage`·`resolveJumpTarget`·`PageStrip`)이 전부 짜여 있어, 그걸 켜면
 * 읽기 좌표계가 통째로 흔들린다 — 결제가 사는 화면에서 감수할 위험이 아니다.
 * 그래서 **라이브러리는 그대로 두고**, 마지막 펼침에서만 그 위에 같은 그림을 덮어 접는다.
 * 접는 동안 아래 플립북은 호출부가 투명하게 만든다(같은 그림이라 이음매가 안 보인다).
 *
 * ## 왜 앞뒤 두 면이 같은 그림인가
 * 실제로 책을 덮으면 위로 오는 면은 뒤표지다. 접히기 **전** 오른쪽에 보이던 것도 뒤표지다.
 * 그래서 두 면이 같아야 접히는 내내 같은 물건으로 읽힌다 — 마크업을 복제하지 않고
 * `BackCoverFace` 하나를 두 번 쓴다(복제하면 뒤표지를 손볼 때 한쪽만 바뀐다).
 *
 * ## 데스크탑 전용인 이유
 * 세로 폰은 애초에 **한 장씩** 보여준다(`mobileSpread`) — 접을 오른쪽 장이 없다. 폰에서
 * 마지막 장은 이미 한 권이라, 덮기는 "읽기 컨트롤이 물러나고 다시읽기만 남는" 상태 변화로
 * 충분하다(그건 호출부가 한다). 없는 동작을 흉내내려고 폰에서 억지 회전을 넣지 않는다.
 */

/** 접히는 시간. `transition`과 페이즈 타이머가 **같은 값**을 봐야 한다(둘 중 하나만 바꾸면 어긋난다). */
const FOLD_MS = 900;
/** 덮인 책이 가운데로 놓이는 시간. 접힘보다 짧아야 "덮였다 → 놓였다" 두 박자로 읽힌다. */
const SETTLE_MS = 520;

export type BookClosingPhase = "open" | "folding" | "closed";

export function BookClosing({
  active,
  title,
  author,
  coverImageUrl,
  onPhaseChange,
}: {
  /** 마지막 펼침에 도달했나. false로 돌아가면(뒤로 넘김) 연출도 처음으로 되돌아간다. */
  active: boolean;
  title: string;
  author: string;
  coverImageUrl?: string;
  /** 호출부가 아래 플립북을 감추고 컨트롤을 물릴 수 있게 알린다. */
  onPhaseChange?: (phase: BookClosingPhase) => void;
}) {
  const [phase, setPhase] = useState<BookClosingPhase>("open");

  useEffect(() => {
    if (!active) {
      setPhase("open");
      return;
    }
    /* 모션 최소 설정이면 접는 장면을 건너뛰고 결과만 보여준다 — 회전은 전정기관을 건드리는
       종류의 모션이라(전체 화면 크기의 3D 회전) reduced-motion에서 특히 피해야 한다. */
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setPhase("closed");
      return;
    }
    /* 다음 프레임에 folding으로 — 같은 프레임에 상태를 바꾸면 브라우저가 시작값을 안 잡아
       transition이 통째로 스킵된다(초기 마운트에서 흔한 함정). */
    const raf = requestAnimationFrame(() => setPhase("folding"));
    const t = setTimeout(() => setPhase("closed"), FOLD_MS);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [active]);

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [phase, onPhaseChange]);

  if (!active) return null;

  const folded = phase === "folding" || phase === "closed";
  const settled = phase === "closed";

  return (
    /* 넓은 화면 전용(md+). 폰은 위 헤더 주석 참조. `pointer-events-none` — 이 연출은 보는 것이지
       누르는 것이 아니다. 다시읽기는 책 바깥 버튼이 맡는다. */
    <div className="pointer-events-none absolute inset-0 z-30 hidden md:block" aria-hidden>
      {/* 하드커버 보드 — 펼침 폭에서 한 권 폭으로 오므라든다. 원래 보드는 호출부가 감춘다. */}
      <div
        className="absolute rounded-2xl bg-gradient-to-br from-primary/25 to-peach/30
          shadow-[0_20px_40px_hsl(var(--primary)/.15),inset_0_1px_0_hsl(0_0%_100%/.35)]"
        style={{
          top: "-14px",
          bottom: "-20px",
          left: settled ? "calc(25% - 16px)" : "-16px",
          right: settled ? "calc(25% - 16px)" : "-16px",
          transition: `left ${SETTLE_MS}ms cubic-bezier(0.2,0.7,0.3,1), right ${SETTLE_MS}ms cubic-bezier(0.2,0.7,0.3,1)`,
        }}
      />
      <div
        className="absolute rounded-xl border-[1.5px] border-gold/40"
        style={{
          top: "-6px",
          bottom: "-10px",
          left: settled ? "calc(25% - 8px)" : "-8px",
          right: settled ? "calc(25% - 8px)" : "-8px",
          transition: `left ${SETTLE_MS}ms cubic-bezier(0.2,0.7,0.3,1), right ${SETTLE_MS}ms cubic-bezier(0.2,0.7,0.3,1)`,
        }}
      />

      {/* 펼침 묶음 — 접힌 장이 왼쪽 절반에 앉으므로, 그 절반을 가운데로 보내려면 +25%다
          (컨테이너가 두 쪽 폭이라 한 쪽의 절반 = 25%). 보드와 같은 타이밍으로 움직여야
          "책이 통째로 놓인다"로 읽힌다. */}
      <div
        className="absolute inset-0"
        style={{
          transform: settled ? "translateX(25%)" : "translateX(0)",
          transition: `transform ${SETTLE_MS}ms cubic-bezier(0.2,0.7,0.3,1)`,
        }}
      >
        {/* 왼쪽 종이 — 접힌 장이 여기 내려앉는다. 착지 후엔 완전히 가려진다. */}
        <div className="absolute inset-y-0 left-0 w-1/2">
          <div className={cn(PAGE_SHELL, "h-full")} />
        </div>

        {/* 접히는 장 — 왼쪽 모서리를 축으로 돈다. perspective는 **부모**에 있어야 원근이 산다. */}
        <div
          className="absolute inset-y-0 right-0 w-1/2"
          style={{ perspective: "1800px" }}
        >
          <div
            className="relative h-full w-full"
            style={{
              transformOrigin: "left center",
              transformStyle: "preserve-3d",
              transform: folded ? "rotateY(-180deg)" : "rotateY(0deg)",
              transition: `transform ${FOLD_MS}ms cubic-bezier(0.42,0,0.30,1)`,
            }}
          >
            {/* 앞면 — 접히기 전 오른쪽에 보이던 그 뒤표지 */}
            <div
              className="absolute inset-0 h-full w-full"
              style={{ backfaceVisibility: "hidden" }}
            >
              <BackCoverFace title={title} author={author} coverImageUrl={coverImageUrl} />
            </div>
            {/* 뒷면 — 덮였을 때 위로 오는 면. 같은 그림이라야 물건이 안 바뀐다. */}
            <div
              className="absolute inset-0 h-full w-full"
              style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
            >
              <BackCoverFace title={title} author={author} coverImageUrl={coverImageUrl} />
            </div>
          </div>
        </div>

        {/* 덮이는 그늘 — 장이 넘어오는 동안 왼쪽 종이에 그림자가 든다. 접힘이 끝나면 걷힌다.
            (회전하는 면이 아니라 **바닥**에 지는 그늘이라, 회전과 분리된 별도 레이어다.) */}
        <div
          className="absolute inset-y-0 left-0 w-1/2 rounded-lg bg-foreground"
          style={{
            opacity: phase === "folding" ? 0.18 : 0,
            transition: `opacity ${FOLD_MS}ms ease-out`,
          }}
        />
      </div>
    </div>
  );
}
