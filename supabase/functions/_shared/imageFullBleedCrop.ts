import { decode as decodeBase64, encode as encodeBase64 } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { detectBorderInset, WHITE_MIN } from "./imageBorderDetect.ts";

/**
 * 🔴 imagescript는 **동적 import로만** 불러온다. 정적 import는 프로덕션을 죽인다.
 *
 * ## 2026-08-13 장애 — generate-images 전면 사망
 *
 * `imagescript/mod.ts`는 모듈 평가 시점에 `utils/wasm/tiff.js`에서 WASM 바이너리를
 * **top-level await로 fetch**한다. 그 응답의 brotli 디코딩이 Deno 런타임에서 실패하면서
 * 잡히지 않는 거부가 발생했다:
 *
 *   event loop error: TypeError: brotli error
 *     at Response.arrayBuffer (ext:deno_fetch/22_body.js:306)
 *     at https://deno.land/x/imagescript@1.2.15/utils/wasm/tiff.js:6
 *
 * 정적 import면 이게 **진입 모듈 평가 중**에 터져 worker가 통째로 죽는다 —
 * 로그에 `booted (44ms)` 직후 event loop error가 찍히고, 이후 모든 요청이 WORKER_ERROR(500).
 * 이 함수의 try/catch는 **아무 소용이 없다.** 함수 본문에 도달조차 못 하기 때문이다.
 *
 * ⚠️ **롤백으로 못 고친다.** 원격 의존성은 배포할 때마다 새로 받아오므로, 우리 코드를
 *    어느 시점으로 되돌려도 같은 WASM을 같은 방식으로 가져온다(실측: 3개 커밋 롤백 전부 실패).
 *    실제로 이 장애의 진단이 늦어진 이유가 그것이다.
 *
 * 동적 import로 옮기면 ①부팅이 성공하고 ②실패해도 아래 catch가 받아 **원본 이미지를 그대로
 * 반환**한다. 흰 테두리 제거는 품질 개선이지 필수 기능이 아니다 — 그것을 잃는 것과
 * 그림 생성 전체가 죽는 것은 비교 대상이 아니다.
 */
type ImageModule = typeof import("https://deno.land/x/imagescript@1.2.15/mod.ts");
let imageModPromise: Promise<ImageModule> | null = null;

function loadImageScript(): Promise<ImageModule> {
  // 한 번만 받아온다 — 이미지마다 WASM을 새로 내려받으면 그게 또 다른 장애가 된다.
  imageModPromise ??= import("https://deno.land/x/imagescript@1.2.15/mod.ts");
  return imageModPromise;
}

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
    const { Image } = await loadImageScript();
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
    // 여기 도달 = 크롭을 못 했다는 뜻이지, 그림을 못 만들었다는 뜻이 아니다.
    // 원본을 그대로 돌려주면 흰 테두리가 남을 수는 있어도 **책은 나온다.**
    console.warn(`cropToFullBleed 실패, 원본 반환: ${e instanceof Error ? e.message : String(e)}`);
    // 모듈 로드 자체가 실패했으면 캐시를 비워 다음 요청이 다시 시도하게 둔다
    // (일시적 네트워크·압축 문제였다면 회복되고, 아니면 매번 이 catch로 떨어질 뿐이다).
    imageModPromise = null;
    return pngBase64;
  }
}
