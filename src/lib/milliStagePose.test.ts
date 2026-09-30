import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  MILLI_INK_LEFT,
  MILLI_CANVAS,
  MILLI_STAGE_POSES,
  BENCHED_POSES,
  BIG_GESTURES,
  PEAK_GESTURES,
  PEAK_BUDGET_PER_STORY,
  milliPoseFor,
  milliPoseSrc,
} from "./milliStagePose.ts";

/**
 * 한 턴에 실제로 서는 말풍선 수 — **6테마 × 4시드 = 24조합 전량 실측**(2026-09-30).
 * Q1·Q3~Q10 은 언제나 3. **Q2 만 3 또는 4**(24조합 중 7이 3개다 — 에피소드 대사에
 * 분할 기호가 없으면 한 덩이로 나온다). 그래서 Q2 는 **두 경우를 다 돌린다.**
 * 🔴 처음엔 「Q2는 4」로 단정했다가 검수가 잡았다 — 2테마 표본으로는 안 보였다.
 */
const COUNTS_PER_TURN = (q: number): readonly number[] => (q === 2 ? [3, 4] : [3]);

/**
 * [살아 있는 무대] 밀리 포즈 규칙의 가드 — ADR-0060 「포즈 배정」.
 *
 * 🔴 지금 순번은 **임시 자리표**다(배정표는 D4 에서 따로 온다). 그래도 규칙은 지금부터 잠근다 —
 *    나중에 표를 넣을 때 그 표가 규칙을 깨면 여기서 잡힌다.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

test("🔴 인접한 줄은 절대 같은 포즈가 아니다 — 굳어 보이면 안 된다", () => {
  for (let turn = 1; turn <= 10; turn++) for (const n of COUNTS_PER_TURN(turn)) {
    for (let b = 0; b + 1 < n; b++) {
      assert.notEqual(
        milliPoseFor(turn, b, n),
        milliPoseFor(turn, b + 1, n),
        `Q${turn} 의 ${b}번째와 ${b + 1}번째 줄이 같은 포즈다 — 「말이 넘어갈 때 밀리도 넘어간다」가 깨진다`,
      );
    }
  }
});

test("🔴 턴이 바뀌면 포즈도 바뀐다 — 안 그러면 「질문이 바뀌었는데 밀리는 그대로」", () => {
  for (let turn = 1; turn < 10; turn++) for (const n of COUNTS_PER_TURN(turn)) {
    const lastOfTurn = milliPoseFor(turn, n - 1, n);
    const firstOfNext = milliPoseFor(turn + 1, 0, COUNTS_PER_TURN(turn + 1)[0]);
    assert.notEqual(
      lastOfTurn,
      firstOfNext,
      `Q${turn} 마지막 줄과 Q${turn + 1} 첫 줄이 같은 포즈다 — 턴 경계가 안 읽힌다`,
    );
  }
});

test("🔴 표 ∪ 벤치 = 포즈 전부 — 새 포즈를 더하고 배정을 잊으면 여기서 잡힌다", () => {
  const used = new Set<string>();
  for (let q = 1; q <= 10; q++) for (const n of COUNTS_PER_TURN(q))
    for (let b = 0; b < n; b++) used.add(milliPoseFor(q, b, n));
  const missing = MILLI_STAGE_POSES.filter(
    (p) => !used.has(p) && !(BENCHED_POSES as readonly string[]).includes(p),
  );
  assert.deepEqual(
    missing,
    [],
    `배정도 안 됐고 벤치 선언도 안 된 포즈: ${missing.join(", ")} — 조용히 빠지면 «굽고 안 쓴 그림»이 된다`,
  );
  for (const b of BENCHED_POSES)
    assert.ok(!used.has(b), `${b} 는 벤치인데 표가 쓰고 있다 — 선언과 표가 어긋난다`);
});

test("🔴 **마지막 말풍선은 언제나 행의 마지막 칸** — 「질문 자리」가 어긋나면 안 된다", () => {
  /**
   * 검수 FAIL 2026-09-30 이 만든 가드. Q2 행은 4칸인데 Q2 는 말풍선이 3개일 때가 있다
   * (24조합 중 7). 인덱스만 세면 그때 3번째(=질문) 버블이 행의 3번째 칸(사건용)을 받고
   * 행의 마지막 칸은 한 번도 안 쓰인다 — Q5 에서 한 번 잡았던 것과 같은 클래스의 버그다.
   */
  for (let q = 1; q <= 10; q++) {
    const counts = COUNTS_PER_TURN(q);
    const lasts = counts.map((n) => milliPoseFor(q, n - 1, n));
    assert.equal(
      new Set(lasts).size,
      1,
      `Q${q}: 말풍선 수가 달라지면 마지막 포즈가 바뀐다 — ${counts.map((n, i) => `${n}개→${lasts[i]}`).join(" / ")}`,
    );
  }
});

