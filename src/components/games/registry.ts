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
 * 그래서 슬롯이 있는 턴이 시작되는 시점(StoryStudio 프리페치 effect)에 **미리** 청크를 받아둔다.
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
 * [조용한 스킵 방어 2026-08-06] 로드 실패 시 **1회 재시도**.
 * 게임 청크는 카드 탭 순간 처음 필요해지는데, 일시 네트워크 실패 하나로
 * GameErrorBoundary가 게임을 통째로 건너뛴다 — 아이에겐 "게임이 안 나옴"이다.
 *
 * ⚠️ 같은 URL을 다시 `import()`하는 것으로는 안 된다 — Chrome은 실패한 동적 임포트를
 * 모듈 맵에 캐시해 재시도가 **네트워크를 아예 안 탄다**(2026-08-06 CDP 차단 E2E 실측:
 * 프리페치 실패 후 탭 시점 로드+재시도가 요청 0건으로 즉시 실패). 그래서 실패 에러
 * 메시지에 담긴 청크 URL에 쿼리를 붙여 **모듈 맵을 우회**해 새로 받는다.
 * URL을 못 뽑는 브라우저(Safari 등 — 메시지에 URL이 없다)는 원 로더를 한 번 더 부르지만,
 * 실패 캐싱은 WHATWG module map 스펙 차원이라 **회생하지 못할 수 있다**(미검증 — 검수 경고).
 * 그 경우에도 손해는 1.2초 지연뿐이고 기존 스킵 경로는 그대로다.
 * 재배포로 청크가 사라진 404는 이걸로도 안 살아나며, 그 몫은 `game_error_skipped`
 * 계측이 드러낸다(StoryStudio의 GameErrorBoundary onError).
 */
export async function loadWithRetry<T>(load: () => Promise<T>, delayMs = 1200): Promise<T> {
  try {
    return await load();
  } catch (err) {
    await new Promise((r) => setTimeout(r, delayMs));
    const url = err instanceof Error ? /https?:\/\/[^\s'")]+/.exec(err.message)?.[0] : null;
    if (url) {
      const busted = `${url}${url.includes("?") ? "&" : "?"}retry=${Date.now()}`;
      return import(/* @vite-ignore */ busted) as Promise<T>;
    }
    return load();
  }
}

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
  sparkle: lazy(() => loadWithRetry(() => GAME_LOADERS.sparkle()).then((m) => ({ default: m.SparkleGame }))),
  dodge: lazy(() => loadWithRetry(() => GAME_LOADERS.dodge()).then((m) => ({ default: m.DodgeGame }))),
  lure: lazy(() => loadWithRetry(() => GAME_LOADERS.lure()).then((m) => ({ default: m.LureGame }))),
  rhythm: lazy(() => loadWithRetry(() => GAME_LOADERS.rhythm()).then((m) => ({ default: m.RhythmGame }))),
  echo: lazy(() => loadWithRetry(() => GAME_LOADERS.echo()).then((m) => ({ default: m.EchoGame }))),
  catch: lazy(() => loadWithRetry(() => GAME_LOADERS.catch()).then((m) => ({ default: m.CatchGame }))),
  leaf: lazy(() => loadWithRetry(() => GAME_LOADERS.leaf()).then((m) => ({ default: m.LeafGame }))),
  slide: lazy(() => loadWithRetry(() => GAME_LOADERS.slide()).then((m) => ({ default: m.SlideGame }))),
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
