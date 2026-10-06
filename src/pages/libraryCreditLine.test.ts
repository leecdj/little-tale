/**
 * 책장 머리 줄 **배선** — 「남은 이야기 N권」 (묶음 · 편집장 확정 C1 · 배치 B2).
 *
 * 🔴 순수 함수(`creditBalanceLine`)는 `creditBalance.test.ts` 가 잰다. 여기가 보는 것은
 *    **그 함수가 실제로 책장에 꽂혀 있는가** — producer 만 있고 consumer 0 건이면 orphan 이고,
 *    타입도 테스트도 그걸 안 잡는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("./MyLibrary.tsx", import.meta.url), "utf8");
const CODE = SRC;

test("책장이 잔량을 읽고 그 줄을 그린다", () => {
  assert.match(CODE, /useCreditBalance\(\)/, "책장이 잔량을 안 읽는다 — 줄이 영영 안 뜬다");
  assert.match(CODE, /creditBalanceLine\(/, "문구 함수가 꽂히지 않았다 — producer 만 있고 consumer 0건");
});

test("🔴 숫자를 책장이 직접 조립하지 않는다 — 문구는 한 곳에서만 만든다", () => {
  /* ⚠️ **주석을 걷어내서 재지 않는다.** 처음엔 그렇게 했는데, 여러 줄 JSX 주석의 가운데 줄은
     어떤 표시로도 시작하지 않아 줄 단위로 못 걸렀고 — 주석에 적은 예시 문구가 금칙에 걸려
     거짓 실패가 났다. 블록째 지우는 정규식으로 바꿨더니 이번엔 **코드까지** 먹었다.
     그래서 «주석을 지우는» 대신 **조립하는 모양만** 정확히 잰다. 주석에 문구를 적는 것은
     막을 이유가 없고, 막아야 하는 것은 «책장이 숫자를 끼워 문장을 만드는 것»이다. */
  assert.ok(
    !/`[^`]*남은\s*이야기[^`]*\$\{/.test(CODE),
    "책장이 템플릿 리터럴로 「남은 이야기 …」를 조립한다 — 문구가 두 곳이 되면 한쪽만 고쳐진다",
  );
  assert.ok(
    !/>\s*남은\s*이야기/.test(CODE),
    "책장이 JSX 글자로 「남은 이야기」를 직접 쓴다 — 문구 단일 소스가 깨진다",
  );
});

test("🔴 아이 쪽 어휘가 책장에 없다 — 「코인·포인트·충전」", () => {
  for (const banned of ["코인", "포인트", "충전", "크레딧"]) {
    assert.ok(!CODE.includes(banned), `책장에 「${banned}」이 있다 — 재화 어휘는 쓰지 않는다`);
  }
});

/**
 * 🔴 이 줄은 **부모 면에만** 선다. 아이가 보는 챗(`StoryStudio`)·게임 화면이 잔량을 그리면
 *    재화를 세어 모으는 루프가 생긴다(ADR-0064 결정 2 · MON-P0-001 과 같은 선).
 *    `StoryStudio` 가 `useCreditBalance` 를 쓰는 것 자체는 맞다 — 벽 판정에 필요하다.
 *    금지는 **그 값을 화면에 그리는 것**이다.
 */
test("🔴 아이 화면은 잔량을 **그리지** 않는다 — 판정에만 쓴다", () => {
  const studio = readFileSync(new URL("./StoryStudio.tsx", import.meta.url), "utf8")
    .split("\n")
    .filter((l) => !l.trim().startsWith("*"))   // 산문 주석에 이름이 적힌 것은 «그린다»가 아니다
    .join("\n");
  assert.ok(
    !studio.includes("creditBalanceLine"),
    "챗이 잔량 문구를 그린다 — 아이에게 재화를 세어 보여주면 수집 루프가 생긴다",
  );
  assert.ok(
    studio.includes("shouldSpendCredit("),
    "챗이 잔량을 판정에 쓰지 않는다 — 그럼 읽을 이유가 없다(orphan)",
  );
});
