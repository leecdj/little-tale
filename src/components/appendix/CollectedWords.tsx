import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { wordArtRow } from "@/lib/appendix/appendixSizing";
import { pieceColor } from "@/lib/rewardPieces";

export interface CollectedWordsProps {
  /** 이 책의 낱말 다섯 — 자리 개수가 곧 다섯이다. */
  words: readonly WordEntry[];
  /** 이미 맞힌 낱말 id. */
  solvedIds: readonly string[];
  /** 지금 찾고 있는 낱말 id — 그 자리가 숨을 쉰다(개선안 ④). */
  activeId?: string | null;
  /**
   * **납작 모드** — 정사각(≈57px) 대신 고정 32px 줄. 좁은 페이지(304px)에서 세로가 활동
   * 자체를 짓누를 때 쓴다(실측 2026-08-06: 낱말 쓰기 캔버스가 11px로 눌려 판이 안 섰다).
   * `ParentTalkCard`의 compact(h-7)와 같은 종류의 선택이다.
   */
  dense?: boolean;
  /** 넉넉한 페이지인가 — 선반 칸이 한 치수 커진다(`appendixSizing.ts` ② · 편집장 2026-08-15). */
  roomy?: boolean;
  /**
   * **줄이 받은 세로만큼만 쓴다** — 56px은 상한이 된다(2026-08-14 밤).
   *
   * 세로 폰에서 이 줄을 카드 아래 선반으로 내리면서 56px 고정을 줬는데, 창이 작아 페이지가
   * 짧아지면(실측 362×434) 활동 칸 269px에 내용 310px이 들어가 **41px이 뚫렸다.**
   * 세로 예산은 페이지마다 다른데 숫자만 고정이면 언젠가 반드시 넘친다 — 그래서 상한만 정하고
   * 남는 만큼 줄어들게 한다. 소비처는 이 줄을 `shrink` 가능한 칸에 넣어야 한다.
   */
  fluid?: boolean;
  className?: string;
}

/**
 * **모은 낱말 자리** — 숫자 카운터("낱말 1 / 5")를 대신하는 그림 줄(개선안 ③·④).
 *
 * ## 왜 숫자를 그림으로 바꾸나
 * "1 / 5"는 **글자와 숫자를 읽을 수 있는 사람**의 진행 표시다. 이 활동의 주 사용자는 통글자도
 * 아직인 4~8세이고, 그 아이도 **내 것이 몇 개인지는 센다.** 자리 다섯이 보이고 그중 몇 칸이
 * 채워졌는지가 보이면 설명이 필요 없다.
 *
 * ## 왜 세로가 안 밀리나 (폰에서 이게 제일 위험한 부분)
 * 이 줄은 **추가되는 게 아니라 카운터 줄을 대체한다.** 폰(371px)에서 활동이 페이지 밖으로
 * 밀려 `다음` 버튼이 사라졌던 사고가 두 번 있었으므로(2026-08-04), 새 층을 쌓지 않는 것이
 * 이 컴포넌트의 설계 제약이다. 칸 크기도 좁은 페이지에서 한 치수 접는다.
 *
 * ## ④ 찾는 낱말의 자리가 표시된다
 * 아직 안 채워진 **지금 목표 자리**만 제 조각색이 옅게 찬다(테두리 아님 — 부록 재마감
 * 2026-08-06, 채움 강도 언어). 움직이지 않는다 — 맥동은 2026-08-06에 부록 전체에서
 * 걷어냈다(결정 1-B).
 */
