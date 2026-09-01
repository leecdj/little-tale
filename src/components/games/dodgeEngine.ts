/**
 * [게임 프로토타입] 피하기(Dodge) — 순수 로직. React 없음.
 * 스펙: docs/superpowers/specs/2026-07-19-game-story-mapping.md §9.5 (이동 계열)
 *
 * ## 왜 "달리기"가 아니라 "제자리에서 피하기"인가
 * 원탭 러너는 폐기됐다 — **주인공이 정지 이미지 1장이라 얼어 보였다**
 * (`2026-07-18-story-game-prototype.md` §6). 아이 캐릭터는 생성 이미지 1장이므로
 * 달리기 프레임 4~6장 교체가 **구조적으로 불가능**하다.
 *
 * 그런데 막힌 건 **달리기 사이클뿐**이다. 점프·숙이기는 프레임 애니메이션이 아니라
 * transform(translateY·scaleY)이라 정지 이미지로도 어색하지 않다.
 * → 주인공은 제자리에서 반응만 하고, **배경과 장애물이 흘러온다.**
 *
 * ## 조작이 카드와 1:1이다
 * 이동 계열 조합의 카드 2장이 정확히 점프/숙이기로 갈린다(T5b-0 전수 조사):
 *   friendship.0  달려가 슝 뛰어넘자     / 시소 타고 폴짝 넘자  (§11.2 재저작 — 둘 다 점프)
 *   adventure.0   폴짝 뛰어나오자        / 데굴데굴 굴러 나오자
 *   magic.3       푹신 점프로 건너자      / 데굴데굴 굴러가자
 * 터뜨리기에서 반증됐던 "카드 = 조작" 모델이 여기서는 성립한다.
 */

import { hitStopRemaining } from "./juiceMath.ts";

/**
 * 통과해야 할 장애물 수. 실측 후 12→9 (사용자 승인 2026-07-26).
 *
 * dodge는 **세계가 속도를 정하는** 유일한 러너다 — 아이가 아무리 잘해도 장애물이
 * 걸어와야 다음 칸이 열린다(실측 vs 탭 게임 0.6초/탭). 그래서 12개는 17.5초로,
 * 나머지 게임 전부의 두 배가 넘었다. **총 시간이 기준이지 개수가 기준이 아니다.**
 *
 * 리듬 탭(RHYTHM_TARGET)도 9다 — 세계가 속도를 정하는 두 게임이 같은 칸 수를 갖는다.
 * 2026-09-01 재튜닝 후 총 13.3초로, 9개 시절(16.2초)보다 오히려 짧아졌다(속도 상향).
 */
export const DODGE_TARGET = 9;

/** 주인공이 서 있는 x 위치(화면 폭 %). 제자리 — 여기서 안 움직인다 */
export const HERO_X = 22;

/** 히트박스 반폭(%) — 주인공과 장애물이 겹쳤다고 볼 거리 */
export const HIT_HALF_W = 7;

/**
 * 장애물이 태어나는 x(화면 폭 %). 105→135 (2026-09-01).
 *
 * **공짜로 반응 시간을 사는 유일한 다이얼이다.** 화면 밖이라 그림이 하나도 안 바뀐다.
 *
 * 두 가지를 한꺼번에 고친다:
 * ① **반응 시간** — 아이가 반응할 시간은 «SPAWN_X − HERO_X − 겹침 반경» / 속도다.
 *    장애물을 크게(18%p) 그리고 속도를 올리자 마지막 구간 반응이 0.97초까지 떨어졌는데
 *    (4~8세 단순 반응 0.5~0.9초의 코앞), 스폰을 135로 밀어 **1.32초** — 옛 게임의 실질
 *    반응(1.31초)과 같은 자리로 되돌렸다. 즉 이번 재튜닝으로 반응이 빡빡해지지 않았다.
 * ② **팝인** — 폭 18%p인 장애물이 x=105에 태어나면 왼쪽 끝이 96%라 **이미 화면 안**이다.
 *    아이 눈에는 없던 것이 갑자기 나타난다. 135면 화면 밖에서 걸어 들어온다.
 */
export const SPAWN_X = 135;

/** 점프해서 이 높이를 넘으면 낮은 장애물을 통과한다(바닥 기준 화면 높이 %) */
export const JUMP_CLEAR_Y = 16;

/**
 * 점프 초기 속도(%/s).
 *
 * ⚠️ 아래 셋은 **함께** 정해진다. 정점은 `v0²/2g`, 체공은 `v0/g`이므로 `v0`를 k로 나누고
 *    중력을 k²으로 나누면 **정점은 그대로 두고 체공만 k배** 늘릴 수 있다.
 *    2026-09-01에 k=1.1을 적용했다(112·250·380 → 102·207·314): 정점 25.4→26.6%, 체공 0.98→1.10초.
 *
 *    ⚠️ **체공으로 난이도 예산을 사지 말 것.** k=1.5(체공 1.48초)를 시도했다가 편집장 실플레이
 *    1분 만에 반려됐다 — «너무 늦게 떨어진다», «슬로우모션». 체공은 아이 눈에 **즉시** 보이는
 *    값이라 조금만 늘려도 게임 전체가 느려 보인다. 겹침 폭을 덮을 거리가 더 필요하면
 *    **속도**에서 사고(그 대가는 반응 시간), 반응 시간은 `SPAWN_X`를 밖으로 밀어 되산다.
 *    1.1배는 «푹신함»이 느껴지지 않는 상한이다.
 */
