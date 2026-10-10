import { pieceColor } from "@/lib/rewardPieces";
import { cn } from "@/lib/utils";

/**
 * 뒤장 한 장의 **진행 기호** — 조각색 점 + 「<절 이름> N / 총」, **상단 왼쪽**.
 * (2026-08-14~10-07 사이에는 하단 가운데였다 — 자리를 되돌린 경위는 아래 함수 주석.)
 *
 * ## 왜 하나의 부품인가 (스펙 §13.3 · 편집장 2026-10-02 「하나 시스템으로 보이게 만들자」)
 *
 * 뒤 4장은 두 절(속마음 질문 2 + 낱말놀이 2)이지만 **한 여정**이다. 그런데 두 절이 진행을
 * 서로 다른 기호로 말하고 있었다 — 낱말놀이는 이 점+숫자를, 속마음 질문은 상단 **별 트레일**을.
 * 별 트레일은 아이가 배워야 할 기호를 네 번째로 늘린 것이었고, §13.3이 그걸 은퇴시켰다.
 *
 * 기호를 하나로 줄이라는 판정 자체는 이 리포에 이미 있었다(편집장 2026-08-14 ·
 * `AppendixSlotPage`의 쪽 마크 주석): **읽기 위치 바의 칸·여정 레일과 같은 조각색 점**을 쓰고
 * 「세 곳이 같은 색·같은 숫자를 말하면 아이가 배울 기호가 하나로 준다」. 그 규칙에 속마음 질문
 * 지면이 네 번째 자리로 합류한 것이 이 파일이다 — 베껴 쓰면 두 벌이 갈리므로 **부품 하나**다.
 *
 * ## 번호는 **뒤장 통산**이다
 * 속마음 질문 1/4·2/4 → 낱말놀이 3/4·4/4. 읽기 위치 바의 칸 배지(`PageStrip`의 `CellFace` —
 * 색이 `pieceColor(cell.slot - 1)`)와 **같은 숫자·같은 색**이다. 조각색을 `position`에서 뽑는
 * 이유가 그것이다: 자리가 색을 정하므로 두 화면이 어긋날 수 없다.
 *
 * 🔴 **플래그 OFF는 한 글자도 안 바뀐다.** OFF는 낱말놀이 4장이 뒤장 전부라 통산 번호가
 *    제 절 안의 번호와 같은 값(1…4)이고, 분모도 4다. DOM·클래스·style까지 종전과 byte-identical
 *    이어야 하며, 그 자[尺]는 `appendixMarkParity.test.tsx`가 outerHTML 리터럴로 쥔다.
 */
export interface BackMatterMarkProps {
  /** 그 절의 이름 — 「낱말놀이」·「Word play」·`TALK_LABEL`. 숫자 앞에 선다. */
  label: string;
  /** 뒤장 통산 번호(1부터). 조각색도 이 숫자가 정한다. */
  position: number;
  /** 뒤장 전체 장수(= 분모). */
  total: number;
  /** [2026-10-10 편집장 «대화 카드 1, 2라고»] 분모를 감춘다 — 대화 카드는 «대화 카드 1»처럼 번호만. */
  hideTotal?: boolean;
  /**
   * 페이지가 넉넉한가(`isRoomyPage`) — **뷰포트가 아니라 리프 한 변**이 기준이다.
   * 갈리는 것은 글자 한 단(`text-xs` ↔ 임의값 10px)뿐이다.
   */
  roomy: boolean;
  /**
   * 그 절의 자[尺]. 부록은 `appendix-page-mark`(기존 테스트가 그 이름을 읽는다 ·
   * OFF byte-identity의 일부), 속마음 질문은 `talk-page-mark`.
   * ⚠️ 제품에 보이는 것이 아니라 테스트 훅이다 — 기호가 하나라는 말이 깨지는 것이 아니다.
   */
  testId: string;
}

export function BackMatterMark({ label, position, total, roomy, testId, hideTotal = false }: BackMatterMarkProps) {
  /**
   * 🔴 **자리가 하단 가운데 → 상단 왼쪽으로 돌아왔다** (편집장 지시 2026-10-07, A안).
   *
   * 「1,2,3,4, 부록을 **부록 데모처럼 왼쪽에 상단** 그렇게 보이게 하라.」
   *
   * 이 마크는 2026-08-14에 **상단 왼쪽 → 하단 가운데**로 내려간 것이었다. 그때 근거는
   * 「본문 쪽수가 하단 가운데인데 부록만 상단 왼쪽이라 한 책에 두 문법이었다」였고,
   * **그 근거는 지금도 사실이다** — 뒤집는 쪽을 편집장이 골랐다(A안, 2026-10-07).
   * 즉 이것은 「본문과 같은 문법」보다 **「랜딩 부록 시연과 같은 문법」**을 택한 것이다.
   * 아이가 랜딩에서 본 그 레일을 책 뒤에서 다시 만나는 쪽을 중히 본다.
   *
   * ⚠️ **되돌리려면 여기 한 곳**이다(두 소비처가 같은 부품을 쓴다). 되돌릴 때는
   *    `AppendixSlotPage`·`TalkPage` 안의 **자리**도 함께 내려야 한다 — 정렬만 바꾸면
   *    왼쪽 정렬된 마크가 지면 아래에 남는다.
   * ⚠️ 세로 비용은 0이다 — 아래 여백(`pt-1`)을 위 여백으로 옮겼을 뿐이다.
   */
  return (
    <div className="flex flex-shrink-0 items-center justify-start gap-1.5 pb-1">
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: pieceColor(position - 1) }}
        aria-hidden
      />
      <span
        data-testid={testId}
        className={cn(hideTotal ? "tracking-wide font-semibold text-muted-foreground" : "tracking-wide text-muted-foreground/70", hideTotal ? (roomy ? "text-sm" : "text-xs") : (roomy ? "text-xs" : "text-[10px]"))}
      >
        {label} {position}{hideTotal ? '' : ` / ${total}`}
      </span>
    </div>
  );
}
