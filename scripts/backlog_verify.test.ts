import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  isSafeCommand, parseExpectation, outputToNumber, satisfies, extractProbes, runProbes, formatReport,
} from "./backlog_verify.ts";

// ── 안전 화이트리스트 ─────────────────────────────────────────────────────
// BACKLOG는 사람이 자유롭게 쓰는 문서고 그 문자열이 셸로 간다. 여기가 뚫리면 문서 한 줄이
// 곧 임의 실행이므로, 이 블록이 이 스크립트에서 가장 중요한 테스트다.

test("읽기 전용 명령은 통과한다", () => {
  for (const cmd of [
    'grep -c "20페이지" supabase/functions/_shared/constants.ts',
    "rg branchHintType src/",
    'grep -cE "audio|play|낭독" src/components/PaywallGate.tsx',
    "git branch -r --no-merged origin/main | wc -l",
    'rg -l "결제" docs/ | grep -c archive',
  ]) assert.equal(isSafeCommand(cmd), true, `막히면 안 되는 명령: ${cmd}`);
});

test("부작용 있는 명령은 전부 막는다", () => {
  for (const cmd of [
    "rm -rf src/",
    "git push origin main",
    "git reset --hard",
    "npm run build",
    "supabase functions deploy x",
    "curl https://example.com",
  ]) assert.equal(isSafeCommand(cmd), false, `막아야 하는 명령: ${cmd}`);
});

test("셸 메타문자로 명령을 잇는 우회를 막는다", () => {
  for (const cmd of [
    "grep -c x file.ts; rm -rf /",
    "grep -c x file.ts && git push",
    "grep -c x file.ts > /tmp/out",
    "grep -c $(whoami) file.ts",
    "grep -c `id` file.ts",
  ]) assert.equal(isSafeCommand(cmd), false, `우회가 뚫렸다: ${cmd}`);
});

test("파이프는 구간마다 검사한다 — 앞이 안전해도 뒤가 위험하면 막는다", () => {
  assert.equal(isSafeCommand("grep -rn x src/ | wc -l"), true);
  assert.equal(isSafeCommand("grep -rn x src/ | xargs rm"), false);
});

test("git은 서브커맨드까지 본다 — 읽기 전용만", () => {
  assert.equal(isSafeCommand("git log --oneline -1"), true);
  assert.equal(isSafeCommand("git checkout main"), false);
  assert.equal(isSafeCommand("git commit -m x"), false);
});

// ── 기대값 파싱 ───────────────────────────────────────────────────────────

test("기대값 표기 6종을 읽는다 — 실제 BACKLOG에 쓰인 형태", () => {
  assert.deepEqual(parseExpectation(" → 0건. 다음 문장 42자"), { op: "==", n: 0 });
  assert.deepEqual(parseExpectation(" 가 0."), { op: "==", n: 0 });
  assert.deepEqual(parseExpectation(" ≥1 + 다른 조건"), { op: ">=", n: 1 });
  assert.deepEqual(parseExpectation(" ≤10."), { op: "<=", n: 10 });
  assert.deepEqual(parseExpectation(" 0건"), { op: "==", n: 0 });
  assert.deepEqual(parseExpectation(" >0 + apply 후"), { op: ">", n: 0 });
});

test("기대값 탐색 창을 30자로 자른다 — 다음 문장의 숫자를 주워 오면 오판한다", () => {
  assert.equal(parseExpectation(" 라는 뜻이다. ".padEnd(40, "가") + "999"), null);
});

test("숫자가 없으면 판정 불가 — 실패로 몰지 않는다", () => {
  assert.equal(parseExpectation(" 실측 리포트 존재"), null);
});

// ── 출력 해석 ─────────────────────────────────────────────────────────────

test("grep -c·wc -l의 숫자 한 줄은 그 값이 답이다", () => {
  assert.equal(outputToNumber("3\n"), 3);
  assert.equal(outputToNumber("0\n"), 0);
});