test("🔴 축하의 절정은 한 이야기에 세 번까지 — 매 턴 폴짝 뛰면 절정이 절정이 아니다", () => {
  const peaks: string[] = [];
  for (let q = 1; q <= 10; q++) {
    const n = COUNTS_PER_TURN(q)[COUNTS_PER_TURN(q).length - 1]; // 가장 긴 경우로 센다
    for (let b = 0; b < n; b++) {
      const p = milliPoseFor(q, b, n);
      if ((PEAK_GESTURES as readonly string[]).includes(p)) peaks.push(`Q${q}:${p}`);
    }
  }
  assert.ok(
    peaks.length <= PEAK_BUDGET_PER_STORY,
    `절정 포즈가 ${peaks.length}번 나온다 (예산 ${PEAK_BUDGET_PER_STORY}) — ${peaks.join(" ")}`,
  );
  assert.ok(peaks.length >= 1, "절정 포즈가 한 번도 안 나오면 Q8 이 절정으로 안 읽힌다");
});

test("🔴 «온몸»과 «절정»은 다른 목록이다 — 한 이름에 두 사실을 담으면 규칙이 거짓으로 실패한다", () => {
  /* 처음 이 둘을 묶었다가, 표가 「두세 번」 규칙을 8로 어기는 것처럼 보였다.
     까치발·쭈그림·뒷걸음·달리기는 온몸이 움직이지만 **조용하다** — 희소성 규칙의 대상이 아니다. */
  for (const p of PEAK_GESTURES)
    assert.ok((BIG_GESTURES as readonly string[]).includes(p), `${p} 는 절정인데 온몸 목록에 없다`);
  assert.ok(
    BIG_GESTURES.length > PEAK_GESTURES.length,
    "두 목록이 같아지면 분리한 이유가 사라진다 — 조용한 온몸 몸짓이 희소성 규칙에 걸린다",
  );
});

test("표 밖으로 안 나간다 — 이상한 값이 와도", () => {
  for (const [t, b] of [[0, 0], [-3, -7], [999, 999], [NaN, 1], [1, NaN], [2.7, 1.2]]) {
    const pose = milliPoseFor(t as number, b as number, 3);
    assert.ok(
      (MILLI_STAGE_POSES as readonly string[]).includes(pose),
      `milliPoseFor(${t}, ${b}) 가 표 밖 값을 냈다: ${pose}`,
    );
  }
});

test("🔴 표에 적힌 포즈 파일이 **실재한다** — 오타는 조용히 빈 그림이 된다", () => {
  const dir = join(repoRoot, "public", "characters", "milli-stage");
  const files = new Set(readdirSync(dir));
  for (const pose of MILLI_STAGE_POSES) {
    assert.ok(files.has(`${pose}.webp`), `${pose}.webp 가 없다 — 화면에 빈 자리가 생긴다`);
  }
});

test("🔴 깜빡임은 쓰지 않는다 — 표에 그 개념이 남아 있으면 안 된다", () => {
  /**
   * 편집장 2026-09-30: 눈 깜빡임을 걷었다. 패치가 `12-talk-shut` 에서 잘려 나온 조각이라
   * **13포즈 중 하나에서만** 깜빡일 수 있었고, 그러면 생명감이 아니라 글리치로 읽힌다.
   * 되살리려면 **전 포즈용 패치를 다시 잘라야** 한다 — 상수만 되돌리면 같은 문제가 그대로다.
   * 그래서 「그 포즈 하나만 깜빡인다」는 개념 자체를 표에서 지운 것이 계약이다.
   */
  const src = readFileSync(join(repoRoot, "src", "lib", "milliStagePose.ts"), "utf8");
  assert.ok(
    !/BLINKABLE_POSE/.test(src),
    "포즈 표에 깜빡임 개념이 되살아났다 — 한 포즈만 깜빡이면 글리치로 읽힌다",
  );
  const comp = readFileSync(join(repoRoot, "src", "components", "studio", "StageMilli.tsx"), "utf8");
  const codeOnly = comp.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  assert.ok(!/blink\.webp/.test(codeOnly), "깜빡임 패치를 다시 그리고 있다");
});

