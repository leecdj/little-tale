/**
 * [스티커 코어] 배경 제거의 순수 픽셀 로직 — 캔버스 없이 테스트 가능(`spriteCutoutCore.test.ts`).
 * 캔버스 래퍼는 `spriteCutout.ts`.
 *
 * ## 두 모드 (2026-08-06 진단 — 파스텔 잠식 사고)
 * - `gradient`: 직전 픽셀과 비교하며 그라데이션을 추적. **카드/정적 에셋 전용**(배경이 그라데이션).
 *   단점: 다운스케일 소프트 엣지를 디딤돌 삼아 캐릭터 내부로 진입한다. 파스텔(흰색과 거리
 *   34~64)은 SEED_MAX_DRIFT(96) 안이라 폭주 방지가 못 막고, 86% 비율 가드는 부분 잠식을
 *   통과시켰다 — 그게 "캐릭터가 투명하게 깨진다"의 정체다.
 * - `uniformBg`: **캐릭터 초상 전용**(생성 규약이 순백 배경 — generate-character-images
 *   GLOBAL_RULES). 시드(모서리)색 기준 거리로만 지운다 — 그라데이션 추적 없음.
 *   파스텔은 흰색과 거리 34+ > UNIFORM_TOLERANCE라 원천 보호. 연결성은 유지한다
 *   (몸 안에 갇힌 순백 배·눈흰자는 모서리와 단절이라 안 지워진다).
 *
 * ## 초과 제거 가드 (uniformBg 전용 안전망)
 * 흰색에 아주 가까운 부위(흰 가슴·소매)가 배경과 이어져 뚫리는 건 색만으로 못 막는다.
 * 판정: **엄격 허용치(노이즈 수준 12)로 지운 양**과 **관용치(28)로 지운 양**의 차이가
 * 프레임의 일정 비율을 넘으면, 그 초과분은 배경이 아니라 몸이다 → 실패를 반환하고
 * 버퍼를 건드리지 않는다. 호출부는 원본 폴백(초상 카드째 렌더)으로 우아하게 진다.
 * (몸 대부분이 순백인 캐릭터는 엄격 패스도 먹지만, 그 경우 총 제거율이 비율 가드를 넘어
 * 같은 폴백에 떨어진다 — 흰 몸 + 흰 배경은 색 정보만으로는 분리 불가능한 영역이다.)
 * "코어 투명율" 지표를 기각한 이유: 마른 체형은 트림 박스 중심부에 다리 사이·몸 옆 배경이
 * 정당하게 들어와 오판한다(시소 94% 사건과 같은 계열의 함정).
 */

export type PixelBuffer = { data: Uint8ClampedArray; width: number; height: number };

export type CutoutMode = "gradient" | "uniformBg";

/** 4모서리끼리 이 거리 안이면 균일 배경으로 본다(순백/파스텔 단색 초상) */
const CORNER_UNIFORM_MAX = 24;

/**
 * 배경 유형 자가 판별 — 초상 진입점(`cutoutPortraitSprite`)이 카드류 입력을 받아도
 * 안전하게 gradient 경로로 보낸다. 4모서리 색이 서로 CORNER_UNIFORM_MAX 안이면 균일 배경.
 * 단일 픽셀이 아니라 **모서리 3×3 패치 평균**으로 잰다 — 생성물 코너의 압축 노이즈
 * 한 점이 판별을 뒤집으면 고친 버그가 그 이미지에서만 조용히 재발한다(리뷰어 경고).
 */
export function classifyBackground(buf: PixelBuffer): CutoutMode {
  const { data: d, width: w, height: h } = buf;
  const patch = (x0: number, y0: number): [number, number, number] => {
    let r = 0;
    let g = 0;
    let b = 0;
    let n = 0;
    for (let dy = 0; dy < 3; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        const x = Math.min(w - 1, x0 + dx);
        const y = Math.min(h - 1, y0 + dy);
        const p = (y * w + x) * 4;
        r += d[p];
        g += d[p + 1];
        b += d[p + 2];
        n++;
      }
    }
    return [r / n, g / n, b / n];
  };
  const corners = [patch(0, 0), patch(w - 3, 0), patch(0, h - 3), patch(w - 3, h - 3)];
  for (let i = 0; i < corners.length; i++) {
    for (let j = i + 1; j < corners.length; j++) {
      const [r1, g1, b1] = corners[i];
      const [r2, g2, b2] = corners[j];
      if (Math.hypot(r1 - r2, g1 - g2, b1 - b2) > CORNER_UNIFORM_MAX) return "gradient";
    }
  }
  return "uniformBg";
}

