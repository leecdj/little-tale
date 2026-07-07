/**
 * companionBook.ts — [북 연동 spec 2026-07-08] 완주 산출물(요약·제목·아웃라인·factPack) 결정론 조립.
 * 챗과 같은 원칙: 모든 문장 = 팔레트 저작물. LLM 0콜. 미저작 필드는 결정론 기계 폴백(저작 라운드에서 대체).
 */
import {
  paletteV2For, episodeFor, goalPairForSeed,
  type SeedEpisode,
} from "./companionPalette.ts";
import { josa } from "../koreanJosa.ts";

/** 요약 — 에피소드 소유(spec §①). 미저작 폴백: 상황+목표 기계 조립(이름 토큰 없이 — josa 안전). */
export function bookSummaryFor(theme: string, seed: number, bi: 0 | 1): string {
  const ep: SeedEpisode | undefined = episodeFor(theme, seed);
  if (ep?.summaries) return ep.summaries[bi];
  const g = goalPairForSeed(theme, seed)[bi];
  const bg = paletteV2For(theme).backgrounds[((seed % 4) + 4) % 4];
  const situation = ep?.situation ?? `${bg}에서 아주 특별한 하루가 시작됐어.`;
  return `${situation} 우리는 ${josa(g.label, "을/를")} 해내려고 힘을 모았어. 오늘의 모험이 한 권의 그림책이 됐어!`;
}

/** 제목 3개 — 경로(시드×branch) 소유. 미저작 폴백: goal label 변형 3종. */
export function bookTitlesFor(theme: string, seed: number, bi: 0 | 1): [string, string, string] {
  const ep = episodeFor(theme, seed);
  if (ep?.titles) return ep.titles[bi];
  const g = goalPairForSeed(theme, seed)[bi];
  return [`{이름}의 ${g.label}`, `반짝반짝 ${g.label}`, `우리 함께 ${g.label}`];
}
