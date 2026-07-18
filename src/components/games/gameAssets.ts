/**
 * [게임 프로토타입] 생성 에셋 로더
 * 스펙: docs/superpowers/specs/2026-07-18-story-game-prototype.md
 *
 * 에셋은 Gemini로 생성했고(scripts/gen_game_assets.mjs) 크로마키 그린 배경이 붙어 있다.
 * Gemini가 알파 채널을 못 만들기 때문 — 그래서 런타임에 1회 컷아웃한다.
 * 컷아웃은 모서리 시드 flood fill이라 배경이 정확히 #00FF00이 아니어도 동작한다.
 */
import { useEffect, useState } from "react";
import { cutoutSprite } from "./spriteCutout";

export const GAME_ASSET_SRC = {
  rock: "/assets/game/rock.webp",
  puddle: "/assets/game/puddle.webp",
  star: "/assets/game/star.webp",
  gate: "/assets/game/gate.webp",
  cloud: "/assets/game/cloud.webp",
  // 터뜨리기(Pop) 게임 목표물
  bubble: "/assets/game/bubble.webp",
  orb: "/assets/game/orb.webp",
  petal: "/assets/game/petal.webp",
} as const;

/**
 * 배경 밴드도 컷아웃을 태운다. 배경 제거가 목적이 아니라 **여백 트림**이 목적이다 —
 * 생성 파이프라인이 1:1 정사각이라 가로 밴드 그림 위아래에 흰 여백이 남고,
 * 그대로 늘리면 스케일이 무너진다(2026-07-18 브라우저 검증).
 */
export const GAME_BG_SRC = {
  far: "/assets/game/bg-far.webp",
  mid: "/assets/game/bg-mid.webp",
  ground: "/assets/game/ground-tile.webp",
} as const;

export type GameBgKey = keyof typeof GAME_BG_SRC;
export type GameSpriteKey = keyof typeof GAME_ASSET_SRC;
export type LoadedSprite = { src: string; aspect: number };

/**
 * 스프라이트 에셋을 컷아웃해 로드한다.
 * 실패해도 원본 src를 돌려주므로 게임은 계속된다(소리·연출과 같은 원칙: 가산점이지 의존 아님).
 */
export function useGameSprites(): Partial<Record<GameSpriteKey, LoadedSprite>> {
  const [sprites, setSprites] = useState<Partial<Record<GameSpriteKey, LoadedSprite>>>({});

  useEffect(() => {
    let alive = true;
    const keys = Object.keys(GAME_ASSET_SRC) as GameSpriteKey[];
    void Promise.all(
      keys.map(async (k) => {
        const r = await cutoutSprite(GAME_ASSET_SRC[k]);
        return [k, { src: r.src, aspect: r.aspect }] as const;
      }),
    ).then((entries) => {
      if (alive) setSprites(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, []);

  return sprites;
}

/** 배경 밴드 — 여백을 트림하고 실제 종횡비를 돌려준다 */
export function useGameBackgrounds(): Partial<Record<GameBgKey, LoadedSprite>> {
  const [bgs, setBgs] = useState<Partial<Record<GameBgKey, LoadedSprite>>>({});

  useEffect(() => {
    let alive = true;
    const keys = Object.keys(GAME_BG_SRC) as GameBgKey[];
    void Promise.all(
      keys.map(async (k) => {
        const r = await cutoutSprite(GAME_BG_SRC[k]);
        return [k, { src: r.src, aspect: r.aspect }] as const;
      }),
    ).then((entries) => {
      if (alive) setBgs(Object.fromEntries(entries));
    });
    return () => {
      alive = false;
    };
  }, []);

  return bgs;
}