/** gradient 모드: 직전 픽셀과의 색 거리 허용치(왜 26인지는 spriteCutout.ts 이력 주석) */
const TOLERANCE = 26;
/** gradient 모드: 시드 색에서 이만큼 벗어나면 배경이 아니다(폭주 방지) */
const SEED_MAX_DRIFT = 96;
/**
 * uniformBg 모드: 시드(순백)에서 이 거리 안만 배경으로 본다.
 * 상한 근거 = 실캐릭터 팔레트 최솟값: 크림/아이보리(250,240,225)가 흰색과 거리 34.
 * 28이면 생성 노이즈·오프화이트는 먹고 아이보리 캐릭터는 6의 여유로 산다.
 */
const UNIFORM_TOLERANCE = 28;
/** 초과 제거 가드의 엄격 허용치 — 압축 노이즈 수준. 진짜 배경은 이 안에서 다 지워진다 */
const UNIFORM_TOLERANCE_STRICT = 12;
/**
 * 초과 제거 가드: (관용 제거량 − 엄격 제거량)이 프레임의 이 비율을 넘으면 몸을 먹은 것.
 * 하한 근거: 정상 초상의 초과분은 소프트 엣지 링(1~2px 둘레)뿐 — 320px 기준 실측 2~3.6%.
 */
const UNIFORM_EXTRA_MAX = 0.05;
/** 경계 소프트닝 폭(px) — 계단현상 완화. gradient 모드 전용(uniformBg는 아래 «오염 제거»가 대신한다) */
const FEATHER = 2;

/**
 * ## 가장자리 «오염 제거» (uniformBg 전용, 2026-08-31)
 *
 * 🔴 무엇이 문제였나: flood fill은 시드색에서 `UNIFORM_TOLERANCE`(28) 안만 지운다. 그런데
 * 캐릭터 윤곽의 안티에일리어스 픽셀은 **캐릭터색과 배경색이 섞인 값**이라 그 거리 밖에 있고,
 * 그래서 «배경 흰색을 머금은 채» 살아남았다. 종전 페더는 그 픽셀의 알파만 0.55씩 두 번 깎아
 * (255→140→77) **흐리게 만들 뿐 흰색을 빼지 않았다.**
 *
 * 흰 카드 위에서는 흰 테두리가 안 보인다. 그런데 무대판은 배경을 무채색·어둡게 깔아
 * (`heroPlacement.DEFAULT_WASH` = saturate .28 · brightness .9) 주인공을 색으로 띄우므로,
 * 그 테두리가 **후광**으로 읽힌다(편집장 "누끼 잘 따야겠다").
 * 실측(샘플 초상 537×720): 반투명 링 2,092px · **평균 밝기 220 · 77%가 215보다 밝음.**
 *
 * ## 어떻게 고치나
 * 섞인 픽셀은 `C = α·F + (1−α)·W`다(W=배경 시드색). α를 알면 원래 색 `F`를 되돌릴 수 있다:
 *   `F = (C − (1−α)·W) / α`
 * α는 **시드색에서 얼마나 멀어졌는가**로 추정한다 — `UNIFORM_TOLERANCE`에서 0, `ALPHA_FULL`에서 1.
 * 결과는 ①흰빛이 빠진 진짜 캐릭터 색 ②두 단계가 아닌 **연속 알파**(계단 사라짐)다.
 *
 * ⚠️ 캐릭터 자신이 흰색에 가까운 부위는 α가 낮게 추정돼 반투명해진다. 그건 색 정보만으로는
 *    분리 불가능한 영역이고(파일 헤더의 «흰 몸 + 흰 배경»), 초과 제거 가드가 이미 그 클래스를
 *    통째로 실패시킨다. 여기서는 폭 `EDGE_BAND`(2px) 띠로 범위를 묶어 피해를 가둔다.
 * ⚠️ gradient 모드에는 걸지 않는다 — 배경이 그라데이션이라 되돌릴 «하나의 W»가 없다.
 */
const EDGE_BAND = 2;
/**
 * 이웃 «진짜 색»이 배경에서 이만큼도 안 떨어져 있으면 분리를 포기한다.
 * 흰 배경 위의 흰 캐릭터 — 색 정보만으로는 α를 나눌 수 없는 영역이라, 억지로 나누면
 * 몸이 반투명해진다. 그 경우 픽셀을 **손대지 않고** 둔다(종전 동작 = 불투명 유지).
 */
const REF_MIN_DIST = 24;

