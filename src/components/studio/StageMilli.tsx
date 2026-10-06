/**
 * [살아 있는 무대] **밀리가 무대에 선다** — 개편의 마지막 조각(ADR-0060).
 *
 * 지금까지 밀리는 말풍선 옆 48px 얼굴 칩이었다. 무대에서는 **전신으로 무대 위에 서서**
 * 아이에게 말을 건다. 그래서 띠(말풍선)에서 아바타와 이름표를 뺐다 — 화자가 그림으로 보인다.
 *
 * 🔴 **눈 깜빡임은 없다** (편집장 2026-09-30). 스프라이트 README 는 「없으면 robotic or
 *    zombie-eyed 로 읽힌다」고 적어 뒀지만, 패치가 `12-talk-shut` 에서 잘려 나온 조각이라
 *    **13포즈 중 하나에서만** 깜빡일 수 있었다 — 그러면 생명감이 아니라 «가끔 눈이 깜빡하는
 *    글리치»로 읽힌다. 되살리려면 전 포즈용 패치를 다시 잘라야 한다. `blink.webp` 는 리포에
 *    남겨 두되 **쓰지 않는다**. 살아 있음은 기울기·호흡 두 층이 맡는다.
 *
 * 규격 둘은 각각 정본이 있다:
 *  · **자리·크기** = `docs/charter/specs/0060-stage-picked.html` 의 `.mi` (편집장이 고른 시안)
 *  · **살아 있게 하는 법** = `public/characters/milli-stage/README.md` (3층 리그·폐기 목록)
 * 값이 갈리면 각각 그 문서가 이긴다. 내가 「더 나아 보이게」 고치지 않는다
 * (이 개편에서 그러다 두 번 반려당했다 — DEV-LESSONS C14).
 */
import { useMemo } from "react";
import { milliPoseFor, milliPoseSrc } from "@/lib/milliStagePose";

/**
 * 스프라이트 공통 캔버스 962×920 — **전 포즈가 같은 상자**라 포즈가 바뀌어도 크기가 안 변한다.
 * 🔴 상자를 이 비율로 안 잡으면 팔 벌린 포즈가 화면 밖으로 나간다
 *    (폰에서 좌측 −27px·−29px 실측 사고 2회 — 스프라이트 README).
 */
const CANVAS_W = 962;
const CANVAS_H = 920;

interface StageMilliProps {
  /** 몇 번째 질문인가(1부터) — 포즈 순번의 시작점. */
  turn: number;
  /** 그 턴의 몇 번째 말풍선인가(0부터) — 「말이 넘어갈 때 밀리도 넘어간다」. */
  bubbleIndex: number;
  /**
   * 그 턴의 **말풍선 총수**.
   * 🔴 없으면 «마지막 = 질문» 자리가 어긋난다 — 턴마다 말풍선 수가 다르기 때문이다
   *    (Q2 는 에피소드에 따라 3 또는 4). 사유는 `milliPoseFor` 주석.
   */
  bubbleCount: number;
  /**
   * 선택 카드가 **실제로 떠 있는가**(허가가 났는가가 아니다 — `stageCardsVisible`).
   * 🔴 **카드가 뜨면 밀리가 «비킨다»** — 폰에서 `opacity-0`, 자리는 그대로
   *    (2026-10-06 편집장 처방 · ADR-0060 개정 절). 종전엔 `translateY(-150px) scale(.62)` 로
   *    **위로 올라갔는데 그 위가 말풍선 띠**였다 — 밀리가 글 뒤에 실루엣으로 섰다.
   *    왜 그 대안이 뽑혔다가 뒤집혔는지는 ADR-0060 개정 절에 있다(여기 베껴 적지 않는다).
   *    ⚠️ 데스크톱은 카드가 오른쪽(555px)이라 겹치지 않는다 — **아무 일도 일어나지 않는다.**
   *    상세 경위는 아래 `className` 의 `cardsUp` 분기 주석.
   */
  cardsUp: boolean;
  className?: string;
}

