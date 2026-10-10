import { supabase } from "@/integrations/supabase/client";

/**
 * [2026-10-10 편집장 «아이 사진 말고 어른·사람 아닌 것을 넣으면?»] 사진을 고른 직후의 빠른 확인.
 * 중계 `child-photo-hero`(mode: "check") → 엔진 CPU 얼굴 확인. 사진은 저장하지 않는다(그리기와 같은 약속).
 *
 * 🔴 **확인이 안 되면 통과시킨다**(fail-open) — 네트워크·서버 문제로 손님이 사진을 못 넣으면 안 된다.
 *    마지막 문은 그리기 직전 엔진의 같은 확인 + 부적절한 사진 차단이다(`infra/modal/photo_hero.py`).
 */
import { toVerdict, type PhotoVerdict } from "@/lib/childPhotoVerdict";
export type { PhotoVerdict };
export const PHOTO_CHECK_TIMEOUT_MS = 15_000;

export async function checkChildPhoto(dataUrl: string): Promise<PhotoVerdict> {
  try {
    const call = supabase.functions.invoke("child-photo-hero", { body: { mode: "check", photo: dataUrl } });
    const timeout = new Promise<null>((r) => setTimeout(() => r(null), PHOTO_CHECK_TIMEOUT_MS));
    const res = await Promise.race([call, timeout]);
    if (!res || res.error) return "ok";
    return toVerdict(res.data);
  } catch {
    return "ok";
  }
}