test("🔴 책 속 「숨은 밀리」와 섞지 않는다 — 경로가 milli-stage 여야 한다", () => {
  for (const pose of MILLI_STAGE_POSES) {
    const src = milliPoseSrc(pose);
    assert.ok(
      src.startsWith("/characters/milli-stage/"),
      `${src} 가 무대 폴더 밖이다 — milli-poses/ 는 크기 규격이 달라 포즈를 바꿀 때 밀리가 커졌다 작아진다`,
    );
    assert.ok(src.endsWith(".webp"));
  }
});

test("🔴 폰에서 밀리 손끝이 잘리는지 — 실측 잉크 경계로 «센다»", () => {
  /**
   * 이 리포가 기록해 둔 재발 축이다: 「폰에서 좌측 −27px·−29px 실측 사고 2회」(스프라이트 README).
   * 세 번째가 지금 일어나 있다 — 몸짓 12장이 팔을 벌리며 잉크가 0.2131 → 0.1507 로 넓어졌는데
   * `left: -63px` 은 옛 값 기준이다.
   *
   * ✅ **편집장이 −54 로 옮기기로 했다**(2026-10-01). 이제 잘림은 0 이고, 이 테스트는
   *    «다시 잘리기 시작하면» 잡는 가드로 남는다 — 포즈를 더할 때가 그 순간이다.
   */
  const HEIGHT = 340;                                   // ADR-0060 확정: 폰 밀리 높이
  const LEFT = 54;                                      // 편집장 확정 2026-10-01 (−63 에서 옮김)
  const width = Math.round((HEIGHT * MILLI_CANVAS.w) / MILLI_CANVAS.h);
  const inkStartsAt = MILLI_INK_LEFT * width;
  const clipped = Math.max(0, LEFT - inkStartsAt);
  /**
   * 🔴 **왜 12px 인가** (검수 권고 2026-09-30 — 「왜 10도 15도 아닌가」에 답이 없었다):
   *    12px 는 폰(390) 기준 **화면 폭의 3%**이고, 밀리 컨테이너(356px)의 3.4%다.
   *    그보다 더 잘리면 «손가락 끝»이 아니라 **«손»이 사라진다** — 21-shrug 의 펼친 손은
   *    잉크 기준 약 14px 폭이라, 12px 를 넘는 순간 손 하나가 통째로 없어진다.
   *    즉 이 문턱은 임의값이 아니라 **가장 넓은 포즈의 손 폭**에서 온 것이다.
   *    ⚠️ 지금 최악은 9.4px 라 초록이지만, 10~11px 로 악화돼도 초록이다.
   *       편집장이 `left` 값을 확정하는 시점에 이 상수를 같이 재검토한다.
   */
  assert.ok(
    clipped < 12,
    `손끝이 ${clipped.toFixed(1)}px 잘린다 — 12px 를 넘으면 «팔이 잘린 밀리»가 된다. ` +
    `left 를 ${Math.ceil(inkStartsAt)}px 로 줄이거나 포즈를 좁게 다시 굽는다`,
  );
  /**
   * 🔴 문턱이 **1px 미만**인 이유: −54 는 편집장이 고른 값이고, 정확한 최소는 53.65px 다
   *    (0.1507 × 356). 즉 잘림이 **0.35px** 남는다 — **대부분 화면에서 서브픽셀**이다(DPR 3 은 아슬하게 넘는다 — 실기기 육안). 내가 −53 으로 «반올림해서 고치지» 않는 이유는 그게 확정값을 내 판단으로
   *    바꾸는 일이기 때문이다(DEV-LESSONS C14). 대신 **1px 이 넘는 순간 빨간불**이 되게 둔다 —
   *    포즈를 더해 잉크가 더 넓어지면 그때 잡힌다.
   */
  assert.ok(
    clipped < 1,
    `잘림이 ${clipped.toFixed(1)}px 다 — 1px 을 넘으면 손끝이 «보이게» 잘린다. ` +
    `MILLI_INK_LEFT 를 다시 재고 left 값을 같이 본다`,
  );
});
