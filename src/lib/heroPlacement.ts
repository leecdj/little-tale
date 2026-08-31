/**
 * heroPlacement — 무대 배경 위에 **주인공을 어디에 얼마나 크게** 세울 것인가.
 *
 * ## 왜 표가 아니라 «기본값 + 예외»인가 (편집장 결정 D4-C, 2026-08-31)
 * 무대 배경은 24개가 아니라 **137장**이다(실측: 목표 배경 96 + 기본 씬 35 + 테마 벽지 6).
 * 137행을 손으로 적는 것은 저작이 아니라 노동이고, 배경을 다시 그릴 때마다 통째로 낡는다.
 * 그래서 기본값 하나로 시작하고, **전수 대조 시트에서 눈에 걸린 것만** 예외로 적는다.
 *
 * ⚠️ 그러므로 이 파일의 `EXCEPTIONS`가 비어 있는 것은 «아직 안 봤다»가 아니라
 *    «보고 나서 고칠 것이 없었다»여야 한다. 대조 시트를 안 보고 값을 만지지 말 것 —
 *    `/_design`의 «무대 위의 주인공» 절이 137장을 한 장에 깔아 준다.
 *
 * ## 좌표계
 * 프레임(초상 카드) 기준 **비율**이다. 픽셀이 아니다 — 카드는 폰에서 240px, 데스크탑에서
 * 300px이고 그 사이 어디든 될 수 있다.
 *   · `groundY`  발이 닿는 높이. 0 = 프레임 위, 1 = 프레임 아래.
 *   · `heroH`    주인공 키가 프레임 높이의 몇 배인가.
 *   · `heroX`    주인공 가로 중심. 0.5 = 가운데.
 *
 * 🔴 **키(`heroH`)로 세운다. 폭이 아니다.** 스프라이트는 불투명 픽셀로 트림돼 있어
 *    (`spriteCutout.opaqueBounds`) 종횡비가 캐릭터마다 다르다 — 폭으로 맞추면 토끼 귀가
 *    긴 아이만 거인이 된다. 키를 고정하고 폭은 따라오게 둔다.
 */

export interface HeroPlacement {
  /** 발이 닿는 높이 (프레임 높이 대비 0~1) */
  groundY: number;
  /** 주인공 키 (프레임 높이 대비 0~1) */
  heroH: number;
  /** 주인공 가로 중심 (프레임 폭 대비 0~1) */
  heroX: number;
}

/**
 * 전 무대 공통 기본값.
 *
 * 근거는 배경 저작 규약이다 — 무대 배경은 «장소 묘사가 아니라 분위기 진행»이라
 * (`sceneProgress.sceneBgSrcForScene` 주석) 지평선이 아래쪽 1/4에 모이도록 그려져 있다.
 * 그래서 발은 프레임 하단 근처, 키는 프레임의 절반 남짓에서 시작한다.
 *
 * ⚠️ 초상 원판에서 캐릭터는 프레임의 **약 80%**를 차지한다(생성 규약 GLOBAL_RULES 1).
 *    무대에서도 80%로 세우면 배경이 캐릭터 뒤로 사라져 «무대를 입힌» 의미가 없다.
 *    기본값이 그보다 작은 것은 실수가 아니라 의도다.
 */
export const DEFAULT_PLACEMENT: HeroPlacement = {
  groundY: 0.92,
  heroH: 0.85,
  heroX: 0.5,
};

/**
 * 기본값이 어긋나는 무대만. 키는 배경 파일명(확장자 없이) — 예: `"magic-s3-g1-a3"`.
 *
 * 🔴 **비워 두는 것이 정상 상태다.** 여기 한 줄을 적을 때는 «대조 시트에서 무엇이
 *    어떻게 어긋났는지»를 같은 줄 주석에 남긴다. 근거 없는 행은 다음 사람이 지울 수 없다.
 */
export const PLACEMENT_EXCEPTIONS: Readonly<Record<string, Partial<HeroPlacement>>> = {
  // (대조 시트 검수 전 — 아직 없음)
};

/**
 * 무대 워시 — **배경을 뒤로 물리는 처리** (편집장 2026-08-31 "캐릭터가 더 튀어야 하니 배경은 흐리게").
 *
 * 이 카드의 주인공은 무대가 아니라 아이가 만든 캐릭터다. 배경이 또렷하면 둘이 같은 거리에
 * 서서 시선이 갈라진다 — 챗 무대에서 이미 겪은 문제이고(`--stage-air`, DESIGN §7.12),
 * 처방도 같은 계열이다: **채도를 내리고 밝기를 올려 뒤로 보낸다.**
 *
 * 다른 점은 하나, **여기서는 blur를 건다.** 무대 배경막(§7.12)이 blur를 거부한 이유는
 * 그 화면에서 배경이 «이야기가 벌어지는 장소»라 형태를 잃으면 안 되기 때문인데, 이 카드에서
 * 배경은 장소가 아니라 **주인공을 세우는 무대**다. 형태를 조금 잃어도 된다.
 *
 * ⚠️ blur는 가장자리에서 «샌다» — 흐려진 픽셀 바깥이 비므로 액자 테두리에 실선이 생긴다.
 *    그래서 배경을 `SCENE_OVERSCAN`만큼 키워 그 가장자리를 프레임 밖으로 밀어낸다.
 */
