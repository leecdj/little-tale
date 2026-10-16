/**
 * experiments.ts — A/B 실험 배정·레지스트리·판정.
 *
 * 설계: docs/superpowers/specs/2026-08-04-metrics-system-design.md §4
 *
 * 왜 런칭 **전에** 까는가: 배정은 소급이 안 된다. 런칭 후에 붙이면 첫 코호트를
 * 영영 못 나눈다 — 가장 많은 사람이 들어오고 가설이 가장 많이 깨지는 그 구간을.
 *
 * 세 가지를 여기 모은다:
 *  1. **레지스트리** — 어떤 실험이 있고 지금 무엇이 도는가
 *  2. **배정** — 이 브라우저는 어느 군인가 (서버 저장 0 = 식별자 증가 0)
 *  3. **판정** — 이겼다고 말해도 되는가 (표본이 부족하면 "아직 모른다")
 *
 * 🔴 판정을 여기 두는 이유: SQL로 하면 화면과 AI 답변이 각자 계산하게 되고,
 *    무엇보다 **테스트할 수 없다.** 3명 대 1명을 보고 승자를 선언하는 실수는
 *    조용하고 비싸다 — 그 잘못된 결론으로 제품을 바꾸기 때문이다.
 */

export interface ExperimentArm {
  /** 계측에 실리는 값. `^[a-z0-9_]{1,24}$` — DB가 같은 규칙으로 한 번 더 접는다. */
  key: string;
  /** 배정 가중치(정수 비율). 합이 100일 필요는 없다. */
  weight: number;
  /** 이 군이 무엇을 다르게 하는지 한 줄. 나중에 결과를 읽는 사람이 이걸 본다. */
  label: string;
}

/**
 * 판정에 쓰는 분모·분자 — **실험이 무엇을 바꿨느냐**가 정한다.
 * 페이월 문구 실험은 «미리보기 도달 → 결제»가 맞지만, 랜딩 카피 실험은 그 분모가 틀렸다 —
 * 랜딩 문구가 움직이는 첫 지표는 «랜딩 방문 → 시작»이고, 미리보기까지 온 사람은 이미
 * 그 문구를 지나온 뒤라 차이가 희석된다. 그래서 실험이 제 지표를 선언한다.
 * 열 이름은 `admin_experiment_results`(migrations)의 반환 열과 1:1이다.
 */
export interface ExperimentMetric {
  exposed: 'visits' | 'previews';
  converted: 'starts' | 'payments';
}

export interface Experiment {
  id: string;
  /** 이 실험이 답하려는 질문. 없으면 결과를 봐도 무엇을 결정할지 모른다. */
  question: string;
  arms: ExperimentArm[];
  /** YYYY-MM-DD. 결과 조회 구간의 시작 — 이전 실험의 데이터가 섞이지 않게 한다. */
  startsOn: string;
  endsOn?: string;
  active: boolean;
  /** 생략하면 페이월 실험의 기본(미리보기 → 결제). 랜딩 실험은 반드시 선언한다. */
  metric?: ExperimentMetric;
}

/** `metric`을 생략한 실험이 쓰는 값 — 설계 §4의 원래 분모·분자(페이월 앞 진짜 분모). */
export const DEFAULT_EXPERIMENT_METRIC: ExperimentMetric = { exposed: 'previews', converted: 'payments' };

export function experimentMetric(exp: Pick<Experiment, 'metric'>): ExperimentMetric {
  return exp.metric ?? DEFAULT_EXPERIMENT_METRIC;
}

