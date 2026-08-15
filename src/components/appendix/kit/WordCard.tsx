import { useState } from "react";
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
  /** 그림 에셋이 없는 낱말 — 그 자리에 글자를 세운다(아래 주석). */
  const [broken, setBroken] = useState(false);

  /**
   * 라벨의 **상한**과 여백 — 자리가 넉넉하면 이 크기 그대로 선다(아래 `fontSize` 주석).
   * 🔴 좁은 폰은 한 치수 더 내린다(편집장 지시 2026-08-15 · 컷 20 "좁은 폰이니까 텍스트 여기서만
   *    더 작아도 돼"). 상한만 내리는 것이라 넓은 자리에서는 영향이 없다.
   */
  const labelMax = roomy ? "1rem" : narrow ? "0.75rem" : "0.875rem";
  /**
   * 라벨의 좌우 안여백 — **공식이 빼는 값과 클래스가 한 쌍**이다(아래 `fontSize`).
   * 어긋나면 계산이 그만큼 낙관적이 되어 딱 그만큼 삐져나간다(검수 2026-08-16).
   * 🔴 좁은 페이지는 4px → **2px**. 하한(9px)에 눌린 낱말은 폰트를 더 줄일 수 없어 **여유가
   *    좌우 여백에서만 나온다** — 실측 결과 `알록달록`(4자)이 여유 1.4px로 칼끝에 걸려 줄바꿈됐다.
   *    2px씩 되찾으면 여유가 5.4px(13%)로 늘어 같은 글자수 낱말이 낱말마다 갈리지 않는다.
   */
  const labelPadX = narrow ? 4 : 8;
  const labelPad = cn(narrow ? "px-0.5" : "px-1", roomy ? "py-1.5" : narrow ? "py-0.5" : "py-1");

  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onPress}
      disabled={disabled}
      aria-pressed={selected || undefined}
      /* 라벨이 **칸 폭**을 기준으로 제 크기를 정할 수 있게 한다(아래 라벨 주석의 `cqw`). */
      style={{ containerType: "inline-size" }}
      className={cn(
        /* 중립 헤어라인 + 채움. 그림은 카드에 **가득 붙는다** — 안쪽 여백·이중 모서리 없는 면
           (부록 재마감 2026-08-06 · 시연 보기 카드와 같은 언어). */
        "flex w-full min-h-[44px] flex-col items-center justify-center overflow-hidden rounded-xl",
        "border bg-card text-center font-bold",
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
      {/*
        🔴 **그림이 없는 낱말은 빈 상자가 아니라 글자 카드가 된다**(편집장 보고 2026-08-15
           "4번째 장 … 카드 자체가" · 실측으로 확정).

        슬롯 4는 다섯을 격자로 세우는데, 그림 에셋이 없는 낱말(`고마워`·`하나씩` 같은 공통 낱말)에서
        `<img>`만 사라지고 **칸 높이는 이웃에 맞춰 늘어난 채** 남았다 — 화면에는 텅 빈 흰 상자
        넷이 섰다. 격자가 칸 높이를 맞추는 것(stretch)은 옳고, 틀린 것은 **그 자리에 아무것도
        안 세운 것**이다. 낱말 글자를 크게 세우면 칸도 차고 정보도 는다.
        ⚠️ 자리를 비우거나 칸만 줄이면 다섯 줄의 높이가 제각각이 되어 더 어수선하다.
      */}
      {hideArt || broken ? (
        broken && (
          <span aria-hidden className={cn(
            "flex w-full items-center justify-center bg-muted/40 font-extrabold leading-none aspect-square",
            roomy ? "text-2xl" : "text-lg",
          )}>
            {word.slice(0, 2)}
          </span>
        )
      ) : (
      <img
        src={wordArtSrc(wordId)}
        alt={showLabel ? "" : word}
        aria-hidden={showLabel ? true : undefined}
        /* 🔴 **`loading="lazy"`를 뺐다**(편집장 컷 지적 후속 · 2026-08-15 · BACKLOG 결정 ⒜).
           책 페이지는 화면 밖에 변형으로 놓여 있어 lazy 이미지가 **넘겨서 도착할 때까지 안 뜬다** —
           CDP 실측에서 `complete:false · naturalWidth:0`인 채로 빈 카드가 섰고, 안 불러왔으니
           `onError`도 안 나서 대체 표시조차 안 걸렸다. 아이가 장을 펼친 순간 빈 카드를 본다.
           비용 실측: 낱말 그림 장당 평균 **10.2KB**, 한 책이 쓰는 것은 **5장 ≈ 51KB**
           (네 슬롯이 같은 다섯 장을 돌려 쓴다). 지연시켜 아낄 값이 아니다. */
        onError={() => { setBroken(true); onArtError?.(); }}
        /* 정사각 에셋이라 `object-cover`로도 안 잘린다 — 칸 폭을 그대로 그림이 먹는다.
           세로가 없는 가로 폰에서만 칸에 맞춰 잘린다(`fill`과 짝). */
        className={cn("w-full object-cover", fill ? "min-h-0 flex-1" : "aspect-square")}
      />
      )}
      {showLabel && (
        /*
          🔴 **라벨은 칸 폭에 맞춰 스스로 줄어든다**(편집장 지시 2026-08-15 · 컷 12·16·20
             "4개 자리 단어가 다음 줄로 안 넘어가도록 … 대신 잘리지 않게 **구조적으로**").

          종전엔 줄바꿈으로 넘겼다(`break-normal`). 그러면 네 글자 낱말이 두 줄이 되어 카드가
          자라고, 다섯이 한 줄인 슬롯 4에서는 그 한 줄이 판 전체를 밀었다. 반대로 `nowrap`만
          주면 이번엔 삐져나가 잘린다 — QA가 "바스락바…"로 두 번 잡은 결함이다.

          그래서 **글자 수를 알려 주고 폭을 나눠 갖게 한다**: 컨테이너 질의 단위(`cqw`)로
          `칸 폭 ÷ 글자 수`를 계산해 그 값과 기본 크기 중 **작은 쪽**을 쓴다. 결과:
            · 자리가 넉넉하면 기본 크기 그대로(슬롯 1·2의 3열은 늘 여기)
            · 좁아지면 딱 들어갈 만큼만 작아진다(슬롯 4의 5열 · 좁은 폰)
            · 낱말이 두 자든 여섯 자든 **한 줄이고 안 잘린다** — 길이를 손으로 안 센다.
          ⚠️ `1.08`의 근거 — 사전 263개 낱말의 실제 글리프 폭을 캔버스로 전수 측정한 결과
             **글자당 최대 0.96em**(`몽글몽글`·`흔들흔들` 등)이다. 1.08은 거기에 12% 여유를 얹은 값이라
             폰트가 하한 위에 있는 동안에는 절대 안 넘친다. 넘칠 수 있는 구간은 **하한에 눌린 뒤**뿐이고,
             그때 여유는 좌우 안여백에서만 나온다(위 `labelPadX`).
          ⚠️ 하한 9px — 그 밑으로는 4~8세가 못 읽는다.

          🔴 **하한에 걸리면 줄을 바꾼다 — 자르지 않는다**(검수 FAIL 2026-08-16).
             종전엔 `whitespace-nowrap`이라 하한에 걸린 낱말이 **말없이 잘렸다**: 좁은 폰 5열에서
             `바스락바스락`(6자)이 9px에 눌린 채 11px 삐져나가 깎였다. 이 부품이 "잘리지 않게
             구조적으로"를 표방하면서 정확히 그 결함을 다른 길이 구간에서 되살린 것이다.
             (사전에 5글자+ 낱말이 10개 있고, 48조합 중 6개(13%)에서 실제로 뽑힌다 — 우연 아님.)

             이제 순서가 이렇다: ① 자리가 넉넉하면 기본 크기 한 줄 ② 좁아지면 딱 들어갈 만큼 축소
             ③ 하한까지 내려가도 모자라면 **줄을 바꾼다**. 자르는 경로가 없다.
          ⚠️ 열 수를 줄이는 길(3열 두 줄)도 재 봤는데 좁은 폰에서 세로를 27px 더 먹었다 —
             잘림을 넘침으로 바꾼 셈이라 접었다. 줄바꿈은 그 낱말 한 장만 조금 높인다.
        */
        <span
          className={cn("w-full shrink-0 break-normal leading-snug", labelPad)}
          style={{
            /* ⚠️ `100cqw`는 **카드 폭**이고 글자가 놓이는 자리는 그보다 `px-1` 좌우(8px) 좁다.
               그 8px을 안 빼면 계산이 늘 낙관적이라 딱 그만큼 삐져나간다(검수 2026-08-16 실측). */
            fontSize: `clamp(9px, calc((100cqw - ${labelPadX}px) / ${Math.max([...word].length, 1)} / 1.08), ${labelMax})`,
          }}
        >
          {word}
        </span>
      )}
    </button>
  );
}