export const JUMP_V0 = 102;
/** 상승 중력 — 하강보다 약하다(체공감). Celeste류 비대칭 중력 */
export const GRAV_UP = 207;
/** 하강 중력 — 빠르게 떨어져야 조작이 답답하지 않다 */
export const GRAV_DOWN = 314;
/** 정점 근처에서 중력을 반으로 — "떠 있는" 순간을 만든다 */
export const APEX_V = 26;

/**
 * 점프 한 번의 총 체공(ms) — **위 상수들에서 유도한다**(모듈 로드 시 1회 적분).
 *
 * 왜 상수로 안 박나: 이 값은 장애물 간격의 바닥(`minGapMul`)과 난이도 계약을 정하는데,
 * 점프 물리를 만질 때마다 사람이 같이 고쳐 주기를 기대하면 언젠가 어긋난다.
 * 실제로 2026-09-01에 어긋났다 — 옛 봇이 «26%p 안»이라는 옛 점프 기준 창을 들고 있어서
 * 물리를 바꾸자 «완주 불가»를 잘못 보고했다. 유도값은 그런 드리프트가 없다.
 */
export const JUMP_AIRTIME_MS = (() => {
  let y = 0.02;
  let vy = JUMP_V0;
  let t = 0;
  const dt = 1 / 600;
  while (y > 0 && t < 10) {
    const g = vy > 0 ? GRAV_UP : GRAV_DOWN;
    vy -= g * (Math.abs(vy) < APEX_V ? 0.5 : 1) * dt;
    y += vy * dt;
    t += dt;
  }
  return t * 1000;
})();

/**
 * 높은 장애물(아치)의 개구부 높이 — **숙여야만 지나갈 수 있는 높이**(바닥 기준 화면 %).
 *
 * ⚠️ 이 값은 **주인공 키와의 관계로 정해진다.** 화면이 거짓말을 하면 안 되기 때문이다.
 *   서 있는 주인공 ≈ 12% (폭 17% × 대략 3:4 종횡비)
 *   숙인 주인공   ≈ 6.6% (scaleY 0.55)
 *   → 개구부 9%: 서면 확실히 안 들어가고, 숙이면 확실히 들어간다.
 * 12%로 잡았더니 서 있어도 통과할 것처럼 보였다(주은 판정 2026-07-19).
 */
export const DUCK_GAP = 13;

/**
 * ⚠️ **세로 치수는 전부 "월드 높이 %"다. 폭 %를 섞지 않는다.**
 *
 * 초안은 주인공·바위를 `width: %`(= 화면 **폭** 기준)로 잡고 바닥·점프·개구부는
 * 높이 기준으로 잡았다. 모바일(390×844)은 폭과 높이가 비슷해 우연히 맞았지만
 * 데스크탑(1440×900)에서 폭 기준 요소만 부풀어 **주인공이 아치의 3.85배**가 됐고,
 * 숙여도 개구부에 안 들어가 게임이 성립하지 않았다(실측 2026-07-20).
 * 단위를 섞으면 뷰포트가 바뀔 때 조용히 깨진다.
 */
// ⚠️ 시각 전용 — 충돌은 y(JUMP_CLEAR_Y)·타이밍으로만 판정한다. 값을 키워도 게임 규칙은 불변.
// 18→22 / 10→14: "캐릭터·시소가 너무 작다"(사용자 실플레이 2026-07-21, §10 잔여 → P0 흡수).
// 제약: ROCK_H_PCT < JUMP_CLEAR_Y(16 — 점프로 넘는 그림이 거짓말이 안 되게),
//       HERO_H_PCT × DUCK_SCALE_Y(22×0.52=11.4) < DUCK_GAP(13 — 숙이면 확실히 들어가게, 여유 ≥1.5%p).
export const HERO_H_PCT = 22;
/** 낮은 장애물(바위·시소) 높이 — 점프로 넘어야 하므로 JUMP_CLEAR_Y보다 낮아야 한다 */
export const ROCK_H_PCT = 14;
/** 숙일 때 세로 배율. 0.55→0.52: HERO_H_PCT 22 상향에 맞춰 숙임 여유(개구부 13 − 22×0.52=11.6)를
 *  1.5%p 이상으로 유지한다(dodgeEngine.test "서기와 숙임 사이 여유" 계약) */
export const DUCK_SCALE_Y = 0.52;

/**
 * 숙이기가 **얼마나 가는가는 상수가 아니라 세계가 정한다** (2026-09-01 재설계).
 *
 * ## 무엇이 문제였나 (편집장 실플레이)
 * 옛 구조는 고정 타이머였다(620→1450ms). 1450은 «가장 느린 구간 × 폰 × 가장 넓은 아치»가
 * 요구한 최댓값이라, 그 한 조합 말고는 **전부 과했다**:
 *   - 데스크탑은 아치를 다 지나가는 데 0.25~0.58초 → **0.9~1.2초를 지나간 뒤에도 숙인 채**.
 *   - 막판 장애물 간격은 1.28초(cluster·sprint는 1.23초)인데 타이머는 1.45초 → **한 번
 *     숙이면 다음 장애물이 몸에 닿을 때까지 숙인 채**였다. 게다가 종류가 2개씩 교대라
 *     아치가 둘 연달아 오면 **한 번 눌러 둘 다 공짜 통과** — 게임이 묻기를 그만둔다.
 *
 * ## 새 구조 — 숙임은 «아치가 몸을 다 지나가면» 끝난다
 *   - `duckMsFor()`가 **앞에 있는 가장 가까운 장애물**을 보고 상한을 잡는다. 아치면 그것이
 *     몸을 완전히 지나갈 때까지(일찍 눌러도 아치가 올 때까지 숙인 채 기다린다), 아니면 짧은 자세만.
 *   - `tick()`이 그 아치가 실제로 몸을 다 지나가는 **프레임에** 숙임을 끝낸다(이벤트 종료).
 *
 * 그래서 «지나간 뒤의 꼬리»가 구조적으로 사라지고, 다음 장애물은 언제나 **선 주인공**을
 * 만난다. 타이머 하나를 튜닝해 덮던 것을 기하가 정하게 바꾼 것이라, 앞으로 속도·크기·간격을
 * 만져도 다시 어긋나지 않는다(전수 계약 = `dodgeEngine.test.ts` · `dodgeGeometry.test.ts`).
 */
