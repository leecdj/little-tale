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
 * 동적 import 함수만 담은 맵 — `lazy()`로 감싸기 **전** 단계.
 *
 * ## 왜 분리했나
 * 파문(빛의 파문) 연출에는 lazy 청크 로딩을 가릴 커튼(흰 플래시)이 없다.
 * 그래서 카드가 반짝이기 시작하는 시점(`anticipateGame`)에 **미리** 청크를 받아둔다.
 * 그러려면 `lazy` 컴포넌트가 아니라 import 함수 자체를 부를 수 있어야 한다.
 *
 * ⚠️ 타입 주석(`: Record<…>`)이 아니라 `satisfies`인 이유: 주석을 달면 각 항목의
 *    모듈 타입이 `unknown`으로 지워져 아래 GAME_REGISTRY의 캐스트가 눈먼 단언이 된다
 *    (export 이름 오타를 typecheck가 못 잡고, 아이가 그 카드를 탭할 때야 터진다).
 *    `satisfies`는 전수성은 강제하면서 모듈 타입은 보존한다.
 */
export const GAME_LOADERS = {
  sparkle: () => import("./SparkleGame"),
  dodge: () => import("./DodgeGame"),
  lure: () => import("./LureGame"),
  rhythm: () => import("./RhythmGame"),
  echo: () => import("./EchoGame"),
  catch: () => import("./CatchGame"),
  leaf: () => import("./LeafGame"),
  slide: () => import("./SlideGame"),
} satisfies Record<GameId, () => Promise<unknown>>;

/**
 * 청크를 미리 받아둔다. 실패는 조용히 통과 — 프리페치는 가산점이고,
 * 실제 로드는 `Suspense`가, 실패는 `GameErrorBoundary`가 받는다.
 */
export function prefetchGame(id: GameId): void {
  try {
    void GAME_LOADERS[id]?.().catch(() => {});
  } catch {
    /* 프리페치는 가산점 */
  }
}

/** 배경 이미지를 브라우저 캐시에 미리 올린다. 실패는 조용히 통과 */
export function prefetchImage(src: string): void {
  if (typeof window === "undefined" || !src) return;
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  } catch {
    /* 프리페치는 가산점 */
  }
}

/**
 * ⚠️ 여기 키는 `GameId`와 **정확히 일치**해야 한다.
 * `Record<GameId, ...>`이므로 게임을 추가하면서 등록을 빠뜨리면 typecheck가 잡는다.
 */
export const GAME_REGISTRY: Record<GameId, ComponentType<GameComponentProps>> = {
  sparkle: lazy(() => GAME_LOADERS.sparkle().then((m) => ({ default: (m as { SparkleGame: ComponentType<GameComponentProps> }).SparkleGame }))),
  dodge: lazy(() => GAME_LOADERS.dodge().then((m) => ({ default: (m as { DodgeGame: ComponentType<GameComponentProps> }).DodgeGame }))),
  lure: lazy(() => GAME_LOADERS.lure().then((m) => ({ default: (m as { LureGame: ComponentType<GameComponentProps> }).LureGame }))),
  rhythm: lazy(() => GAME_LOADERS.rhythm().then((m) => ({ default: (m as { RhythmGame: ComponentType<GameComponentProps> }).RhythmGame }))),
  echo: lazy(() => GAME_LOADERS.echo().then((m) => ({ default: (m as { EchoGame: ComponentType<GameComponentProps> }).EchoGame }))),
  catch: lazy(() => GAME_LOADERS.catch().then((m) => ({ default: (m as { CatchGame: ComponentType<GameComponentProps> }).CatchGame }))),
  leaf: lazy(() => GAME_LOADERS.leaf().then((m) => ({ default: (m as { LeafGame: ComponentType<GameComponentProps> }).LeafGame }))),
  slide: lazy(() => GAME_LOADERS.slide().then((m) => ({ default: (m as { SlideGame: ComponentType<GameComponentProps> }).SlideGame }))),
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
