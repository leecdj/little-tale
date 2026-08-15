import { cn } from "@/lib/utils";
import { wordArtSrc } from "@/lib/appendix/wordArt";

export interface WordCardProps {
  wordId: string;
  word: string;
  /**
   * 낱말 **글자**를 카드에 쓰는가.
   *
   * 슬롯 2는 뜻을 듣고 **그림으로만** 고른다(편집장 결정 2-A · 2026-08-06) — 글자가 있으면
   * 글 읽는 아이는 듣지 않고 통과한다. 글자가 없을 때 그림은 **유일한 단서**가 되므로
   * 접근성 이름을 그림이 대신 진다(아래 `alt`).
   */
  showLabel?: boolean;
  /**
   * 그림을 접는가 — 라벨만 남는다.
   *
   * 좁은 폰(304px 리프)의 슬롯 4에서 고른 뒤에만 쓴다: 질문 패널이 들어올 세로가 없고
   * (실측 넘침 14px 2026-08-07), 고른 카드가 무엇인지는 링과 라벨이 이미 말한다.
   * ⚠️ `showLabel=false`와 같이 쓰면 카드에 아무 단서도 안 남는다 — 소비처가 그 조합을 만들지 않는다.
   */
  hideArt?: boolean;
  /**
   * 누를 수 있는 물건인가 — 참이면 3px 두께가 깔리고 누를 때 그만큼 내려앉는다.
   *
   * 슬롯 1·2는 **단서를 들은 뒤에야** 참이 된다(`cued`). 아직 안 들었으면 카드는 두께 없는
   * 그림이고, 스피커를 누르는 순간 두께가 돋아 "이제 고르는 차례"를 글자 없이 말한다.
   * ⚠️ 투명도로 잠들게 하지 않는다 — 라벨을 흐리면 종이 위 대비가 AA(4.5:1) 밑으로 내려간다
   *    (실계산 70% → 4.88:1 · 65% → 4.37:1). 두께·에지는 대비 비용 0이다.
   */
  pressable?: boolean;
  /** 고른/맞힌 카드 — 가는 링 + 그림자로 도드라진다. */
  selected?: boolean;
  /** 3단계 지원의 정답 유도 — 가는 링만(테두리는 굵기가 곧 레이아웃이다). */
  nudged?: boolean;
  /** 틀린 탭 — 고개 젓기. 부정음·문구·차감 없음(스테이크 ≠ 벌). */
  shaking?: boolean;
  /** 다 푼 판 — 한 단계 물러난다. */
  dimmed?: boolean;
  disabled?: boolean;
  onPress?: () => void;
  /** 그림이 깨졌다 — 소비처가 라벨을 대신 세울 수 있게 알린다. */
  onArtError?: () => void;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy: boolean;
  /** 좁은 페이지(304px 이하 리프) — 세로가 없어 그림이 칸에 맞춰 잘린다. */
  narrow: boolean;
  /** 칸 높이를 꽉 채우나 — 세로가 없는 가로 폰에서만 참(`items-stretch`와 짝). */
  fill?: boolean;
  className?: string;
  /** 회귀 테스트가 세는 이름 — 슬롯 1·2 `choice-card` · 슬롯 4 `pick-word`. */
  testId: string;
}

/**
 * **낱말 카드 한 장** — 부록에서 아이가 누르는 낱말이 서는 유일한 방법.
 *
 * ## 왜 부품이 됐나 (편집장 지시 2026-08-15 "4번째 장은 카드 자체가 우리 기존모양이랑 다르네")
 * 같은 물건이 세 벌의 마크업으로 서 있었다 — 슬롯 1·2 보기 카드(그림이 카드에 가득) ·
 * 슬롯 4 낱말 카드(안여백 4px에 56px 그림) · 모은 낱말 선반(56px 정사각). `appendixSizing.ts`가
 * **그림 픽셀**은 묶었지만 **카드라는 물건**은 안 묶어서, 크기만 같고 생김새가 달랐다.
 *
 * 편집장 결정 2-A(2026-08-15): 슬롯 4의 다섯도 **고르는 카드**다 — 그 장에서 아이가 하는 일이
 * "하나를 고르는 것"이라 행동과 모양이 일치해야 한다. 그래서 이 부품 하나가 둘을 다 그린다.
 *
 * ## 무엇이 이 부품 밖에 있나
 * **몇 장이 한 줄에 서는가**는 여기서 안 정한다 — 칸 폭은 부모(`<li>`)가 쥐고, 그림은 칸 폭이
 * 곧 크기다. 슬롯 1·2는 3열, 슬롯 4는 5열이고 그건 활동의 결정이지 카드의 성질이 아니다.
 * 그래서 `appendixSizing.ts`에 이 자리의 px 상수가 **없다**(그 파일 ③이 말하는 그 이유).
 */