/** 아치가 몸을 다 지나간 뒤 숙인 자세를 유지하는 꼬리(ms) — 일어서기가 아치에 물리지 않을 만큼만 */
export const DUCK_TAIL_MS = 120;
/**
 * 숙일 대상이 앞에 없을 때의 짧은 «들었다» 자세(ms).
 *
 * 헛눌림에 아무 반응이 없으면 버튼이 죽은 것처럼 보인다. 대신 **다음 장애물까지는 절대 못
 * 닿는 길이**여야 한다(가장 좁은 간격 1.23초) — 안 그러면 헛눌림이 다음 아치를 공짜로 덮는다.
 */
export const DUCK_PEEK_MS = 420;

/** 부딪힌 뒤 무적(ms) — 한 장애물에 연속으로 맞지 않게 */
export const HIT_COOLDOWN_MS = 700;

/**
 * 입력 버퍼(ms) — 착지 직전에 누른 점프를 기억했다가 착지 순간 발동한다.
 * "눌렀는데 씹혔다"를 없앤다(루브릭 A). 100ms = Celeste·Mario 관행.
 * ⚠️ 코요테 타임은 넣지 않는다 — 이 게임엔 발판 이탈이 없어(늘 지면 또는 점프) 의미가 없다.
 */
export const JUMP_BUFFER_MS = 100;

/**
 * 늦은 점프 유예(ms) — 몸이 겹치기 시작한 뒤 이만큼 안에 회피하면 통과로 쳐 준다.
 *
 * ## 왜 필요한가 (2026-09-01)
 * 옛 규칙은 «겹침 구간 중 아무 프레임 하나라도 회피하면 통과»였다. 관대하긴 한데 **그림과
 * 무관**해서, 몸으로 들이받고 나서 뒤늦게 뛰어도 통과로 찍혔다(편집장 시연 판정).
 * 반대로 일찍 뛰어 멋지게 넘고 착지하면 그 좁은 밴드 안에서는 지상이라 실패였다.
 *
 * 새 규칙은 **겹침이 시작되는 순간**을 기준으로 삼는다 — 그때 이미 회피 중이면(일찍 뛴 아이)
 * 즉시 통과, 아니면 이 유예 안에 회피하면 통과, 그래도 아니면 그 자리에서 피격.
 * 피격이 «몸이 겹친 그 프레임»에 나므로 넉백이 **앞에 있는 장애물로부터 뒤로** 밀리고,
 * 아이는 무엇에 맞았는지 본다.
 *
 * 150ms = 가장 빠른 구간에서 8.7%p. 4~8세 단순 반응시간(0.5~0.9초)을 벌어 주는 값이 아니라
 * **이미 누른 입력이 한 박자 늦게 반영되는 것**을 덮는 값이다(반응 자체는 장애물이 화면에
 * 들어온 뒤 1.1~1.7초가 준다).
 */
export const LATE_JUMP_GRACE_MS = 150;

/**
 * 히트스톱(ms) — 부딪힌 순간 월드를 멈춰 충격의 무게를 만든다(루브릭 C).
 * 60ms = 문헌 33~100ms의 중간. 렌더는 계속되므로 흔들림·플래시는 보인다.
 */
export const HIT_STOP_MS = 70;

/**
 * 콤보 상한 — 연속 통과 수. 소리 피치·이펙트 강도를 여기까지 키운다.
 * ⚠️ Pop은 시간 윈도우로 콤보를 재지만 피하기는 장애물 간격이 정해져 있어 무의미하다.
 *    그래서 "연속 통과"로 정의한다(계획서 가정 12). 한 번 부딪히면 0으로 끊긴다.
 */
export const COMBO_MAX = 12;

/**
 * 피격 시 진행 칸이 **1 깎인다** (R3, 사용자 판정 2026-07-22: "깎이지 않으니 잘하고 싶다는
 * 의지가 안 생긴다" — 실플레이 확정).
 * ⚠️ 이건 **스테이크지 벌이 아니다** — 스킬의 "벌 없음" 원칙과의 경계:
 *    깎여도 바닥은 0(음수·게임오버·초기화·조롱 없음), 같은 장애물로 다시 얻을 수 있다.
 *    보이는 대가가 있어야 성공이 의미를 갖는다(RITEC 유능감). 옛 판단(0 고정)은 대체됨.
 */
export const HIT_PENALTY = 1;

/** low=점프로만, high=숙이기로만 */
export type ObstacleKind = "low" | "high";

