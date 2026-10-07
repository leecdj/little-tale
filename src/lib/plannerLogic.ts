/**
 * plannerLogic — 플래너의 **순수 규칙**. DB도 화면도 모른다.
 *
 * 왜 파일을 따로 뺐나: supabase 클라이언트를 import하는 모듈은 `node --test`에서 못 읽는다
 * (`funnelChain.ts`·`rankBars.ts`가 같은 이유로 떨어져 있다). 「언제 보이나·언제 미뤄지나」는
 * 눈으로 확인하기 가장 어려운 자리라 **실행되는 테스트**로 묶는다.
 */

export type TaskKind = 'decision' | 'todo';
export type TaskOwner = 'me' | 'aside' | 'claude';
export type TaskSource = 'human' | 'ai';
export type TaskLinkTab = 'today' | 'funnel' | 'money' | 'mkt';

export interface AdminTask {
  id: string;
  kind: TaskKind;
  title: string;
  note: string | null;
  owner: TaskOwner;
  due: string | null;          // 'YYYY-MM-DD'
  repeat_rule: 'weekly_mon' | null;
  link_tab: TaskLinkTab | null;
  done_at: string | null;
  snoozed_to: string | null;   // 'YYYY-MM-DD' — 이 날 전까지 접어 둔다
  source: TaskSource;
  created_at: string;
  updated_at: string;
}

/** 담당 알약을 누르면 도는 순서. 인터뷰에서 꼽은 셋 그대로. */
export const OWNERS: readonly TaskOwner[] = ['me', 'aside', 'claude'];
export const OWNER_LABEL: Record<TaskOwner, string> = {
  me: '나', aside: 'Aside', claude: 'Claude',
};
export function nextOwner(owner: TaskOwner): TaskOwner {
  const i = OWNERS.indexOf(owner);
  return OWNERS[(i + 1) % OWNERS.length];
}

/** 'YYYY-MM-DD' — 로컬 날짜. `toISOString()`은 UTC라 한국 새벽에 하루가 밀린다. */
export function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(y, m - 1, d);
  t.setDate(t.getDate() + n);
  return ymd(t);
}

/**
 * 「미루기」의 뜻 — **다음 월요일까지 접는다.**
 * 「내일」로 미루면 내일 또 미루게 된다(인터뷰: 「마감은 안 잡는다」). 주 단위 리듬이
 * 이 제품의 박자라, 미루기도 그 박자에 맞춘다. 오늘이 월요일이면 다음 주 월요일이다.
 */
export function snoozeTarget(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();   // 0=일 … 1=월
  const ahead = ((8 - dow) % 7) || 7;
  return addDays(today, ahead);
}

/**
 * 「이번 주」의 끝 = **이번 주 일요일**.
 *
 * 🔴 왜 필요한가: 「이번 주 할 일」 칸은 `due`가 있는 것만 모은다. 그런데 사람이 그 칸에
 *    적을 때 마감을 물어보면 한 박자가 는다(인터뷰: 「마감은 안 잡는다」). 그래서 **적는
 *    순간 이번 주 끝을 기본 마감으로 준다** — 안 그러면 그 칸에 적은 줄이 「적어 두기」로
 *    떨어진다(검수 2026-10-07이 실제로 잡은 결함).
 */
export function weekEnd(today: string): string {
  const [y, m, d] = today.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay();   // 0=일
  return addDays(today, dow === 0 ? 0 : 7 - dow);
}

/** 미룬 것은 그 날이 와야 다시 보인다. 끝난 것은 안 보인다. */
export function isOpen(t: AdminTask, today: string): boolean {
  if (t.done_at) return false;
  if (t.snoozed_to && t.snoozed_to > today) return false;
  return true;
}

/**
 * 마감을 **사람 말로**. 「2026-10-12」는 읽는 데 한 박자가 더 든다.
 * 지난 것은 숨기지 않고 「3일 지남」으로 드러낸다 — 안 보이면 영영 안 한다.
 */
export function dueLabel(due: string | null, today: string): string | null {
  if (!due) return null;
  if (due === today) return '오늘 안에';
  if (due === addDays(today, 1)) return '내일';
  const [, m, d] = due.split('-');
  if (due < today) {
    const gap = Math.round((new Date(today).getTime() - new Date(due).getTime()) / 86_400_000);
    return `${gap}일 지남`;
  }
  return `${Number(m)}/${Number(d)}까지`;
}

/** 마감이 지났거나 오늘인 것 = 지금 봐야 하는 것. */
export function isUrgent(due: string | null, today: string): boolean {
  return !!due && due <= today;
}

/**
 * 화면의 세 칸으로 가른다. **섞어 보여 주지 않는다** — 급한 결정이 할 일 목록에
 * 묻히는 것이 이 화면의 실패다(결정 브리프 2번 선택지 C의 반례).
 *
 * 정렬: 마감 있는 것 먼저(이른 순) → 마감 없는 것은 적은 순.
 */
export function splitPlanner(tasks: readonly AdminTask[], today: string): {
  decisions: AdminTask[]; week: AdminTask[]; inbox: AdminTask[];
} {
  const open = tasks.filter((t) => isOpen(t, today));
  const byDue = (a: AdminTask, b: AdminTask) => {
    if (a.due && b.due) return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
    if (a.due) return -1;
    if (b.due) return 1;
    if (a.created_at === b.created_at) return 0;   // 같으면 0 — 비교자는 일관되어야 한다
    return a.created_at < b.created_at ? -1 : 1;
  };
  return {
    decisions: open.filter((t) => t.kind === 'decision').sort(byDue),
    week: open.filter((t) => t.kind === 'todo' && t.due).sort(byDue),
    inbox: open.filter((t) => t.kind === 'todo' && !t.due).sort(byDue),
  };
}
