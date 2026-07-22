/**
 * [게임 프로토타입] 데모 라우트 — /game-demo
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 목적은 단 하나 — "아이가 재미있어하는가"를 판정하는 것.
 * 챗 배선은 하지 않는다: 판정 결과와 무관하고, 배선은 슬롯 테이블이 담당한다.
 *
 * ## 두 가지 모드
 * - `?game=pop|dodge` — 게임 종류를 데모 카피로 연다(재미 판정용).
 *     /game-demo · /game-demo?game=dodge
 * - `?slot=theme.seed` — **실제 슬롯을 그대로** 연다(저작 검수용, T5b-4·T5a-4).
 *     gameSlotFor가 고른 컴포넌트 + 슬롯의 intro/outro/playLabel을 실제 경로처럼 렌더한다.
 *     /game-demo?slot=friendship.0  → dodge + 시소 카피
 *     /game-demo?slot=magic.2       → pop + 방울 카피
 * - `&card=0|1` — slot 모드에서 **카드 변형(§11.2)까지** 적용해 검수한다.
 *     /game-demo?slot=magic.2&card=1 → 후~ 불어 날리기(blow) 변형
 *     ⚠️ 이건 변형 **렌더** 검수다 — onSelect→cardIdx 배선은 인스토리 E2E로만 검증된다(§11.4).
 */
import { useSearchParams } from "react-router-dom";
import { GameStage } from "@/components/games/GameStage";
import { gameComponentFor, GAME_CLEAR_TONE } from "@/components/games/registry";
import { GAME_SLOTS, resolveGameSlot, type GameId, type GameSlot } from "@/lib/gameSlots";

/**
 * 서사 3층 — 매핑 대상은 goal이 아니라 crisis.
 * 실제 슬롯의 카피는 `src/lib/gameSlots.ts`가 진실이고, 여기 값은 데모 전용이다.
 * ⚠️ outro가 이야기를 서술하는 건 데모라서 허용된다 — 실제 슬롯에서는 금지다
 *    (에코와 이중 내레이션. `GameSlot.outro` 주석 참조).
 */
const DEMOS: Record<GameId, { intro: string; outro: string; playLabel: string; label: string }> = {
  sparkle: {
    label: "반짝이 팡 (마법)",
    intro: "우아— 무지개 반짝이가 잔뜩 떠올랐어! 통통 튀는 반짝이를 톡톡 터뜨려 보자!",
    outro: "펑! 펑! 반짝이를 다 터뜨리자 무지개가 스르르 떠올랐어!",
    playLabel: "톡톡 터뜨리자!",
  },
  dodge: {
    label: "피하기 (이동 계열)",
    intro: "앗, 앞에 바위랑 낮은 구름이 잔뜩이야! 폴짝 뛰거나 쏙 숙여서 지나가 보자!",
    outro: "휘잉! 전부 지나쳤어! 하나도 안 부딪혔네?",
    playLabel: "지나가 보자!",
  },
  lure: {
    label: "유인 (다람쥐)",
    intro: "앗, 다람쥐 가족이 길을 콕 막고 있어! 도토리를 살살 놓아서 친구가 되어 보자!",
    outro: "톡톡! 도토리를 놓자 다람쥐들이 쪼르르 다가와 친구가 됐어!",
    playLabel: "도토리를 놓아 주자!",
  },
  rhythm: {
    label: "리듬 (버섯 징검다리)",
    intro: "앗, 점프 버섯이 잔뜩! 버섯이 폴짝 앞에 온 순간 톡— 눌러서 건너뛰자!",
    outro: "뿅! 뿅! 박자에 딱딱 맞춰 버섯을 다 건너뛰었어!",
    playLabel: "폴짝폴짝 건너뛰자!",
  },
  echo: {
    label: "메아리 길찾기 (깜깜 동굴)",
    intro: "앗, 동굴이 깜깜해서 길이 안 보여! 톡 누르면 메아리가 퍼져 빛나는 돌이 반짝— 이어서 길을 밝히자!",
    outro: "반짝! 반짝! 빛나는 돌을 다 이어서 동굴이 환하게 밝아졌어!",
    playLabel: "메아리로 길 밝히자!",
  },
  catch: {
    label: "소풍 잡기 (소풍 언덕)",
    intro: "앗, 바람에 소풍 물건이 몽땅 떠올랐어! 톡 눌러 잡아서 돗자리에 다시 차리자!",
    outro: "톡톡! 날아가던 물건을 다 잡아 소풍상을 차렸어!",
    playLabel: "톡 잡아서 차리자!",
  },
  leaf: {
    label: "낙엽 모으기 (단풍 언덕)",
    intro: "우수수— 단풍잎이 잔뜩 흩날려! 손가락으로 쓱쓱 쓸어서 가운데로 낙엽 산을 쌓아 보자!",
    outro: "쓱쓱! 오색 단풍잎을 다 모아 커다란 낙엽 산을 쌓았어!",
    playLabel: "쓱쓱 쓸어 모으자!",
  },
};

