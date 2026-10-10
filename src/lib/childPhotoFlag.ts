/**
 * [2026-10-10 편집장 «사진 기능 넣자»] 아이 사진 주인공(선택) — **기본 켜짐.** 끄려면 `VITE_CHILD_PHOTO=off`.
 *
 * 켜기 전 조건(모두 완료): ① 자체 GPU 엔진(Modal · Qwen-Image-Edit-2511, `infra/modal/photo_hero.py`)
 * ② 중계 함수 `child-photo-hero`(키는 Supabase 비밀) ③ 처리방침 2·3·5·8조 + LEGAL_VERSION 2026-10-10
 * ④ L3 가드 재정의(`legalDocs.test.ts`) ⑤ 실기 확인(사진 → 동의 → 주인공 → 책 표지까지 같은 아이).
 * 엔진이 죽어도 안전하다 — 사진 경로가 실패하면 캐릭터만으로 종전 그림이 나온다(`portraitGeneration.ts`).
 */
export const isChildPhotoEnabled = (): boolean =>
  !["off", "false", "0"].includes(String(import.meta.env?.VITE_CHILD_PHOTO ?? "").trim().toLowerCase());
