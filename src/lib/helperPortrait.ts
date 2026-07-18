import { supabase } from "@/integrations/supabase/client";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import { parsePortraitResponse } from "@/lib/portraitResponse";
import type { PortraitAppearance } from "@/lib/bookTypes";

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
): Promise<HelperPortrait | null> {
  try {
    const styleIdx = styleIdxFromArtStyle(artStyle);
    const { data, error } = await supabase.functions.invoke("generate-character-images", {
      body: {
        variantIndex: styleIdx,
        character: {
          name: helperName,
          characterType: "custom",
          // [표정 중립 2026-07-18] 초상은 **정체 참조**지 무드 참조가 아니다. 이름·trait에 감정이
          //   섞여 있으면(예: "속상한 친구") 초상이 그 표정으로 굳고, 참조가 붙는 전 페이지에서
          //   같은 얼굴이 나와 페이지별 표정 지시를 덮는다.
          //   파일럿 실측: helpee 이름이 중립("새 친구")인 A권은 표정이 정상 변화했고,
          //   감정을 품은 B권("속상한 친구")은 relieved/hopeful 페이지에서도 침울하게 고정됐다.
          customTypeDescription: `동화 속 조력자 캐릭터: ${helperName} — ${helperTrait}. 주인공이 아닌 귀여운 동행 캐릭터로, 전신·정면·흰 배경. 표정은 감정이 드러나지 않는 편안한 중립 표정으로 그린다(이름이나 설명에 감정이 담겨 있어도 슬픔·울음·화남을 얼굴에 넣지 말 것) — 이 그림은 외형 참조용이며 표정은 페이지마다 따로 지정된다.`,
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