/**
 * 주인공 스프라이트. 실제 배선 시엔 아이가 만든 캐릭터(`character.imageUrl`,
 * 순백 배경으로 생성됨 — generate-character-images/index.ts:176)로 대체된다.
 */
const DEMO_CHARACTER_SRC = "/assets/choice-cards/adventure.advance.2.webp";

const isGameId = (v: string | null): v is GameId =>
  v === "sparkle" || v === "dodge" || v === "lure" || v === "rhythm" || v === "echo" || v === "catch" || v === "leaf";

type Scene = { intro: string; outro: string; playLabel?: string; game: GameId };

const GameDemo = () => {
  const [params, setParams] = useSearchParams();

  // ── slot 모드: 실제 저작 슬롯을 그대로 검수 (card=0|1이면 §11.2 변형 적용) ──
  const slotKey = params.get("slot");
  const cardParam = params.get("card");
  const cardIdx: 0 | 1 | null = cardParam === "0" ? 0 : cardParam === "1" ? 1 : null;
  const baseSlot: GameSlot | undefined = slotKey ? GAME_SLOTS[slotKey] : undefined;
  const slot = baseSlot ? resolveGameSlot(baseSlot, cardIdx) : undefined;

  // ── game 모드: 데모 카피 ──
  const raw = params.get("game");
  const id: GameId = isGameId(raw) ? raw : "sparkle";

  const scene: Scene = slot
    ? { intro: slot.intro, outro: slot.outro, playLabel: slot.playLabel, game: slot.game }
    : { ...DEMOS[id], game: id };

  return (
    <div className="fixed inset-0 overflow-hidden">
      {/* slot 모드가 아닐 때만 게임 전환 칩을 보인다 — 판정용이라 게임을 안 가리게 하단 왼쪽 */}
      {!slot && (
        <div className="absolute bottom-1 left-2 z-[60] flex gap-1.5">
          {(Object.keys(DEMOS) as GameId[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setParams(g === "sparkle" ? {} : { game: g })}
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
      )}

      {/* slot 모드일 때 어떤 조합을 보는지 표시(검수 편의) */}
      {slot && (
        <div className="absolute bottom-1 left-2 z-[60] rounded-full bg-[hsl(var(--paper)/0.85)] px-3 py-1.5 text-xs font-bold text-[hsl(var(--ink-soft))] shadow">
          slot: {slotKey}
          {cardIdx !== null ? ` card${cardIdx === 0 ? "A" : "B"}` : ""} → {slot.game}
        </div>
      )}

      <GameStage
        key={`${slotKey ?? id}-${cardIdx ?? "base"}`}
        intro={scene.intro}
        outro={scene.outro}
        playLabel={scene.playLabel}
        game={gameComponentFor(scene.game)}
        characterSrc={DEMO_CHARACTER_SRC}
        obstacleArt={slot?.obstacleArt}
        lureArt={slot?.lureArt}
        sparkleArt={slot?.sparkleArt}
        rhythmArt={slot?.rhythmArt}
        echoArt={slot?.echoArt}
        catchArt={slot?.catchArt}
        leafArt={slot?.leafArt}
        variantParams={slot?.variantParams}
        clearTone={GAME_CLEAR_TONE[scene.game]}
      />
    </div>
  );
};

export default GameDemo;
