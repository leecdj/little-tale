/**
 * libraryCardArt.ts — 책장 정사각 카드의 그림을 고르는 순수 판정 (편집장 확정 2026-08-02).
 *
 * 카드 그림은 **이탈 시점을 따라간다** — 새 이미지 생성 0장, 저장돼 있는 것만 쓴다:
 *   1순위 삽화: 무료 미리보기 1페이지(pages[].imageUrl — 미리보기까지 간 책)
 *   2순위 초상: 캐릭터 초상(storyBible.visualAnchor — 챗 초반부터 저장, PR#799 경위는
 *              resolveCharacterPortraitUrl 주석)
 *   3순위 글리프: 극초반 이탈(초상 생성 전) — 테마 그라디언트 + 캐릭터 글리프
 *
 * "미리보기 간 책만 남길까"는 기각 — 실측(2026-08-02 진단 SQL)에서 중간 이탈(3/2·5/4·7/6·8/7)이
 * 실사용의 다수였고, 그들이야말로 다시 불러올 대상이다. 숨기면 "사라지는 책"의 재생산.
 */
import { resolveCharacterPortraitUrl } from "./storyResume.ts";

export type LibraryCardArtKind = "illustration" | "portrait" | "glyph";
export interface LibraryCardArt {
  kind: LibraryCardArtKind;
  url?: string;
}

const clean = (v: unknown): string | undefined => {
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t.length > 0 ? t : undefined;
};

/** DB stories.pages(jsonb)에서 카드에 쓸 첫 삽화 URL — 1페이지 우선, 없으면 아무 삽화나. */
export function firstPageImageUrlOf(pages: unknown): string | undefined {
  if (!Array.isArray(pages)) return undefined;
  const withUrl = pages.filter(
    (p): p is { pageNumber?: unknown; imageUrl?: unknown } =>
      !!p && typeof p === "object" && !!clean((p as { imageUrl?: unknown }).imageUrl),
  );
  if (withUrl.length === 0) return undefined;
  const p1 = withUrl.find((p) => p.pageNumber === 1);
  return clean((p1 ?? withUrl[0]).imageUrl);
}

export function resolveLibraryCardArt(input: {
  firstPageImageUrl?: unknown;
  customCharacter?: { avatarImageUrl?: unknown } | null;
  storyBible?: unknown;
}): LibraryCardArt {
  const illustration = clean(input.firstPageImageUrl);
  if (illustration) return { kind: "illustration", url: illustration };
  const portrait = resolveCharacterPortraitUrl(input.customCharacter ?? undefined, input.storyBible);
  if (portrait) return { kind: "portrait", url: portrait };
  return { kind: "glyph" };
}

/** 주격 조사 — 받침 있으면 "이", 없으면 "가" ("별이 기다리고" / "반디가 기다리고"). 비한글·빈 문자열은 "가" 폴백. */
export const withSubjectParticle = (name: string): string => {
  const code = name.charCodeAt(name.length - 1);
  const isHangul = code >= 0xac00 && code <= 0xd7a3;
  return isHangul && (code - 0xac00) % 28 !== 0 ? `${name}이` : `${name}가`;
};
