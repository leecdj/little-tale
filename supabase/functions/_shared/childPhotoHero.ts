/**
 * 아이 사진 주인공 — 서버·엔진이 같이 보는 계약 (2026-10-10).
 * 모습 목록은 랜딩 6종(`src/lib/landingStartCopy.ts` LANDING_CHARACTER_VALUES)과 같다 — 엔진(`infra/modal/photo_hero.py`)의 OUTFITS 키와도.
 */
export const CHILD_PHOTO_CHARACTERS = ["child", "cat", "dog", "lion", "fairy", "wizard"] as const;
export type ChildPhotoCharacter = typeof CHILD_PHOTO_CHARACTERS[number];
/** 폰에서 긴 변 1024px JPEG 0.85로 줄여 보낸다(≈150~400KB) — base64 4MB면 넉넉하고 그 이상은 막는다. */
export const MAX_CHILD_PHOTO_B64 = 4_000_000;
export function isChildPhotoCharacter(v: string): v is ChildPhotoCharacter {
  return (CHILD_PHOTO_CHARACTERS as readonly string[]).includes(v);
}