export function WordCard({
  wordId, word, showLabel = true, hideArt = false, pressable = true, selected = false,
  nudged = false, shaking = false, dimmed = false, disabled = false, onPress, onArtError,
  roomy, narrow, fill = false, className, testId,
}: WordCardProps) {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onPress}
      disabled={disabled}
      aria-pressed={selected || undefined}
      className={cn(
        /* 중립 헤어라인 + 채움. 그림은 카드에 **가득 붙는다** — 안쪽 여백·이중 모서리 없는 면
           (부록 재마감 2026-08-06 · 시연 보기 카드와 같은 언어). */
        "flex w-full min-h-[44px] flex-col items-center justify-center overflow-hidden rounded-xl",
        "border bg-card text-center font-bold",
        roomy ? "text-base" : "text-sm",
        fill && "h-full",
        /* 🔴 그림을 담는 카드만 헤어라인 한 단계 진하게(0.06 → 0.12 · 편집장 보고 2026-08-07
           "배경이랑 겹쳐지는 경우도 있네"). 그림 배경이 연한 낱말(풀숲 등)은 종이 크림색에
           녹아 6%로는 에지가 사라진다. 깨어나면 에지도 두께와 한 몸으로 진해진다. */
        pressable ? "border-black/[0.12]" : "border-black/[0.06]",
        /*
          🔴 **누를 수 있다는 신호 = 두께**(편집장 지시 2026-08-14). 없앴던 것은 *혼자 움직이는
             것*(맥동·등장 pop)이었고 그 판정은 그대로 옳다 — 가만있는 화면에서 저 혼자 뛰는
             물건은 고장으로 읽힌다. 그래서 움직임이 아니라 **형태**로 말한다.
          ⚠️ 내려앉는 것은 `translate-y`다. `scale`은 조상 스크롤 범위에 더해져 부록에서
             스크롤바를 깜빡이게 했던 그 결함이다.
          ⚠️ 임의 hex가 아니라 토큰(`--border`)을 쓴다 — DESIGN.md 그림자 규율.
        */
        pressable
          ? "shadow-[0_3px_0_0_hsl(var(--border))] active:translate-y-[3px] active:shadow-none"
          : "shadow-none",
        "transition-[box-shadow,opacity,transform] duration-200 ease-out",
        dimmed && "opacity-70",
        shaking && "animate-wiggle",
        nudged && "ring-2 ring-primary/45",
        /* ⚠️ `-translate-y`는 안 쓴다 — 변형은 조상의 스크롤 범위에 더해져 늘어나지 않는
           종이에서 넘침이 된다(실측 2026-08-05 · 134px 사고). `ring`은 레이아웃 밖이라 안전하다. */
        selected && "ring-2 ring-primary shadow-md",
        className,
      )}
    >
      {/* 글자를 못 읽는 4세의 단서. 없으면 조용히 빠진다 — 라벨은 남는다. */}
      {!hideArt && (
      <img
        src={wordArtSrc(wordId)}
        alt={showLabel ? "" : word}
        aria-hidden={showLabel ? true : undefined}
        loading="lazy"
        onError={(e) => { e.currentTarget.style.display = "none"; onArtError?.(); }}
        /* 정사각 에셋이라 `object-cover`로도 안 잘린다 — 칸 폭을 그대로 그림이 먹는다.
           세로가 없는 가로 폰에서만 칸에 맞춰 잘린다(`fill`과 짝). */
        className={cn("w-full object-cover", fill ? "min-h-0 flex-1" : "aspect-square")}
      />
      )}
      {showLabel && (
        /* 🔴 말줄임 없음(QA 2026-08-07 "바스락바…") — 학습 대상 낱말은 잘리면 안 된다.
           `break-keep`은 전역값이라 긴 낱말이 한 줄로 삐져나온다 — 낱말 카드에서만 음절 단위로
           감싼다(슬롯 4가 다섯 열이라 칸이 좁다). */
        <span className={cn("w-full shrink-0 break-normal px-1 leading-snug",
          roomy ? "py-1.5" : narrow ? "py-0.5" : "py-1")}>
          {word}
        </span>
      )}
    </button>
  );
}
