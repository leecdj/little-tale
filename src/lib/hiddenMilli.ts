/**
 * hiddenMilli.ts — 「숨겨진 밀리를 찾아라!」의 **판정 규칙**. 순수 함수만.
 *
 * ## 무엇인가
 * 챗에서 아이와 이야기하던 밀리가, 책에서도 **몇 쪽에 몰래 숨어 있다.** 아이가 찾아서 누르면
 * 「앗 잡혔다!」가 된다. 목적은 수집이 아니라 **동행감**이다 — 그 애가 아직 옆에 있다는 신호.
 *
 * ## 세 가지 결정 (편집장 2026-09-16)
 * - **D3-a 결정론 합성** — 생성 모델에게 「숨겨 달라」고 하지 않는다. 그쪽은 확률이고,
 *   「찾아보세요」라고 써 놓고 없는 쪽이 나오는 것이 이 기능의 최악의 실패다. 우리가 얹는다.
 * - **D4-a 책마다 다른 쪽** — 같은 책은 언제나 같은 쪽·같은 자리(아이가 부모에게 「여기 있어」를
 *   보여줄 수 있어야 한다). 책이 다르면 자리도 다르다(다시 볼 이유가 생긴다).
 * - **탭하면 찾았다** — 편집장 메모. 찾는 것으로 끝나지 않고 «내가 찾았다»가 남는다.
 *
 * ## 왜 이 파일이 화면과 분리돼 있나
 * 「어느 쪽·어디에」는 **말로 검사할 수 있는 규칙**이고(겹치나·중앙을 침범하나·같은 책이
 * 같은 답을 주나), 화면은 그걸 그리기만 한다. 규칙이 컴포넌트 안에 살면 그 검사가 브라우저를
 * 켜야만 가능해진다.
 */

/** 한 권에 숨는 밀리 수. 전 쪽에 있으면 찾는 재미가 없다(편집장). */
export const HIDDEN_MILLI_COUNT = 5;

/**
 * 🔴 **사물 샷 후보 쪽은 제외한다.**
 *
 * 10장 벌에서 p2·p8은 `focus`가 저작돼 있으면 사물 샷이 된다 — 그 쪽엔 **인물이 0명**이다
 * (`OBJECT_PAGES_BY_COUNT`·`companionSceneSpec.ts`). 인물 없는 정물 한가운데 밀리 얼굴만
 * 떠 있으면 그건 숨은 게 아니라 **주인공**이다.
 *
 * 왜 「그 책이 실제로 사물 샷인가」를 런타임에 묻지 않나: 그 답은 `sceneSpec`에 있고 그건
 * 화면이 항상 들고 있지 않다(공유 뷰어는 스펙 없이 조판만 받는다). 두 쪽을 통째로 빼면
 * **어떤 경로에서도 틀리지 않고**, 잃는 것은 「사물 샷이 아닌 p8」 몇 권뿐이다.
 */
const EXCLUDED_PAGES: ReadonlySet<number> = new Set([2, 8]);

/**
 * 숨을 수 있는 자리. 값은 **그림 기준 백분율**(0~100)이고, 스프라이트의 중심이 여기 온다.
 *
 * 🔴 **한가운데를 비운다** — 주인공이 거기 산다. 실렌더 10쪽을 훑어 보면 주인공은 거의 언제나
 *    가로 30~70%·세로 35~90% 안에 있고, 그 위에 밀리를 얹으면 «숨은» 것이 아니라 «가린» 것이
 *    된다(절대룰 #8이 지키려는 바로 그 얼굴을 우리 손으로 덮는다).
 *
 * 그래서 남는 곳이 가장자리다 — 나뭇잎·수풀·바위·나무둥치가 있는 자리이고, 마침 숨기 좋다.
 */