export function CollectedWords({ words, solvedIds, activeId, dense = false, roomy = false, fluid = false, className }: CollectedWordsProps) {
  const solved = new Set(solvedIds);
  const five = words.slice(0, 5);
  if (five.length === 0) return null;

  return (
    <ol
      data-testid="collected-words"
      aria-label={`모은 낱말 ${five.filter((w) => solved.has(w.id)).length} / ${five.length}`}
      /*
        🔴 **폭 전체를 쓰는 격자 → 가운데 모인 한 덩어리**(편집장 판정 2026-08-14 "안 이뻐").
           종전 `grid-cols-5`는 줄을 페이지 폭 전체로 늘려 칸 하나가 67px이 되고 그 안에 32px
           물건이 떠 있었다. 그러면 이 줄은 **아래 보기 카드 3장과 세로선이 영영 안 맞는다**
           (5열 대 3열). 게다가 "내 낱말 다섯"이 한 물건이 아니라 흩어진 점들로 읽혔다.
           다섯을 붙여 가운데 세우면 그 자체가 한 덩어리가 되고, 축은 스피커와 같아진다.
      */
      /*
        🔴 `justify-between` → **균등 5칸 격자**(편집장 지시 2026-08-15 "카드 선택된 거 너무
           좌우 공백이 커서 좀 깔끔하게 정렬해야 하고").

        `justify-between`은 다섯을 줄의 양 끝에 못 박아 남는 폭을 **칸 사이로** 몰아넣었다 —
        데스크탑 526px에 56px 물건 다섯이면 틈이 하나당 **61px**이라, 한 덩어리가 아니라
        흩뿌려진 다섯으로 보였다. 균등 격자는 같은 폭을 다섯 칸으로 **나눠** 쓰므로 틈이 고르고
        줄의 좌우 끝은 여전히 판과 같은 세로선에 선다(정렬 목적은 그대로 지킨다).
        ⚠️ 좌우 안여백은 이제 이 줄이 안 정한다 — `ActivityBoard`가 세 층에 같은 `px-1`을 준다.
           층마다 제 여백을 정하던 것이 두 띠가 어긋나던 원인이었다.
      */
      /*
        🔴 **데스크탑도 폰과 같은 사각 5칸이다**(편집장 결정 Q2-A · 2026-08-15).

        2026-08-14 밤의 "데스크탑은 안 바꿔도 돼"를 **명시적으로 뒤집는 결정**이다. 그때 되돌린
        격자가 데스크탑에 만든 그림은 이랬다(브라우저 실측 2026-08-15): 526px 폭에 **지금 찾는
        한 칸만 72px 색 상자**이고 나머지 넷은 아래 8px 점이라, 화면에는 "빈 분홍 상자 하나 +
        먼지 넷"으로 보였다. 이 줄이 활동의 유일한 진행 표시인데 **다섯 자리가 있다는 것 자체를
        말하지 못했다.** 폰이 이미 푼 답(같은 사각형 다섯 · 채움 강도로만 상태)을 그대로 쓴다 —
        한 제품에 진행 표시 문법이 둘일 이유가 없다.
      */
      className={cn(
        "grid grid-cols-5 items-center justify-items-center",
        fluid ? "h-full min-h-0" : "shrink-0",
        dense ? "gap-1.5" : "gap-2",
        className,
      )}
    >
      {five.map((w, i) => {
        const isSolved = solved.has(w.id);
        const isTarget = !isSolved && w.id === activeId;
        return (
          <li
            key={w.id}
            data-testid="collected-slot"
            data-filled={String(isSolved)}
            data-target={String(isTarget)}
            className={cn(
              /* 🔴 색 테두리 → **채움 강도**(부록 재마감 2026-08-06 — 시연 언어. 테두리는
                 중립 헤어라인 하나뿐이다). 지금 찾는 자리 = 제 조각색이 옅게 참 ·
                 모은 자리 = 그림이 가득 참. */
              /* 그림 담는 칸은 헤어라인 0.12 — 연한 그림 배경이 종이에 녹는 것 방지(`ListenAndFind` 카드 주석). */
              /* 🔴 반경을 낮췄다(2026-08-14 저녁 — 편집장 "선택된 카드가 왜 원형으로 조그맣게").
                 `rounded-xl`(12px)은 32px 물건에서 반경이 변의 38%라 **사각형이 아니라 동글이**로
                 읽힌다. 8px면 같은 크기에서 카드로 읽힌다 — 아래 보기 카드와 같은 언어다. */
              "relative overflow-hidden transition-all duration-300 ease-out",
              /* 반경도 한 값이다 — 칸이 56px로 통일됐으니 데스크탑만 12px일 이유가 없다.
                 8px면 이 크기에서 카드로 읽히고, 아래 보기 카드(`rounded-xl`)보다 덜 둥글어
                 "놀이판이 아니라 선반"이라는 서열도 함께 선다. */
              "rounded-lg",
              /*
                🔴 **납작 모드도 정사각이다**(편집장 보고 2026-08-14 · 실측). 종전 `h-8`은 높이만
                   정하고 폭은 격자 칸(67px)을 다 먹어 **2.09:1 가로 상자**가 됐는데, 낱말 그림은
                   512×512 정사각이고 `object-cover`라 **위아래 52%가 잘려 나갔다**(폰 실측 67×32).
                   아이가 방금 모은 자기 그림에서 머리가 잘려 있었다.
                   폭도 32px로 묶고 칸 가운데 세운다 — **줄 높이는 32px 그대로**라 `dense`가 지키려던
                   세로 예산(폰에서 보기 카드를 페이지 밖으로 밀던 그 32px)은 한 픽셀도 안 늘어난다.
              */
              /* 치수는 **체계에서 고른다**(`appendixSizing.ts` ② 줄) — 여기서 숫자를 정하면
                 슬롯 4 낱말 카드와 또 어긋난다(56 대 61이 그렇게 생겼다).
                 🔴 `fluid`면 **줄어들 수 있다**(2026-08-14 밤 · 넘침 사고): 56px을 상한으로만 쓰고
                    실제 높이는 줄이 받은 만큼이다. 고정 56은 짧은 페이지(작은 창)에서 41px을
                    뚫었다 — 세로는 페이지마다 다른데 숫자만 고정이면 언젠가 반드시 넘친다. */
              /* 🔴 데스크탑도 **체계의 "줄" 치수**를 쓴다(2026-08-15). 종전 `aspect-square`는
                 격자 칸 폭(≈100px)이 크기를 정하게 둔 것이라, 같은 물건(아이의 낱말 그림 한 장)이
                 데스크탑에서만 슬롯 4 낱말 카드(56px)의 두 배가 됐다 — `appendixSizing.ts`가
                 막으려던 바로 그 어긋남이다. */
              /* `fluid` 상한도 치수 체계를 따라간다 — 넉넉한 페이지 80px · 그 외 56px.
                 상한만 정하고 실제 높이는 줄이 받은 만큼이라, 짧은 페이지에서는 알아서 줄어든다. */
              fluid ? cn("h-full w-auto min-h-[1.75rem] aspect-square", roomy ? "max-h-20" : "max-h-14")
                : wordArtRow({ narrow: dense, roomy }),
              /*
                🔴 **다섯이 한 언어로 선다**(편집장 판정 2026-08-14 저녁 "안 이뻐" · 아침 발견 3-3의 조정).

                아침 판정은 "빈 홈은 상자가 아니라 점"이었다. 그 근거는 옳았지만 **전제가 48px
                상자**였다 — 카드와 같은 언어에 그 크기면 손가락에게는 눌러도 되는 물건이었다.
                지금은 상자가 32px(폰)이고 그림 칸도 같은 32px이라, 점을 섞으면 한 줄에 시각
                언어가 **셋**이 된다(그림 사각형 · 색 사각형 · 8px 점). 다섯이 한 물건으로
                안 읽히고 잔해처럼 보인다 — 그게 "안 이뻐"의 실체다.

                그래서 빈 자리도 **같은 사각형**으로 두되, 눌리는 물건으로 안 보이게 채움만
                아주 옅게 남긴다(테두리 없음 · 그림자 없음 · `muted/40`). 크기가 절반이라
                아침의 "눌러도 되는 물건" 문제는 다시 생기지 않는다.
                ⚠️ 상자 크기는 상태와 무관하게 고정 — 채워질 때 줄 높이가 바뀌면 그게 곧 페이지 넘침이다.
              */
              (isSolved || isTarget) && "border border-black/[0.12]",
              /* 🔴 **숨쉬기(맥동)를 뺐다**(결정 1-B · 2026-08-06 — 부록에서 저 혼자 움직이는 것
                 전부 제거). 지금 찾는 자리는 **정지한 옅은 색 채움**으로만 말한다(아래 style). */
            )}
            style={{
              backgroundColor: isTarget
                ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
                : isSolved
                  ? "hsl(var(--card))"
                  /* 🔴 빈 자리 채움 `.4` → **`.85`**(2026-08-15 · 브라우저 실측).
                     `--muted`는 명도 94%라 40%로 흰 종이(`--paper` 98%) 위에 얹으면 남는 차이가
                     1.6%p뿐이다 — 데스크탑 촬영에서 빈 칸 넷이 **눈에 안 보였다**. 다섯 자리가
                     있다는 것을 말하는 게 이 줄의 유일한 일인데 넷이 사라지면 일을 못 한 것이다.
                     .85면 종이와 뚜렷이 갈리면서도 그림이 든 칸(흰 카드 + 헤어라인)보다 어두워
                     "아직 빈 곳"이라는 서열이 그대로 선다. */
                  : "hsl(var(--muted) / .85)",
            }}
          >
            {isSolved && (
              <img
                src={wordArtSrc(w.id)}
                alt=""
                aria-hidden
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
                className="h-full w-full animate-pop object-cover motion-reduce:animate-none"
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
