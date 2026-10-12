/**
 * experiments.test.ts — A/B 판정 잠금.
 *
 * 실험의 실패 모드는 "결론이 안 나는 것"이 아니라 **"틀린 결론이 나는 것"**이다.
 * 표본이 적을 때 눈에 보이는 차이는 거의 전부 우연인데, 그걸 믿고 제품을 바꾸면
 * 되돌릴 근거조차 남지 않는다. 그래서 **기본값이 "모른다"** 인지를 여기서 잠근다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EXPERIMENTS, MIN_CONVERSIONS_PER_ARM, activeExperiment, assignedArm,
  DEFAULT_EXPERIMENT_METRIC, LANDING_PRICE_EXPERIMENT_ID, experimentMetric,
  experimentVerdict, pickArm, type Experiment,
} from "./experiments.ts";

const exp = (over: Partial<Experiment> = {}): Experiment => ({
  id: "paywall", question: "페이월 문구가 전환을 바꾸나",
  arms: [
    { key: "control", weight: 50, label: "현행" },
    { key: "b", weight: 50, label: "가격을 먼저 보여준다" },
  ],
  startsOn: "2026-08-01", active: true, ...over,
});

// ── 레지스트리 ───────────────────────────────────────────────────────────────

test("🔴 [실험] 동시에 도는 실험은 하나뿐 — 둘이면 아무것도 돌리지 않는다", () => {
  // 오염은 되돌릴 수 없고, 지연은 되돌릴 수 있다. 그래서 애매하면 멈춘다.
  const two = [exp({ id: "a" }), exp({ id: "b" })];
  const orig = EXPERIMENTS.splice(0, EXPERIMENTS.length, ...two);
  try {
    assert.equal(activeExperiment("2026-08-04"), null, "둘이 동시에 활성인데 하나를 골랐다");
  } finally {
    EXPERIMENTS.splice(0, EXPERIMENTS.length, ...orig);
  }
});

test("[실험] 기간 밖이면 활성이 아니다", () => {
  const orig = EXPERIMENTS.splice(0, EXPERIMENTS.length, exp({ startsOn: "2026-09-01" }));
  try {
    assert.equal(activeExperiment("2026-08-04"), null, "시작 전인데 배정됐다");
  } finally {
    EXPERIMENTS.splice(0, EXPERIMENTS.length, ...orig);
  }
});

test("🔴 [실험] 동시에 도는 실험은 **하나뿐**이다 — 둘이면 상호작용을 분리할 표본이 없다", () => {
  /**
   * 기대값의 역사: **0**(런칭 전, 소음 차단) → 2026-10-06 **1**(런칭일 `landing_price` 점화)
   * → 2026-10-07 다시 **0**(편집장 지시로 랜딩 가격 한 줄 소등 — `experiments.ts` 소등 주석).
   * 즉 지금 뜻은 「런칭 전」이 아니라 **「실험 슬롯이 비었다」**다.
   * 🔴 상한이 1인 것은 어느 경우에도 그대로다 — `activeExperiment()`가 둘 이상이면
   *    **아무것도 안 돌리고**, 우리 트래픽 규모에서 둘을 겹치면 둘 다 못 쓰게 된다.
   * 🔴 켜는 커밋은 이 숫자를 **같이** 올린다. 숫자를 비교에서 빼지 않는다(상한만 보면
   *    「켜려다 못 켠 실험」을 아무도 못 본다).
   */
  // 2026-10-11 **1** — `landing_headline`(첫 화면 제목 t1·t2) 점화 → 2026-10-12 **0**(편집장 «1안 하나로»).
  assert.equal(EXPERIMENTS.filter((e) => e.active).length, 0,
    "켜진 실험 수가 기대와 다르다 — 0이면 슬롯이 비었고, 2 이상이면 둘 다 못 쓴다");
});

// ── 배정 ─────────────────────────────────────────────────────────────────────

test("[실험] 가중치대로 군이 갈린다", () => {
  const e = exp({ arms: [
    { key: "control", weight: 90, label: "" }, { key: "b", weight: 10, label: "" },
  ] });
  assert.equal(pickArm(e, 0), "control");
  assert.equal(pickArm(e, 0.89), "control");
  assert.equal(pickArm(e, 0.9), "b");
  assert.equal(pickArm(e, 0.999), "b");
});

test("🔴 [실험] 한 번 배정되면 새로고침해도 같은 군 — 안 그러면 결과가 통째로 무의미하다", () => {
  const store = new Map<string, string>();
  const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  const e = exp();
  const first = assignedArm(e, s, 0.1);
  for (const roll of [0.9, 0.5, 0.01]) {
    assert.equal(assignedArm(e, s, roll), first, "roll이 바뀌자 군이 바뀌었다");
  }
});

test("[실험] 저장소가 없으면 참여시키지 않는다 — 매번 다른 군은 데이터를 더럽힌다", () => {
  assert.equal(assignedArm(exp(), null, 0.5), "none");
});