test("매치 목록이 나오면 줄 수가 답이다", () => {
  assert.equal(outputToNumber("src/a.ts:1: x\nsrc/b.ts:9: x\n"), 2);
  assert.equal(outputToNumber(""), 0);
});

test("비교 연산 5종", () => {
  assert.equal(satisfies(0, { op: "==", n: 0 }), true);
  assert.equal(satisfies(1, { op: "==", n: 0 }), false);
  assert.equal(satisfies(2, { op: ">=", n: 1 }), true);
  assert.equal(satisfies(11, { op: "<=", n: 10 }), false);
  assert.equal(satisfies(1, { op: ">", n: 0 }), true);
});

// ── 추출 ──────────────────────────────────────────────────────────────────

test("항목 줄에서 제목·명령·기대값을 뽑는다", () => {
  const md = '- [ ] **[정리] 죽은 상수를 지운다** — 본문. `[확인법]` `grep -c "20페이지" a.ts` → 0건. (S)';
  const [p] = extractProbes(md);
  assert.equal(p.title, "[정리] 죽은 상수를 지운다");
  assert.equal(p.cmd, 'grep -c "20페이지" a.ts');
  assert.deepEqual(p.expect, { op: "==", n: 0 });
});

test("확인법 **앞**의 백틱은 명령이 아니다 — 본문 인용을 실행하지 않는다", () => {
  const md = "- [ ] **[x] 항목** — `rm -rf /` 를 설명하는 본문. `[확인법]` `grep -c x a.ts` → 0건.";
  const probes = extractProbes(md);
  assert.equal(probes.length, 1);
  assert.equal(probes[0].cmd, "grep -c x a.ts");
});

test("완료 항목·하위 체크박스·산문 확인법은 대상이 아니다", () => {
  assert.equal(extractProbes("- [x] **끝난 것** `[확인법]` `grep -c x a.ts` → 0건.").length, 0);
  assert.equal(extractProbes("- [ ] **눈으로 보는 것** `[확인법]` 테마별 리포트 6건.").length, 0);
});

test("한 항목에 명령이 둘이면 둘 다 뽑는다", () => {
  const md = "- [ ] **[x] 항목** `[확인법]` `grep -c a x.ts` ≥1 + `grep -c b y.ts` → 0건.";
  assert.equal(extractProbes(md).length, 2);
});

// ── 판정 방향 (이 스크립트의 존재 이유) ───────────────────────────────────

test("확인법이 통과하면 좀비 후보다 — 방향이 거꾸로다", () => {
  const probes = extractProbes("- [ ] **[정리] 지운다** `[확인법]` `grep -c x a.ts` → 0건.");
  const [v] = runProbes(probes, () => "0\n");
  assert.equal(v.passing, true, "0건이면 그 일은 이미 끝났다 = 좀비");
  assert.match(formatReport([v], 1), /좀비 후보/);
});

test("확인법이 실패하면 정상이다 — 아직 할 일이 남았다는 뜻", () => {
  const probes = extractProbes("- [ ] **[정리] 지운다** `[확인법]` `grep -c x a.ts` → 0건.");
  const [v] = runProbes(probes, () => "1\n");
  assert.equal(v.passing, false);
  assert.match(formatReport([v], 1), /좀비 후보 0건/);
});

test("명령이 터져도 전체가 죽지 않는다 — 보고용이지 게이트가 아니다", () => {
  const probes = extractProbes("- [ ] **[x] 항목** `[확인법]` `grep -c x a.ts` → 0건.");
  const [v] = runProbes(probes, () => { throw new Error("no such file"); });
  assert.equal(v.passing, false);
  assert.equal(v.error, "no such file");
  assert.match(formatReport([v], 1), /실행 실패 1/);
});

// ── 실제 BACKLOG 대조 ─────────────────────────────────────────────────────

