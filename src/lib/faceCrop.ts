/**
 * 초상에서 **얼굴만** 원형 아바타에 담기 위한 크롭 계산.
 *
 * ## 왜 필요한가 (2026-08-30 편집장 지적)
 * 종전 `AvatarPortrait`는 고정 줌이었다 — `scale(1.6)` · `origin: center 22%`. 배율이 하나라
 * **캐릭터 프레이밍이 다르면 무너진다**: 작게 그려진 캐릭터는 몸이 같이 비치고, 크게 그려진
 * 캐릭터는 얼굴이 잘린다. 이 문제는 «밀리 승격»(ADR-0048)으로 아이 초상이 오른쪽 아바타가 되면서
 * 전면에 드러났다 — 종전 그 자리는 이미 얼굴 컷인 브랜드 얼굴이라 줌이 아예 꺼져 있었다.
 *
 * ## 왜 Vision을 안 쓰나
 * `characterLock`이 이미 초상에 Vision을 돌리므로 같은 콜에 얼굴 박스를 얹을 수 있고 한계비용도
 * 거의 0이다. 그런데 그 경로는 ⑴파이프라인·저장·프런트 배선이 전부 따라오고 ⑵**이미 생성된
 * 초상은 고쳐주지 못한다**(재생성 없이는 박스가 없다). 반면 아래 방식은 브라우저에서 이미지
 * 하나만 보면 되므로 **옛 초상도 즉시 고쳐진다.** 그래서 이쪽을 먼저 쓴다.
 *
 * ## 규칙 (실측으로 정했다)
 * 초상 생성 규약이 **"plain white background, studio framing, centered full-body pose"**라
 * (`_shared/prompts/image.ts`) 배경이 흰색이고 인물이 가운데 선다. 그래서:
 *   1. 흰색이 아닌 픽셀의 바운딩 박스 = 캐릭터가 실제로 차지한 영역(여백 제거)
 *   2. 그 영역의 **위에서 52%**를 «머리 띠»로 본다
 *   3. 머리 띠 안의 좌우 실제 범위를 재고, 그 폭과 띠 높이 중 **큰 쪽**에 여백 배수를 곱해 한 변으로
 *   4. 정사각형을 머리 띠의 가로 중심에 맞추고, 위로 한 변의 13%만큼 여유를 준다
 *
 * 🔴 **52%는 눈으로 고른 값이다.** 실제 프로덕션 초상 5종(사람 아이·거북·별·고양이·리본 소녀)에
 * 40 / 46 / 52%를 걸어 원형으로 렌더해 비교했다. 40%는 리본 소녀의 턱이 잘렸고 46%도 빠듯했다.
 * 52%에서 다섯 종 전부 얼굴이 원 안에 여유 있게 들어왔다. **바꾸려면 같은 방식으로 다시 볼 것** —
 * 행별 폭에서 «목»을 찾는 방식도 시도했지만 표본마다 신호가 달라 기각했다(별 캐릭터는 목이 없다).
 *
 * ## 🔴 정사각형을 «원»에 넣는다는 것 (2026-08-31 편집장 "위가 크롭되어 있다")
 * 위 규칙은 **정사각 크롭**을 잘 잡는다. 그런데 이 크롭이 놓이는 자리는 정사각이 아니라 **원**이고,
 * 정사각형의 네 귀퉁이는 원 밖이다 — 정사각 한 변의 위쪽 가장자리는 가운데만 원에 닿고 좌우로 갈수록
 * 빠르게 잘려 나간다. 그래서 «위 여유 5%»는 정사각형 기준으로는 충분한데 **원 기준으로는 0에 가깝고**,
 * 머리 위(머리카락·귀·리본·후드)가 원의 호에 잘렸다.
 *
 * 그래서 두 값을 함께 준다 — 한 변을 15% 키우고(`FACE_PAD_RATIO`), 위 여유를 13%로 올려
 * (`HEADROOM_RATIO`) 머리를 원 안쪽으로 **내려 앉힌다.** 얼굴 크기는 거의 그대로다(배율 −13%).
 *
 * 🔴 이 두 값도 눈으로 골랐다. 프로덕션 초상 6종(오늘자 세로형 784×1360 4종 + 정사각 1024 2종:
 * 사람 아이·강아지·토끼 2종·후드 소녀·고양이)에 네 조합을 걸어 **원형 88px로 렌더해 비교**했다
 * (`ab-shots.local/12·13-facecrop-calibration*.png`):
 *   · A 현행(×1.00·위5%)   → 6종 중 4종에서 머리 위가 잘렸다(강아지 리본·후드 꼭대기·고양이 귀·머리카락)
 *   · B ×1.15·머리 세로중앙 → 안 잘리지만 얼굴이 눈에 띄게 작아진다
 *   · **D ×1.15·위13%**     → 6종 전부 머리 위가 원 안에 들어오고 얼굴 크기는 A와 거의 같다 ← 채택
 *   · E ×1.22·머리 세로중앙 → 여유는 가장 크지만 얼굴이 가장 작다
 * (긴 토끼 귀는 어느 조합에서도 끝이 잘린다 — 귀까지 담으려면 얼굴이 절반이 된다. 감수한다.)
 */

