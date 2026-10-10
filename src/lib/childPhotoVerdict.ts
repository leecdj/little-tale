/** 사진 확인 판정 코드 — 서버 `supabase/functions/_shared/childPhotoHero.ts` PHOTO_VERDICTS와 같다. 순수(노드 테스트용). */
export type PhotoVerdict = "ok" | "no_face" | "multi_face" | "too_small" | "too_dark" | "unsafe";
const REJECTS: readonly PhotoVerdict[] = ["no_face", "multi_face", "too_small", "too_dark", "unsafe"];
export function toVerdict(data: unknown): PhotoVerdict {
  const code = (data as { code?: unknown } | null)?.code;
  return typeof code === "string" && (REJECTS as readonly string[]).includes(code) ? (code as PhotoVerdict) : "ok";
}
