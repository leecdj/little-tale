import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { waitsForTap, tapsNeededForTurn } from "./bubbleAdvance.ts";

/**
 * [살아 있는 무대] 「톡!」을 눌러야 다음 줄이 열린다 — 편집장 2026-10-01(두 번째 지적).
 *
 * 🔴 이 파일의 절반은 **갇힘 방지**다. 자동 타이머를 걷어 냈으므로 탭 통로가 유일한 출구이고,
 *    그 통로가 한 군데서라도 빠지면 아이가 말풍선 하나를 보며 영영 멈춰 있는다.
 */

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const seqSrc = readFileSync(join(repoRoot, "src", "hooks", "useBubbleSequencer.ts"), "utf8");
const codeOnly = seqSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

test("무대가 꺼져 있으면 **언제나** 자동 — 종전 경로가 한 글자도 안 바뀐다", () => {
  for (let i = 0; i < 5; i++) {
    assert.equal(waitsForTap({ stageOn: false, nextIndex: i, total: 4 }), false);
  }
});

test("첫 줄은 기다리지 않는다 — 밀리가 스스로 입을 연다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 0, total: 3 }), false);
});

/*
 * 🔴 **줄은 저절로 이어진다 — 탭 관문을 없앴다** (편집장 지시 2026-10-06, 런칭 D-1).
 *
 * 한 바퀴 돌아 제자리로 왔다: ADR-0060 원안은 「**눌러야만 넘어가는 것이 아니라 기다리지
 * 않고 넘기는 것**」(탭 = 가속기)이었다 → 10-01 에 「안 눌러도 넘어가면 그 버튼은 장식」
 * 지적으로 **관문**이 됐다 → 10-06 에 그 대가가 둘 드러나 되돌렸다:
 *   ⑴ 🔴 탭이 **유일한 출구**가 되어 아이가 갇혔다(`play()` 가 미해결일 때 글·안전망·탭이
 *      동시에 죽었다 — 그날 고친 버그). 관문이 아니었으면 불가능한 모양이다.
 *   ⑵ 질문당 버블 3개(라이브 실측) → **10문항이면 탭 약 20번.** 아이의 «의미 있는 선택»은
 *      10번(카드)인데 「다음」을 20번 더 누른다.
 * 「장식」 지적은 **「톡!」 자체를 화면에서 지워** 해소했다 — 없는 버튼은 장식이 될 수 없다.
 */
test("🔴 [뒤집힘] 어떤 줄에서도 기다리지 않는다 — 저절로 이어진다", () => {
  for (const total of [1, 2, 3, 4, 8]) {
    for (let next = 0; next <= total; next += 1) {
      assert.equal(
        waitsForTap({ stageOn: true, nextIndex: next, total }),
        false,
        `total=${total} next=${next} 에서 기다린다 — 줄이 저절로 안 이어진다`,
      );
    }
  }
});

test("🔴 [뒤집힘] 무대가 켜져 있어도 마찬가지다 — 무대는 «보는 것»이지 «누르는 것»이 아니다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: 3 }), false);
  assert.equal(waitsForTap({ stageOn: false, nextIndex: 1, total: 3 }), false);
});

test("🔴 마지막 줄 **뒤**는 기다리지 않는다 — 다음은 줄이 아니라 카드다", () => {
  assert.equal(
    waitsForTap({ stageOn: true, nextIndex: 3, total: 3 }),
    false,
    "여기서 탭을 요구하면 질문을 읽고도 한 번 더 눌러야 선택지가 나온다",
  );
});

test("버블 2개 턴 — 기다리는 자리가 없다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: 2 }), false);
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 2, total: 2 }), false);
  /* ⚠️ `tapsNeededForTurn` 은 **안 건드렸다** — 「이 턴에 탭이 몇 번 필요한가」를 세는
     별개 함수이고, 되돌릴 때 쓸 수 있도록 남긴다. 지금은 아무도 그 값으로 분기하지 않는다
     (호출부 grep: 이 테스트뿐). */
  assert.equal(tapsNeededForTurn({ stageOn: true, total: 2 }), 1);
});

test("버블 1개 턴(피날레·재시도) — 탭 0번, 갇힐 자리가 없다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: 1 }), false);
  assert.equal(tapsNeededForTurn({ stageOn: true, total: 1 }), 0);
});

test("이상한 값에 갇히지 않는다 — NaN 이면 자동으로 떨어진다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: NaN, total: 3 }), false);
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 1, total: NaN }), false);
});

/* ── 아래는 시퀀서 소스를 읽는 갇힘 가드 ─────────────────────────────────────── */