/** 흰 배경으로 볼 채널 하한 — 생성 규약이 순백이지만 webp 압축·그레인으로 몇 단계 흔들린다. */
const WHITE_MIN = 238;
/** 표본 간격(px). 1024px 초상에서 2px면 충분하고 계산이 4배 싸다. */
const STEP = 2;
/** 머리 띠 = 콘텐츠 높이의 이 비율. 위 주석의 실측으로 고른 값. */
export const HEAD_BAND_RATIO = 0.52;
/**
 * 정사각형 위쪽 여유 — 머리카락·귀·리본·후드가 **원의 호**에 닿지 않게 한다.
 * 0.05 → 0.13 [2026-08-31]. 사유·실측은 파일 머리 주석 «정사각형을 원에 넣는다는 것».
 */
const HEADROOM_RATIO = 0.13;
/**
 * 한 변 여백 배수 — 원의 귀퉁이 손실을 갚는다(같은 절의 실측으로 1.15).
 * 1이면 «정사각형에 딱 맞는» 크롭이고, 원에서는 그게 곧 «머리 위가 잘린» 크롭이다.
 */
export const FACE_PAD_RATIO = 1.15;
/** 정수리 띠 = 콘텐츠 높이의 이 비율. 귀·뿔·모자가 들어갈 만큼만 얕게. */
export const CROWN_RATIO = 0.18;
/** 정수리가 원 안쪽으로 이만큼(한 변 대비)은 더 들어와 있어야 «닿았다»로 안 읽힌다. */
const CROWN_MARGIN = 0.02;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 아바타에 적용할 CSS 변환.
 *
 * `transform-origin: center`인 정사각 컨테이너에서 `scale(k) translate(tx%, ty%)`를 걸면
 * 얼굴 정사각형이 컨테이너를 꽉 채우며 **가운데 온다**.
 * (translate가 먼저 적용돼 얼굴 중심을 요소 중심으로 옮기고, 그 다음 중심 기준으로 확대된다.)
 */
export interface FaceTransform {
  scale: number;
  /** % 단위 — `translate(${tx}%, ${ty}%)` */
  tx: number;
  ty: number;
}

/**
 * 콘텐츠 박스 + 머리 띠의 좌우 범위 → 얼굴 정사각형.
 *
 * 순수 함수라 캔버스 없이 테스트한다 — 이 파일에서 **틀리기 쉬운 곳은 전부 여기**이고,
 * 픽셀 스캔은 그저 입력을 만들 뿐이다.
 */
