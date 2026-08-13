/**
 * [게임 프로토타입] 데모 라우트 — /game-demo
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 목적은 단 하나 — "아이가 재미있어하는가"를 판정하는 것.
 * 챗 배선은 하지 않는다: 판정 결과와 무관하고, 배선은 슬롯 테이블이 담당한다.
 *
 * ## 두 가지 모드
 * - `?game=sparkle|dodge|…` — 게임 종류를 그대로 연다(재미 판정용).
 *     /game-demo · /game-demo?game=dodge
 * - `?slot=theme.seed` — **실제 슬롯을 그대로** 연다(저작 검수용, T5b-4·T5a-4).
 *     gameSlotFor가 고르는 컴포넌트+스킨을 실제 경로처럼 렌더한다.
 *     /game-demo?slot=friendship.0  → dodge + 시소 스킨
 *     /game-demo?slot=magic.2       → sparkle + 방울 스킨
 * - `&card=0|1` — slot 모드에서 **카드 변형(§11.2)까지** 적용해 검수한다.
 *     /game-demo?slot=magic.2&card=1 → 후~ 불어 날리기(blow) 변형
 *     ⚠️ 이건 변형 **렌더** 검수다 — onSelect→cardIdx 배선은 인스토리 E2E로만 검증된다(§11.4).
 *
 * [ADR-0016] 셸이 서사를 말하지 않으므로 데모 카피 테이블도 사라졌다 — 셸은 포털 →
 * 플레이 → 피날레 → onContinue. 데모에서는 onContinue가 무대를 재마운트해 반복 검수한다.
 */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { GameStage } from "@/components/games/GameStage";
import { gameComponentFor, GAME_CLEAR_TONE } from "@/components/games/registry";
import { introGestureFor } from "@/components/games/introDemo";
import { armGameMusicDelay } from "@/components/games/gameMusic";
import { PORTAL_MS } from "@/components/games/portalTiming";
import { GAME_SLOTS, resolveGameSlot, type GameId, type GameSlot } from "@/lib/gameSlots";

const GAME_LABELS: Record<GameId, string> = {
  sparkle: "반짝이 팡 (마법)",
  dodge: "피하기 (이동 계열)",
  lure: "유인 (다람쥐)",
  rhythm: "리듬 (징검다리)",
  echo: "메아리 길찾기 (깜깜 동굴)",
  catch: "소풍 잡기 (소풍 언덕)",
  leaf: "낙엽 모으기 (단풍 언덕)",
  slide: "미끄럼길 밝히기 (마법 탑)",
};

/**
 * 주인공 스프라이트. 실제 배선 시엔 아이가 만든 캐릭터(`character.imageUrl`,
 * 순백 배경으로 생성됨 — generate-character-images/index.ts:176)로 대체된다.
 */
const DEMO_CHARACTER_SRC = "/assets/choice-cards/adventure.advance.2.webp";

const isGameId = (v: string | null): v is GameId =>
  v === "sparkle" || v === "dodge" || v === "lure" || v === "rhythm" || v === "echo" || v === "catch" || v === "leaf" || v === "slide";