/**
 * 이 테스트가 지키는 것은 **"살아 있는 파일이 아직 파싱되는가"** 하나다.
 *
 * 옛 판정은 `probes.length >= 5`였는데 그건 **백로그 크기에 묶인 프록시**였다 —
 * 2026-08-14에 편집장이 명령형 확인법을 가진 항목 2개를 DROP하자 6→4가 되어
 * **정상 축소인데 빨갛게 깨졌다.** 그때 임계값을 낮추면 가드가 조용히 약해지고,
 * 그 조정이 반복되면 결국 아무것도 못 잡는 숫자가 된다.
 *
 * ⚠️ **크기와 형식을 한 숫자로 재려던 것이 잘못이었다.** 형식의 정밀 검사는
 *    위쪽 픽스처 테스트들이 이미 한다(기대값 6종 · 탐색창 · 따옴표/파이프/이스케이프 ·
 *    제목·명령·기대값 추출). 이 테스트의 고유한 몫은 **실제 파일**에 대한 연기 감지뿐이다:
 *    표기가 통째로 바뀌면(예: `[확인법]` → `[검증]`) 추출이 0이 되어 여기서 걸린다.
 *
 * 🚫 개수 하한을 다시 도입하지 말 것 — 백로그가 줄 때마다 같은 오탐이 돌아온다.
 *
 * 참고: 명령이 있어도 **파싱 가능한 기대값**이 없으면 추출되지 않는다(설계다).
 *       그래서 "명령을 가진 항목 수"와 추출 수는 원래 일치하지 않는다.
 */
test("실제 BACKLOG가 아직 파싱된다 — 확인법 표기가 통째로 바뀌면 깨진다", () => {
  const md = readFileSync("docs/BACKLOG.md", "utf8");
  const probes = extractProbes(md);

  assert.ok(probes.length >= 1,
    "추출 0건 — `[확인법]` + 백틱 명령 + 기대값 표기가 통째로 바뀌었는지 확인할 것");

  for (const p of probes) assert.equal(isSafeCommand(p.cmd), true, `안전하지 않은 명령이 추출됐다: ${p.cmd}`);
});

test("따옴표 안의 |는 파이프가 아니다 — 실제 BACKLOG의 `grep -cE \"a|b\"`가 버려지던 버그", () => {
  assert.equal(isSafeCommand('grep -cE "audio|play|낭독" src/components/PaywallGate.tsx'), true);
});

test("셸 백슬래시 이스케이프를 읽는다 — 절대룰 #2의 실제 명령", () => {
  // `grep -rEn "['\"]gpt-" supabase/functions/` — 겹따옴표 안의 \" 를 종료로 오독하면
  // 뒤가 통째로 어긋나 "안 닫힌 따옴표"가 된다.
  assert.equal(isSafeCommand(String.raw`grep -rEn "['\"]gpt-" supabase/functions/`), true);
});

test("겹따옴표 안에서도 치환은 살아 있다 — 홑따옴표와 달리 막아야 한다", () => {
  assert.equal(isSafeCommand('grep -c "$(whoami)" a.ts'), false);
  assert.equal(isSafeCommand('grep -c "`id`" a.ts'), false);
  assert.equal(isSafeCommand("grep -c '$(whoami)' a.ts"), true, "홑따옴표 안은 문자 그대로라 무해하다");
});

test("안 닫힌 따옴표는 거절한다 — 셸이 어떻게 읽을지 모르는 상태다", () => {
  assert.equal(isSafeCommand('grep -c "unterminated a.ts'), false);
});

test("grep -rc의 `경로:개수` 여러 줄은 합계다 — 줄 수를 세면 파일 수가 나온다", () => {
  // 실제 오탐: `grep -rc "저장하려면 로그인" src/`가 0건인데 547(=파일 수)로 읽혔다.
  assert.equal(outputToNumber("src/a.ts:0\nsrc/b.ts:0\nsrc/c.ts:0\n"), 0);
  assert.equal(outputToNumber("src/a.ts:2\nsrc/b.ts:0\nsrc/c.ts:1\n"), 3);
});

test("grep -rn 매치 목록은 여전히 줄 수다 — 위 규칙이 삼키면 안 된다", () => {
  assert.equal(outputToNumber("src/a.ts:1: 어떤 코드\nsrc/b.ts:9: 다른 코드\n"), 2);
});