/**
 * 랜딩 가격 노출 실험 — **편집장 결정 1-A (2026-09-17, 결정 브리프 회신)**.
 *
 * 2026-07-29 마케팅 카운슬이 유일하게 못 닫은 미결이 «랜딩에 가격을 두는가»였다
 * (Hormozi/Dunford «오퍼는 자랑거리» vs Schwartz «콜드 트래픽은 욕망 전 가격 노출 = 이탈»).
 * 해소법으로 적어 둔 것이 «계측 후 최종 CTA 가격 문구 유/무 A/B»이고, 이게 그 실험이다.
 * 벤치 12곳(직접 경쟁 10 + Duolingo·Canva)은 첫 화면 가격 0/12 · 홈 어딘가 2/12 —
 * 카테고리 관습은 «없음» 쪽이라 의견으로 닫을 수 없어 데이터로 닫는다.
 *
 * 무엇이 다른가(`landingPriceCopy.ts`): `price` 군만 최종 CTA 부제와 중간 CTA 캡션에
 * 「시작은 무료 · 완성된 책 한 권 ₩9,900」이 선다. **히어로는 두 군 모두 손대지 않는다** —
 * Schwartz의 반론은 첫 화면 노출에 대한 것이고, 시연 넷을 지난 자리에서는 그 힘이 약하다.
 *
 * 🔴 `active: false`로 실린다 — 아래 «지금 켜진 실험이 없다» 가드(테스트)가 런칭 전 소음을
 *    막는다. **런칭 당일 `active: true` 한 줄이 이 실험을 켠다**(BACKLOG NOW). `startsOn`은
 *    그날로 같이 고친다 — 결과 조회 구간의 시작이라 미리 적어 둔 날짜가 틀리면 런칭 전
 *    내부 트래픽이 섞인다.
 */
export const LANDING_PRICE_EXPERIMENT_ID = 'landing_price';

/**
 * [2026-10-11 브랜드 패널 3차 · 편집장 «다 추천대로»] 랜딩 첫 화면 **제목** 두 안. 광고 손님 25명 중 1명만 ★1을 누르는데
 * (인스타 프로필 손님은 3명 중 2명) 원인을 «첫 화면이 만드는 방법만 말하고 아이에게 무엇이 좋은지는 말하지 않는다»로 봤다.
 * t1 = «잔소리 대신, / 아이가 주인공인 동화로 들려주세요» · t2 = «열 번 말해도 안 되던 것, / 아이가 주인공인 동화로 전해요»
 * (부모를 탓하는 «잔소리»를 빼면 더 많이 시작하는가). 문구는 `questCopy.ts` heroTitle · heroTitleT2.
 */
export const LANDING_HEADLINE_EXPERIMENT_ID = 'landing_headline';

/**
 * 🔴 **동시에 도는 실험은 하나뿐이다.**
 *
 * 계측의 `variant`가 군(arm) 이름만 담기 때문이기도 하지만, 근본 이유는 통계다 —
 * 우리 트래픽 규모(목표 277 결제/일)에서 실험 둘을 겹치면 상호작용을 분리할 표본이
 * 나오지 않는다. 둘 다 애매한 결과를 얻고 둘 다 못 쓰게 된다.
 * 아래 `activeExperiment()`와 테스트가 이 불변식을 강제한다.
 */