test("🔴 타이머를 안 거는 분기마다 **탭 통로**가 같이 있다 — 없으면 아이가 갇힌다", () => {
  /**
   * `waitsForTap(...)` 로 조기 return 하는 블록은 전부 자동 진행을 포기한 자리다.
   * 그 블록 안에 `tapRef.current =` 대입이 없으면 출구가 0개가 된다.
   */
  const blocks = codeOnly.split(/if \(\s*(?:!done &&\s*)?waitsForTap\(/).slice(1);
  /* 🔴 분기는 **그대로 남겨 뒀다**(판정만 항상 거짓). 되돌림이 `bubbleAdvance.ts` 한 줄이
     되게 하려는 것이고, 그래서 이 갇힘 가드도 **계속 유효하다** — 되살리는 순간 다시 센다. */
  assert.ok(blocks.length >= 3, `waitsForTap 분기가 ${blocks.length}곳 — 세 경로(원테이크·텍스트전용·폴백) 전부여야 한다`);
  blocks.forEach((b, i) => {
    const body = b.slice(0, b.indexOf("return;") + 7);
    /**
     * 출구는 **셋 중 하나**면 된다:
     *   ① `tapRef.current =`     — 탭 통로를 직접 연다
     *   ② `waitAtBoundary(`      — 통로를 여는 헬퍼에 위임한다(아래에서 끝까지 따라간다)
     *   ③ `startBubble(`         — **기다리지 않고 그 자리에서 다음 줄을 연다**
     *
     * 🔴 ③은 2026-10-05 에 더했다. 「탭으로 끝난 줄이면 그 탭이 곧 다음」 분기가 생기면서
     *    «기다리는 것»이 아니라 «바로 가는» 갈래가 처음 생겼다. 그건 출구가 없는 것이 아니라
     *    **이미 나간 것**이고, `startBubble` 이 다음 줄의 통로를 다시 연다.
     *    ⚠️ 이 완화가 위험해지는 경우는 `startBubble` 이 체인을 안 잇는 날인데, 그때는
     *       아래 「마지막 줄에서 onAllDone」 가드가 먼저 터진다.
     */
    assert.match(
      body,
      /tapRef\.current\s*=|waitAtBoundary\(|startBubble\(/,
      `waitsForTap 분기 ${i + 1}에 출구가 없다 — 아이가 갇힌다`,
    );
  });
  /* 위임받은 헬퍼가 실제로 통로를 여는지까지 따라간다 — 여기서 멈추면 가드가 껍데기다. */
  const helper = codeOnly.slice(codeOnly.indexOf("const waitAtBoundary"));
  assert.match(
    helper.slice(0, helper.indexOf("};") + 2),
    /tapRef\.current\s*=/,
    "waitAtBoundary 가 탭 통로를 안 연다 — 경계에서 멈춘 뒤 출구가 0개가 된다",
  );
});

test("🔴 기다리는 동안 **안전망 타이머를 걷는다** — 30초 뒤 조용히 넘어가면 안 된다", () => {
  assert.match(
    codeOnly,
    /clearStallGuard\(\);[\s\S]{0,120}tapRef\.current\s*=/,
    "경계에서 멈출 때 stall 안전망(30s)을 안 걷으면 아이가 30초 안 누를 때 구간이 통째로 건너뛰어진다",
  );
  assert.match(codeOnly, /armStallGuard\(\)/, "재개할 때 안전망을 다시 걸어야 브라우저 stall 에 대비된다");
});

test("🔴 폴백 경로(TURN_MODE OFF)도 같은 계약을 받는다", () => {
  const legacy = codeOnly.slice(codeOnly.indexOf("function startBubble"));
  assert.match(
    legacy,
    /waitsForTap\(/,
    "원테이크만 고치면 TTS 플래그에 따라 「톡!」이 되기도 안 되기도 한다",
  );
});

test("🔴 무대 판정은 **한 곳**에서만 읽는다 — 두 식이 갈리면 경로마다 다르게 동작한다", () => {
  const reads = codeOnly.match(/isLivingStageEnabled\(\)/g) ?? [];
  assert.equal(reads.length, 1, `isLivingStageEnabled() 호출이 ${reads.length}곳 — 상수 하나(STAGE_TAP_MODE)로 모아야 한다`);
  assert.match(codeOnly, /const STAGE_TAP_MODE = isLivingStageEnabled\(\)/);
});

/* ───────────────────────────────────────────────────────────────────────────
   🔴 **한 번 탭 = 한 줄** — 편집장 2026-10-05 「톡 눌리면 다시 두번째 버블이 나온다」

   `waitsForTap` 자체는 맞았다. 틀린 것은 **시퀀서가 한 탭을 두 번 쓰는** 구조였다:
   ①읽는 중의 탭이 「이 줄 다 읽었다」로 소비되고 ②그 뒤에 「다음 줄을 열 탭」을 또 기다렸다.
   실측(브라우저, 글 전용 경로): 첫 줄 2.0s 자동 → 톡 1회 **아무 일 없음** → 톡 2회에 둘째 줄.

   여기서 지키는 것은 **셈**이다 — 한 턴을 끝내는 데 필요한 탭 수가 줄 수와 어긋나면 안 된다.
   (화면 쪽 계약은 `useBubbleSequencer` 의 `tappedThis` 분기가 들고 있다.)
   ─────────────────────────────────────────────────────────────────────────── */

test("🔴 줄 하나에 탭 하나 — 3줄이면 2번, 4줄이면 3번", () => {
  assert.equal(tapsNeededForTurn({ stageOn: true, total: 3 }), 2);
  assert.equal(tapsNeededForTurn({ stageOn: true, total: 4 }), 3);
});

test("🔴 **첫 줄은 공짜다** — 아무 말도 없는 화면에 「톡!」만 떠 있으면 4세는 배울 단서가 없다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 0, total: 4 }), false);
});

test("🔴 [뒤집힘] 둘째 줄부터도 기다리지 않는다 — 「톡!」을 화면에서 지웠다", () => {
  /* 이 테스트의 옛 이름은 「안 그러면 「톡!」이 장식이다」였다. 그 걱정은 유효했지만
     답이 바뀌었다 — **버튼을 남기고 관문을 만드는 대신, 버튼을 지웠다.**
     없는 버튼은 장식이 될 수 없다(편집장 지시 2026-10-06). */
  for (const i of [1, 2]) {
    assert.equal(waitsForTap({ stageOn: true, nextIndex: i, total: 4 }), false, `줄 ${i}`);
  }
});

test("마지막 줄 뒤는 안 기다린다 — 다음은 줄이 아니라 카드다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 4, total: 4 }), false);
});

test("🔴 한 줄짜리 턴은 탭이 **0번**이다 — 첫 줄이자 마지막 줄이다", () => {
  assert.equal(waitsForTap({ stageOn: true, nextIndex: 0, total: 1 }), false);
  assert.equal(tapsNeededForTurn({ stageOn: true, total: 1 }), 0);
});

test("🔴 무대가 꺼져 있으면 탭은 **0번** — flag OFF 경로는 종전 자동 진행 그대로(절대룰 #6)", () => {
  for (const i of [0, 1, 2, 3]) {
    assert.equal(waitsForTap({ stageOn: false, nextIndex: i, total: 4 }), false, `줄 ${i}`);
  }
  assert.equal(tapsNeededForTurn({ stageOn: false, total: 4 }), 0);
});

test("🔴 **탭으로 끝난 줄은 기다리지 않고 바로 다음을 연다** — 한 탭이 두 번 쓰이면 안 된다", () => {
  /**
   * 편집장 2026-10-05 「톡 눌리면 다시 두번째 버블이 나온다」의 가드.
   * 실측(브라우저): 고치기 전엔 톡 1회에 아무 일이 없고 **2회**에 둘째 줄이 열렸다.
   *
   * ⚠️ 이것은 **소스 패턴 가드**다 — 훅을 실제로 돌려 센 것이 아니다. 행동 증거는
   *    브라우저 실측(커밋 메시지의 타임라인)이고, 이 가드는 그 수정이 **조용히 사라지는 것**만 막는다.
   *    (훅 전체를 돌리려면 오디오·게이트·타이머를 다 세워야 해서 이 축에서는 과한 비용이다.)
   */
  const gateBlock = codeOnly.slice(codeOnly.indexOf("const gate = createBubbleGate("));
  assert.ok(gateBlock.length > 0, "gate 콜백을 찾지 못했다");
  const waitBranch = gateBlock.slice(gateBlock.indexOf("waitsForTap("));
  assert.match(
    waitBranch.slice(0, waitBranch.indexOf("return;") + 7),
    /if \(tappedThis\)[\s\S]{0,120}?startBubble\(idx \+ 1\)/,
    "탭으로 끝난 줄이 또 탭을 기다린다 — 아이가 두 번 눌러야 한 줄이 열린다",
  );
});

test("🔴 경계에서 멈출 때 **그 줄의 시작으로 되감는다** — 안 그러면 둘째 줄이 중간에서 끊긴다", () => {
  /**
   * 편집장 2026-10-05 「두 번째 버블에서 끊긴다」.
   * `ontimeupdate` 는 ~250ms 마다 오므로 경계를 **넘고 나서** 안다 — 되감지 않으면
   * 다음 줄의 앞머리가 글 없이 울린 뒤 끊기고, 탭하면 그 중간부터 이어진다.
   *
   * ⚠️ 이 경로는 헤드리스에 오디오 엘리먼트가 안 떠서 **실측으로 재현하지 못했다.**
   *    코드와 증상이 맞아떨어져 고쳤고 실기기 확인이 남아 있다 — 그 사실을 여기 적어 둔다.
   */
  const helper = codeOnly.slice(codeOnly.indexOf("const waitAtBoundary"));
  const body = helper.slice(0, helper.indexOf("};") + 2);
  assert.match(body, /el\.pause\(\)/, "경계에서 멈추지 않는다");
  assert.match(
    body,
    /currentTime\s*=\s*atBoundary/,
    "경계로 되감지 않는다 — 둘째 줄이 중간부터 재생된다",
  );
});