export const StageMilli = ({ turn, bubbleIndex, bubbleCount, cardsUp, className = "" }: StageMilliProps) => {
  const pose = useMemo(
    () => milliPoseFor(turn, bubbleIndex, bubbleCount),
    [turn, bubbleIndex, bubbleCount],
  );

  return (
    <div
      data-stage-milli={pose}
      aria-hidden
      /* 자리·크기 = ADR-0060 확정 표. 폰 높이 340 · 왼쪽 −63 · 바닥에서 80 /
         데스크톱 476 · −34 · 15. 너비는 캔버스 비율로 **계산**한다(베껴 적지 않는다).
         🔴 z-5 — 배경 영상 위, 「톡!」(z-8)·말풍선 띠(z-10)·보드(z-20) **아래**다.
            띠보다 위에 서면 밀리가 자기 말풍선을 가린다. */
      className={[
        "milli-stage pointer-events-none z-[5]",
        /* 🔴 폰 왼쪽 −54px — **−63 에서 옮겼다**(편집장 확정 2026-10-01).
           옛 값은 13장 시절 잉크 경계(0.2131) 기준이었는데, 몸짓 12장이 팔을 벌리며
           0.1507 로 넓어져 세 포즈(21-shrug 9px · 16-run 6px · 15-spin 4px)의 손끝이
           화면 밖으로 잘렸다(브라우저 실측). 계산 = 0.1507 × 356px ≈ 54 —
           **가장 넓은 포즈의 잉크가 화면 안쪽에서 시작하는 최소값**이다.
           ⚠️ 포즈를 더하면 `MILLI_INK_LEFT` 를 다시 재고 이 값도 같이 본다. */
        "bottom-[80px] left-[-54px] h-[340px]",
        "md:bottom-[15px] md:left-[-34px] md:h-[476px]",
        /* 물러남은 **폰에서만** — 데스크톱은 카드가 오른쪽이라 겹치지 않는다. */
        /* 🔴 **카드가 뜨면 비킨다 — 위로 올라가지 않는다** (편집장 처방 2026-10-06).

           종전: `translateY(-150px) scale(.62)`. 아래에서 올라오는 카드를 피하려고 밀리가
           **위로** 150px 올라갔는데, 그 위가 **말풍선 띠**(z-10)다 — 밀리(z-5)가 띠 뒤로
           들어가 글 뒤에 실루엣으로 선다. 폰에서 「질문이 잘 안 보인다」가 생기는 자리가
           거기다(편집장 모바일 실사고 ⑤).

           처방 원문: 「모바일에서 밀리를 다 바닥에 붙이고 카드 나올 때는 밀리가 사라지고
           카드 없을 때 다시 밀리가 생기도록 하면 버블 스페이스도 더 늘지 않을까」.
           그대로 간다 — 그 세로가 통째로 글 몫이 된다.

           바닥(`bottom-[80px]`)은 **그대로 두고 투명도만** 끈다. 자리를 옮기지 않으니
           돌아올 때 **발이 같은 자리**에서 다시 선다(포즈가 바뀌어도 발이 안 움직인다는
           이 컴포넌트의 전제를 깨지 않는다).

           ⚠️ 데스크톱은 종전대로 **아무 일도 일어나지 않는다** — 카드가 오른쪽(555px)이라
              겹치지 않고, 거기서 밀리를 지우면 무대가 공연히 빈다. */
        cardsUp ? "opacity-0 md:opacity-100" : "opacity-100",
        className,
      ].join(" ")}
      style={{ aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }}
    >
      {/* ② 기울기 → ③ 호흡 → 그림. 층을 안 나누면 transform 한 칸을 서로 덮어 하나만 산다. */}
      <span className="milli-stage-tilt">
        <span className="milli-stage-breath relative block h-full">
          <img
            src={milliPoseSrc(pose)}
            alt=""
            /* `h-full w-auto` = 캔버스 높이에 맞추고 너비는 따라온다. 바닥·왼쪽 고정이라
               포즈가 바뀌어도 **발이 같은 자리**에 남는다. */
            className="absolute bottom-0 left-0 block h-full w-auto drop-shadow-[0_14px_18px_rgba(0,0,0,.38)]"
            draggable={false}
          />
        </span>
      </span>
    </div>
  );
};