const SPOTS: ReadonlyArray<{ x: number; y: number }> = [
  /* 🔴 **좌표 자체가 이미 안전권 안에 있어야 한다** — clamp에 맡기지 않는다(2026-09-16 검수 2R).
     한때 가장자리에 바짝 붙여 두고(x=7·93 등) `clampX`로 끌어들였는데, 그러면 흔들림(±3%)이
     통째로 먹혀 **배치의 68.5%가 x=13.00 또는 87.00 한 점으로 수렴**했다. 여러 권을 본 아이에게
     「또 그 구석」이 되는 모양이다. 그래서 값을 손안(가로 16~84)으로 옮겨 **흔들림을 되살렸다**.
     clamp는 이제 «있을 리 없는 경우»의 그물이지 상시 작동하는 보정이 아니다.

     세 가지를 동시에 지키는 자리다:
       ① 주인공 상자(가로 30~70 · 세로 35~90)를 안 건드린다 — 흔들림·스프라이트 반지름까지 얹어서
       ② 손가락 판이 안 잘린다(중심이 가장자리에서 13% 안 — 위 TAP_SAFE_MARGIN)
       ③ 쪽 아래 캡션 띠(88%)를 안 덮는다
     하나라도 옮기려면 `hiddenMilli.test.ts`의 세 검사를 같이 읽을 것. */
  { x: 18, y: 17 },  // 왼위 — 나뭇가지 사이
  { x: 82, y: 19 },  // 오른위 — 잎사귀 틈
  { x: 16, y: 40 },  // 왼쪽 중간 — 나무둥치 옆
  { x: 84, y: 36 },  // 오른쪽 중간
  { x: 21, y: 62 },  // 왼아래 — 수풀
  { x: 79, y: 58 },  // 오른아래
  { x: 17, y: 79 },  // 아래 왼 — 바닥 낙엽
  { x: 83, y: 76 },  // 아래 오른
];

/**
 * 퍼짐의 기준 — 「책 앞쪽에도 있고, 뒤쪽에도 있다」. 아이가 끝까지 찾게 만드는 최소 조건이다.
 * 숫자를 키우면 배치 다양성이 줄고(후보가 8쪽뿐이다), 줄이면 몰린 책이 나온다.
 */
const EARLY_BY = 4;
const LATE_FROM = 7;
/** 퍼질 때까지 다시 섞는 횟수. 결정론이라 같은 책은 언제나 같은 패에서 멈춘다. */
const MAX_DRAWS = 24;

/**
 * 🔴 **쪽 아래 캡션 띠를 침범하지 않는다**(2026-09-16 모바일 실측).
 *
 * 안내 문구(「숨겨진 밀리를 찾아라! 보이면 눌러줘」)가 삽화 하단 가운데에 앉는다. 밀리가 그 뒤로 들어가면
 * **아이가 영영 못 찾는다** — 「찾아보세요」라고 써 놓고 그 글자로 밀리를 덮는 셈이다.
 * 폰(그림 390px)에서 알약 높이 ~24px + 아래 여백 ≈ 화면의 12%라, 그 위로 밀어 둔다.
 * 자리표뿐 아니라 **흔들림 뒤에도** 지켜져야 해서 `hidingSpot`이 한 번 더 가둔다.
 */
const CAPTION_BAND_TOP = 88;

