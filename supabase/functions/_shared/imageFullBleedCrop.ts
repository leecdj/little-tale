import { Image } from "https://deno.land/x/imagescript@1.2.15/mod.ts";
import { decode as decodeBase64, encode as encodeBase64 } from "https://deno.land/std@0.168.0/encoding/base64.ts";

/**
 * 생성 이미지의 안쪽 border/matte/둥근 모서리를 결정론적으로 제거 → 전 페이지 full-bleed 보장.
 * Gemini가 full-bleed 프롬프트(네거티브 "no border/frame")를 일부 페이지에서 무시하고 테두리를 그리는
 * 문제(2026-07-10 육안 측정, 동화책 critical) 대응. insetRatio만큼 사방을 잘라내고 원본 정사각 크기로 리사이즈.
 * 실패 시 원본 반환(깨진 이미지 방지).
 */
export async function cropToFullBleed(pngBase64: string, insetRatio = 0.07): Promise<string> {
  try {
    const img = await Image.decode(decodeBase64(pngBase64));
    const inset = Math.round(Math.min(img.width, img.height) * insetRatio);
    if (inset <= 0) return pngBase64;
    const cropped = img.crop(inset, inset, img.width - inset * 2, img.height - inset * 2);
    cropped.resize(img.width, img.height); // 원본 정사각 크기 복원
    const encoded = await cropped.encode();
    return encodeBase64(encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength) as ArrayBuffer);
  } catch (e) {
    console.warn(`cropToFullBleed 실패, 원본 반환: ${e instanceof Error ? e.message : String(e)}`);
    return pngBase64;
  }
}