export function faceSquare(
  content: Box,
  band: { left: number; right: number },
  imageW: number,
  imageH: number,
  /**
   * 정수리 좌우 범위(`scanPortrait().crown`). 주면 «머리 위가 원에 안 닿는» 위치를 **계산으로**
   * 정한다. 없으면 종전 고정 여유(`HEADROOM_RATIO`)로 떨어진다 — 옛 호출부 호환.
   */
  crown?: { left: number; right: number },
): Box {
  const bandH = Math.max(1, Math.round(content.h * HEAD_BAND_RATIO));
  const bandW = Math.max(1, band.right - band.left + 1);
  // 머리를 감싸는 정사각형에 여백 배수를 곱한다 — 원 안에서 귀퉁이가 잘리는 만큼을 미리 갚는다.
  const side = Math.min(Math.round(Math.max(bandW, bandH) * FACE_PAD_RATIO), imageW, imageH);
  const cx = (band.left + band.right) / 2;

  /**
   * 🔴 위 여유를 **고정 비율로 주면 안 된다** (2026-08-31 편집장 "원 안에 캐릭터가 crop돼서
   * 위에 귀가 잘렸는데").
   *
   * 크롭은 정사각형인데 놓이는 자리는 **원**이다. 원의 위쪽은 가운데만 깊고 좌우로 갈수록
   * 급히 얕아진다 — 그래서 «머리 위 13%»가 얼굴이 좁은 캐릭터에는 충분하고 **귀·뿔·모자가
   * 넓게 벌어진 캐릭터에는 모자란다.** 필요한 여유는 캐릭터마다 다르다.
   *
   * 그래서 정수리 반폭 `k`(한 변 대비)로부터 필요한 깊이를 **푼다**. 원의 중심에서 수평으로
   * `k`만큼 떨어진 곳의 원 윗변은 위에서 `u = 0.5 − √(0.25 − k²)` 깊이에 있다. 정수리가
   * 거기보다 얕으면 잘린다 → 여유를 그만큼(+여유분) 준다.
   *   · 정수리가 좁으면(k→0) u→0 → 종전과 비슷하게 얕은 여유
   *   · 정수리가 넓으면(k→0.5) u→0.5 → 머리를 원 한가운데까지 내려 앉힌다
   */
  let headroom = HEADROOM_RATIO;
  if (crown) {
    const crownHalf = Math.max(Math.abs(crown.left - cx), Math.abs(crown.right - cx));
    const k = Math.min(0.499, crownHalf / side);
    const needed = 0.5 - Math.sqrt(Math.max(0, 0.25 - k * k)) + CROWN_MARGIN;
    headroom = Math.max(HEADROOM_RATIO, needed);
  }

  // 위 여유를 주되 이미지 밖으로 나가지 않게 조인다. 좌우도 같은 이유로 clamp.
  const rawX = cx - side / 2;
  const rawY = content.y - side * headroom;
  const x = Math.round(Math.min(Math.max(rawX, 0), imageW - side));
  const y = Math.round(Math.min(Math.max(rawY, 0), imageH - side));
  return { x, y, w: side, h: side };
}

/** 얼굴 정사각형 → 정사각 컨테이너를 채우는 CSS 변환. */
export function transformFor(face: Box, imageW: number, imageH: number): FaceTransform {
  // 정사각 컨테이너 + object-cover라 이미지는 짧은 변 기준으로 꽉 찬다.
  const shown = Math.min(imageW, imageH);
  const scale = shown / face.w;
  const cx = face.x + face.w / 2;
  const cy = face.y + face.h / 2;
  // 이미지 중심 대비 얼굴 중심의 어긋남을 **요소 크기의 %**로 되돌린다.
  //
  // 🔴 두 축 모두 나누는 값은 `shown`(짧은 변)이다 — `imageW`·`imageH`가 아니다.
  //    object-cover는 **한 배율**(요소변 / 짧은 변)로 두 축을 함께 늘리므로, 이미지 px를
  //    요소 %로 되돌리는 환산도 두 축이 같은 값을 써야 한다. 정사각 초상에서는
  //    `imageW === imageH === shown`이라 이 셋이 구별되지 않아 오랫동안 안 드러났다.
  //    2026-08-29 모델 교체로 초상이 784×1360(0.576)이 되자 세로 환산만 1.73배 모자라게
  //    되어 **얼굴을 덜 끌어내렸고, 그 결과 아바타에서 머리 위가 잘렸다**(편집장 지적).
  const tx = -((cx - imageW / 2) / shown) * 100;
  const ty = -((cy - imageH / 2) / shown) * 100;
  return { scale, tx, ty };
}

