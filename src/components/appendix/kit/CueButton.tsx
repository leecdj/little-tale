import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * 후광이 버튼 상자 **밖으로** 나가는 거리(px).
 *
 * 왜 상수로 들고 있나 — 부록 활동은 전부 `overflow-y-auto` 안에 산다(`appendixPages.tsx`의
 * `SlotActivity`). 상자 밖에 그리는 것(ring·컬러 그림자·회전 여유)은 위 여유가 없으면
 * **그대로 깎인다.** 같은 사고가 세 번 났다: `fc484835`(슬롯 4 링) · `8a1981d2`(링 잘림) ·
 * `#1218`(후광 윗변 — 편집장 보고 2026-08-15 "음성 버튼도 위에 짤리고 있고").
 *
 * 그래서 여유를 **버튼이 스스로 들고 다닌다.** 소비처가 기억해야 하는 값을 소비처에 두면
 * 새 활동이 생길 때마다 같은 사고가 한 번 더 난다 — 세 번이면 우연이 아니다.
 *
 * 값의 근거: `wide` = ring 8px + 컬러 그림자(spread 6 + blur 22) = 28px.
 *
 * 🔴 **축은 `narrow`가 아니라 `roomy`다**(2026-08-15 · 대조 시트 실측). 처음엔 좁은 페이지
 *    (264·304px)에서만 후광을 줄였는데, 시트를 돌려 보니 **세로 폰(371px)이 전 슬롯에서
 *    넘치고** 있었다 — 거기도 28px을 낼 여유가 없다. 컬러 그림자는 넉넉한 페이지에서만 쓰고
 *    좁은 쪽은 **링만**으로 간다(ring 4px + 여유 2px = 6px). 신호는 남고 비용은 22px 준다.
 *    한 곳을 고쳐 네 슬롯 × 세 치수가 같이 좋아지는 것이 부품을 만든 이유다.
 */
export const CUE_GLOW_BLEED_PX = {
  wide: 28,
  /* 좁은 쪽은 컬러 그림자가 없으므로 **링 두께가 곧 전부**다 — 4px이 추정이 아니라 정확값이다.
     여유를 얹을 자리가 아니다: 좁은 폰(304px)에서는 2px이 넘침을 가른다(실측 2026-08-15). */
  tight: 4,
} as const;

export interface CueButtonProps {
  onPress: () => void;
  /** 스크린리더가 읽을 말 — "낱말 다시 듣기" 등. 화면에는 안 나온다. */
  label: string;
  /**
   * `hero` = 이 활동에서 **반드시 먼저 눌러야 하는 것**(슬롯 1·2·3의 단서 스피커).
   * 판 맨 위에 서므로 후광 여유를 스스로 위에 깐다.
   * `inline` = 판 **안**에서 곁들여 나는 소리(보상 패널의 다시 듣기 등). 컨테이너 위 가장자리에
   * 닿지 않으므로 여유가 필요 없고, 주인공보다 한 치수 아래다.
   */
  variant?: "hero" | "inline";
  /**
   * 이 활동에서 **소리가 첫째 단서인가**.
   *
   * `primary`(기본) = 슬롯 1·2. 듣고 고르는 놀이라 스피커가 판의 주인공이고 가장 크다.
   * `secondary` = 슬롯 3. 거기 첫째 단서는 **그림**이고 소리는 둘째다(그 파일이 처음부터
   *   "형제 주인공 스피커의 한 치수 아래"로 적어 둔 서열 — 부품으로 옮기면서 그대로 지킨다).
   *   세로 예산이 빠듯한 폰에서 이 한 치수가 실제로 넘침을 가른다(실측 2026-08-15: 세로 폰
   *   슬롯 3이 primary면 58px 넘침 · secondary면 들어간다).
   */
  emphasis?: "primary" | "secondary";
  /**
   * 아직 안 눌렀는가 — 참이면 후광이 숨을 쉰다(`ww-cue-glow` · DESIGN §6).
   *
   * 2026-08-14에 네 슬롯의 안내 줄이 일괄 폐지됐고(글은 글 못 읽는 4~5세에게 안 닿는다),
   * 대신 세울 것을 안 세워 화면이 아무 말도 안 하게 됐다. 그 자리를 이 빛이 맡는다.
   * ⚠️ 움직이는 것은 **투명도뿐**이다 — `scale`·`translate`는 조상 스크롤 범위에 더해져
   *    늘어나지 않는 책 종이에서 넘침이 된다(이 리포의 반복 사고).
   */
  cued?: boolean;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy: boolean;
  /** 좁은 페이지(304px 이하 리프) — 세로가 진짜 없는 갈래. */
  narrow: boolean;
  /** 정답 화면처럼 한 치수 접히는 자리(슬롯 1·2). */
  collapsed?: boolean;
  className?: string;
  /** 기본 `speak` — 회귀 테스트가 이 이름으로 스피커를 센다(`appendixPages.test.tsx`). */
  testId?: string;
}

/**
 * **눌러야 할 것 하나** — 부록 스피커의 유일한 원본.
 *
 * ## 왜 부품이 됐나 (편집장 지시 2026-08-15 "이걸 우리가 삽질을 계속하니까")
 * 스피커를 세 파일이 각자 그리고 있었다 — `ListenAndFind`(크기 4갈래) · `SyllableStack`(2갈래) ·
 * `LockedSlotDemo`. 그래서 2026-08-15에 붙인 후광이 슬롯 1·2에만 가고 **슬롯 3은 못 받았다**
 * (편집장 보고 "3번째 장은 여긴 음성 클릭해야 한다는 게 안 보이고"). 크기·포인터 격리·후광·
 * 클리어런스를 여기 한 곳에 두면 새 활동은 그것을 **자동으로 상속한다.**
 */