function colorDist(d: Uint8ClampedArray, a: number, b: number): number {
  const dr = d[a] - d[b];
  const dg = d[a + 1] - d[b + 1];
  const db = d[a + 2] - d[b + 2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/** 네 모서리 시드 flood fill — visited(지울 픽셀)만 계산, 버퍼는 불변 */
function floodFromCorners(
  buf: PixelBuffer,
  accept: (d: Uint8ClampedArray, p: number, fromIdx: number, seeds: number[]) => boolean,
): Uint8Array {
  const { data: d, width: w, height: h } = buf;
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];
  const seeds: number[] = [];

  const push = (x: number, y: number, fromIdx: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    if (!accept(d, p, fromIdx, seeds)) return;
    visited[p] = 1;
    stack.push(p);
  };

  for (const [sx, sy] of [
    [0, 0],
    [w - 1, 0],
    [0, h - 1],
    [w - 1, h - 1],
  ]) {
    const p = sy * w + sx;
    seeds.push(p);
    if (!visited[p]) {
      visited[p] = 1;
      stack.push(p);
    }
  }

  while (stack.length) {
    const p = stack.pop() as number;
    const x = p % w;
    const y = (p / w) | 0;
    push(x + 1, y, p);
    push(x - 1, y, p);
    push(x, y + 1, p);
    push(x, y - 1, p);
  }
  return visited;
}

const acceptGradient = (d: Uint8ClampedArray, p: number, fromIdx: number, seeds: number[]) =>
  // ① 직전 픽셀과 가까울 것(그라데이션 추적) ② 시드에서 너무 멀지 않을 것(폭주 방지)
  colorDist(d, p * 4, fromIdx * 4) <= TOLERANCE &&
  seeds.some((s0) => colorDist(d, p * 4, s0 * 4) <= SEED_MAX_DRIFT);

const acceptUniform = (tolerance: number) =>
  (d: Uint8ClampedArray, p: number, _fromIdx: number, seeds: number[]) =>
    // 시드색 기준만 — 소프트 엣지를 디딤돌로 못 쓴다
    seeds.some((s0) => colorDist(d, p * 4, s0 * 4) <= tolerance);

function countSet(a: Uint8Array): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i]) n++;
  return n;
}

/**
 * 네 모서리에서 시드해 배경을 지운다. 성공 시 지워진 픽셀의 알파를 0으로 만들고
 * 경계를 페더링한다. 실패(과잉 제거·몸통 뚫림) 시 **버퍼를 건드리지 않고** false.
 */
export function removeBackgroundInPlace(
  buf: PixelBuffer,
  mode: CutoutMode,
  maxRemovedRatio: number,
): boolean {
  const { data: d, width: w, height: h } = buf;
  const total = w * h;

  const visited =
    mode === "gradient"
      ? floodFromCorners(buf, acceptGradient)
      : floodFromCorners(buf, acceptUniform(UNIFORM_TOLERANCE));

  const removed = countSet(visited);
  if (removed / total > maxRemovedRatio) return false;

  if (mode === "uniformBg") {
    // 초과 제거 가드 — 파일 헤더 주석 참조
    const strictRemoved = countSet(floodFromCorners(buf, acceptUniform(UNIFORM_TOLERANCE_STRICT)));
    if ((removed - strictRemoved) / total > UNIFORM_EXTRA_MAX) return false;
  }

  for (let p = 0; p < total; p++) if (visited[p]) d[p * 4 + 3] = 0;

  if (mode === "uniformBg") {
    decontaminateEdge(buf);
    return true;
  }

  // gradient 모드 경계 페더링 — 지워진 픽셀에 인접한 남은 픽셀의 알파를 낮춘다(기존 동작과 동일).
  // 되돌릴 «하나의 배경색»이 없어 오염 제거를 못 쓴다(위 주석).
  for (let pass = 0; pass < FEATHER; pass++) {
    const soft: number[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (d[p * 4 + 3] === 0) continue;
        const neighborsClear =
          d[(p - 1) * 4 + 3] === 0 || d[(p + 1) * 4 + 3] === 0 || d[(p - w) * 4 + 3] === 0 || d[(p + w) * 4 + 3] === 0;
        if (neighborsClear) soft.push(p);
      }
    }
    for (const p of soft) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * 0.55);
  }

  return true;
}

/** 네 모서리 3×3 패치의 평균 = 되돌릴 배경색 W. 한 점이 아니라 패치인 이유는 `classifyBackground`와 같다. */
function seedColor(buf: PixelBuffer): [number, number, number] {
  const { data: d, width: w, height: h } = buf;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (const [x0, y0] of [[0, 0], [w - 3, 0], [0, h - 3], [w - 3, h - 3]]) {
    for (let dy = 0; dy < 3; dy++) {
      for (let dx = 0; dx < 3; dx++) {
        const p = (Math.min(h - 1, Math.max(0, y0 + dy)) * w + Math.min(w - 1, Math.max(0, x0 + dx))) * 4;
        r += d[p];
        g += d[p + 1];
        b += d[p + 2];
        n++;
      }
    }
  }
  return [r / n, g / n, b / n];
}

/**
 * 알파 0인 픽셀에서 `EDGE_BAND` 안에 있는 남은 픽셀의 **배경색을 빼고 알파를 연속으로** 만든다.
 * 사유·수식은 위 «가장자리 오염 제거» 주석.
 */
