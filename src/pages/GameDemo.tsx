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
const INTRO = "콰아아! 폭포 뒤로 가는 바위가 미끌미끌해! 폴짝폴짝 뛰어넘어 가 보자!";
const OUTRO = "휘유— 마지막 바위까지 폴짝! 폭포 뒤에 반짝이는 길이 나타났어.";

/**
 * 주인공 스프라이트 = 선택지(힌트) 카드 아트. 카드에 아이 메인 캐릭터가 그려져 있어
 * 챗에서 보던 그 아이가 그대로 달린다 — 새 에셋 0.
 * 실제 배선 시에는 아이가 만든 캐릭터(`character.imageUrl`)로 대체된다.
 */
const DEMO_CHARACTER_SRC = "/assets/choice-cards/adventure.advance.0.webp";

const GameDemo = () => {
  return (
    <div className="fixed inset-0 overflow-hidden">
      <GameStage intro={INTRO} outro={OUTRO} characterSrc={DEMO_CHARACTER_SRC} />
    </div>
  );
};

export default GameDemo;
