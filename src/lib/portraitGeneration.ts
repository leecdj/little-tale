import { supabase } from "@/integrations/supabase/client";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import type { Character, PortraitAppearance } from "@/lib/bookTypes";
import { parsePortraitResponse } from "@/lib/portraitResponse";
import { resolvePortraitOutcome, type PortraitOutcome } from "@/lib/portraitOutcome";
import { readChildPhoto, clearChildPhoto } from "@/lib/childPhotoStore";
import { takeChildPhotoBase } from "@/lib/childPhotoBase";
export { pickRandomStyleIdx } from "@/lib/portraitStyle";
export type { PortraitOutcome } from "@/lib/portraitOutcome";

async function buildHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof apikey === "string" && apikey.trim()) headers.apikey = apikey.trim();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

function toCharacterPayload(c: Character) {
  return {
    name: c.name, type: c.type, characterType: c.characterType,
    species: c.species, speciesKo: c.speciesKo,
    customTypeDescription: c.customTypeDescription,
    signatureItem: c.signatureItem, accentColor: c.accentColor,
  };
}

/**
 * 초상 1장 생성 → (세션이 있으면) 업로드 → public URL(+ Vision 외모 JSON). 실패 시 throw.
 *
 * 🔴 [ADR-0053 §2.6] `opts.allowDraft`가 참일 때만 **세션 없이도 성공**한다 — 그 경우
 * 업로드를 건너뛰고 dataURL을 `pending: true`로 돌려주며, 초안(`draftPortrait.ts`)이 그것을
 * 보관하고 로그인 시 플러시가 올린다. 로그인 벽을 페이월 안으로 옮기기 위해 열어야 했던
 * **유일한 구조적 의존**이 여기였다(Storage RLS 폴더 = `auth.uid()`).
 *
 * ⚠️ 판정을 `userId == null`로 하지 않는 이유는 `portraitOutcome.ts`에 있다 —
 * 요약하면 «토큰 갱신 창의 일시적 null»을 초안으로 읽으면 로그인 사용자가 조용히 망가진다.
 * 호출부는 `resolveDraftMode() === "draft"`일 때만 `allowDraft`를 넘긴다.
 */
export async function generatePortrait(
  character: Character, characterUuid: string, styleIdx: number,
  opts?: { allowDraft?: boolean },
): Promise<PortraitOutcome<PortraitAppearance>> {
  const headers = await buildHeaders();
  /* [2026-10-10 아이 사진 주인공] 주인공 카드에서 사진을 넣었으면 **우리 GPU 엔진**(child-photo-hero)으로 그린다.
     사진은 한 번 쓰면 성공·실패와 무관하게 바로 지운다(동의 창 «따로 저장하지 않아요»). 실패하면 캐릭터만으로 종전 경로. */
  const photo = readChildPhoto();
  let photoResult: { imageDataUrl?: string; appearance?: PortraitAppearance } | null = null;
  if (photo) {
    clearChildPhoto();
    try {
      /* [2026-10-10] 사진을 고를 때 미리 그려 둔 ①이 있으면 같이 보낸다 — 엔진은 ②(옷 입히기)만. 아직 그리는 중이면 기다린다. */
      const base = await takeChildPhotoBase(photo, 90_000);
      const { data: pd, error: pe } = await supabase.functions.invoke("child-photo-hero", {
        headers,
        body: { photo, character: character.type ?? "child", characterName: character.name, ...(base ? { base } : {}) },
      });
      if (!pe) photoResult = parsePortraitResponse(pd, styleIdx);
    } catch (e) {
      console.warn("[child-photo] 사진 주인공 실패 — 캐릭터만으로 그린다:", e);
    }
  }
  let imageDataUrl: string | undefined;
  let appearance: PortraitAppearance | undefined;
  if (photoResult?.imageDataUrl) {
    ({ imageDataUrl, appearance } = photoResult);
  } else {
    const { data, error } = await supabase.functions.invoke("generate-character-images", {
      headers,
      body: { variantIndex: styleIdx, character: toCharacterPayload(character) },
    });
    if (error) throw error;
    ({ imageDataUrl, appearance } = parsePortraitResponse(data, styleIdx));
  }
  if (!imageDataUrl) throw new Error("Invalid response format");
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id ?? null;
  // 세션이 없으면 올릴 곳이 없다 — 업로드를 시도조차 하지 않는다(401 왕복 낭비 방지).
  // 그 상태를 정상으로 볼지 실패로 볼지는 아래 판정이 `allowDraft`로 가른다.
  const uploaded = userId
    ? await uploadPortraitToStorage(imageDataUrl, userId, characterUuid, styleIdx)
    : null;
  return resolvePortraitOutcome<PortraitAppearance>({
    allowDraft: opts?.allowDraft === true,
    userId,
    uploaded,
    dataUrl: imageDataUrl,
    appearance,
  });
}
