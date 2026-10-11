import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

/**
 * plannerWiring.test.ts — 플래너의 **관문과 자리**를 잠근다.
 *
 * ## 왜 (2026-10-07)
 * 이 표는 계기판에서 **처음으로 쓰기가 열리는 자리**다. 그리고 리포가 이미 그 위험을
 * 글로 남겨 뒀다 — `20260922060000_is_admin_allows_service_role.sql`:
 *   「`assert_admin()`을 부르는 **VOLATILE 함수를 추가하지 마라.** 추가해야 하면 이 통과를
 *    쓰지 말고 두 번째 관문을 따로 세워라 — **서버 키만으로 쓰기가 열린다.**」
 * 경고를 읽고도 어기는 일은 조용하다(그 함수는 잘 돌아간다). 그래서 기계가 본다.
 */
const MIG = readFileSync("supabase/migrations/20261007120000_admin_tasks.sql", "utf8");
const SQL = MIG.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
const DASH = readFileSync("src/pages/AdminDashboard.tsx", "utf8");
/* [2026-10-11] 플래너 본체를 `/admin/planner`(AdminPlanner)로 뺐다 — 결정·할 일 분리 가드는 그 화면을 본다. */
const PANEL = readFileSync("src/pages/AdminPlanner.tsx", "utf8");
const CLIENT = readFileSync("src/lib/plannerClient.ts", "utf8");

