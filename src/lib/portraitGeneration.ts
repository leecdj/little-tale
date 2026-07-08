import { supabase } from "@/integrations/supabase/client";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import type { Character, PortraitAppearance } from "@/lib/bookTypes";
import { parsePortraitResponse } from "@/lib/portraitResponse";
export { pickRandomStyleIdx } from "@/lib/portraitStyle";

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

/** 초상 1장 생성 → 업로드 → public URL(+ Vision 외모 JSON). 실패 시 throw. */
export async function generatePortrait(
  character: Character, characterUuid: string, styleIdx: number,
): Promise<{ url: string; appearance?: PortraitAppearance }> {
  const headers = await buildHeaders();
  const { data, error } = await supabase.functions.invoke("generate-character-images", {
    headers,
    body: { variantIndex: styleIdx, character: toCharacterPayload(character) },
  });
  if (error) throw error;
  const { imageDataUrl, appearance } = parsePortraitResponse(data, styleIdx);
  if (!imageDataUrl) throw new Error("Invalid response format");
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) throw new Error("세션 오류 — 페이지를 새로 고침해주세요");
  const uploadResult = await uploadPortraitToStorage(imageDataUrl, userId, characterUuid, styleIdx);
  if (!uploadResult.ok) throw new Error("Storage upload failed");
  return { url: uploadResult.publicUrl, appearance };
}