/**
 * 🔴 **가장자리에서 탭 영역이 잘리는 것을 막는 여유**(2026-09-16 검수 [경고]).
 *
 * 밀리의 손가락 판(44px)은 스프라이트보다 크다. 그런데 삽화 컨테이너는 `overflow-hidden`이라
 * **판이 그림 밖으로 나가면 그만큼 눌리지 않는다.** x=93% 같은 끝자리에서 폰(그림 ~336px)이면
 * 판의 6~8px이 잘려 실질 지름이 44 → 35px로 준다 — 「4~8세가 누를 수 있다」는 약속이 정확히
 * 제일 구석에서만 깨진다.
 *
 * 그래서 **중심**을 가장자리에서 이만큼 안으로 들인다.
 *
 * 값의 근거 = **그림이 가장 좁아지는 경우**다. `flipbookDims.ts`가 짧은 뷰포트(vh<520 —
 * 가로로 든 폰)에서 `minW`를 **180px**까지 내린다(`:27`·`:136`). 22px(판의 반지름)을
 * 180px로 나누면 12.2%라 **13%**면 그 경우까지 판이 통째로 그림 안에 들어온다.
 *
 * ⚠️ 처음엔 7%로 뒀다가 검수에서 잡혔다(2026-09-16) — 그때 근거로 삼은 「가장 좁은 그림
 *    336px」은 **세로 폰만 본 값**이었다. 가로 폰·짧은 화면의 하한을 안 읽었다.
 *    이 값을 내리려면 `flipbookDims.ts`의 `minW`부터 다시 읽을 것.
 */
const TAP_SAFE_MARGIN = 13;

/**
 * 밀리의 **자세**. 한 벌이 아니라 여러 벌이다 — 편집장 지시 2026-09-17
 * 「저 얼굴 동동 뜬 거 말고 다양한 밀리 몸을 숨겨야지」.
 *
 * 새로 그리지 않고 **힌트 카드에서 떠냈다**(`scripts/gen_milli_poses.ts`). 그 카드들은 이미
 * 밀리 전신이고, 사람이 보고 확정해 라이브에 나가 있는 그림이다 — 새로 생성하면 「같은 애로
 * 보이는가」와 「화풍이 맞는가」를 또 주사위에 거는 셈이다.
 *
 * 🔴 **자세도 쪽마다 다르다.** 같은 자세가 다섯 번 나오면 아이가 실루엣을 외워 버려서
 *    두 번째 쪽부터 찾는 일이 «훑기»가 된다. 자리와 마찬가지로 한 책 안에서 안 겹친다.
 */
const POSES: readonly string[] = [
  "pose-01", "pose-02", "pose-03", "pose-04", "pose-05", "pose-06",
  "pose-07", "pose-08", "pose-09", "pose-10", "pose-11", "pose-12",
];

/** 자세 파일이 사는 곳. `gen_milli_poses.ts`가 여기에 쓴다. */
export const MILLI_POSE_DIR = "/characters/milli-poses";

/**
 * 스프라이트 상자 크기(그림 대비 %). 상자는 정사각이고 자세는 세로로 길어서,
 * 실질적으로는 **키**를 정한다(`object-contain`).
 *
 * 🔴 편집장 지시 2026-09-17 「좀 너무 크다」로 **7.5~10.5 → 4.6~6.4**로 내렸다.
 *    올리면 쉬워지고 내리면 어려워진다 — 이 숫자가 난이도 손잡이다.
 *    ⚠️ 손가락 판(44px)은 이 값과 **무관하게** 유지된다(`HiddenMilli.tsx`의 확장 판).
 *       그래서 더 줄여도 못 누르게 되지는 않는다.
 */
const SIZE_MIN = 4.6;
const SIZE_MAX = 6.4;

export type MilliSpot = {
  /** 스프라이트 중심의 가로 위치(%) */
  xPct: number;
  /** 스프라이트 중심의 세로 위치(%) */
  yPct: number;
  /** 그림 폭 대비 크기(%) */
  sizePct: number;
  /** 기울기(도) — 얹은 티를 줄인다 */
  rotateDeg: number;
  /** 이 쪽에 쓸 자세 파일 이름(확장자 없음). 화면이 `MILLI_POSE_DIR`와 이어 붙인다. */
  pose: string;
};

