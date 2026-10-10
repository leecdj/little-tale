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

/** 사진 확인 판정 — 엔진(`infra/modal/photo_hero.py` `_assess` · NSFW)과 앱(`ChildPhotoSlot`)이 같이 보는 코드. */
export const PHOTO_VERDICTS = ["ok", "no_face", "multi_face", "too_small", "too_dark", "unsafe"] as const;
export type PhotoVerdict = typeof PHOTO_VERDICTS[number];
export function isPhotoVerdict(v: string): v is PhotoVerdict {
  return (PHOTO_VERDICTS as readonly string[]).includes(v);
}
/** 빠른 확인 한도 — 그리기보다 넉넉하다(사진을 몇 번 바꿔 고를 수 있다). CPU라 한 번에 거의 0원. */
export const PHOTO_CHECK_LIMITS = { global: 5000, ip: 200, story: 600 };
/**
 * 확인 엔드포인트 주소 — 비밀 `MODAL_PHOTO_CHECK_URL`이 있으면 그것, 없으면 그리기 주소에서 끌어낸다
 * (Modal은 `<계정>--<앱>-<클래스>-<메서드>.modal.run` 규칙: `photohero-hero` → `photocheck-check`). 비밀을 하나 더 안 만들려고.
 */
export function photoCheckUrl(heroUrl: string, explicit?: string | null): string {
  return explicit || heroUrl.replace("-photohero-hero.", "-photocheck-check.");
}