export function decontaminateEdge(buf: PixelBuffer): void {
  const { data: d, width: w, height: h } = buf;
  const [wr, wg, wb] = seedColor(buf);

  // 투명 픽셀까지의 거리(밴드 안만) — BFS 한 번으로 두께를 정확히 센다.
  const dist = new Int16Array(w * h).fill(-1);
  const queue: number[] = [];
  for (let p = 0; p < w * h; p++) {
    if (d[p * 4 + 3] === 0) {
      dist[p] = 0;
      queue.push(p);
    }
  }
  for (let qi = 0; qi < queue.length; qi++) {
    const p = queue[qi];
    if (dist[p] >= EDGE_BAND) continue;
    const x = p % w;
    const y = (p / w) | 0;
    const nb = [
      x > 0 ? p - 1 : -1,
      x < w - 1 ? p + 1 : -1,
      y > 0 ? p - w : -1,
      y < h - 1 ? p + w : -1,
    ];
    for (const q of nb) {
      if (q < 0 || dist[q] !== -1) continue;
      dist[q] = dist[p] + 1;
      queue.push(q);
    }
  }

  /**
   * α는 «시드색에서 얼마나 멀어졌나»를 **이웃의 진짜 색**으로 정규화해 구한다.
   *
   * 🔴 상수 문턱(예: 90)으로 자르면 안 된다 — 진한 캐릭터는 반쯤 섞인 픽셀도 흰색에서
   *    150 넘게 떨어져 «불투명»으로 판정되고(테스트로 실증), 연한 캐릭터는 반대로 몸이
   *    반투명해진다. **같은 50% 혼합이라도 캐릭터 색에 따라 거리가 다르다.**
   *    그래서 기준을 «이 자리의 진짜 색이 배경에서 얼마나 떨어져 있나»로 잡는다:
   *      α = dist(C, W) / dist(F_ref, W)
   *
   * 안쪽에서 바깥으로(밴드 깊은 쪽부터) 훑으며, 한 단계 안쪽 이웃의 색을 기준으로 쓴다.
   * 가장 깊은 층의 기준은 **밴드 밖 = 손대지 않은 진짜 몸통**이고, 그 다음 층부터는 이미
   * 오염이 제거된 값이라 기준으로 삼아도 일관된다.
   */
  const distTo = (i: number, r: number, g: number, b: number) =>
    Math.sqrt((d[i] - r) ** 2 + (d[i + 1] - g) ** 2 + (d[i + 2] - b) ** 2);

  for (let band = EDGE_BAND; band >= 1; band--) {
    for (let p = 0; p < w * h; p++) {
      if (dist[p] !== band) continue;
      const x = p % w;
      const y = (p / w) | 0;
      // 한 단계 안쪽(=밴드 번호가 크거나, 밴드 밖 −1) 이웃의 평균색 = 이 자리의 «진짜 색» 추정
      let rr = 0;
      let rg = 0;
      let rb = 0;
      let rn = 0;
      const nb = [
        x > 0 ? p - 1 : -1,
        x < w - 1 ? p + 1 : -1,
        y > 0 ? p - w : -1,
        y < h - 1 ? p + w : -1,
      ];
      for (const q of nb) {
        if (q < 0) continue;
        const dq = dist[q];
        if (dq !== -1 && dq <= band) continue; // 같은 층이거나 더 바깥 = 기준이 못 된다
        rr += d[q * 4];
        rg += d[q * 4 + 1];
        rb += d[q * 4 + 2];
        rn++;
      }
      if (rn === 0) continue; // 기준이 없다 = 판단 근거 없음 → 그대로 둔다
      rr /= rn;
      rg /= rn;
      rb /= rn;

      const i = p * 4;
      const refDist = Math.sqrt((rr - wr) ** 2 + (rg - wg) ** 2 + (rb - wb) ** 2);
      if (refDist < REF_MIN_DIST) continue; // 흰 몸 + 흰 배경 — 분리 불가(위 상수 주석)

      const a = Math.min(1, Math.max(0, distTo(i, wr, wg, wb) / refDist));
      if (a <= 0) {
        d[i + 3] = 0;
        continue;
      }
      // F = (C − (1−α)·W) / α — 섞여 들어간 배경색을 빼낸다
      d[i] = Math.min(255, Math.max(0, Math.round((d[i] - (1 - a) * wr) / a)));
      d[i + 1] = Math.min(255, Math.max(0, Math.round((d[i + 1] - (1 - a) * wg) / a)));
      d[i + 2] = Math.min(255, Math.max(0, Math.round((d[i + 2] - (1 - a) * wb) / a)));
      d[i + 3] = Math.round(a * 255);
    }
  }
}