export const EXPERIMENTS: Experiment[] = [
  // 첫 실험은 **런칭 후** 켠다. 트래픽 0에서 도는 실험은 결과가 아니라 소음이다.
  // 후보(설계 §7): 페이월 문구 · 무료 미리보기 장수 · 가격.
  {
    id: LANDING_PRICE_EXPERIMENT_ID,
    question: '랜딩 CTA 옆에 「시작은 무료 · 책 한 권 ₩9,900」을 두면 시작률·결제율이 움직이는가',
    arms: [
      { key: 'control', weight: 50, label: '현행 — 가격은 FAQ 접힘 칸에만' },
      { key: 'price', weight: 50, label: '최종 CTA 부제 + 중간 CTA 캡션에 가격 한 줄' },
    ],
    /**
     * 🔴 [소등 2026-10-07] 편집장 지시 — **랜딩에서 가격 한 줄을 없앤다.** 점화한 그날 되돌렸다
     * (점화 = 4be27b78, 결정 1-A 2026-09-17). 실험은 레지스트리에 남기고 **끄기만** 한다 —
     * 지우면 배선(군 문구 2곳 · 분모 «방문→시작» · 관리자 판정 열)을 다시 깔아야 한다.
     *
     * `active: false`면 `activeExperiment()`가 `null`이고, 화면의 두 소비자
     * (`finalCtaLead`·`midCtaCaption`)가 control로 돌아간다 — 최종 CTA 부제는
     * `FINAL_CTA_LEAD_CONTROL`(2026-10-14 에 「한 권은 끝까지 무료예요.」로 바뀌었다 — ADR-0068),
     * 중간 CTA 캡션은 **노드째 안 선다**. 즉 랜딩 가격 노출 0,
     * 남는 가격은 FAQ 접힘 칸 하나뿐이다(= 결정 1-A 이전 상태).
     * 같이 `experiments.test.ts`의 「동시에 도는 실험」 기대값을 1 → 0으로 내렸다(슬롯이 비었다).
     *
     * ⚠️ 다시 켤 때 `startsOn`을 **그날 날짜로** 고친다 — 아래 날짜는 «소등된 점화일»이라
     *    그대로 켜면 집계 구간 앞머리에 가격을 안 보여준 기간이 섞인다.
     * ⚠️ 점화 당시 적어 둔 판정 규약은 그대로 유효하다: `/admin` 실험 절 · 군당 시작 30건
     *    전까지 「아직 모른다」 · #1563(결제 벽 가격)은 축이 다른 변경.
     */
    startsOn: '2026-10-07',
    active: false,
    metric: { exposed: 'visits', converted: 'starts' },
  },
  {
    id: LANDING_HEADLINE_EXPERIMENT_ID,
    question: '첫 화면 제목에서 «잔소리»를 빼면(t2) 만들기 시작이 늘어나는가',
    arms: [
      { key: 't1', weight: 50, label: '잔소리 대신, / 아이가 주인공인 동화로 들려주세요' },
      { key: 't2', weight: 50, label: '열 번 말해도 안 되던 것, / 아이가 주인공인 동화로 전해요' },
    ],
    startsOn: '2026-10-11',
    /* [2026-10-12 편집장 고르기] 1안 하나로 — 반반 시험 끝. 화면은 군이 'none'이면 1안(heroTitle). */
    active: false,
    metric: { exposed: 'visits', converted: 'starts' },
  },
];

export function activeExperiment(today: string): Experiment | null {
  const live = EXPERIMENTS.filter(
    (e) => e.active && e.startsOn <= today && (!e.endsOn || today <= e.endsOn),
  );
  // 둘 이상이면 **아무것도 돌리지 않는다.** 잘못된 배정으로 데이터를 오염시키느니
  // 실험을 안 하는 편이 낫다(오염은 되돌릴 수 없고, 지연은 되돌릴 수 있다).
  return live.length === 1 ? live[0] : null;
}

/** 가중치를 따라 군을 고른다. `roll`은 0 이상 1 미만. */
export function pickArm(exp: Experiment, roll: number): string {
  const total = exp.arms.reduce((s, a) => s + Math.max(0, a.weight), 0);
  if (total <= 0 || !Number.isFinite(roll) || roll < 0 || roll >= 1) return exp.arms[0]?.key ?? 'none';
  let acc = 0;
  for (const arm of exp.arms) {
    acc += Math.max(0, arm.weight) / total;
    if (roll < acc) return arm.key;
  }
  return exp.arms[exp.arms.length - 1].key;
}

const ASSIGN_PREFIX = 'exp_';

/**
 * 이 브라우저의 배정. 없으면 뽑아서 저장한다.
 *
 * ⚠️ 저장은 **localStorage 한 곳**이다 — 서버에 배정을 남기지 않는다.
 * 🔴 [2026-10-16 정정] 종전 근거는 "그 순간 「행태 추적 도구를 사용하지 않습니다」가 거짓이
 * 된다"였는데, 그 문구는 메타 픽셀 설치로 **없어졌다**. 그래도 **결론은 그대로다** — 서버에
 * 배정을 남기려면 **방문자 식별자**가 필요하고, 우리 퍼널의 존립 근거가 「개인을 추적하지 않고
 * 카운터만 쪼갠다」이기 때문이다(`funnelClient.ts` 의 같은 주석). 픽셀이 생겼다고 해서
 * 우리가 방문자 식별자를 갖기 시작한 것은 아니다.
 * 대가는 정확도다: 기기를 바꾸거나 저장소를 비우면 다시 뽑힌다. 그 노이즈를 감수한다.
 */
