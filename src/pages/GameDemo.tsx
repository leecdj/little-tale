/**
 * [게임 프로토타입] 데모 라우트 — /game-demo
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 목적은 단 하나 — "아이가 재미있어하는가"를 판정하는 것.
 * 챗 배선은 하지 않는다: 판정 결과와 무관하고, 배선은 슬롯 테이블이 담당한다.
 *
 * ## `?game=` 으로 종류를 고른다 (T5b-3)
 * 이동 계열(피하기)이 탭 계열(터뜨리기)과 **한 게임으로 묶이는지**가 안 C의 전제다.
 * 두 개를 나란히 놓고 아이 반응을 비교해야 답이 나오므로 라우트 하나에서 둘 다 연다.
 *   /game-demo            터뜨리기(기본)
 *   /game-demo?game=dodge 피하기
 */
import { useSearchParams } from "react-router-dom";
import { GameStage } from "@/components/games/GameStage";
import { gameComponentFor } from "@/components/games/registry";
import type { GameId } from "@/lib/gameSlots";

/**
 * 서사 3층 — 매핑 대상은 goal이 아니라 crisis.
 * 실제 슬롯의 카피는 `src/lib/gameSlots.ts`가 진실이고, 여기 값은 데모 전용이다.
 * ⚠️ outro가 이야기를 서술하는 건 데모라서 허용된다 — 실제 슬롯에서는 금지다
 *    (에코와 이중 내레이션. `GameSlot.outro` 주석 참조).
 */
const DEMOS: Record<GameId, { intro: string; outro: string; playLabel: string; label: string }> = {
  pop: {
    label: "터뜨리기 (탭 계열)",
    intro: "우아— 마법 방울이 잔뜩 떠올랐어! 톡톡 터뜨려서 길을 열어 보자!",
    outro: "펑! 펑! 방울이 다 터지자 반짝이는 길이 스르르 나타났어!",
    playLabel: "터뜨리러 가자!",
  },
  dodge: {
    label: "피하기 (이동 계열)",
    intro: "앗, 앞에 바위랑 낮은 구름이 잔뜩이야! 폴짝 뛰거나 쏙 숙여서 지나가 보자!",
    outro: "휘잉! 전부 지나쳤어! 하나도 안 부딪혔네?",
    playLabel: "지나가 보자!",
  },
};

/**
 * 주인공 스프라이트. 실제 배선 시엔 아이가 만든 캐릭터(`character.imageUrl`,
 * 순백 배경으로 생성됨 — generate-character-images/index.ts:176)로 대체된다.
 */
const DEMO_CHARACTER_SRC = "/assets/choice-cards/adventure.advance.2.webp";

const isGameId = (v: string | null): v is GameId => v === "pop" || v === "dodge";

const GameDemo = () => {
  const [params, setParams] = useSearchParams();
  const raw = params.get("game");
  const id: GameId = isGameId(raw) ? raw : "pop";
  const demo = DEMOS[id];

  return (
    <div className="fixed inset-0 overflow-hidden">
      {/* 게임 전환 — 판정용이라 눈에 띄되 게임을 가리지 않게 상단 왼쪽에 둔다 */}
      <div className="absolute bottom-1 left-2 z-[60] flex gap-1.5">
        {(Object.keys(DEMOS) as GameId[]).map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setParams(g === "pop" ? {} : { game: g })}
            className={`rounded-full px-3 py-1.5 text-xs font-bold shadow ${
              g === id
                ? "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]"
                : "bg-[hsl(var(--paper)/0.85)] text-[hsl(var(--ink-soft))]"
            }`}
          >
            {DEMOS[g].label}
          </button>
        ))}
      </div>

      <GameStage
        key={id}
        intro={demo.intro}
        outro={demo.outro}
        playLabel={demo.playLabel}
        game={gameComponentFor(id)}
        characterSrc={DEMO_CHARACTER_SRC}
      />
    </div>
  );
};

export default GameDemo;
