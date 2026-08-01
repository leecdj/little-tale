/**
 * [유령 토큰 방지] 게임 컴포넌트가 쓰는 CSS 변수는 전부 index.css에 정의돼 있어야 한다.
 *
 * ## 왜 이 테스트가 생겼나 (사고 2건)
 * 1. `--ink-soft` — 어디에도 정의된 적 없어 `hsl(var(--ink-soft))`가 무효가 되고
 *    보조 문구가 부모 색을 상속했다(GameStage 주석에 남아 있다).
 * 2. `--sun` — 같은 사고가 **두 곳에서** 살아 있었다(2026-08-02 실측):
 *    - `GameStage`의 파문 불티 → `backgroundImage: none`, 통째로 투명 렌더
 *    - `DodgeGame`의 탭 힌트 글로우 → 무언어 온보딩이 소리 없이 죽어 있었다
 *
 * 핵심은 **부분 무효가 아니라 선언 전체 무효**라는 점이다. `hsl( / 0.5)` 하나가
 * gradient 전체를 날리므로 "조금 흐릿하다"가 아니라 "아무것도 안 보인다"가 된다.
 * 눈으로는 "원래 은은한 연출인가 보다"로 오독되기 쉬워, 기계가 잡아야 한다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const CSS = readFileSync(new URL("../../index.css", import.meta.url), "utf8");
const GAMES_DIR = new URL("./", import.meta.url);

/** index.css에 `--x:` 형태로 선언된 토큰 전부 */
function definedTokens(): Set<string> {
  const out = new Set<string>();
  for (const m of CSS.matchAll(/^\s*(--[a-z0-9-]+)\s*:/gim)) out.add(m[1]);
  return out;
}

/**
 * 위험한 소비만 골라낸다 — `var(--x)` 중 **폴백이 없는 것**.
 *
 * 제외 대상 둘(둘 다 유령 위험이 없다):
 * - `var(--x, 20vw)` — 폴백이 있으면 미정의여도 선언이 무효가 되지 않는다.
 * - 그 파일이 인라인 스타일로 직접 세팅하는 지역 변수(`["--blow-dx"]: …`) — 테마 토큰이 아니다.
 */
function riskyTokens(src: string): string[] {
  const local = new Set([...src.matchAll(/["'](--[a-z0-9-]+)["']\s*(?:as string)?\s*\]?\s*:/g)].map((m) => m[1]));
  const out: string[] = [];
  for (const m of src.matchAll(/var\((--[a-z0-9-]+)\s*([,)])/g)) {
    if (m[2] === ",") continue; // 폴백 있음
    if (local.has(m[1])) continue; // 같은 파일이 세팅하는 지역 변수
    out.push(m[1]);
  }
  return out;
}

test("index.css에서 토큰 정의를 실제로 읽어온다 — 정규식이 빗나가면 이 테스트가 통째로 무력해진다", () => {
  const d = definedTokens();
  assert.ok(d.size > 20, `토큰을 ${d.size}개만 찾았다 — 파싱이 깨졌다`);
  for (const must of ["--paper", "--ink", "--primary", "--peach", "--gold"]) {
    assert.ok(d.has(must), `${must}를 못 찾았다 — 파싱이 깨졌다`);
  }
});

test("게임 컴포넌트의 모든 var(--x)가 index.css에 정의돼 있다", () => {
  const defined = definedTokens();
  const files = readdirSync(GAMES_DIR).filter((f) => f.endsWith(".tsx"));
  assert.ok(files.length >= 8, `게임 컴포넌트를 ${files.length}개만 찾았다 — 경로가 틀렸다`);
  const ghosts: string[] = [];
  for (const f of files) {
    const src = readFileSync(new URL(f, GAMES_DIR), "utf8");
    for (const t of riskyTokens(src)) {
      if (!defined.has(t)) ghosts.push(`${f}: ${t}`);
    }
  }
  assert.deepEqual(
    ghosts,
    [],
    `유령 토큰 — 선언 전체가 무효가 되어 해당 연출이 통째로 안 보인다:\n  ${ghosts.join("\n  ")}`,
  );
});