/**
 * [ST-G G-2] 점프 정점 수집물(별·반딧불) — "피하기"→"피하며 줍기"(spec §13.3).
 * 점프 정점 높이에만 뜬다. 점프하며 지나가면 딸려온다(수집=보상 FX+음계). **미수집 무벌**(스테이크≠벌).
 * collect 프리셋 슬롯만 소비 — 판정·클리어 조건 불변(수집은 별개 보너스 카운트).
 */
export type Collectible = { id: number; x: number; y: number; collected: boolean };

/** 수집물이 뜨는 높이(정점 근처) — 점프해야만 닿는다. 점프 정점 ≈26%, JUMP_CLEAR_Y=16 사이 */
export const COLLECT_Y = 22;
/** 수집 반경(%) — 관대하게(4~8세). 점프 궤적이 스쳐도 딸려오게 */
export const COLLECT_R = 9;
/** 수집물 스폰 간격(%) — 장애물과 어긋나게 흩어 일부는 정점에서 줍고 일부는 놓친다(무벌) */
const COLLECT_SPAWN_GAP = 78;

/* ────────────────────────────────────────────────────────────────────────────
 * [ST-H 접음 — 2026-07-23] "어둠 추격"(chase) 프리셋은 **아이 판정 전에 철회**했다.
 *
 * 무엇이었나: 어둠이 뒤에서 밀려오고(chaseX) 통과하면 밀려나며, 닿으면 칸을 뺏는 옵트인 프리셋.
 * 왜 접었나: 끝판 스테이크가 감당이 안 됐다 — 검수 2회 연속 FAIL(끝판 경계에서 실수 한 번에
 *   칸 2개 손실). 구멍은 막았지만 **"한 실수에 2칸"이라는 체감 자체**가 남아, 4~8세 무벌 원칙
 *   (스테이크≠벌, ADR-0015)과 계속 부딪혔다. 고쳐 쓰기보다 접는 쪽이 싸다는 판단.
 *
 * 무엇이 남았나: **세계가 변한다**(`ObstacleArt.dodgeGlow` → 렌더의 `world-glow`)만 존속한다.
 *   원래 진단("dodge는 잘해도 화면에 남는 게 없다" — 세상 축적 ⑤ 부재)을 실제로 고친 건
 *   추격이 아니라 이 연출이었다. 통과 수에 비례해 세계가 변한다 — 스테이크 없이 축적만.
 *   처음엔 아침 밝아짐 하나(boolean)라 8슬롯 중 1곳만 켜져 있었는데, 2026-07-26에
 *   세계별 종류(새벽·노을·무지개·조명·창빛)로 넓혀 8슬롯 전부가 변하게 했다.
 *
 * 되살릴 일이 생기면 git history: PR #434 (2b0b881 → 10fdaab → d307dfc).
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * [ST-G G-1] 장애물 리듬 프리셋 — 같은 엔진·다른 슬롯의 "또 이거야" 제거(spec §13.3).
 * **엔진 분기가 아니라 스폰 간격 배수만 바꾸는 데이터 층**(반응시간=속도 기준이라 불변, 회복만 달라짐).
 * - even: 현행 일정 간격(차분·예측 가능).
 * - cluster: 2개 붙었다 쉬고 반복(짧은gap↔긴gap 교대) — "두 번 폴짝" 통통 리듬. 평균 배수 ≈1.0(페이싱 보존).
 * - sprint: 앞 1/3 여유 → 막판 간격 좁힘 — 마지막 질주감(클라이맥스). 반응창 불변이라 회복만 촉박.
 */
export type DodgePattern = "even" | "cluster" | "sprint";

/**
 * 프리셋별 다음 스폰까지 간격 배수. spawnId·진행도로 결정적(Math.random 없음).
 * @param spawnId 방금 낸 장애물 id(짝짓기 판정)
 * @param cleared 통과 수(sprint 진행도)
 */
export function patternGapMul(pattern: DodgePattern, spawnId: number, cleared: number): number {
  return Math.max(rawGapMul(pattern, spawnId, cleared), minGapMul(cleared));
}

/**
 * 간격 배수의 **물리 바닥** — 체공보다 짧은 간격은 «리듬»이 아니라 자충수다.
 *
 * 아이가 한 장애물을 넘고 **착지해서 다음을 위해 다시 뛸** 시간이 없으면, 프리셋이 아무리
 * 멋진 리듬을 그려도 그 구간은 통과 불가다. 그래서 어떤 프리셋도 이 아래로는 못 내려간다.
 *
 * ⚠️ 체공에서 유도한다 — 숫자로 박지 않는다. 2026-09-01에 점프 체공을 1.1배로 늘리자
 *    `cluster`의 0.62가 빠른 구간에서 완주 불가가 됐다(실측). 유도값이면 물리를 바꿔도
 *    프리셋이 스스로 물러난다. 1.11 = 착지 후 다시 누를 최소 여유.
 */
function minGapMul(cleared: number): number {
  const { speed, gap } = difficultyAt(cleared);
  return ((JUMP_AIRTIME_MS / 1000) * 1.11 * speed) / gap;
}

