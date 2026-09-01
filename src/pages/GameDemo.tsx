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
import { MILLI_HERO_RUNNING } from "@/lib/gameHero";
import { introGestureFor } from "@/components/games/introDemo";
import { GAME_SLOTS, resolveGameSlot, type GameId, type GameSlot } from "@/lib/gameSlots";
import { characterFromSearch } from "@/lib/qaCharacter";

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
/** 시연 주인공 = 게임 본편과 **같은 밀리**. 경로를 복제하지 않는다 — 단일 소스는 `gameHero.ts`. */
const DEMO_CHARACTER_SRC = MILLI_HERO_RUNNING;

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

  /**
   * 캡처용 주인공 오버라이드(`?character=`). 없으면 기본 힌트 카드 그림.
   * 랜딩 영상은 "아이가 만든 주인공이 저기서 뛴다"가 설득력의 절반이라, 캡처는 진짜 초상을
   * 태워야 한다. 화이트리스트(같은 출처 절대경로만)는 `qaCharacter.ts`가 소유한다 —
   * 이 라우트는 DEV 게이트가 없는 공개 경로다.
   */
  const heroSrc = characterFromSearch(`?${params}`) ?? DEMO_CHARACTER_SRC;

  /**
   * 검수 언어(`?lang=en`) — 게임 화면의 글자를 그 말로 띄운다.
   *
   * 왜 필요한가(2026-09-01): 영어 챗의 게임 화면은 **챗 로그인 + Q5까지 진행**을 거쳐야만
   * 도달해서 눈으로 볼 방법이 없었다. 그 사이 시연 문구·버튼이 한국어로 남아 있었고
   * 편집장이 실플레이에서 발견했다 — 검수 창구가 없으면 다음에도 같은 방식으로 발견된다.
   *
   * ⚠️ 런타임은 이 값을 쓰지 않는다. 실플레이의 언어는 **서버가 정하고**(`chatLanguage`)
   *    `StoryStudio → GameStage`로 내려간다. 여기는 그 값을 손으로 세우는 하네스일 뿐이다.
   */
  const lang = params.get("lang") ?? undefined;

  // ── game 모드 ──
  const raw = params.get("game");
  const id: GameId = isGameId(raw) ? raw : "sparkle";
  const game: GameId = slot ? slot.game : id;

  return (
    /**
     * ## 왜 여기에 배경색이 필요한가 (편집장 판정 2026-08-13 "화면 여전히 밝은데")
     *
     * `GameStage` 루트가 아이리스(clip-path)로 열리는 450ms 동안 원 바깥은 이 컨테이너가 보인다 —
     * 무대와 같은 peach로 깐다(ADR-0042). 실제 흐름(StoryStudio)에서는 그 자리에 이야기 화면이 비친다.
     * 옛 포털 시절엔 청크 로드 구간에 `body`의 크림색이 드러나 흰 구멍으로 읽혔다(2026-08-13 CDP 샘플링) —
     * 같은 이유로 여기 바닥도 무대 색이다.
     */
    <div className="fixed inset-0 overflow-hidden bg-[hsl(var(--peach))]">
      {/* slot 모드가 아닐 때만 게임 전환 칩을 보인다 — 판정용이라 게임을 안 가리게 하단 왼쪽 */}
      {/* `data-devchrome` = **검수 전용 UI** 표식. 랜딩 영상 캡처(scripts/capture_game.mjs)가
          이 속성으로 숨긴다 — 홍보 영상에 "slot: adventure.0 → dodge" 칩이 찍히면 안 된다.
          클래스명으로 잡으면 마감을 고칠 때마다 캡처가 조용히 깨지므로 속성으로 표시한다. */}
      {!slot && (
        <div data-devchrome className="absolute bottom-1 left-2 z-[60] flex gap-1.5">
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
        <div data-devchrome className="absolute bottom-1 left-2 z-[60] rounded-full bg-[hsl(var(--paper)/0.85)] px-3 py-1.5 text-xs font-bold text-muted-foreground shadow">
          slot: {slotKey}
          {cardIdx !== null ? ` card${cardIdx === 0 ? "A" : "B"}` : ""} → {slot.game}
        </div>
      )}

      <GameStage
        key={`${slotKey ?? id}-${cardIdx ?? "base"}-${runKey}`}
        /* 🔴 검수 라우트라 계측을 보내지 않는다 — 여기 플레이가 집계되면 완주율이 오염된다
           (짝이 되는 game_started가 없어 분모 없는 이벤트가 쌓인다, GameStage.countTelemetry). */
        countTelemetry={false}
        game={gameComponentFor(game)}
        characterSrc={heroSrc}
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
        language={lang}
        onContinue={() => setRunKey((k) => k + 1)}
      />
    </div>
  );
};

export default GameDemo;
