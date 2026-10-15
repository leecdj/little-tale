/**
 * tabPaidSingleDoor.test.ts — **자[尺]**. 세션 결제 플래그의 문이 하나인지 센다.
 *
 * BACKLOG의 확인법(`생 setItem('hasPaid') 0건`)을 테스트로 옮긴 것이다. 문서의 확인법은
 * 사람이 손으로 돌려야 보이지만, 이건 매 커밋 돈다 — `branch_guard`·`review_gate`가 택한
 * 길과 같다: **규칙을 적지 말고 산출물을 세고, 어긋나면 막는다.**
 *
 * 🔴 **이 테스트를 약화시키는 것은 계약을 바꾸는 것이다.** 새 결제 경로를 만들다 여기서
 *    막혔다면 예외를 추가하지 말고 `markTabPaid()`를 쓴다. 그게 이 파일의 존재 이유다
 *    (같은 부류 사고 3회 — DEV-LESSONS C27).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { TAB_PAID_KEY } from "./tabPaid.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..");

/** 문 자체와 그 문을 시험하는 자리는 당연히 키를 만진다. */
const ALLOWED = new Set(["lib/tabPaid.ts", "lib/tabPaid.test.ts", "lib/tabPaidSingleDoor.test.ts"]);

/**
 * 상수 별칭 검사의 **명시적 예외** 하나.
 *
 * `newStorySession.clearPerStorySession`은 `storage.getItem(TAB_PAID_KEY)`를 생으로 읽는다 —
 * 못 쓰는 게 아니라 **의미가 달라서 안 쓴다**. 그 자리의 try/catch는 두 읽기를 함께 감싸고
 * 실패를 `abandonedPreview = false`로 접는데, `tabPaid()`는 읽기 실패를 `false`로 돌려주므로
 * `!false = true`가 되어 **계측이 뒤집힌다**. 키는 상수로 공유하고 읽기만 남긴다.
 */
const EXEMPT_ALIAS = new Set(["lib/newStorySession.ts"]);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    // 자동 백업은 소스가 아니다 — 확장자가 같아 모든 도구가 코드로 오해한다(DEV-LESSONS L5).
    if (e.name === "_versions" || e.name === "node_modules") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) sourceFiles(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

/**
 * 주석을 걷어낸 코드만 본다 — `review_gate.ts`·`surveyWiring.test.ts`가 같은 함정을 먼저 풀었다:
 * **주석은 금지된 모양을 「설명하려고」 일부러 쓴다.** 주석까지 검사하면 의도를 적을수록
 * 게이트가 깨지는 역설이 된다(이 자[尺]를 처음 돌렸을 때 실제로 주석 3건이 걸렸다).
 */
function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

/**
 * 두 가지를 센다 — **리터럴**과 **상수 별칭**.
 *
 * 🔴 초판은 `.getItem("hasPaid")` 꼴의 리터럴만 봤다. 그래서 `chatLoginReturn.ts`에 살아 있던
 *    `PAID_SESSION_KEY = "hasPaid"` + `getItem(PAID_SESSION_KEY)`를 **통과시켰다**(2026-10-14
 *    reviewer [심각]). 자[尺]가 0건이라 말하는데 문은 둘이었다 — 재는 자가 틀리면 숫자가
 *    거짓말을 한다. 3회 사고의 모양이 정확히 「키가 둘로 갈림」이었으므로 둘 다 센다.
 */
function literalHits(src: string): string[] {
  return src.match(new RegExp("['\"`]" + TAB_PAID_KEY + "['\"`]", "g")) ?? [];
}

/** `…Item(SOME_PAID_KEY)` — 이름에 PAID가 든 상수로 저장소를 직접 여는 자리. */
function aliasHits(src: string): string[] {
  return src.match(/\.\s*(?:set|get|remove)Item\s*\(\s*[A-Za-z_$][\w$]*PAID[\w$]*/gi) ?? [];
}

test("🔴 [자] 세션 결제 플래그를 생으로 만지는 자리가 tabPaid.ts 밖에 없다", () => {
  const offenders: string[] = [];
  for (const file of sourceFiles(SRC)) {
    const rel = relative(SRC, file).split("\\").join("/");
    if (ALLOWED.has(rel)) continue;
    const code = codeOnly(readFileSync(file, "utf8"));
    const hits = [...literalHits(code), ...(EXEMPT_ALIAS.has(rel) ? [] : aliasHits(code))];
    if (hits.length) offenders.push(`${rel} (${hits.length}건: ${hits.slice(0, 2).join(", ")})`);
  }
  assert.deepEqual(
    offenders,
    [],
    `생 세션 접근이 남았다 — markTabPaid()/tabPaid()/clearTabPaid()로 옮긴다:\n  ${offenders.join("\n  ")}`,
  );
});

test("[자] 문 셋이 전부 export돼 있다 — 하나라도 없으면 호출부가 생으로 돌아간다", async () => {
  const mod = await import("./tabPaid.ts");
  for (const name of ["markTabPaid", "tabPaid", "clearTabPaid", "TAB_PAID_KEY"]) {
    assert.ok(name in mod, `${name}이 없다`);
  }
});
