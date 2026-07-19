/**
 * companionChatOverrides.ts — 챗 전용 오버라이드(*Chat) 스냅샷 빌더. [ADR-0010]
 * 목적: 워크북→팔레트 재생성(codegen)이 *Chat 저작물을 덮어써도 (1) 가드 테스트가 소실을 잡고
 * (2) docs/content/companion-chat-overrides.json 으로 재주입 복구가 가능하게 한다.
 * 결정론: 같은 팔레트 = 같은 스냅샷 (키 정렬).
 */
import { paletteV2For } from "./companionPalette.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];

export type ChatOverrideEntry = { key: string; value: string };

export function collectChatOverrides(): ChatOverrideEntry[] {
  const out: ChatOverrideEntry[] = [];
  const put = (key: string, v: unknown) => {
    if (typeof v === "string" && v.trim()) out.push({ key, value: v });
  };
  for (const t of THEMES) {
    const p = paletteV2For(t) as Record<string, unknown>;
    (p.greetingsChat as (string | undefined)[] | undefined)?.forEach((v, i) => put(`${t}.greetingsChat[${i}]`, v));
    put(`${t}.inviteChat`, p.inviteChat);
    put(`${t}.farewellSignalChat`, p.farewellSignalChat);
    (p.episodes as Record<string, unknown>[] | undefined)?.forEach((ep, s) => {
      put(`${t}.ep${s}.senseChat`, ep.senseChat);
      put(`${t}.ep${s}.farewellSignalChat`, ep.farewellSignalChat);
      put(`${t}.ep${s}.situationChat`, ep.situationChat);
      for (const ei of [0, 1]) put(`${t}.ep${s}.situationChatByExplore[${ei}]`, (ep.situationChatByExplore as (string | undefined)[] | undefined)?.[ei]);
      put(`${t}.ep${s}.obstaclePlay.bubbleChat`, (ep.obstaclePlay as Record<string, unknown> | undefined)?.bubbleChat);
      for (const bi of [0, 1]) {
        for (const f of ["goalResultsChat", "glimpseChat", "climaxChat", "echoChat"]) {
          put(`${t}.ep${s}.${f}[${bi}]`, (ep[f] as (string | undefined)[] | undefined)?.[bi]);
        }
      }
    });
    (p.challengeSets as Record<string, unknown>[] | undefined)?.forEach((cs, i) => put(`${t}.cs${i}.crisisIntroChat`, cs.crisisIntroChat));
  }
  return out.sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** 스냅샷 JSON (pretty — diff 리뷰 가능). */
export function buildChatOverridesSnapshot(): string {
  return JSON.stringify(collectChatOverrides(), null, 2) + "\n";
}