/** 프리셋이 «그리고 싶은» 배수 — 물리 바닥을 적용하기 전 값 */
function rawGapMul(pattern: DodgePattern, spawnId: number, cleared: number): number {
  if (pattern === "cluster") {
    // 홀수 뒤=짧게(짝을 이룸) / 짝수 뒤=길게(쉼). (0.62+1.42)/2≈1.02 → 총 개수·페이싱 보존
    return spawnId % 2 === 1 ? 0.62 : 1.42;
  }
  if (pattern === "sprint") {
    // 앞 60% 여유 → 막판 40% 촉박. 개수는 고정(DODGE_TARGET)이라 "어디서 몰리나"만 바뀜
    return cleared / DODGE_TARGET < 0.6 ? 1.18 : 0.72;
  }
  return 1;
}

export type Obstacle = {
  id: number;
  /** 화면 폭 % — 오른쪽(SPAWN_X)에서 왼쪽으로 흐른다 */
  x: number;
  kind: ObstacleKind;
  /** 주인공을 지나갔는가(통과 판정 완료) */
  resolved: boolean;
  /** 주인공과 **몸이 겹치기 시작한** 시각(ms). -1이면 아직 안 닿았다 (`LATE_JUMP_GRACE_MS` 기준점) */
  enteredAt: number;
};

/**
 * 렌더가 실측해 넣는 **겹침 기하**. 그림에서 유도되므로 뷰포트·스킨이 바뀌면 따라 바뀐다.
 * 계산은 `dodgeGeometry.ts` — 엔진은 결과만 받는다(DOM을 모르는 상태 유지).
 *
 * `null`이면 옛 상수(`HIT_HALF_W`·`JUMP_CLEAR_Y`)로 판정한다 — 스프라이트 로딩 전 첫 프레임과
 * 순수 로직 테스트가 이 경로를 탄다. 회귀 0.
 */
export type DodgeGeom = {
  lowHalfSpan: number;
  highHalfSpan: number;
  lowClearY: number;
};

export type DodgeState = {
  /** 경과 ms */
  t: number;
  obstacles: Obstacle[];
  /** 통과한 장애물 수 */
  cleared: number;
  hits: number;
  /** 주인공 바닥 위 높이(%) */
  y: number;
  vy: number;
  /** 숙이기 종료 시각(ms). t < duckUntil이면 숙인 상태 */
  duckUntil: number;
  /** 무적 종료 시각(ms) */
  invulnUntil: number;
  /** 히트스톱 시작 시각(ms). t - hitStopAt < HIT_STOP_MS면 월드가 멎는다 */
  hitStopAt: number;
  /** 연속 통과 수. 피격 시 0으로 끊긴다 */
  combo: number;
  /** 공중에서 누른 점프의 시각(ms). 착지 시 t - 이 값 <= JUMP_BUFFER_MS면 발동 */
  jumpBufferedAt: number;
  nextSpawnX: number;
  nextId: number;
  /** 배경 스크롤 누적(%) — 렌더가 parallax에 쓴다 */
  scroll: number;
  /**
   * 점프 전용(숙이기 장애물 없음). 시소처럼 **자연 어포던스가 점프뿐**인 스킨용(로스터 §10.1).
   * "시소 밑으로 숙이기"는 시각적으로 안 읽혀(중앙 피벗이 막음) 폐기 — 넘는 것만 낸다.
   */
  jumpOnly: boolean;
  /** [ST-G G-1] 장애물 리듬 프리셋(슬롯별 체감 차별화). 스폰 간격 배수만 바꾼다 — 판정 불변. */
  pattern: DodgePattern;
  /** [ST-G G-2] 점프 정점 수집물. collect 프리셋만 뜬다(빈 배열이면 없음) */
  collectibles: Collectible[];
  /** 주운 수집물 수(보너스 — 클리어 조건과 무관) */
  collected: number;
  /** collect 프리셋 켜짐 — 수집물 스폰 여부 */
  collectEnabled: boolean;
  nextCollectId: number;
  nextCollectX: number;
  /** 이번 프레임 주운 것 — 렌더가 팡+음계로 소비 */
  justCollected: { x: number; y: number; n: number }[];
  /** 렌더가 실측한 겹침 기하. null이면 옛 상수로 판정(테스트·로딩 전) */
  geom: DodgeGeom | null;
};

export function createDodgeState(opts?: {
  jumpOnly?: boolean;
  pattern?: DodgePattern;
  collect?: boolean;
}): DodgeState {
  return {
    t: 0,
    obstacles: [],
    cleared: 0,
    hits: 0,
    y: 0,
    vy: 0,
    duckUntil: -1,
    invulnUntil: -1,
    hitStopAt: -9999,
    combo: 0,
    jumpBufferedAt: -9999,
    nextSpawnX: SPAWN_X,
    nextId: 1,
    scroll: 0,
    jumpOnly: opts?.jumpOnly ?? false,
    pattern: opts?.pattern ?? "even",
    collectibles: [],
    collected: 0,
    collectEnabled: opts?.collect ?? false,
    nextCollectId: 1,
    nextCollectX: SPAWN_X + 13, // 첫 장애물보다 살짝 뒤에서 시작(어긋나게)
    justCollected: [],
    geom: null,
  };
}

/**
 * 렌더가 잰 겹침 기하를 붙인다. 값이 같으면 **같은 객체를 돌려준다** — 매 프레임 부르므로
 * 새 객체를 만들면 스냅샷 비교가 매번 깨진다.
 */
export function withGeom(s: DodgeState, geom: DodgeGeom): DodgeState {
  const g = s.geom;
  if (
    g &&
    g.lowHalfSpan === geom.lowHalfSpan &&
    g.highHalfSpan === geom.highHalfSpan &&
    g.lowClearY === geom.lowClearY
  ) {
    return s;
  }
  return { ...s, geom };
}

