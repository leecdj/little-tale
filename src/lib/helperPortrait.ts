import { supabase } from "@/integrations/supabase/client";
import { uploadPortraitToStorage } from "@/lib/uploadPortrait";
import { parsePortraitResponse } from "@/lib/portraitResponse";
import type { PortraitAppearance } from "@/lib/bookTypes";
import { buildHelperPortraitDescription, type HelperWorldContext } from "@/lib/helperPortraitPrompt";
import { withDeadline } from "@/lib/withDeadline";

/**
 * 조연 초상 생성 전체 데드라인.
 * 호출 대상인 `generate-character-images`의 서버측 예산(45s,
 * `supabase/functions/generate-character-images/index.ts`)과 맞춘다 — 더 짧게 잡으면
 * 서버가 정상 응답할 상황에서 조기 포기하게 된다. 실측 소요는 ~18s라 2.5배 여유.
 * 이 시간을 넘기면 참조 없이 진행한다(일관성 약간 손해 < 이미지가 영영 안 뜨는 것).
 */
export const HELPER_PORTRAIT_TIMEOUT_MS = 45_000;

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
 *
 * ⚠️ **반드시 settle된다** — 소비처(`PreviewStory.tsx`)가 이 프라미스를 await하고,
 * 조연이 등장하는 페이지는 이게 끝나야 자기 이미지를 요청한다. settle되지 않으면
 * 그 페이지 이미지가 영영 생성되지 않는다. 그래서 전체를 withDeadline으로 감싼다.
 * 설계: `docs/superpowers/specs/2026-07-20-preview-latency-design.md` §6-B.
 */
export async function generateHelperPortrait(
  helperName: string,
  helperTrait: string,
  artStyle?: string,
  world?: HelperWorldContext,
  timeoutMs: number = HELPER_PORTRAIT_TIMEOUT_MS,
): Promise<HelperPortrait | null> {
  // 데드라인 초과 시 요청을 중단해 남은 이미지 생성 비용을 낭비하지 않는다.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await withDeadline(
      runHelperPortrait(helperName, helperTrait, artStyle, world, controller.signal),
      timeoutMs,
      null,
    );
  } catch {
    // runHelperPortrait는 오늘 throw하지 않지만, 그 사실에 계약을 의존하지 않는다 —
    // "이 함수는 절대 throw하지 않는다"가 여기서 자기충족적이어야 소비처가 안전하다.
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 실제 생성 절차. 어떤 실패에서도 throw하지 않고 null을 반환한다(기존 계약 유지). */
async function runHelperPortrait(
  helperName: string,
  helperTrait: string,
  artStyle: string | undefined,
  world: HelperWorldContext | undefined,
  signal: AbortSignal,
): Promise<HelperPortrait | null> {
  try {
    const styleIdx = styleIdxFromArtStyle(artStyle);
    const { data, error } = await supabase.functions.invoke("generate-character-images", {
      signal,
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