test("🔴 쓰기가 열리는 표는 `assert_admin()` 뒤에 두지 않는다 — 서버 키만으로 쓰기가 열린다", () => {
  assert.ok(!/assert_admin\s*\(/.test(SQL),
    "마이그레이션이 assert_admin()을 쓴다 — 20260922060000이 금지한 그 길이다");
  // DEFINER는 읽기 전용 관문 하나뿐이어야 한다.
  const definers = (SQL.match(/SECURITY DEFINER/g) ?? []).length;
  assert.equal(definers, 1, `SECURITY DEFINER가 ${definers}개 — is_admin_human() 하나만 허용한다`);
  assert.match(SQL, /CREATE OR REPLACE FUNCTION public\.is_admin_human\(\)[\s\S]{0,200}STABLE/,
    "is_admin_human()이 STABLE(읽기 전용)이 아니다");
});

test("🔴 두 번째 관문은 service_role을 통과시키지 않는다 — 그게 첫 관문과 다른 이유다", () => {
  const fn = SQL.slice(SQL.indexOf("FUNCTION public.is_admin_human()"), SQL.indexOf("REVOKE ALL ON FUNCTION public.is_admin_human"));
  assert.ok(fn.length > 50, "is_admin_human() 본문을 못 잘랐다 — 이 가드가 빈 검사가 됐다");
  assert.ok(!/service_role/.test(fn),
    "is_admin_human()이 service_role을 통과시킨다 — 서버 키로 할 일을 쓰고 지울 수 있게 된다");
  assert.match(fn, /'email'/, "이메일 클레임을 안 본다");
});

test("🔴 허용 이메일이 첫 관문과 같다 — 갈리면 「계기판은 보이는데 할 일은 안 보이는」 상태가 된다", () => {
  const base = readFileSync("supabase/migrations/20260922060000_is_admin_allows_service_role.sql", "utf8");
  const mails = (s: string) => [...s.matchAll(/'([a-z0-9._%+-]+@[a-z0-9.-]+)'/g)].map((m) => m[1]).sort();
  const a = mails(base), b = mails(SQL);
  assert.ok(a.length >= 1, "첫 관문에서 이메일을 못 찾았다 — 이 가드가 빈 검사가 됐다");
  assert.deepEqual(b, a, `허용 목록이 갈렸다: ${b.join(',')} vs ${a.join(',')}`);
});

test("🔴 RLS가 켜져 있고 네 동작 전부 관문 뒤다 — WITH CHECK를 빠뜨리면 남의 행을 만들어 넣는다", () => {
  assert.match(SQL, /ALTER TABLE public\.admin_tasks ENABLE ROW LEVEL SECURITY/);
  assert.match(SQL, /CREATE POLICY admin_tasks_write[\s\S]{0,200}FOR ALL TO authenticated[\s\S]{0,120}USING \(public\.is_admin_human\(\)\)[\s\S]{0,80}WITH CHECK \(public\.is_admin_human\(\)\)/,
    "쓰기 정책에 USING·WITH CHECK가 둘 다 있지 않다");
  assert.match(SQL, /REVOKE ALL ON public\.admin_tasks FROM PUBLIC, anon/, "anon 회수가 없다");
  assert.ok(!/GRANT[^;]*TO anon/.test(SQL), "anon에게 권한을 준다");
  // 🔴 TRUNCATE는 RLS를 우회한다 — 익명 로그인도 role이 authenticated다(검수 2026-10-07).
  assert.match(SQL, /REVOKE TRUNCATE, REFERENCES, TRIGGER ON public\.admin_tasks FROM authenticated/,
    "TRUNCATE를 안 걷었다 — RLS를 우회하는 권한이 authenticated에 남는다");
  assert.match(SQL, /NOTIFY pgrst, 'reload schema'/,
    "스키마 리로드 알림이 없다 — 붙여넣고도 「표가 없습니다」가 남을 수 있다");
});

test("🔴 프런트가 쓰기 RPC를 만들지 않는다 — 표를 직접 부르고 RLS가 막는다", () => {
  assert.ok(!/\.rpc\(/.test(CLIENT), "plannerClient가 RPC를 쓴다 — 쓰기는 RLS로만 막기로 했다");
  assert.match(CLIENT, /from\('admin_tasks'\)/, "표를 직접 부르지 않는다");
});

test("🔴 「오늘」 탭에서 결정이 숫자보다 **위**다 — 편집장 결정 2-A", () => {
  const today = DASH.split("{tab === 'today' && (<>")[1] ?? "";
  assert.ok(today.length > 500, "「오늘」 탭 본문을 못 잘랐다 — 이 가드가 빈 검사가 됐다");
  const planner = today.indexOf("<PlannerPeek");
  const kpi = today.indexOf('aria-label="오늘의 요약"');
  assert.notEqual(planner, -1, "「오늘」 탭에 플래너가 없다");
  assert.notEqual(kpi, -1, "「오늘」 탭에 북극성 요약이 없다");
  assert.ok(planner < kpi, "숫자가 결정보다 위에 있다 — 인터뷰에서 꼽은 가장 아픈 자리를 다시 묻는다");
});

test("🔴 결정과 할 일을 한 목록에 섞지 않는다 — 급한 결정이 묻히면 이 화면은 실패다", () => {
  assert.match(PANEL, /splitPlanner/, "세 칸으로 가르지 않는다");
  assert.match(PANEL, /planner-dec[\s\S]{0,400}내 결정을 기다리는 것/, "결정 칸의 설명이 바뀌었다");
  // 결정 칸이 할 일 칸보다 먼저 그려진다.
  // 목록 정의에서 결정 대기가 할 일(오늘)보다 먼저다 — 왼쪽 목록 순서가 곧 화면 순서.
  const dec = PANEL.indexOf('labelledby: "planner-dec"');
  const week = PANEL.indexOf('labelledby: "planner-week"');
  assert.ok(dec !== -1 && week !== -1 && dec < week, "결정 칸이 할 일 칸보다 뒤에 있다");
});

test("AI가 올린 것은 표식이 남는다 — 사장님이 지웠는지 판단하려면 출처가 필요하다", () => {
  assert.match(SQL, /source\s+TEXT NOT NULL DEFAULT 'human' CHECK \(source IN \('human', 'ai'\)\)/);
  assert.match(PANEL, /Claude가 올림/, "화면이 AI가 올린 것을 표시하지 않는다");
});

test("🔴 목록이 아닌 응답이 와도 계기판 전체가 죽지 않는다 — 캐스트 말고 검사로 받는다", () => {
  /* 2026-10-07 브라우저 실측: 표가 목록 아닌 것을 돌려주자 `splitPlanner`의 `.filter`가 터져
     계기판이 통째로 오류 화면이 됐다. 할 일 칸 하나 때문에 숫자를 다 못 보면 안 된다. */
  const fn = CLIENT.slice(CLIENT.indexOf("export async function fetchTasks"));
  const body = fn.slice(0, fn.indexOf("\n}"));
  assert.match(body, /Array\.isArray\(\s*data\s*\)/,
    "fetchTasks가 응답이 목록인지 확인하지 않는다 — 아니면 계기판 전체가 오류 화면이 된다");
});
