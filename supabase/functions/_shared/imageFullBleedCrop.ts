import { Image } from "https://deno.land/x/imagescript@1.2.15/mod.ts";
import { decode as decodeBase64, encode as encodeBase64 } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { detectBorderInset, WHITE_MIN } from "./imageBorderDetect.ts";

/**
 * 생성 이미지의 흰 테두리(matte / inner frame / 둥근 모서리)를 제거해 full-bleed를 보장한다.
 *
 * Gemini가 full-bleed 프롬프트와 네거티브("no border/frame/matte/sticker on white background")를
 * **일부 페이지에서 무시하고** 흰 액자를 그린다(2026-07-10 최초 관측 · 2026-08-04 편집장 재관측 —
 * 프로덕션 3장에서 여전히 남아 있었다). 말로는 막히지 않으므로 픽셀에서 지운다.
 *
 * ⚠️ 옛 구현은 **테두리가 있든 없든 사방 7%를 무조건 잘랐다.** 그래서 두 방향으로 다 틀렸다:
 *   · 테두리가 7%보다 두꺼우면 → 흰 띠가 그대로 남는다 (재관측된 3장이 이 경우)
 *   · 테두리가 아예 없으면 → 멀쩡한 그림의 7%를 잘라낸다 (인물 발끝·머리가 사라진다)
 * 지금은 **실제로 흰 줄이 몇 줄인지 세어서 그만큼만** 자른다. 없으면 한 픽셀도 건드리지 않는다.
 */

export async function cropToFullBleed(pngBase64: string): Promise<string> {
  try {
    const img = await Image.decode(decodeBase64(pngBase64));
    const isWhite = (x: number, y: number): boolean => {
      const px = img.getPixelAt(x + 1, y + 1); // imagescript 좌표는 1-based
      const r = (px >> 24) & 0xff, g = (px >> 16) & 0xff, b = (px >> 8) & 0xff;
      return r >= WHITE_MIN && g >= WHITE_MIN && b >= WHITE_MIN;
    };
    const inset = detectBorderInset(img.width, img.height, isWhite);
    // 테두리가 없으면 **아무것도 하지 않는다** — 멀쩡한 그림을 안 자르는 것이 이 함수의 나머지 절반이다.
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
