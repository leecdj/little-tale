/**
 * [게임 배선] GameId → 컴포넌트 레지스트리
 * 스펙: docs/superpowers/specs/2026-07-19-game-story-mapping.md §8.3
 *
 * ## 왜 필요한가
 * `slot.game`은 **orphan 필드였다** — 슬롯 테이블에 저장은 되는데 호출부가
 * `game={PopGame}`으로 하드코딩이라 아무도 읽지 않았다(design-reviewer 2026-07-19).
 * 게임이 2종이 되는 순간 배선 없이는 두 번째가 못 붙는다.
 *
 * ## 왜 lazy인가
 * 게임은 **슬롯이 있는 조합에서만, 이야기당 1회** 뜬다. 정적 임포트면 게임이 없는
 * 조합의 아이도 전 게임 코드를 받는다(현행 `StoryStudio.tsx`가 그랬다).
 * 게임이 늘수록 손해가 커지므로 청크를 분리한다.
 *
 * ⚠️ 로드 실패는 `GameErrorBoundary`가 받는다 — 게임을 건너뛰고 이야기는 계속된다.
 */
import { lazy, type ComponentType } from "react";
import type { GameId } from "@/lib/gameSlots";
import type { GameComponentProps } from "./GameStage";

/**
 * ⚠️ 여기 키는 `GameId`와 **정확히 일치**해야 한다.
 * `Record<GameId, ...>`이므로 게임을 추가하면서 등록을 빠뜨리면 typecheck가 잡는다.
 */
export const GAME_REGISTRY: Record<GameId, ComponentType<GameComponentProps>> = {
  sparkle: lazy(() => import("./SparkleGame").then((m) => ({ default: m.SparkleGame }))),
  dodge: lazy(() => import("./DodgeGame").then((m) => ({ default: m.DodgeGame }))),
  lure: lazy(() => import("./LureGame").then((m) => ({ default: m.LureGame }))),
  rhythm: lazy(() => import("./RhythmGame").then((m) => ({ default: m.RhythmGame }))),
  echo: lazy(() => import("./EchoGame").then((m) => ({ default: m.EchoGame }))),
  catch: lazy(() => import("./CatchGame").then((m) => ({ default: m.CatchGame }))),
  leaf: lazy(() => import("./LeafGame").then((m) => ({ default: m.LeafGame }))),
  slide: lazy(() => import("./SlideGame").then((m) => ({ default: m.SlideGame }))),
};

export function gameComponentFor(id: GameId): ComponentType<GameComponentProps> {
  return GAME_REGISTRY[id];
}

/**
 * 게임별 클리어 톤 — 셸의 축하 연출을 게임 성격에 맞춘다(로스터 §9.6 결정 ②).
 * `celebrate` = confetti 폭발(액션·성취). `gentle` = 잔잔(유대·달래기 — confetti가 톤 파괴).
 * ⚠️ `Record<GameId>`라 게임 추가 시 톤 지정 누락을 typecheck가 잡는다.
 */
export const GAME_CLEAR_TONE: Record<GameId, "celebrate" | "gentle"> = {
  sparkle: "celebrate",
  dodge: "celebrate",
  lure: "gentle",
  rhythm: "celebrate", // 박자 완주 = 축제(음계 상승의 끝)
  echo: "celebrate", // 어둠을 밝혀 길 완성 = 동굴 전체가 환해지는 축제
  catch: "celebrate", // 소풍 물건을 다 잡아 상 차림 = 완성의 축제
  leaf: "celebrate", // 낙엽 산을 쌓아 풍덩 = 오색 잎 축제
  slide: "celebrate", // 깜깜한 탑을 내 손으로 밝혀 무지개 미끄럼길 완성 = 빛의 축제
};