export function assignedArm(
  exp: Experiment | null,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  roll: number,
): string {
  if (!exp) return 'none';
  if (!storage) return 'none'; // 저장할 수 없으면 매 호출 다른 군이 되므로 아예 참여시키지 않는다
  try {
    const key = ASSIGN_PREFIX + exp.id;
    const saved = storage.getItem(key);
    if (saved && exp.arms.some((a) => a.key === saved)) return saved;
    const arm = pickArm(exp, roll);
    storage.setItem(key, arm);
    return arm;
  } catch {
    return 'none';
  }
}

// ── 판정 ─────────────────────────────────────────────────────────────────────

export interface ArmStat { arm: string; exposed: number; converted: number }

export type ExperimentVerdict =
  | { kind: 'insufficient'; reason: string }
  | { kind: 'no_difference'; reason: string }
  | { kind: 'winner'; arm: string; liftPct: number; confidence: number };

/**
 * 군당 최소 전환 수. 이 아래면 **어떤 차이도 우연과 구별되지 않는다.**
 * 30은 업계 관행적 하한이고, 우리 전환율(생사선 4.66%)에서 군당 약 650 노출에 해당한다.
 */
export const MIN_CONVERSIONS_PER_ARM = 30;

/** 두 비율 z-검정의 임계값. 1.96 = 양측 95%. */
const Z_95 = 1.96;

/**
 * 이겼다고 말해도 되는가.
 *
 * 🔴 기본값이 "모른다"인 이유: 실험의 실패 모드는 "결론이 안 나는 것"이 아니라
 * **"틀린 결론이 나는 것"**이다. 표본이 적을 때 눈에 보이는 차이는 거의 전부 우연이고,
 * 그걸 믿고 제품을 바꾸면 되돌릴 근거조차 남지 않는다.
 */
export function experimentVerdict(stats: ArmStat[]): ExperimentVerdict {
  const arms = stats.filter((s) => s.exposed > 0);
  if (arms.length < 2) return { kind: 'insufficient', reason: '군이 둘 미만입니다' };

  const thin = arms.filter((a) => a.converted < MIN_CONVERSIONS_PER_ARM);
  if (thin.length > 0) {
    const worst = thin.reduce((a, b) => (a.converted <= b.converted ? a : b));
    return {
      kind: 'insufficient',
      reason: `군당 전환 ${MIN_CONVERSIONS_PER_ARM}건이 필요합니다 (가장 적은 군 '${worst.arm}' ${worst.converted}건)`,
    };
  }

  const rate = (a: ArmStat) => a.converted / a.exposed;
  const sorted = [...arms].sort((a, b) => rate(b) - rate(a));
  const best = sorted[0];
  const rest = sorted[1];

  const p1 = rate(best);
  const p2 = rate(rest);
  const pooled = (best.converted + rest.converted) / (best.exposed + rest.exposed);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / best.exposed + 1 / rest.exposed));
  if (se === 0) return { kind: 'no_difference', reason: '두 쪽의 산 비율이 같습니다' };

  const z = Math.abs(p1 - p2) / se;
  if (z < Z_95) {
    return {
      kind: 'no_difference',
      reason: `차이가 우연과 구별되지 않습니다 (z=${z.toFixed(2)}, 95% 기준 1.96 필요)`,
    };
  }

  return {
    kind: 'winner',
    arm: best.arm,
    liftPct: p2 > 0 ? Math.round(((p1 - p2) / p2) * 1000) / 10 : 100,
    confidence: Math.min(99.9, Math.round((1 - 2 * (1 - normalCdf(z))) * 1000) / 10),
  };
}

/** 표준정규 누적분포 근사(Abramowitz–Stegun 7.1.26 오차함수 기반). */
function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (1.330274429 * t ** 4 - 1.821255978 * t ** 3 + 1.781477937 * t ** 2 - 0.356563782 * t + 0.319381530);
  return z > 0 ? 1 - p : p;
}
