/**
 * 삽화 `<img>`의 src를 **교체할 때 화면이 비지 않게** 하는 한 곳.
 *
 * 배경: 미리보기 뷰어의 삽화는 먼저 `data:`(base64)로 뜨고, 백그라운드 영속화가 Storage 업로드를
 * 마치면 **같은 `<img>`의 src를 https URL로 바꾼다**(PreviewStory 영속화 effect 2곳). 그 새 URL은
 * 브라우저가 한 번도 받은 적이 없고, 교체는 react-pageflip이 `display:none`으로 둔 페이지에서
 * 일어나므로 로드가 미뤄진다 → 그 페이지를 다시 열 때 받기 시작하고 그 동안 프레임이 빈다.
 *
 * 그래서 계약은 하나다: **새 URL을 디코드까지 끝낸 다음에만 교체한다.** 못 끝내면(실패·지연)
 * 그냥 교체해 현행 동작으로 폴백한다 — 영속화를 막지 않는 것이 더 중요하다(교체가 멎으면
 * `data:` 원본이 메모리에 계속 남는다).
 */

/** `raw` = 즉시 교체(수정 전 동작, 하네스 대조군) · `decoded` = 디코드 후 교체(계약) */
export type ImageSwapMode = "raw" | "decoded";

/**
 * 프리로드 상한(ms). 넘기면 그냥 교체한다.
 * 왜 상한이 필요한가: 여기서 무한정 기다리면 `data:` 원본이 state에 계속 붙잡혀 있고
 * (책 20장 × ~2.4MB), 업로드 루프도 그만큼 늦어진다. 도착한 이미지 한 장을 받는 시간은
 * 정상 회선에서 수백 ms라, 3초는 "이상하다"의 문턱이지 정상 경로의 대기가 아니다.
 */
export const IMAGE_SWAP_DECODE_TIMEOUT_MS = 3000;

type PreloadOptions = {
  timeoutMs?: number;
  /** 테스트 주입용 — 기본은 브라우저 `new Image()` + `decode()` */
  decode?: (url: string) => Promise<void>;
};

/** 브라우저 기본 디코더 — 로드 + 디코드가 **둘 다** 끝나야 resolve된다. */
function browserDecode(url: string): Promise<void> {
  const img = new Image();
  img.src = url;
  // decode()는 로드 실패에도 reject하므로 별도 onerror가 필요 없다.
  return img.decode();
}

/**
 * 새 URL을 받아 디코드까지 끝낸다.
 * @returns 디코드 성공 여부. 실패·타임아웃이어도 **던지지 않는다** — 호출부는 그냥 교체한다.
 */
export async function preloadDecoded(url: string, opts: PreloadOptions = {}): Promise<boolean> {
  const timeoutMs = opts.timeoutMs ?? IMAGE_SWAP_DECODE_TIMEOUT_MS;
  const decode = opts.decode ?? browserDecode;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<"timeout">((resolve) => {
      timer = setTimeout(() => resolve("timeout"), timeoutMs);
    });
    const result = await Promise.race([decode(url).then(() => "ok" as const), timeout]);
    return result === "ok";
  } catch {
    return false; // 404·CORS·디코드 실패 — 교체는 그대로 진행한다(현행 동작)
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

/**
 * src 교체 한 지점. `commit`은 state 갱신(= 실제 교체)이며 **항상 정확히 한 번** 불린다.
 * 실패해도 교체한다: 새 URL이 정말 못 쓰는 것이면 그건 이 함수가 아니라 이미지 자체의 문제고,
 * 여기서 교체를 취소하면 `data:` 원본이 영구히 state에 남아 메모리를 먹는다.
 */
export async function swapImageSrc(
  url: string,
  mode: ImageSwapMode,
  commit: (url: string) => void,
  opts: PreloadOptions = {},
): Promise<void> {
  if (mode === "decoded") await preloadDecoded(url, opts);
  commit(url);
}