const GameDemo = () => {
  const [params, setParams] = useSearchParams();
  // 복귀(onContinue) 시 무대를 재마운트 — 데모는 챗이 없으니 반복 검수 루프가 복귀를 대신한다
  const [runKey, setRunKey] = useState(0);

  // ── slot 모드: 실제 저작 슬롯을 그대로 검수 (card=0|1이면 §11.2 변형 적용) ──
  const slotKey = params.get("slot");
  const cardParam = params.get("card");
  const cardIdx: 0 | 1 | null = cardParam === "0" ? 0 : cardParam === "1" ? 1 : null;
  const baseSlot: GameSlot | undefined = slotKey ? GAME_SLOTS[slotKey] : undefined;
  const slot = baseSlot ? resolveGameSlot(baseSlot, cardIdx) : undefined;

  // ── game 모드 ──
  const raw = params.get("game");
  const id: GameId = isGameId(raw) ? raw : "sparkle";
  const game: GameId = slot ? slot.game : id;

  // [파문] 포털 전주와 게임 BGM이 겹치지 않게 다운비트를 1마디 뒤로 예약한다.
  //   ⚠️ StoryStudio와 동일한 계약 — GameStage 마운트 **전에** 걸어야 한다
  //      (React는 자식 mount effect를 부모보다 먼저 실행한다).
  //   데모는 key 변경으로 재마운트되므로 매 재생 전에 다시 건다.
  //   렌더 중 부수효과라 엄밀히는 순수하지 않지만, effect는 이미 늦어 이것이
  //   계약을 만족하는 유일한 지점이다. 이 라우트는 dev/QA 전용이라 허용한다.
  const prefersReduced =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  armGameMusicDelay(prefersReduced ? 0 : PORTAL_MS);

  return (
    /**
     * ## 왜 여기에 배경색이 필요한가 (편집장 판정 2026-08-13 "화면 여전히 밝은데")
     *
     * `GameStage`의 바닥은 포털 **박1 동안 일부러 투명**이다 — 카드에서 빛이 번져 이야기 화면을
     * 덮는 연출이라, 불투명하면 그 한 프레임에 이야기가 통째로 잘린다(GameStage :538 하드컷 주석).
     * 실제 아이 흐름(StoryStudio)에서는 그 투명함 뒤에 **이야기 화면**이 있어 문제가 없다.
     *
     * 그런데 이 검수 라우트는 **뒤에 아무것도 없다.** 그래서 그 구간에 `body`의
     * `--background`(40 30% 97% = 거의 흰 크림)가 그대로 드러났다 — 실측: 화면 중앙 색이
     * 0~900ms 동안 `rgb(250,248,245)`, 그 뒤에야 무대 바닥 peach로 바뀐다(2026-08-13 CDP 샘플링).
     * 청크가 늦게 붙는 기기에서는 이 흰 구간이 몇 초로 늘어난다.
     *
     * 바닥을 무대와 **같은 따뜻한 색**으로 깔아 그 구멍을 메운다. 이야기 화면을 가리는 문제는
     * 여기선 없다(가릴 이야기가 없다). 실제 흐름은 손대지 않는다 — 거기선 투명이 맞다.
     */
    <div className="fixed inset-0 overflow-hidden bg-[hsl(var(--peach))]">
      {/* slot 모드가 아닐 때만 게임 전환 칩을 보인다 — 판정용이라 게임을 안 가리게 하단 왼쪽 */}
      {!slot && (
        <div className="absolute bottom-1 left-2 z-[60] flex gap-1.5">
          {(Object.keys(GAME_LABELS) as GameId[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setParams(g === "sparkle" ? {} : { game: g })}
              className={`rounded-full px-3 py-1.5 text-xs font-bold shadow ${
                g === id
                  ? "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]"
                  : "bg-[hsl(var(--paper)/0.85)] text-muted-foreground"
              }`}
            >
              {GAME_LABELS[g]}
            </button>
          ))}
        </div>
      )}

      {/* slot 모드일 때 어떤 조합을 보는지 표시(검수 편의) */}
      {slot && (
        <div className="absolute bottom-1 left-2 z-[60] rounded-full bg-[hsl(var(--paper)/0.85)] px-3 py-1.5 text-xs font-bold text-muted-foreground shadow">
          slot: {slotKey}
          {cardIdx !== null ? ` card${cardIdx === 0 ? "A" : "B"}` : ""} → {slot.game}
        </div>
      )}

      <GameStage
        key={`${slotKey ?? id}-${cardIdx ?? "base"}-${runKey}`}
        /* 🔴 검수 라우트라 계측을 보내지 않는다 — 여기 플레이가 집계되면 완주율이 오염된다
           (짝이 되는 game_started가 없어 분모 없는 이벤트가 쌓인다, GameStage.countTelemetry). */
        countTelemetry={false}
        // [Phase 2 검수 경로] slot+card 모드에선 실제 위기 카드 그림으로 포털 디졸브를 재현한다
        //   (팔레트 id 규약: {theme}.ep{seed}.obstacle.{a|b} — ep 인덱스 == seed).
        //   from 좌표는 챗이 없으니 생략 → 중앙에서 작게 시작해 커지는 변형.
        portalCard={
          slot && slotKey && cardIdx !== null
            ? {
                src: `/assets/choice-cards/${slotKey.split(".")[0]}.ep${slotKey.split(".")[1]}.obstacle.${cardIdx === 0 ? "a" : "b"}.webp`,
                // [검증용 2026-07-26] `&from=1`이면 **챗 카드 자리를 흉내 낸 좌표**를 넣는다.
                //   여기 좌표가 없으면 카드 레이어(portal-pool)가 아예 안 떠서, "카드가 게임과
                //   겹친다" 같은 전환 결함을 데모에서 볼 수 없었다(사용자가 라이브에서 먼저 발견).
                //   실제 챗은 카드 DOM에서 좌표를 캡처한다 — 여기선 하단 좌측 카드 위치를 근사한다.
                ...(params.get("from") === "1"
                  ? {
                      from: {
                        x: Math.round(window.innerWidth * 0.08),
                        y: Math.round(window.innerHeight * 0.62),
                        w: Math.round(window.innerWidth * 0.4),
                        h: Math.round(window.innerWidth * 0.4),
                      },
                    }
                  : {}),
              }
            : null
        }
        game={gameComponentFor(game)}
        characterSrc={DEMO_CHARACTER_SRC}
        obstacleArt={slot?.obstacleArt}
        lureArt={slot?.lureArt}
        sparkleArt={slot?.sparkleArt}
        rhythmArt={slot?.rhythmArt}
        echoArt={slot?.echoArt}
        catchArt={slot?.catchArt}
        leafArt={slot?.leafArt}
        slideArt={slot?.slideArt}
        variantParams={slot?.variantParams}
        clearTone={GAME_CLEAR_TONE[game]}
        // 진입 시연 — /play 인덱스가 판정 창구다. 여기서 안 보이면 편집장이 시연을 못 본다
        introGesture={introGestureFor(game)}
        onContinue={() => setRunKey((k) => k + 1)}
      />
    </div>
  );
};

export default GameDemo;