/** 이 종류의 장애물과 겹쳤다고 볼 반경(%p 화면 폭). 기하가 없으면 옛 상수 */
export function halfSpanFor(s: DodgeState, kind: ObstacleKind): number {
  if (!s.geom) return HIT_HALF_W;
  return kind === "low" ? s.geom.lowHalfSpan : s.geom.highHalfSpan;
}

/**
 * 진행도에 따른 난이도.
 *
 * ⚠️ **세 값이 서로 묶여 있다** — 하나만 만지면 게임이 조용히 성립하지 않게 된다.
 *    `dodgeGeometry.test.ts`가 셋 전부를 스킨 × 뷰포트 전수로 잠근다:
 *
 *    ① 반응 — 장애물이 태어나(x=SPAWN_X) 겹치기 시작할 때까지 = (SPAWN_X − HERO_X − 겹침반경) / speed.
 *      4~8세 단순 반응시간 0.5~0.9초 위에 있어야 한다.
 *    ② 회복 — 체공 ≤ 장애물 간격(gap/speed). 착지해서 **다음 장애물을 위해 다시 뛸** 시간.
 *      이걸 어기면 아이는 계속 공중에 있고 내려오는 도중에 맞는다.
 *    ③ 도달 — 통과선 위에 있는 시간 × speed ≥ 겹침 폭. 점프가 **실제로 그 장애물을 덮는가.**
 *
 * ## 왜 2026-09-01에 값이 통째로 바뀌었나
 * 옛 값(38·48·58 / 62·55·50)은 판정이 고정 ±7%p 밴드였을 때 맞춘 것이다. 판정을 그림에서
 * 유도하자 **③이 폰에서 4.2배 초과**로 드러났다 — 즉 아이가 물리적으로 넘을 수 없는 크기를
 * 밴드가 가려 주고 있었다. 느린 구간이 오히려 ③에 가장 불리하다는 것도 그때 드러났다
 * (점프가 덮는 거리 = 체공 × speed이므로 **느릴수록 덜 덮는다**).
 * 그래서 speed를 올리고 gap을 더 크게 올렸다 — 체감 난이도는 speed가 아니라 ①·②가 정한다.
 */
export function difficultyAt(cleared: number) {
  const f = Math.min(1, cleared / DODGE_TARGET);
  if (f < 0.33) return { speed: 58, gap: 99 }; // 반응 1.64s · 간격 1.71s
  if (f < 0.66) return { speed: 65, gap: 94 }; // 반응 1.46s · 간격 1.45s
  return { speed: 72, gap: 92 }; //               반응 1.32s · 간격 1.28s
}

/**
 * 통과선 `clearY`까지 올라가는 데 걸리는 시간(초). 상승 구간이라 `GRAV_UP`만 본다.
 * `tick`과 **같은 적분**을 쓴다 — 닫힌 해로 근사하면 정점 반중력(`APEX_V`)을 빠뜨린다.
 *
 * 누가 쓰나: 완주 가능성 테스트의 봇과 **촬영 하네스**. 둘 다 «언제 눌러야 하는가»를
 * 알아야 하는데, 그 답을 각자 계산하면 물리를 바꿀 때마다 조용히 어긋난다
 * (실제로 어긋났다 — `dodgeEngine.test.ts`의 옛 «26%p 창»).
 */
export function timeToClearY(clearY: number): number {
  let y = 0.02;
  let vy = JUMP_V0;
  let t = 0;
  const dt = 1 / 600;
  while (y < clearY && vy > 0 && t < 5) {
    vy -= GRAV_UP * (Math.abs(vy) < APEX_V ? 0.5 : 1) * dt;
    y += vy * dt;
    t += dt;
  }
  return t;
}

/**
 * **지금 점프하면 겹침이 시작될 때 통과선 위에 있게 되는** 장애물 x(화면 폭 %).
 * 장애물이 이 x보다 가까워졌는데 아직 땅이면 «지금 눌러야 한다».
 *
 * 게임이 이 값을 `data-tapat`으로 내보내고 촬영 하네스가 그대로 읽는다 — sparkle이
 * `data-alive`로 목표물 자리를 내보내는 것과 같은 계약이다. 하네스가 물리를 흉내 내지 않는다.
 */
export function jumpLeadX(s: DodgeState): number {
  const clearY = s.geom?.lowClearY ?? JUMP_CLEAR_Y;
  return HERO_X + halfSpanFor(s, "low") + timeToClearY(clearY) * difficultyAt(s.cleared).speed;
}

/** 지금 숙인 상태인가 */
export function isDucking(s: DodgeState): boolean {
  return s.t < s.duckUntil;
}

/** 지금 공중인가 */
export function isAirborne(s: DodgeState): boolean {
  return s.y > 0.01;
}

/**
 * 점프. 공중에서는 안 먹는다(2단 점프 없음 — 4세에게 규칙이 하나여야 한다).
 * 숙이는 중에도 점프로 취소 가능 — 잘못 눌렀을 때 만회할 길을 준다.
 */
export function jump(s: DodgeState): DodgeState {
  // 공중이면 입력을 버리지 않고 **기록**한다 — 착지 순간 tick이 꺼내 발동한다.
  if (isAirborne(s)) return { ...s, jumpBufferedAt: s.t };
  return { ...s, y: 0.02, vy: JUMP_V0, duckUntil: -1, jumpBufferedAt: -9999 };
}