test("[실험] 활성 실험이 없으면 none", () => {
  assert.equal(assignedArm(null, { getItem: () => null, setItem: () => {} }, 0.5), "none");
});

test("[실험] 레지스트리에서 사라진 옛 군이 저장돼 있으면 다시 뽑는다", () => {
  const store = new Map([["exp_paywall", "삭제된군"]]);
  const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); } };
  const arm = assignedArm(exp(), s, 0.1);
  assert.ok(["control", "b"].includes(arm), `유령 군이 그대로 쓰였다: ${arm}`);
});

// ── 판정 ─────────────────────────────────────────────────────────────────────

test("🔴 [실험] 표본이 적으면 승자를 선언하지 않는다 — 3명 대 1명 사고 방지", () => {
  const v = experimentVerdict([
    { arm: "control", exposed: 100, converted: 1 },
    { arm: "b", exposed: 100, converted: 3 },
  ]);
  assert.equal(v.kind, "insufficient", "표본 4건으로 승자를 선언했다");
  assert.match((v as { reason: string }).reason, /30/, "필요 표본을 알려주지 않는다");
});

test("[실험] 군당 전환이 문턱에 닿아도 차이가 작으면 '차이 없음'", () => {
  const v = experimentVerdict([
    { arm: "control", exposed: 1000, converted: MIN_CONVERSIONS_PER_ARM },
    { arm: "b", exposed: 1000, converted: MIN_CONVERSIONS_PER_ARM + 2 },
  ]);
  assert.equal(v.kind, "no_difference");
});

test("🔴 [실험] 충분한 표본에서 뚜렷한 차이는 승자로 선언한다", () => {
  const v = experimentVerdict([
    { arm: "control", exposed: 2000, converted: 80 },   // 4.0%
    { arm: "b", exposed: 2000, converted: 160 },        // 8.0%
  ]);
  assert.equal(v.kind, "winner");
  if (v.kind !== "winner") return;
  assert.equal(v.arm, "b");
  assert.equal(v.liftPct, 100, "4%→8%은 +100%");
  assert.ok(v.confidence >= 95, `확신도가 95% 미만: ${v.confidence}`);
});

test("[실험] 군이 하나뿐이면 비교 불가", () => {
  assert.equal(experimentVerdict([{ arm: "control", exposed: 999, converted: 99 }]).kind, "insufficient");
  assert.equal(experimentVerdict([]).kind, "insufficient");
});

test("[실험] 전환율이 완전히 같으면 '차이 없음'", () => {
  const v = experimentVerdict([
    { arm: "control", exposed: 1000, converted: 50 },
    { arm: "b", exposed: 1000, converted: 50 },
  ]);
  assert.equal(v.kind, "no_difference");
});

// ── 레지스트리 항목 — 랜딩 가격 실험(편집장 결정 1-A, 2026-09-17) ───────────────────

test("[실험] 랜딩 가격 실험이 레지스트리에 있고, 켜지면 그대로 유효하다 (군 2 · 지표 선언 · 날짜 형식)", () => {
  const exp = EXPERIMENTS.find((e) => e.id === LANDING_PRICE_EXPERIMENT_ID);
  assert.ok(exp, "랜딩 가격 실험이 레지스트리에서 사라졌다");
  assert.deepEqual(exp!.arms.map((a) => a.key), ["control", "price"], "군은 control·price 둘");
  for (const a of exp!.arms) assert.match(a.key, /^[a-z0-9_]{1,24}$/, `arm key 규칙 위반: ${a.key}`);
  // 랜딩 실험의 분모는 랜딩 방문, 분자는 시작 — 기본값(미리보기→결제)으로 두면 판정이 희석된다
  assert.deepEqual(exp!.metric, { exposed: "visits", converted: "starts" });
  assert.match(exp!.startsOn, /^\d{4}-\d{2}-\d{2}$/);
  // 켜졌다고 가정하면 그날 활성이 된다 — 다른 실험과 겹치지 않는다
  const orig = EXPERIMENTS.splice(0, EXPERIMENTS.length, { ...exp!, active: true });
  try {
    assert.equal(activeExperiment(exp!.startsOn)?.id, LANDING_PRICE_EXPERIMENT_ID);
  } finally {
    EXPERIMENTS.splice(0, EXPERIMENTS.length, ...orig);
  }
});

test("[실험] metric을 생략한 실험은 설계 §4 기본값(미리보기 → 결제)을 쓴다", () => {
  assert.deepEqual(experimentMetric(exp()), DEFAULT_EXPERIMENT_METRIC);
  assert.deepEqual(experimentMetric({}), { exposed: "previews", converted: "payments" });
  assert.deepEqual(experimentMetric(exp({ metric: { exposed: "visits", converted: "starts" } })),
    { exposed: "visits", converted: "starts" });
});