/**
 * 흰 배경 초상에서 콘텐츠 박스와 머리 띠 좌우 범위를 읽는다.
 * 픽셀 데이터만 받으므로 캔버스 없이도 테스트할 수 있다.
 */
export function scanPortrait(
  data: Uint8ClampedArray,
  w: number,
  h: number,
): { content: Box; band: { left: number; right: number }; crown: { left: number; right: number } } | null {
  const opaque = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    if (data[i + 3] < 24) return false; // 투명은 배경
    return !(data[i] > WHITE_MIN && data[i + 1] > WHITE_MIN && data[i + 2] > WHITE_MIN);
  };

  let top = -1;
  let bottom = -1;
  let left = w;
  let right = -1;
  for (let y = 0; y < h; y += STEP) {
    for (let x = 0; x < w; x += STEP) {
      if (!opaque(x, y)) continue;
      if (top < 0) top = y;
      bottom = y;
      if (x < left) left = x;
      if (x > right) right = x;
    }
  }
  if (top < 0 || right < 0) return null;

  const content: Box = { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
  const bandBottom = top + content.h * HEAD_BAND_RATIO;
  let bl = w;
  let br = -1;
  for (let y = top; y <= bandBottom && y < h; y += STEP) {
    for (let x = 0; x < w; x += STEP) {
      if (!opaque(x, y)) continue;
      if (x < bl) bl = x;
      if (x > br) br = x;
    }
  }
  /**
   * 정수리 띠 — 콘텐츠 **맨 위 `CROWN_RATIO`**의 좌우 범위. 귀·뿔·모자·리본이 여기 있다.
   *
   * 🔴 왜 따로 재나: 원 안에서 «머리 위가 잘린다»를 풀려면 **가장 위쪽이 얼마나 넓은가**를
   *    알아야 한다. 머리 띠 전체 폭(`band`)은 볼·어깨까지 포함해 너무 넓고, 그걸로 계산하면
   *    귀가 얇은 캐릭터까지 과하게 축소된다. 잘리는 것은 «맨 위»뿐이므로 «맨 위»만 잰다.
   */
  const crownBottom = top + content.h * CROWN_RATIO;
  let cl = w;
  let cr = -1;
  for (let y = top; y <= crownBottom && y < h; y += STEP) {
    for (let x = 0; x < w; x += STEP) {
      if (!opaque(x, y)) continue;
      if (x < cl) cl = x;
      if (x > cr) cr = x;
    }
  }
  const crown = cr < 0 ? { left: content.x, right: content.x + content.w - 1 } : { left: cl, right: cr };

  // 띠가 비는 일은 없지만(콘텐츠 top이 띠 안이다) 방어적으로 콘텐츠 폭으로 떨어뜨린다.
  if (br < 0) return { content, band: { left: content.x, right: content.x + content.w - 1 }, crown };
  return { content, band: { left: bl, right: br }, crown };
}

const cache = new Map<string, Promise<FaceTransform | null>>();

/**
 * 초상 URL → 얼굴 변환. 실패하면 `null`이고, 호출부는 **종전 고정 줌으로 떨어진다.**
 *
 * ⚠️ 실패는 조용해야 한다 — 아바타는 아이가 처음 만나는 화면이고, 크롭을 못 구했다고
 * 얼굴이 사라지면 안 된다. CORS·디코딩·캔버스 어느 쪽이 막혀도 폴백이 그림을 지킨다.
 */
export function detectFaceTransform(src: string): Promise<FaceTransform | null> {
  const hit = cache.get(src);
  if (hit) return hit;

  const task = new Promise<FaceTransform | null>((resolve) => {
    if (typeof document === "undefined") return resolve(null);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) return resolve(null);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, w, h);
        const scan = scanPortrait(data, w, h);
        if (!scan) return resolve(null);
        resolve(transformFor(faceSquare(scan.content, scan.band, w, h, scan.crown), w, h));
      } catch {
        resolve(null); // 오염된 캔버스(CORS) 포함 — 조용히 폴백
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });

  cache.set(src, task);
  return task;
}
