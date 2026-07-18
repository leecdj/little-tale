import { supabase } from "@/integrations/supabase/client";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import { parsePortraitResponse } from "@/lib/portraitResponse";
import type { PortraitAppearance } from "@/lib/bookTypes";
import { buildHelperPortraitDescription, type HelperWorldContext } from "@/lib/helperPortraitPrompt";

/** visualAnchor.artStyle 문자열 → generate-character-images variantIndex (0=3D/1=애니/2=크레용) */
export function styleIdxFromArtStyle(artStyle?: string): number {
  const s = (artStyle ?? "").toLowerCase();
  if (/anime|chibi|cel/.test(s)) return 1;
  if (/crayon|pastel|hand-drawn/.test(s)) return 2;
  return 0;
}

export type HelperPortrait = { url: string; appearance?: PortraitAppearance };

/**
 * [Track2 1b] helper(조연 1호) 초상 1장 생성 + Vision 외형 추출 + 업로드.
 * 기존 generate-character-images 재사용(응답에 appearance 포함 — 엣지 신규 0).
 * 실패 = null 반환(throw 아님) — helper 없이 현행 동작으로 진행, 책 생성을 절대 막지 않는다.
 * 업로드 실패 시 dataURL로 폴백(generate-images가 dataUrl 참조도 수용).
 */
export async function generateHelperPortrait(
  helperName: string,
  helperTrait: string,
  artStyle?: string,
  world?: HelperWorldContext,
): Promise<HelperPortrait | null> {
  try {
    const styleIdx = styleIdxFromArtStyle(artStyle);
    const { data, error } = await supabase.functions.invoke("generate-character-images", {
      body: {
        variantIndex: styleIdx,
        character: {
          name: helperName,
          characterType: "custom",
          customTypeDescription: buildHelperPortraitDescription(helperName, helperTrait, world),
        },
      },
    });
    if (error) return null;
    const { imageDataUrl, appearance } = parsePortraitResponse(data, styleIdx);
    if (!imageDataUrl) return null;
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return null;
    const up = await uploadPortraitToStorage(imageDataUrl, userId, crypto.randomUUID(), styleIdx);
    return up.ok ? { url: up.publicUrl, appearance } : { url: imageDataUrl, appearance };
  } catch {
    return null;
  }
}