/**
 * FNV-1a 32bit + **마무리 섞기**(murmur3 fmix32). 암호용이 아니라 **재현용**이다 —
 * 같은 책이 언제나 같은 답을 내야 한다. `Math.random`을 쓰면 새로고침마다 밀리가 이사를
 * 다니고, 아이가 부모에게 못 보여 준다.
 *
 * 🔴 **fmix32가 없으면 안 된다**(2026-09-16 브라우저 실측에서 잡음).
 *
 * 우리가 넣는 씨앗은 `"제목::spot:4"`·`"제목::spot:5"`처럼 **마지막 글자만 다르다.** 순수
 * FNV-1a에서 마지막 바이트는 마지막 곱셈 한 번밖에 안 거치므로, 결과의 **상위 비트가 거의
 * 안 움직인다.** 그런데 `rand()`는 `h / 2^32`로 상위 비트를 읽는다 ⇒ 다섯 쪽이 전부
 * 같은 값을 받았다. 실제로 그렇게 나왔다: 5쪽 모두 (9%, 42%)에 같은 크기·같은 기울기.
 * 쪽 고르기도 같은 이유로 4·5·6·7·9처럼 **붙어서** 나왔다.
 *
 * fmix32는 하위 비트를 상위로 되접어 올린다(`h ^= h >>> 16` 두 번 + 곱셈 둘). 한 글자 차이가
 * 결과 전체를 바꾼다. `hiddenMilli.test.ts`의 「한 책 안에서 흩어진다」가 이걸 잠근다.
 */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** 같은 씨앗에서 여러 독립 값을 뽑는다(쪽·자리·크기·기울기가 서로 안 얽히도록). */
function rand(seedKey: string, salt: string): number {
  return hash(`${seedKey}::${salt}`) / 0x100000000;
}

/**
 * 이 책에서 밀리가 숨는 쪽. **오름차순**, 언제나 같은 답.
 *
 * 후보가 `HIDDEN_MILLI_COUNT`보다 적으면 있는 만큼만 돌려준다 — 더 쥐어짜지 않는다
 * (제외 쪽에 억지로 넣는 것보다 네 쪽만 숨는 편이 낫다).
 */
export function hidingPages(seedKey: string, pageCount: number): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1) return [];
  const candidates: number[] = [];
  for (let p = 1; p <= pageCount; p++) if (!EXCLUDED_PAGES.has(p)) candidates.push(p);
  if (candidates.length <= HIDDEN_MILLI_COUNT) return candidates;

  /**
   * 🔴 **그냥 섞어서 앞에서 다섯을 집지 않는다** — 그러면 3·4·5·6·7처럼 **붙어서** 나온다
   * (2026-09-16 실측에서 실제로 나왔다). 아이는 책 뒷부분에서 「이제 안 나오나 보다」 하고
   * 찾기를 멈춘다. 숨바꼭질은 **마지막 쪽까지** 살아 있어야 한다.
   *
   * 그렇다고 다섯 칸으로 잘라 한 마리씩 박으면 반대쪽으로 넘어진다 — 후보가 8쪽뿐이라
   * 배치가 **8가지로 줄어** 사실상 고정이 된다(그것도 실측했다). 두 번째 책을 펴는 아이에게
   * 「또 거기」가 되면 이 기능은 한 번 쓰고 죽는다.
   *
   * ⇒ **섞되, 퍼지지 않은 패는 버린다.** 완전 무작위(C(8,5)=56가지)를 유지하면서
   *    「앞쪽에도 있고 뒤쪽에도 있다」만 강제한다. 못 만족하면 소금을 바꿔 다시 섞는다.
   */
  const spreadOk = (ps: readonly number[]) =>
    ps[0]! <= EARLY_BY && ps[ps.length - 1]! >= LATE_FROM;

  const draw = (salt: number) =>
    candidates
      .map((p) => ({ p, k: rand(seedKey, `page:${salt}:${p}`) }))
      .sort((a, b) => a.k - b.k || a.p - b.p)
      .slice(0, HIDDEN_MILLI_COUNT)
      .map((o) => o.p)
      .sort((a, b) => a - b);

  for (let salt = 0; salt < MAX_DRAWS; salt++) {
    const ps = draw(salt);
    if (spreadOk(ps)) return ps;
  }
  /* 여기 오면 후보 구성이 조건을 못 만족하는 책이다(쪽 수가 아주 적을 때). 마지막 패를
     그대로 쓴다 — 밀리가 안 나오는 것보다 몰려서라도 나오는 편이 낫다. */
  return draw(MAX_DRAWS - 1);
}

