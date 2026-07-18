/**
 * [게임 프로토타입] 데모 라우트 — /game-demo
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 목적은 단 하나 — "아이가 재미있어하는가"를 판정하는 것.
 * 챗 배선은 하지 않는다(§2): design-reviewer가 확인한 치명 결함 3건이 전부
 * "챗 흐름에 정확히 꽂기"에서 나오며 이 질문의 답과 무관하기 때문.
 *
 * 판정 항목은 스펙 §11 참조.
 */
import { GameStage } from "@/components/games/GameStage";

/**
 * 서사 3층 (§5) — 매핑 대상은 goal이 아니라 crisis.
 * 근거: companion-script-adventure.md:756 crisisIntro가 Q5에 이미 폭포에 도착시킨다.
 *   "콰아아! 무지개 폭포다! 그런데 폭포 뒤로 가는 바위가 미끌미끌해!"
 * 따라서 게임은 "폭포 찾아가기"가 아니라 "미끄러운 바위 넘기"를 수행한다.
 */
const INTRO = "저 앞에 길이 두 갈래로 갈라져! 어느 쪽으로 갈까? 달리면서 골라 보자!";

/**
 * 갈림길 선택지 — 챗의 선택지 카드를 그대로 쓴다.
 * 아이가 위/아래 중 하나로 달려가 고르고, 그 선택이 실제 이야기에 반영된다.
 * 실제 배선 시 id는 팔레트의 optionId가 되고 카드도 그 카드가 온다.
 */
const FORK = {
  upper: { id: "adventure.goal.2", label: "무지개 폭포로!", imageSrc: "/assets/choice-cards/adventure.goal.2.webp" },
  lower: { id: "adventure.goal.1", label: "아기 토끼 찾으러!", imageSrc: "/assets/choice-cards/adventure.goal.1.webp" },
} as const;

/** 3층 — 고른 길에 따라 이야기가 달라진다 */
const OUTRO: Record<string, string> = {
  "adventure.goal.2": "위쪽 길로 폴짝! 콰아아— 무지개 폭포 소리가 점점 가까워졌어!",
  "adventure.goal.1": "아래쪽 길로 쌩— 풀숲에서 아기 토끼 발자국을 발견했어!",
};

/**
 * 주인공 스프라이트 = 달리는 포즈 카드. 실제 배선 시엔 아이가 만든 캐릭터
 * (`character.imageUrl`, 순백 배경으로 생성됨)로 대체된다.
 */
const DEMO_CHARACTER_SRC = "/assets/choice-cards/adventure.advance.2.webp";

const GameDemo = () => {
  return (
    <div className="fixed inset-0 overflow-hidden">
      <GameStage intro={INTRO} outro={OUTRO} fork={FORK} characterSrc={DEMO_CHARACTER_SRC} />
    </div>
  );
};

export default GameDemo;