/**
 * 이번 숙이기가 살아 있어야 할 시간(ms) — **앞에 있는 장애물이 정한다**(상수 주석 참조).
 *
 * 앞의 «가장 가까운» 장애물 **하나만** 본다. 그게 아치면 그것이 몸을 완전히 지나갈 때까지,
 * 아니면(없거나 낮은 것이면) 짧은 자세만. 그 뒤에 오는 것은 이번 숙이기의 몫이 아니다 —
 * 이 «하나만»이 «한 번 눌러 아치 둘을 통과»를 구조적으로 막는다.
 *
 * ⚠️ 남은 거리를 **가장 느린 구간 속도**로 나눈다. 피격으로 칸이 깎여 난이도가 한 칸
 *    내려가면(속도↓) 아치가 예상보다 늦게 지나가는데, 현재 속도로 잡으면 그 사이 아치
 *    **안에서** 일어서게 된다. 실제 종료는 `tick`이 «지나가는 프레임»에 내므로 이 값은
 *    그때까지 살아 있기만 하면 되는 **상한**이다 — 길게 잡아도 꼬리가 남지 않는다.
 */
export function duckMsFor(s: DodgeState): number {
  let nearest: Obstacle | null = null;
  for (const o of s.obstacles) {
    if (o.x < HERO_X - halfSpanFor(s, o.kind)) continue; // 이미 몸을 지나갔다
    if (!nearest || o.x < nearest.x) nearest = o;
  }
  if (!nearest || nearest.kind !== "high") return DUCK_PEEK_MS;
  const passX = HERO_X - halfSpanFor(s, "high"); // 이 x보다 왼쪽이면 몸을 다 지나간 것
  const slowest = difficultyAt(0).speed; // 난이도는 단조 증가 — 0번째가 가장 느리다
  return Math.max(DUCK_PEEK_MS, ((nearest.x - passX) / slowest) * 1000 + DUCK_TAIL_MS);
}

/** 숙이기. 공중에서는 안 먹는다. 길이는 앞의 아치가 정한다(`duckMsFor`) */
export function duck(s: DodgeState): DodgeState {
  if (isAirborne(s)) return s;
  return { ...s, duckUntil: s.t + duckMsFor(s) };
}

/**
 * 장애물 종류별 회피 조건이 충족됐는가.
 *
 * ⚠️ 낮은 장애물의 통과선은 **그린 높이 + 여유**다(`geom.lowClearY`) — 고정 `JUMP_CLEAR_Y`가
 *    아니다. 폰에서는 폭 상한 때문에 잎더미가 화면 높이의 6%까지 줄어드는데, 그때도 16%를
 *    요구하면 «분명히 넘었는데 안 넘은 것»이 된다. 기하가 없을 때만 옛 상수로 떨어진다.
 */
export function avoids(s: DodgeState, kind: ObstacleKind): boolean {
  if (kind !== "low") return isDucking(s);
  return s.y >= (s.geom?.lowClearY ?? JUMP_CLEAR_Y);
}

/**
 * 한 프레임 전진.
 * @param dtMs 프레임 간격(ms). 탭 전환 등으로 튀는 값은 호출부가 clamp한다.
 */