export function CueButton({
  onPress, label, variant = "hero", emphasis = "primary", cued = false, roomy, narrow,
  collapsed = false, className, testId = "speak",
}: CueButtonProps) {
  /* 곁들이는 소리(`inline`)와 둘째 단서(`secondary`)는 같은 치수를 쓴다 — 주인공보다 한 단.
     좁은 페이지는 터치 하한(44px)에 딱 맞춘다(검수 2026-08-07이 40px을 반려했다). */
  const second = roomy ? "h-14 w-14" : narrow ? "h-11 w-11" : "h-12 w-12";
  const box = variant === "inline" || emphasis === "secondary"
    ? second
    /* 세로 폰이 72px인 것은 의도다 — 이 버튼이 활동에서 유일하게 "먼저 눌러야 하는 것"인데
       세로 폰에서 가장 작았다(2026-08-15). 가로 폰은 세로가 진짜 없어 48px 그대로. */
    /* 🔴 좁은 폰 48 → **44px**(편집장 지시 2026-08-15 · 컷 17·18·19 "좁은 폰 320에서는 스피커
       크기 좀 더 작아도 될 것 같아"). 44는 터치 하한이라 **여기가 바닥**이다 — 40px은 검수가
       2026-08-07에 반려했다. 더 줄여야 하면 버튼이 아니라 다른 층에서 세로를 찾는다. */
    : roomy ? "h-16 w-16" : collapsed ? "h-10 w-10" : narrow ? "h-11 w-11" : "h-[4.5rem] w-[4.5rem]";

  const secondIcon = roomy ? "h-7 w-7" : "h-5 w-5";
  const icon = variant === "inline" || emphasis === "secondary"
    ? secondIcon
    /* 아이콘은 버튼 치수를 따라간다 — 72px 원에 24px 아이콘을 두면 가운데가 헐겁다. */
    : roomy ? "h-8 w-8" : collapsed ? "h-5 w-5" : narrow ? "h-6 w-6" : "h-9 w-9";

  const button = (
    <button
      type="button"
      data-testid={testId}
      /**
       * ⚠️ 포인터 전파를 끊는다 — 이 버튼은 판 **위쪽**에 있어 react-pageflip이 모서리 근처
       * 눌림으로 보고 페이지 넘김을 시작한다(브라우저 실측: 탭하면 리프가 사라졌다).
       * 세 파일이 각자 이 두 줄을 적고 있었다 — 빠뜨리면 아이가 소리를 못 듣고 장이 넘어간다.
       */
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={onPress}
      aria-label={label}
      className={cn(
        /* 가득 찬 원 + 컬러 그림자 — DESIGN §5 아이 대상 CTA 관례(부록 재마감 2026-08-06). */
        "relative grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30",
        box,
        "transition-transform duration-200 active:scale-95",
        className,
      )}
    >
      {cued && (
        /*
          ⚠️ 후광을 **별도 span**에 그리는 것이 이 구현의 핵심이다. 2026-08-06에 걷어낸
             `animate-pulse`는 버튼 **본체**를 흐렸다 진하게 만들어 비활성처럼 보였고 그래서
             "고장"으로 읽혔다. 여기서는 본체가 한 픽셀도 안 변하고 바깥 링만 숨을 쉰다 —
             아이콘 대비는 항상 100%다.
          ⚠️ 감속(reduced-motion)에서는 깜빡임만 멎고 후광은 남는다(`index.css` 킬리스트) —
             모션을 끄면 신호까지 사라지는 설계는 금지다.
        */
        <span
          aria-hidden
          data-testid="cue-glow"
          className={cn(
            "ww-cue-glow pointer-events-none absolute inset-0 rounded-full ring-primary/40",
            /* 넉넉한 페이지만 컬러 그림자를 쓴다 — 폰은 링만으로도 신호가 서고, 상자 밖 비용이
               28px → 4px로 준다(위 `CUE_GLOW_BLEED_PX` 주석의 축 정정).
               ⚠️ `inline`은 **판 안**에 서므로 언제나 링만이다 — 컬러 그림자는 상자 밖 28px이라
                  이웃 칸을 덮거나 스크롤 상자에 잘린다(도구 층처럼 여유를 깔 자리가 없다). */
            roomy && variant === "hero" ? "ring-8 shadow-[0_0_22px_6px_hsl(var(--primary)/0.45)]" : "ring-4",
          )}
        />
      )}
      {/* 이모지 🔊 금지 — OS마다 다른 3D 글리프로 렌더된다(DESIGN §9 lucide 단일 세트). */}
      <Volume2 className={icon} strokeWidth={2} aria-hidden />
    </button>
  );

  if (variant === "inline") return button;

  /*
    후광 여유는 **항상** 깐다 — `cued`일 때만 주면 빛이 꺼지는 순간 판 전체가 28px 위로 뛴다.
    자리를 미리 비워 두면 빛이 켜지고 꺼져도 레이아웃이 한 픽셀도 안 움직인다.
  */
  return (
    <div
      className="flex shrink-0 justify-center"
      style={{ paddingTop: roomy ? CUE_GLOW_BLEED_PX.wide : CUE_GLOW_BLEED_PX.tight }}
    >
      {button}
    </div>
  );
}
