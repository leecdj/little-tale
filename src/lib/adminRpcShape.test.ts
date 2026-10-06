import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

/**
 * adminRpcShape.test.ts — **SQL이 주는 모양과 화면이 받는 모양을 맞춰 본다.**
 *
 * ## 왜 (2026-10-07)
 * `/admin` 「게임 진입」 칸에 `undefined`·`NaN%`가 떴다. 원인은 `admin_game_funnel`만
 * `RETURNS TABLE`인데 프런트가 **객체**로 받은 것 — PostgREST는 table 함수를 **행 배열**로 준다.
 *
 * 🔴 이게 왜 조용한가: typecheck는 못 잡는다(`call<T>`가 `data as T` 캐스트다). 테스트도 못 잡는다
 *    (스텁이 TS 타입대로 응답을 만들면 그 스텁은 **영원히** 맞다). 깨진 모양은 **운영 DB에서만**
 *    드러나고, 더 나쁜 건 `NaN` 비교가 전부 false라 **「bad」 판정이 붙었다**는 것이다 —
 *    빈칸이 아니라 **없는 결론**이 떴다.
 *
 * 그래서 스텁이 아니라 **마이그레이션 SQL 원문**과 대조한다. 규칙 하나, 예외 없음:
 *   `RETURNS TABLE`/`SETOF` ⟺ 프런트 타입이 `X[]`
 *   `RETURNS JSONB`         ⟺ 프런트 타입이 객체
 */
const SRC = readFileSync("src/lib/adminDashboard.ts", "utf8");
const MIG_DIR = "supabase/migrations";

/**
 * 같은 함수를 여러 마이그레이션이 재정의한다 — **파일명 순 마지막**이 현재 정의다.
 *
 * 🔴 `public.` 접두사는 **선택**으로 읽는다. 필수로 두면 접두사 없는 재정의를 조용히 건너뛰고
 *    옛 정의로 통과한다(검수 변이 M4). 🔴 `RETURNS`를 못 찾으면 `continue`가 아니라 **실패**다 —
 *    넘어가면 역시 옛 정의가 답으로 남는다(변이 M7).
 */
function latestReturnShape(fn: string): { shape: "rows" | "object"; file: string } | null {
  const files = readdirSync(MIG_DIR).filter((f) => f.endsWith(".sql")).sort();
  let found: { shape: "rows" | "object"; file: string } | null = null;
  for (const f of files) {
    const sql = readFileSync(`${MIG_DIR}/${f}`, "utf8");
    const re = new RegExp(`CREATE\\s+(?:OR REPLACE\\s+)?FUNCTION\\s+(?:public\\.)?${fn}\\s*\\(`, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(sql)) !== null) {
      const after = sql.slice(m.index, m.index + 4000);
      const ret = /\bRETURNS\s+(TABLE|SETOF|JSONB|JSON|VOID|TRIGGER)\b/i.exec(after);
      assert.ok(ret, `${f}의 ${fn} 정의에서 RETURNS를 못 읽었다 — 가드가 옛 정의로 답하면 안 된다`);
      const kind = ret[1].toUpperCase();
      found = { shape: kind === "TABLE" || kind === "SETOF" ? "rows" : "object", file: f };
    }
  }
  return found;
}

test("🔴 SQL이 주는 모양 = 화면이 받는 모양 — 어긋나면 undefined·NaN이 아니라 «없는 결론»이 뜬다", () => {
  const calls = [...SRC.matchAll(/call<([^>]+)>\(\s*'([a-z_]+)'/g)].map((m) => ({
    type: m[1].trim(), fn: m[2],
  }));
  // 🔴 호출을 **하나도 빠뜨리지 않았는지** 센다. `call<Record<string, number>>(…)`처럼 제네릭 안에
  //    `>`가 들어가면 위 정규식이 그 호출을 조용히 건너뛴다(검수 변이 M6) — 그러면 모양이
  //    어긋난 RPC가 검사 밖에 있게 된다. 총 개수가 어긋나면 정규식부터 고쳐라.
  const defs = (SRC.match(/function call</g) ?? []).length;   // `call<T>` 정의 자체는 호출이 아니다
  assert.equal(defs, 1, "call<T> 정의가 1개가 아니다 — 세는 방식을 다시 봐라");
  const total = (SRC.match(/\bcall</g) ?? []).length - defs;
  assert.equal(calls.length, total, `call< ${total}개 중 ${calls.length}개만 읽었다 — 제네릭 안의 \`>\`에 걸렸다`);
  assert.ok(calls.length >= 15, `RPC 호출을 ${calls.length}개만 찾았다 — 이 가드가 빈 검사가 됐다`);

  const bad: string[] = [];
  for (const { type, fn } of calls) {
    const sql = latestReturnShape(fn);
    assert.ok(sql, `${fn}의 SQL 정의를 못 찾았다 — 마이그레이션이 지워졌거나 이름이 바뀌었다`);
    const ts = type.endsWith("[]") ? "rows" : "object";
    if (ts !== sql.shape) {
      bad.push(
        `${fn}: SQL은 ${sql.shape === "rows" ? "RETURNS TABLE(행 배열)" : "RETURNS JSONB(객체)"}인데 ` +
        `프런트는 \`call<${type}>\`로 ${ts === "rows" ? "배열" : "객체"}을 기대한다 (${sql.file})`,
      );
    }
  }
  assert.deepEqual(bad, [], `모양이 어긋난 RPC:\n  - ${bad.join("\n  - ")}`);
});

test("단일 행 table 함수는 첫 행을 꺼내 쓴다 — 배열을 객체처럼 읽지 않는다", () => {
  // `admin_game_funnel`은 집계라 한 줄이지만 모양은 배열이다. 래퍼가 그 간극을 메운다.
  assert.match(
    SRC,
    /fetchGameFunnel[\s\S]{0,320}call<GameFunnel\[\]>\([\s\S]{0,120}\)\s*\)\?\.\[0\] \?\? null/,
    "fetchGameFunnel이 첫 행을 꺼내지 않는다 — 배열이 그대로 화면에 간다",
  );
});
