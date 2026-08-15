import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ActivityBoardProps {
  /**
   * ① **도구** — 이 활동에서 먼저 눌러야 하는 것(단서 스피커). 없으면 층째 빠진다.
   * `CueButton variant="hero"`가 후광 여유를 스스로 들고 오므로 여기서 여백을 더하지 않는다.
   */
  tool?: ReactNode;
  /** ② **판** — 고르고 쌓는 곳. 남는 세로는 이 칸이 갖는다(그래서 선반이 바닥에 선다). */
  board: ReactNode;
  /** ③ **선반** — 쌓인 것. 세로가 모자랄 때 가장 먼저 양보한다(놀이판은 못 줄인다). */
  shelf?: ReactNode;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy: boolean;
  /** 좁은 페이지(304px 이하 리프). */
  narrow: boolean;
  className?: string;
}

/**
 * **부록 활동 한 판** — 도구 → 판 → 선반. 이 순서는 소비처가 못 바꾼다.
 *
 * ## 왜 부품이 됐나 (편집장 지시 2026-08-15 "음성버튼 아래 카드가 있고 카드 선택된 건 그 밑에")
 * 순서가 **문서 어디에도 없었다.** 규칙은 커밋 메시지 본문에만 산문으로 있었고, 코드는
 * 치수마다 다른 순서를 명시적으로 썼다 — `ListenAndFind`는 데스크탑·가로 폰에서 선반을
 * 카드 **위**에(507행), 세로 폰에서만 **아래**에(726행) 두었고 `SyllableStack`도 같은 이중
 * 구조였다(122행 대 318행). 한 제품에 진행 문법이 둘이면 어느 쪽을 고쳐도 다른 쪽이 어긋난다.
 *
 * 이제 자리는 이 파일 하나가 정한다. 활동은 **무엇을** 넣을지만 고르고 **어디에·얼마나
 * 떨어져**는 못 고른다 — 그게 이 부품의 존재 이유다.
 *
 * ## 세로 예산
 * 판(`flex-1`)이 남는 세로를 갖는다. 그래서 도구·판은 위에서 한 덩어리로 붙고 선반은 바닥선에
 * 앉는다 — 빈 곳이 여러 군데로 흩어지지 않고 **한 곳**에 모인다(2026-08-15 실측: 흩어진
 * 배치에서 세로 폰 활동 칸 449px 중 160px이 위아래로 갈려 죽어 있었다).
 *
 * ## 좌우 축
 * 세 층이 **같은 안여백**을 쓴다. 종전엔 층마다 제각각이라(카드 `p-1` · 선반 `px-6`/`px-3`/`px-0.5`)
 * 같은 판의 두 띠가 서로 다른 세로선에 서 있었다(실측: 선반 769~1247 대 카드 749~1267).
 * ⚠️ `px-1`은 장식 여유이기도 하다 — 카드의 링(상자 밖 2px)과 흔들림(±2deg) 회전이 여기서
 *    산다. 0으로 줄이면 조상 `overflow-y-auto`가 그만큼 깎는다(이 리포의 반복 사고).
 */
export function ActivityBoard({ tool, board, shelf, roomy, narrow, className }: ActivityBoardProps) {
  return (
    <div
      data-testid="activity-board"
      className={cn(
        "flex h-full min-h-0 flex-col px-1",
        /*
          층간 리듬 — 한 곳에서만 정한다.

          🔴 세로 폰 `gap-7`(28px) → **`gap-4`**(2026-08-15 · 대조 시트 실측). 28px은 층이
             셋이라 56px을 먹는데, 세로 폰은 그 예산이 없었다(전 슬롯 넘침). 빈 곳이 다시
             흩어질 걱정은 없다 — 남는 세로는 판(`flex-1`)이 한 곳에 모으므로 층간 틈을 줄인
             만큼 그대로 판으로 간다. 이 한 줄이 네 슬롯 × 두 치수를 동시에 고친다.
          ⚠️ 좁은 페이지는 세로가 진짜 없어 더 접는다.
        */
        roomy ? "gap-3" : narrow ? "gap-1" : "gap-4",
        className,
      )}
    >
      {tool}
      {/* ⚠️ `min-h-0`이 없으면 판이 조용히 잘린다 — flex 아이템 기본값 `min-height:auto`는
             내용보다 작아지지 못해, 넘칠 때 스크롤 대신 페이지 밖으로 밀려 나간다. */}
      <div data-testid="activity-play" className="flex min-h-0 flex-1 flex-col">{board}</div>
      {shelf && (
        /* ⚠️ `shrink` 유지 — 짧은 페이지(작은 창 실측 362×434)에서 고정 높이 선반이 활동 칸을
              41px 뚫은 적이 있다. 세로가 모자랄 때 가장 먼저 양보해야 하는 것이 이 줄이다. */
        <div data-testid="activity-shelf" className="min-h-0 shrink">{shelf}</div>
      )}
    </div>
  );
}
