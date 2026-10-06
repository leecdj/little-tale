/**
 * [살아 있는 무대] 「톡!」 — **탭할 수 있다는 표시**.
 *
 * 🔴 새 동작이 아니다. 무대는 이미 «화면 아무 데나 탭 = 다음 줄»이다
 *    (`StoryStudio` 의 `onClick={() => bubbleSequencer.skipCurrent()}`, 감사 P1 A-1).
 *    없던 것은 **어포던스**다 — 아이는 탭할 수 있다는 걸 모른 채 최대 ~19.5초를 기다렸다.
 *    ADR-0060: 「눌러야만 넘어가는 것이 아니라 **기다리지 않고 넘기는 것**」.
 *
 * 🔴 **제 onClick 을 달지 않는다.** 탭 컨테이너 안에 있어 클릭이 그 하나뿐인 핸들러로
 *    버블링된다. 핸들러를 또 달면 한 번의 탭이 `skipCurrent` 를 **두 번** 부르고,
 *    두 번째가 **다음 버블을 통째로 완료**시킨다(아이가 한 줄을 못 보고 지나간다)
 *    (`useBubbleSequencer.ts:497` — `gate.receive` 가 `onAdvance` 를 동기 호출하고, 탭으로 끝난 버블은 쉼이 0 이라 `startBubble(idx+1)` 이 같은 콜스택에서 돌며 `tapRef` 를 다음 버블 핸들러로 동기 재할당한다).
 *    한 제스처 = 한 호출.
 *    ✅ 키보드도 이 경로로 동작한다 — `<button>` 은 Enter/Space 에서 `click` 이벤트를 내고
 *       그 이벤트도 똑같이 버블링된다.
 *
 * 자리·생김새는 확정 시안 `.next` 그대로 — `docs/charter/specs/0060-stage-picked.html`.
 * 값이 갈리면 **시안이 이긴다**(ADR-0060).
 */
import { MD_BAND_BOTTOM, PHONE_BAND_BOTTOM, WIDE_CUE_BOTTOM } from "@/lib/stageWideCards";
import { chatShellCopy } from "@/lib/chatShellCopy";

interface StageTapCueProps {
  /**
   * 지금 넘길 것이 있는가 = **카드가 아직 안 떴는가**(`!choicesReady`).
   * ADR-0060: 「카드가 뜨면 「톡!」은 사라진다 — 둘은 같은 순간에 같이 있지 않는다」.
   * 카드가 뜬 뒤의 탭은 `skipCurrent` 가 no-op 이라, 남겨 두면 **눌러도 아무 일 없는 버튼**이 된다.
   */
  visible: boolean;
  language?: string;
}

/**
 * 반짝임 — 이모지가 아니라 선 그림이다(DESIGN.md 「게임화 화면에서 이모지는 시각 요소로 금지」).
 * ⚠️ 시안은 `✦` 글자를 썼는데, 그 글자는 `Gowun Dodum` 에 없어 **다른 서체로 대체되어** 그려진다
 *    (기기마다 모양·크기가 달라진다). 같은 네 갈래 별을 SVG 로 고정한다.
 */
const Spark = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className="h-[17px] w-[17px] shrink-0">
    <path d="M12 2l2.2 6.1L20 10l-5.8 1.9L12 18l-2.2-6.1L4 10l5.8-1.9z" />
  </svg>
);

export const StageTapCue = ({ visible, language }: StageTapCueProps) => {
  const label = chatShellCopy(language).tapToAdvance;
  return (
    <button
      type="button"
      /* 🔴 onClick 없음 — 위 주석. 여기에 핸들러를 달면 한 탭이 두 번 넘긴다. */
      data-stage-tap-cue
      aria-label={label}
      /* 안 보일 때는 초점도 안 받는다 — 스크린리더·키보드가 «없는 버튼»을 집지 않게. */
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={[
        "stage-tap-cue absolute z-[8]",
        /* ADR-0060 확정: 폰은 **오른쪽** 맞춤(말풍선 오른끝과 같은 16px) · 데스크톱은 **왼쪽**(395px).
           `translateY(calc(100% + gap))` = 윗변을 말풍선 띠의 아랫변에 맞추고 제 높이+간격만큼 내린다.
           🔴 띠 «안»에 두지 않는 이유: 칸 안에 두면 자리를 먹어 말풍선이 한 줄 밀려난다(ADR-0060). */
        /* 🔴 크기·여백은 **폰·데스크톱이 같다** — 시안에 값이 하나뿐이다(15px / 13·22px).
           화면이 커진다고 내가 키우지 않는다. 브레이크포인트로 갈리는 것은 ADR-0060 표가
           실제로 정한 둘뿐이다: **맞춤(오른쪽/왼쪽)** 과 **말풍선과의 간격(10/12)**. */
        `${PHONE_BAND_BOTTOM} right-[16px] translate-y-[calc(100%+10px)] px-[22px] py-[13px] text-[15px]`,
        `${MD_BAND_BOTTOM} ${WIDE_CUE_BOTTOM} md:left-[395px] md:right-auto md:translate-y-[calc(100%+12px)]`,
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      ].join(" ")}
    >
      <span>
        <Spark />
        {label}
      </span>
    </button>
  );
};