export interface SceneWash {
  /** 흐림 반경(px) — 0이면 또렷하다 */
  blurPx: number;
  /** 채도 배율 — 1 미만이면 색이 물러난다 */
  saturate: number;
  /** 밝기 배율 — 1 초과면 배경이 뒤로 간다(어두운 무대에서 특히) */
  brightness: number;
}

/**
 * 기본 워시 — **편집장이 대조 시트에서 직접 돌려 고른 값**(2026-08-31).
 *
 * 🔴 방향이 내 출발점(흐림 6px)과 반대다. 편집장은 **흐림을 거의 끄고(1px) 채도를 확 빼고
 *    (0.28) 어둡게(0.9)** 했다. 즉 주인공을 «초점»이 아니라 **«색»으로 튀게 한다** —
 *    거의 흑백인 무대 위에 온전한 색을 가진 주인공 하나. 흐림에 기대면 무대의 형태까지
 *    잃는데, 채도만 빼면 «어디인지»는 남고 «누가 주인공인지»만 갈린다.
 *    값을 되돌리기 전에 이 의도를 먼저 뒤집을 것.
 *
 * ⚠️ 이 값이 누끼 품질의 요구 수준을 **올렸다.** 흐리고 밝은 배경에서는 안 보이던 흰 테두리가
 *    어둡고 무채색인 배경에서는 후광으로 읽힌다 — `spriteCutoutCore`의 가장자리 오염 제거가
 *    그래서 필요해졌다(편집장 "누끼 잘 따야겠다").
 */
export const DEFAULT_WASH: SceneWash = {
  blurPx: 1,
  saturate: 0.28,
  brightness: 0.9,
};

/** blur 가장자리를 프레임 밖으로 밀어내는 확대율. 반경이 커지면 이것도 커져야 한다. */
export const SCENE_OVERSCAN = 1.08;

/** 워시 → CSS `filter` 값. 0/1이면 그 항목을 빼서 불필요한 합성 레이어를 안 만든다. */
export function washFilter(w: SceneWash): string {
  const parts: string[] = [];
  if (w.blurPx > 0) parts.push(`blur(${w.blurPx}px)`);
  if (w.saturate !== 1) parts.push(`saturate(${w.saturate})`);
  if (w.brightness !== 1) parts.push(`brightness(${w.brightness})`);
  return parts.length ? parts.join(" ") : "none";
}

/** 배경 경로/파일명에서 예외 조회 키를 뽑는다. `/assets/scenes/magic-3.webp` → `magic-3` */
export function placementKey(sceneSrc: string): string {
  const file = sceneSrc.split("/").pop() ?? sceneSrc;
  return file.replace(/\.[a-z0-9]+$/i, "");
}

/** 이 배경에 쓸 배치. 예외가 없으면 기본값 그대로. */
export function placementFor(sceneSrc: string): HeroPlacement {
  const over = PLACEMENT_EXCEPTIONS[placementKey(sceneSrc)];
  return over ? { ...DEFAULT_PLACEMENT, ...over } : DEFAULT_PLACEMENT;
}

/**
 * 배치 → CSS. 스프라이트는 **발 기준**으로 앉는다(`bottom`이 아니라 `top + translateY(-100%)`
 * 도 아니고, 높이를 알고 있으므로 `top`을 직접 계산한다 — 세 값이 한 곳에서 나와야
 * 나중에 지면 그림자와 어긋나지 않는다).
 *
 * 반환값은 퍼센트 문자열이라 프레임 크기와 무관하다.
 */
export function heroBoxStyle(p: HeroPlacement): {
  left: string;
  top: string;
  height: string;
  transform: string;
} {
  return {
    left: `${p.heroX * 100}%`,
    top: `${(p.groundY - p.heroH) * 100}%`,
    height: `${p.heroH * 100}%`,
    transform: "translateX(-50%)",
  };
}

/*
 * 발밑 접지 그림자는 **여기서 좌표를 주지 않는다.**
 *
 * 그림자 폭은 캐릭터 폭에 붙어야 하는데, 그 폭은 스프라이트마다 다르고(트림된 종횡비)
 * 프레임 비율까지 곱해야 나온다 — 세 값을 이 순수 함수가 알 방법이 없다. 프레임 대비
 * 비율로 근사하면 긴 귀 토끼와 통통한 곰의 그림자가 같은 폭이 된다.
 * → 그림자는 **주인공 상자 안의 자식**으로 두고 그 상자 폭(=캐릭터 폭)에 비례시킨다.
 *   `StagedPortrait`가 그렇게 렌더한다.
 */