/**
 * 그 쪽에서 밀리가 있는 자리. 숨지 않는 쪽이면 `null`.
 *
 * 자리는 고정 후보 중 하나를 고르고 **약간 흔든다** — 후보를 그대로 쓰면 여러 권을 본 아이가
 * 「늘 여기」를 외워 버려서 두 번째 책부터 찾는 재미가 없다.
 */
export function hidingSpot(seedKey: string, page: number, pageCount: number): MilliSpot | null {
  const pages = hidingPages(seedKey, pageCount);
  if (!pages.includes(page)) return null;

  /**
   * 🔴 **한 책 안에서 자리를 다시 쓰지 않는다.** 쪽마다 독립으로 뽑으면 다섯 마리 중 넷이
   * 같은 구석에 앉는 책이 나온다(2026-09-16 실측 — story-9-66이 오른쪽 아래에 넷). 그러면
   * 아이가 두 번째 쪽부터 「거기 보면 있다」를 외워 버려서 찾는 일이 사라진다.
   *
   * 그래서 자리 목록을 씨앗으로 **한 번 섞어** 두고, 숨는 쪽 순서대로 하나씩 나눠 준다.
   * 자리가 마릿수보다 많으므로(8 > 5) 겹칠 일이 없다.
   */
  const order = SPOTS.map((s, i) => ({ s, k: rand(seedKey, `spotOrder:${i}`) }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.s);
  const nth = pages.indexOf(page);
  const spot = order[nth % order.length]!;

  /* 자세도 같은 규율 — 섞어 두고 순서대로 나눠 준다(자세가 12종, 마릿수 5종이라 안 겹친다). */
  const poseOrder = POSES.map((p, i) => ({ p, k: rand(seedKey, `poseOrder:${i}`) }))
    .sort((a, b) => a.k - b.k)
    .map((o) => o.p);
  const pose = poseOrder[nth % poseOrder.length]!;
  const jitterX = (rand(seedKey, `jx:${page}`) - 0.5) * 6;   // ±3%
  const jitterY = (rand(seedKey, `jy:${page}`) - 0.5) * 6;
  const sizePct = SIZE_MIN + rand(seedKey, `size:${page}`) * (SIZE_MAX - SIZE_MIN);
  const rotateDeg = (rand(seedKey, `rot:${page}`) - 0.5) * 28; // ±14도

  /* 가장자리 밖으로 새지 않게 가둔다 — 스프라이트 반지름만큼 여유를 둔다.
     잘려 나가면 «숨은»이 아니라 «버그»로 보인다. */
  const half = sizePct / 2;
  // 가장자리 여유는 «스프라이트 반지름»과 «손가락 판 반지름» 중 **큰 쪽**이다(위 TAP_SAFE_MARGIN).
  const edge = Math.max(half, TAP_SAFE_MARGIN);
  const clampX = (v: number) => Math.min(100 - edge, Math.max(edge, v));
  // 세로는 위로 한 번 더 가둔다 — 아래쪽 끝은 캡션 알약의 자리다(위 CAPTION_BAND_TOP).
  const clampY = (v: number) => Math.min(CAPTION_BAND_TOP - half, Math.max(edge, v));

  return {
    xPct: Number(clampX(spot.x + jitterX).toFixed(2)),
    yPct: Number(clampY(spot.y + jitterY).toFixed(2)),
    sizePct: Number(sizePct.toFixed(2)),
    rotateDeg: Number(rotateDeg.toFixed(1)),
    pose,
  };
}
