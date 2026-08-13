/**
 * 생성 이미지의 흰 액자(matte / inner frame / 둥근 모서리)를 **브라우저에서** 제거한다.
 *
 * ## 왜 브라우저인가 (2026-08-13 결정)
 *
 * 원래 이 일은 Edge에서 `imagescript`(WASM)로 했다. 그런데 그 라이브러리가 모듈 로드 시
 * WASM을 fetch하는데 Supabase 런타임이 그 응답의 brotli를 못 풀어 **worker가 통째로 죽었다**
 * (`docs/history/incidents/2026-08-13-generate-images-worker-crash.md`).
 * 동적 import로 급한 불은 껐지만 크롭 자체는 계속 실패했고, 프로덕션 표본 3장 중 **3장 모두**
 * 흰 액자가 남았다 — 한 장은 그림이 스티커처럼 떠 있어 표지로 쓸 수 없는 상태였다.
 *
 * 브라우저에는 **이미 성숙한 이미지 디코더가 있다.** 외부 라이브러리가 필요 없고,
 * 그래서 이 경로에는 오늘 같은 장애가 구조적으로 생길 수 없다.
 *
 * ## 판정 로직은 새로 쓰지 않는다
 *
 * 흰 줄을 세는 계산은 `imageBorderDetect.ts`에 **순수 함수로 이미 분리**돼 있다
 * (그 파일 주석: "픽셀 접근자만 받으므로 imagescript 없이 테스트할 수 있다").
 * 그 판단은 이 파이프라인에서 가장 잘 틀리는 곳이고 이미 검증돼 있으므로 **한 줄도 고치지 않는다.**
 * 바뀌는 것은 픽셀을 어디서 읽느냐뿐이다 — Deno 이미지 객체 → Canvas ImageData.
 *
 * ⚠️ **초상(캐릭터 그림)에는 쓰지 않는다.** 그쪽은 흰 배경이 **의도된 것**이라
 *    (`generate-character-images`가 "plain white background only"를 명시) 여기 로직으로는
 *    그림 전체가 테두리로 잡힌다. 장면 이미지(페이지·표지) 전용이다.
 */
import { detectBorderInset, WHITE_MIN } from "../../supabase/functions/_shared/imageBorderDetect";

/** 이 크기를 넘는 이미지는 축소본으로 판정한다 — 판정에 원본 해상도가 필요하지 않다. */
const DETECT_MAX_SIDE = 512;

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  // decode()는 onload보다 정확하다 — 디코딩까지 끝난 뒤에 resolve된다.
  await img.decode();
  return img;
}

/**
 * 흰 액자를 찾아 잘라내고 원래 크기로 되돌린 data URL을 반환한다.
 * 액자가 없으면 **입력을 그대로** 돌려준다(한 픽셀도 건드리지 않는다).
 *
 * 실패는 전부 삼키고 원본을 반환한다 — 크롭은 마감이지 필수 기능이 아니다.
 * 여기서 던지면 그림 한 장이 통째로 사라진다.
 */
export async function cropFullBleed(dataUrl: string): Promise<string> {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image")) return dataUrl;
  if (typeof document === "undefined") return dataUrl; // SSR·테스트 환경

  try {
    const img = await loadImage(dataUrl);
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return dataUrl;

    // ── 판정: 축소본에서 한다. 1024²를 통째로 훑을 이유가 없다(계산량 4배 차이).
    const scale = Math.min(1, DETECT_MAX_SIDE / Math.max(w, h));
    const dw = Math.max(1, Math.round(w * scale));
    const dh = Math.max(1, Math.round(h * scale));

    const probe = document.createElement("canvas");
    probe.width = dw;
    probe.height = dh;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    if (!pctx) return dataUrl;
    pctx.drawImage(img, 0, 0, dw, dh);
    const { data } = pctx.getImageData(0, 0, dw, dh);

    const isWhite = (x: number, y: number): boolean => {
      const i = (y * dw + x) * 4;
      return data[i] >= WHITE_MIN && data[i + 1] >= WHITE_MIN && data[i + 2] >= WHITE_MIN;
    };

    const insetSmall = detectBorderInset(dw, dh, isWhite);
    if (insetSmall <= 0) return dataUrl;

    // 축소본에서 잰 두께를 원본 좌표로 되돌린다.
    const inset = Math.round(insetSmall / scale);
    const side = Math.min(w, h) - inset * 2;
    if (side <= 0) return dataUrl;

    // ── 잘라내고 **원래 크기로 복원**한다. 크기가 바뀌면 조판이 흔들린다.
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const octx = out.getContext("2d");
    if (!octx) return dataUrl;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(img, inset, inset, w - inset * 2, h - inset * 2, 0, 0, w, h);

    return out.toDataURL("image/png");
  } catch {
    // 원본 반환 — 액자 있는 그림이 그림 없음보다 낫다.
    return dataUrl;
  }
}
