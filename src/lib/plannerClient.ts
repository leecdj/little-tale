/**
 * plannerClient — `admin_tasks` 읽기·쓰기. 규칙은 `plannerLogic.ts`에 있고 여기는 입출력만.
 *
 * 🔴 **RPC가 아니라 표를 직접 부른다.** 계기판의 다른 숫자는 `assert_admin()` 뒤의
 *    집계 RPC로 읽지만, 이 표는 **쓰기**가 본업이다. 마이그레이션 주석이 못박은 그대로 —
 *    「`assert_admin()`을 부르는 VOLATILE 함수를 추가하지 마라, 서버 키만으로 쓰기가 열린다」.
 *    그래서 SECURITY DEFINER 쓰기 함수를 0개로 두고 **RLS 정책**(`is_admin_human()`)이 막는다.
 *    즉 여기서 통하는 권한은 **로그인한 사장님 본인의 것**뿐이다.
 */
import { supabase } from '@/integrations/supabase/client';
import type { AdminTask, TaskKind, TaskOwner } from './plannerLogic';

/** 타입 생성기가 아직 모르는 새 표라 한 번 캐스트한다(마이그레이션 적용 후 types.ts 재생성하면 사라진다). */
type PgError = { message: string; code?: string };
const table = () => (supabase as unknown as {
  from: (t: string) => {
    select: (c: string) => Promise<{ data: unknown; error: PgError | null }>;
    insert: (v: unknown) => { select: (c: string) => Promise<{ data: unknown; error: PgError | null }> };
    update: (v: unknown) => { eq: (c: string, v: string) => Promise<{ error: PgError | null }> };
    delete: () => { eq: (c: string, v: string) => Promise<{ error: PgError | null }> };
  };
}).from('admin_tasks');

const COLS = 'id,kind,title,note,owner,due,repeat_rule,link_tab,done_at,snoozed_to,source,created_at,updated_at';

/** 표 자체가 없을 때(마이그레이션 전) 화면이 죽지 않게 구분한다. */
export class PlannerNotReadyError extends Error {}

/**
 * 🔴 **코드로 판정한다**(검수 2026-10-07). 종전엔 문구에 `schema cache`가 있으면 「표 없음」으로
 *    봤는데, 그 문구는 **`PGRST204`(컬럼이 캐시에 없음)**도 쓴다 — 표는 있는데 코드·DB가 어긋난
 *    상황이 「아직 표가 없습니다」로 **가려진다.** 두 코드만 받는다:
 *    `PGRST205`(표를 못 찾음) · `42P01`(relation does not exist).
 *    코드가 아예 없는 옛 응답을 위해 문구 판정은 **좁게** 남긴다.
 */
function fail(err: PgError): never {
  const notReady = err.code === 'PGRST205' || err.code === '42P01'
    || (!err.code && /relation .*admin_tasks.* does not exist/i.test(err.message));
  if (notReady) throw new PlannerNotReadyError(err.message);
  throw new Error(err.message);
}

export async function fetchTasks(): Promise<AdminTask[]> {
  const { data, error } = await table().select(COLS);
  if (error) fail(error);
  /* 🔴 **캐스트가 아니라 검사**로 받는다(2026-10-07 브라우저 실측에서 잡혔다).
     목록이 아닌 것이 오면 `splitPlanner`의 `.filter`가 터지고, 그 예외가 경계까지 올라가
     **계기판 전체가 「앗, 이야기가 잠깐 멈췄어요」로 바뀐다** — 할 일 칸 하나 때문에
     숫자를 다 못 보게 된다. 플래너는 조용히 비는 쪽이 맞다. */
  return Array.isArray(data) ? (data as AdminTask[]) : [];
}

export async function createTask(input: {
  title: string; kind?: TaskKind; owner?: TaskOwner; due?: string | null;
  note?: string | null; link_tab?: AdminTask['link_tab']; repeat_rule?: AdminTask['repeat_rule'];
  source?: AdminTask['source'];
}): Promise<AdminTask> {
  const { data, error } = await table().insert({
    title: input.title.trim(),
    kind: input.kind ?? 'todo',
    owner: input.owner ?? 'me',
    due: input.due ?? null,
    note: input.note ?? null,
    link_tab: input.link_tab ?? null,
    repeat_rule: input.repeat_rule ?? null,
    source: input.source ?? 'human',
  }).select(COLS);
  if (error) fail(error);
  const rows = (data as AdminTask[] | null) ?? [];
  if (rows.length === 0) throw new Error('추가된 줄을 돌려받지 못했습니다');
  return rows[0];
}

export async function patchTask(id: string, patch: Partial<AdminTask>): Promise<void> {
  const { error } = await table().update(patch).eq('id', id);
  if (error) fail(error);
}

export async function removeTask(id: string): Promise<void> {
  const { error } = await table().delete().eq('id', id);
  if (error) fail(error);
}
