/**
 * PaywallChosenCards — Q3 페이월의 «아이가 지금까지 고른 것».
 *
 * ## 무엇을 하는가
 * 아이가 Q1~Q3에서 고른 힌트 카드를 **정지한 채 한 줄로** 늘어놓는다.
 * 움직이지 않고, 반짝이지 않고, 아무 말도 하지 않는다. 부모가 «내 아이가 여기까지
 * 만들었구나»를 한눈에 보는 것이 전부다.
 *
 * ## 🔴 왜 «조각 극장»이 아닌가 (편집장 결정 2026-09-16 · 재판정)
 * 초안은 `PieceTheaterLoader`의 어휘(마법진·공전·별가루·꺼진 심장)를 이 자리에 옮겼다가
 * **걷어냈다.** 편집장이 MON-P0-001의 금지선을 **«아이에게 말 거는 시각 언어 전부»**로
 * 확정했기 때문이다 — 그리고 그 판정이 이 리포의 **정본과 일치**한다:
 *
 *   > `docs/audits/patches/MON-P0-001.md:124-125`
 *   > "문구만 순화하고 아바타·말풍선을 남기는 것. **시각 언어가 화자를 결정한다.**"
 *   > "호칭 자체가 아니라 **아이를 향해 말하는 것**이 문제다."
 *
 * 즉 금지 대상은 «얼굴»이 아니라 **수신자가 아이가 되는 모든 연출**이다. 마법진·별가루·
 * 「심장이 꺼졌다」는 화자가 없어도 **아이가 읽는 언어**이고, 결제 화면에서 그것을 쓰면
 * 수신자가 아이가 된다. 그래서 초안(공전하는 극장)은 액자보다 **더 큰 후퇴**였다.
 *
 * 선례도 같은 방향이다 — MON-P0-001이 이전 페이월을 뜯어냈을 때의 처방은
 * `LockedPagesTeaser`(받은 그림 + 남은 장수), 즉 **«제품을 보여준다»**였지
 * «마법을 보여준다»가 아니었다(`PaywallGate.tsx:98`).
 *
 * ⚠️ **되돌리지 말 것.** 공전·반짝임·파티클·「꺼진 심장」류를 다시 넣는 것은 이 결정을
 *    뒤집는 일이고, 그 순간 위 정본과 충돌한다. 이 패널은 이미 개정을 네 번 돌았다.
 *
 * ## 그릇은 «띠»다 — 카드가 아니다
 * `-mx-5 self-stretch border-y`로 패널 벽까지 뻗는다. 바로 아래 안내문과 **같은 문법**이고,
 * 그 이유도 같다: 둥근 채움 카드로 만들면 챗의 시각 가족으로 돌아간다
 * (`ChatPaywall.tsx`의 안내문 위 주석 ①~④).
 */
import { useState } from "react";
import { choiceCardArt } from "@/lib/choiceCardArt";
import type { TheaterPiece } from "@/lib/pieceTheater";

/**
 * 한 줄에 놓는 카드 상한. Q3 시점엔 보통 3장이라 실제로는 안 닿지만, 복원 경로에서
 * 더 많은 턴이 실려 오면 **가장 최근 것**이 남아야 한다(호출부가 `selectTheaterPieces`로
 * 이미 꼬리를 자르지만, 이 컴포넌트도 자기 상한을 안다).
 */
const MAX_CARDS = 4;

/**
 * 카드 한 장. 실패하면 **조용히 자리를 비운다** — 글리프 폴백을 넣으면
 * «아이가 안 고른 그림»이 증거 자리에 서게 된다.
 */
const Card = ({ piece }: { piece: TheaterPiece }) => {
  const art = choiceCardArt({ id: piece.id });
  const [failed, setFailed] = useState(false);
  if (art.kind !== "image" || failed) return null;
  return (
    <img
      src={art.src}
      alt=""
      aria-hidden
      onError={() => setFailed(true)}
      /**
       * 라운딩은 `rounded-lg` 하나뿐이라 네 모서리가 대칭이다 — 비대칭 반경은 말풍선 꼬리라
       * 금지다(`ChatPaywall.test.tsx`의 `classListHasAsymmetricRadius`가 계속 잠근다).
       * `rounded-full`도 금지 — 이 레포에서 원형은 아바타 크롬의 신호다.
       */
      className="h-full w-full rounded-lg border border-border object-cover"
    />
  );
};

export const PaywallChosenCards = ({ pieces }: { pieces: readonly TheaterPiece[] }) => {
  const shown = pieces.slice(-MAX_CARDS);
  /**
   * 한 장도 없으면 띠 자체를 만들지 않는다 — 빈 칸만 있는 줄은 «로딩»으로 읽힌다.
   * (카드가 아닌 턴만으로 Q3에 닿거나, 복원 경로에서 `hintCard`가 유실된 경우.)
   * ⚠️ 그러면 이 패널의 시각 자산이 0이 된다. 그래서 `pieces`가 **필수 prop**이다 —
   *    호출부가 이 사실을 모르고 지나칠 수 없게.
   */
  if (shown.length === 0) return null;

  return (
    <div
      /**
       * 🔴 이 표식은 장식이 아니라 **가드의 스코프**다(`ChatPaywall.test.tsx`「움직이지 않는다」).
       * 초판 가드는 `animate-piece-*` 같은 **이름 목록**을 금지했는데, 검수가 돌연변이로
       * 반증했다 — 목록에 없는 새 이름(`animate-card-shimmer`)은 **초록으로 통과**한다.
       * 그래서 이 서브트리만 잘라 `/\banimate-/` 범용 정규식으로 본다.
       * 스코프가 필요한 이유: 같은 패널의 결제 대기 스피너(`Loader2`의 `animate-spin`)는
       * **정당한** 애니메이션이라, 패널 전체에 범용 정규식을 걸면 오탐이 난다.
       * ⚠️ 지우거나 이름을 바꾸면 그 테스트가 검사할 대상을 잃는다.
       */
      data-testid="chosen-cards"
      className="-mx-5 self-stretch border-y border-border px-5 py-3"
    >
      {/* 정지한 한 줄. 애니메이션·전환 0개 — 그것이 이 컴포넌트의 계약이다. */}
      <div className="flex items-center justify-center gap-2">
        {shown.map((piece, i) => (
          <div key={`${piece.id ?? "none"}-${i}`} className="aspect-square w-full max-w-[92px] shrink">
            <Card piece={piece} />
          </div>
        ))}
      </div>
    </div>
  );
};