export function tick(s: DodgeState, dtMs: number): DodgeState {
  const t = s.t + dtMs;

  // 히트스톱 — 시간은 흐르되(감쇠·연출 타이머용) 월드 이동은 0으로 얼린다.
  // 렌더는 계속 도므로 흔들림·플래시는 보인다(juiceMath 주석과 같은 원칙).
  const frozen = hitStopRemaining(t - s.hitStopAt, HIT_STOP_MS) > 0;
  const dt = frozen ? 0 : dtMs / 1000;

  const { speed, gap } = difficultyAt(s.cleared);

  // --- 주인공 수직 운동(비대칭 중력 + 정점 체공) ---
  let y = s.y;
  let vy = s.vy;
  let jumpBufferedAt = s.jumpBufferedAt;
  const wasMoving = s.y > 0 || s.vy > 0;
  if (wasMoving) {
    const g = vy > 0 ? GRAV_UP : GRAV_DOWN;
    const apex = Math.abs(vy) < APEX_V ? 0.5 : 1; // 정점 근처만 반중력
    vy -= g * apex * dt;
    y += vy * dt;
    if (y <= 0) {
      y = 0;
      vy = 0;
      // 착지 프레임 — 버퍼에 점프가 남아 있으면 곧바로 다시 뛴다(루브릭 A 입력 버퍼)
      if (t - jumpBufferedAt <= JUMP_BUFFER_MS) {
        y = 0.02;
        vy = JUMP_V0;
        jumpBufferedAt = -9999;
      }
    }
  }

  // --- 장애물 이동 + 통과/충돌 판정 ---
  let cleared = s.cleared;
  let hits = s.hits;
  let combo = s.combo;
  let invulnUntil = s.invulnUntil;
  let hitStopAt = s.hitStopAt;
  const next: Obstacle[] = [];
  const mid: DodgeState = { ...s, t, y };
  // 이번 프레임에 아치가 몸을 다 지나갔는가 — 숙임을 여기서 끝낸다(고정 타이머 잔상 제거)
  let archJustPassed = false;

  for (const o of s.obstacles) {
    const x = o.x - speed * dt;
    let resolved = o.resolved;
    let enteredAt = o.enteredAt;
    // 겹침 반경은 **그린 폭에서 유도**된다(`dodgeGeometry.ts`) — 고정 상수가 아니다.
    const half = halfSpanFor(s, o.kind);
    const overlapping = Math.abs(x - HERO_X) <= half;
    const passedHero = x < HERO_X - half;
    // 이 프레임에 «넘어간» 아치만 잡는다(이미 지나간 것은 다시 안 잡는다)
    if (o.kind === "high" && passedHero && !(o.x < HERO_X - half)) archJustPassed = true;

    if (!resolved) {
      // 몸이 겹치기 시작한 프레임을 기록한다 — 유예의 기준점.
      if (overlapping && enteredAt < 0) enteredAt = t;

      if (enteredAt >= 0 && avoids(mid, o.kind)) {
        // 겹침 시작 시점에 이미 회피 중이었거나(일찍 뛴 아이), 유예 안에 회피했다 → 통과
        resolved = true;
        cleared += 1;
        combo = Math.min(COMBO_MAX, combo + 1);
      } else if (
        enteredAt >= 0 &&
        (t - enteredAt > LATE_JUMP_GRACE_MS || passedHero) &&
        t >= invulnUntil
      ) {
        // 유예가 끝나도록 회피 못 했다 → **몸이 겹친 그 자리에서** 실패.
        // 장애물은 아직 주인공 앞(오른쪽)에 있으므로 넉백(왼쪽)이 «맞고 뒤로»가 된다.
        // 진행 칸 -1(바닥 0 — 스테이크, HIT_PENALTY 주석)
        resolved = true;
        hits += 1;
        cleared = Math.max(0, cleared - HIT_PENALTY);
        combo = 0; // 피격은 콤보를 끊는다
        invulnUntil = t + HIT_COOLDOWN_MS;
        hitStopAt = t; // 월드를 멈춘다
      } else if (passedHero) {
        // 무적 중이라 피격을 못 낸 채 지나갔다 — 판정을 닫아 다시 붙잡히지 않게 한다
        resolved = true;
      }
    }
    if (x > -20) next.push({ ...o, x, resolved, enteredAt });
  }

  // --- 숙임 종료 ---
  // 아치가 몸을 다 지나갔으면 꼬리만 남기고 곧바로 끝낸다 — 다음 장애물은 **선 주인공**을 만난다.
  // (`Math.min`이라 점프가 취소한 숙임(-1)이나 이미 더 짧은 종료를 늘리지 않는다.)
  const duckUntil = archJustPassed ? Math.min(s.duckUntil, t + DUCK_TAIL_MS) : s.duckUntil;

  // --- 스폰 ---
  let nextSpawnX = s.nextSpawnX - speed * dt;
  let nextId = s.nextId;
  if (nextSpawnX <= SPAWN_X) {
    // 종류는 id 기반 결정적 교대 — Math.random을 쓰지 않아 테스트가 가능하다.
    // 2개마다 종류를 바꿔 "같은 조작만 반복"을 피한다.
    const kind: ObstacleKind = s.jumpOnly ? "low" : Math.floor((nextId - 1) / 2) % 2 === 0 ? "low" : "high";
    const spawnId = nextId;
    next.push({ id: spawnId, x: SPAWN_X, kind, resolved: false, enteredAt: -1 });
    nextId += 1;
    // [ST-G G-1] 프리셋별 간격 배수(even=1). 반응창은 speed 기반이라 불변, 회복 간격만 달라진다.
    nextSpawnX = SPAWN_X + gap * patternGapMul(s.pattern, spawnId, s.cleared);
  }

  // --- [ST-G G-2] 수집물(점프 정점 별·반딧불) — collect 프리셋만 ---
  let collectibles = s.collectibles;
  let collected = s.collected;
  let nextCollectId = s.nextCollectId;
  let nextCollectX = s.nextCollectX;
  const justCollected: { x: number; y: number; n: number }[] = [];
  if (s.collectEnabled) {
    const movedC: Collectible[] = [];
    for (const c of s.collectibles) {
      const cx = c.x - speed * dt;
      let got = c.collected;
      // 점프해서 정점 높이에 닿고 x가 겹치면 딸려온다(관대 반경). **미수집 무벌**(스테이크≠벌).
      if (!got && Math.abs(cx - HERO_X) <= COLLECT_R && Math.abs(y - c.y) <= COLLECT_R) {
        got = true;
        collected += 1;
        justCollected.push({ x: cx, y: c.y, n: collected });
      }
      if (cx > -10) movedC.push({ ...c, x: cx, collected: got });
    }
    nextCollectX -= speed * dt;
    if (nextCollectX <= SPAWN_X) {
      movedC.push({ id: nextCollectId, x: SPAWN_X, y: COLLECT_Y, collected: false });
      nextCollectId += 1;
      nextCollectX = SPAWN_X + COLLECT_SPAWN_GAP;
    }
    collectibles = movedC;
  }

  const scroll = s.scroll + speed * dt;

  return {
    ...s,
    t,
    y,
    vy,
    duckUntil,
    obstacles: next,
    cleared,
    hits,
    combo,
    jumpBufferedAt,
    invulnUntil,
    hitStopAt,
    nextSpawnX,
    nextId,
    scroll,
    collectibles,
    collected,
    nextCollectId,
    nextCollectX,
    justCollected,
  };
}

export function isCleared(s: DodgeState): boolean {
  return s.cleared >= DODGE_TARGET;
}
