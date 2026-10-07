/**
 * TodayPlanner — 「오늘」 탭의 첫 줄. **숫자보다 위에 둔다.**
 *
 * 왜 (인터뷰 2026-10-07): 가장 아픈 자리가 「내가 결정해야 하는 게 남은지 모르겠다」였다.
 * 그래서 이 화면의 첫 칸은 KPI가 아니라 **«지금 사장님이 막고 있는 것»**이다.
 * 편집장 결정: 1-A(Supabase 표) · 2-A(결정 대기가 첫 줄) · 3-A(월요일에 AI가 먼저 제안).
 *
 * 🔴 결정과 할 일을 **섞지 않는다**. 급한 결정이 목록에 묻히는 것이 이 화면의 실패다.
 *    (결정 브리프 2번의 C안을 그 이유로 버렸다.)
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Loader2, Plus, X } from 'lucide-react';
import {
  OWNER_LABEL, dueLabel, isUrgent, nextOwner, snoozeTarget, splitPlanner, weekEnd, ymd,
  type AdminTask, type TaskKind,
} from '@/lib/plannerLogic';
import {
  PlannerNotReadyError, createTask, fetchTasks, patchTask, removeTask,
} from '@/lib/plannerClient';

function Pill({ children, tone = 'plain', onClick, title }: {
  children: React.ReactNode; tone?: 'plain' | 'urgent' | 'act'; onClick?: () => void; title?: string;
}) {
  const cls = tone === 'urgent'
    ? 'border-destructive bg-destructive/10 text-destructive font-bold'
    : tone === 'act'
      ? 'border-border bg-card text-muted-foreground hover:border-primary hover:text-primary'
      : 'border-border bg-muted text-muted-foreground';
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, title } : {})}
      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs ${cls}`}
    >
      {children}
    </Tag>
  );
}

function TaskRow({ task, today, onPatch, onDone, onRemove }: {
  task: AdminTask; today: string;
  onPatch: (patch: Partial<AdminTask>) => void; onDone: () => void; onRemove: () => void;
}) {
  const due = dueLabel(task.due, today);
  return (
    <li className="flex items-start gap-2.5 border-t border-border py-2.5 first:border-t-0">
      <button
        type="button"
        aria-label="끝냄"
        onClick={() => onDone()}
        className="-m-2.5 grid h-11 w-11 shrink-0 place-items-center text-transparent"
      >
        {/* 터치 타깃은 44px, 보이는 네모는 24px — DESIGN.md 타깃 규격을 지키면서 줄이 뚱뚱해지지 않게. */}
        <span className="grid h-6 w-6 place-items-center rounded-md border border-border bg-card hover:border-primary">
          <Check className="h-4 w-4" aria-hidden />
        </span>
      </button>
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-foreground break-keep">{task.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          {due && <Pill tone={isUrgent(task.due, today) ? 'urgent' : 'plain'}>{due}</Pill>}
          {task.repeat_rule === 'weekly_mon' && <Pill>매주 월</Pill>}
          {task.source === 'ai' && <Pill>Claude가 올림</Pill>}
          <Pill tone="act" onClick={() => onPatch({ owner: nextOwner(task.owner) })} title="누가 하는지 바꾸기">
            {OWNER_LABEL[task.owner]}
          </Pill>
          <Pill tone="act" onClick={() => onPatch({ snoozed_to: snoozeTarget(today) })} title="다음 월요일로 미루기">
            미루기
          </Pill>
          <Pill tone="act" onClick={onRemove} title="지우기">지움</Pill>
        </span>
      </span>
    </li>
  );
}

function AddRow({ kind, due, placeholder, onAdd }: {
  kind: TaskKind;
  /** 🔴 「이번 주」 칸은 마감을 **들고** 적는다 — 없으면 그 줄이 「적어 두기」로 떨어진다. */
  due?: string | null;
  placeholder: string;
  onAdd: (title: string, kind: TaskKind, due: string | null) => void;
}) {
  const [text, setText] = useState('');
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    onAdd(t, kind, due ?? null);
    setText('');
  };
  return (
    <div className="flex items-center gap-2 border-t border-border pt-2.5">
      <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
        placeholder={placeholder}
        className="min-h-9 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-1 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-border focus:bg-muted"
      />
      {text.trim() && (
        <button type="button" onClick={submit}
          className="min-h-9 shrink-0 rounded-full bg-primary px-3 text-xs font-bold text-primary-foreground">
          추가
        </button>
      )}
    </div>
  );
}

export default function TodayPlanner({ onGoTab }: { onGoTab?: (tab: string) => void }) {
  const [tasks, setTasks] = useState<AdminTask[] | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ kind: 'done' | 'removed'; task: AdminTask } | null>(null);
  /* 🔴 계기판은 60초마다 스스로 갱신한다 — 밤새 열어 두면 날짜가 그대로였다(검수 2026-10-07). */
  const [today, setToday] = useState(() => ymd(new Date()));
  useEffect(() => {
    const id = setInterval(() => setToday((cur) => {
      const now = ymd(new Date());
      return now === cur ? cur : now;
    }), 60_000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    try {
      setErr(null);
      setTasks(await fetchTasks());
    } catch (e) {
      if (e instanceof PlannerNotReadyError) { setNotReady(true); setTasks([]); return; }
      setErr(e instanceof Error ? e.message : '할 일을 읽지 못했습니다');
      setTasks([]);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  /* 🔴 화면을 먼저 바꾸고 DB에 쓴다 — 폰에서 한 박자 기다리면 두 번 누르게 된다.
     실패하면 서버 값으로 되돌린다(`load`). */
  /** 성공 여부를 **돌려준다** — 실패했는데 「되돌리기」가 뜨면 거짓말이다(검수 2026-10-07). */
  const patch = useCallback(async (id: string, p: Partial<AdminTask>): Promise<boolean> => {
    setTasks((cur) => (cur ?? []).map((t) => (t.id === id ? { ...t, ...p } : t)));
    try {
      await patchTask(id, p);
      return true;
    } catch {
      /* 🔴 조용히 되돌리지 않는다 — 줄이 제자리로 돌아가는데 이유가 없으면 또 누른다. */
      setErr('저장하지 못했습니다 — 화면을 서버 값으로 되돌렸습니다');
      void load();
      return false;
    }
  }, [load]);

  const remove = useCallback(async (id: string) => {
    const gone = (tasks ?? []).find((t) => t.id === id) ?? null;
    setTasks((cur) => (cur ?? []).filter((t) => t.id !== id));
    try {
      await removeTask(id);
      /* 지운 것은 **되돌릴 수 있어야 한다** — 알약이 작아 폰에서 오탭이 난다(검수 2026-10-07). */
      if (gone) setUndo({ kind: 'removed', task: gone });
    } catch {
      setErr('지우지 못했습니다 — 화면을 서버 값으로 되돌렸습니다');
      void load();
    }
  }, [load, tasks]);

  /** 끝낸 줄은 목록에서 **사라진다** — 그래서 되돌릴 자리를 띄워 둔다. */
  const done = useCallback(async (t: AdminTask) => {
    if (await patch(t.id, { done_at: new Date().toISOString() })) {
      setUndo({ kind: 'done', task: t });
    }
  }, [patch]);

  /** 끝냄·지움 되돌리기. 지움은 행이 사라졌으니 **같은 내용으로 다시 넣는다**(id는 새로 받는다). */
  const undoLast = useCallback(async () => {
    if (!undo) return;
    const u = undo;
    setUndo(null);
    try {
      if (u.kind === 'done') {
        await patch(u.task.id, { done_at: null });
      } else {
        const row = await createTask({
          title: u.task.title, kind: u.task.kind, owner: u.task.owner, due: u.task.due,
          note: u.task.note, link_tab: u.task.link_tab, repeat_rule: u.task.repeat_rule,
          source: u.task.source,
        });
        setTasks((cur) => [...(cur ?? []), row]);
      }
    } catch {
      setErr('되돌리지 못했습니다');
      void load();
    }
  }, [undo, patch, load]);

  const add = useCallback(async (title: string, kind: TaskKind, due: string | null) => {
    try {
      const row = await createTask({ title, kind, due });
      setTasks((cur) => [...(cur ?? []), row]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : '추가하지 못했습니다');
    }
  }, []);

  const { decisions, week, inbox } = useMemo(
    () => splitPlanner(tasks ?? [], today), [tasks, today],
  );

  if (tasks === null) {
    return (
      <section className="flex items-center gap-2 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> 할 일을 불러오는 중…
      </section>
    );
  }

  return (
    <>
      {/* 🔴 결정이 첫 칸이다. 숫자보다 위. */}
      <section
        aria-labelledby="planner-dec"
        className="rounded-2xl border border-primary/35 bg-primary/5"
      >
        <div className="border-b border-primary/25 px-4 py-3.5">
          <h2 id="planner-dec" className="text-sm font-bold text-foreground break-keep">
            내 결정을 기다리는 것{decisions.length > 0 && ` · ${decisions.length}건`}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground break-keep">
            사장님이 눌러 줘야 다음이 굴러가는 것만 모읍니다.
          </p>
        </div>
        <div className="px-4 pb-3.5 pt-1">
          {notReady ? (
            <p className="py-3 text-sm leading-relaxed text-muted-foreground break-keep">
              <b className="text-foreground">아직 표가 없습니다.</b> Supabase 콘솔에 SQL을 한 번
              붙여넣으면 이 칸이 삽니다 — 절차는 <code>docs/PLAYTEST-QUEUE.md</code>의 <b className="text-foreground">P</b>,
              원문은 <code>supabase/migrations/20261007120000_admin_tasks.sql</code>입니다.
            </p>
          ) : decisions.length === 0 ? (
            <p className="py-3 text-sm text-foreground break-keep">
              지금 사장님이 막고 있는 건 없습니다. 👍
            </p>
          ) : (
            <ul>
              {decisions.map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 border-t border-primary/20 py-2.5 first:border-t-0">
                  <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-foreground break-keep">{t.title}</span>
                    {t.note && <span className="mt-0.5 block text-xs text-muted-foreground break-keep">{t.note}</span>}
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      {dueLabel(t.due, today) && (
                        <Pill tone={isUrgent(t.due, today) ? 'urgent' : 'plain'}>{dueLabel(t.due, today)}</Pill>
                      )}
                      <Pill tone="act" onClick={() => void done(t)}>끝냄</Pill>
                      <Pill tone="act" onClick={() => void remove(t.id)}>지움</Pill>
                    </span>
                  </span>
                  {t.link_tab && onGoTab && (
                    <button type="button" onClick={() => onGoTab(t.link_tab as string)}
                      className="flex min-h-9 shrink-0 items-center gap-0.5 rounded-full border border-primary/45 px-3 text-xs font-bold text-primary">
                      열기 <ChevronRight className="h-3 w-3" aria-hidden />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!notReady && (
            <AddRow kind="decision" placeholder="내가 정해야 할 것 적기…" onAdd={(t, k, d) => void add(t, k, d)} />
          )}
        </div>
      </section>

      {!notReady && (
        <section aria-labelledby="planner-week" className="rounded-2xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3.5">
            <h2 id="planner-week" className="text-sm font-bold text-foreground break-keep">이번 주 할 일</h2>
            <p className="mt-0.5 text-xs text-muted-foreground break-keep">
              마감이 있는 것만. 월요일 아침에 Claude가 먼저 깔아 둡니다 — 지우셔도 다시 안 올립니다.
            </p>
          </div>
          <div className="px-4 pb-3.5 pt-1">
            {week.length === 0 ? (
              <p className="py-3 text-sm text-muted-foreground break-keep">아직 이번 주 할 일이 없습니다.</p>
            ) : (
              <ul>
                {week.map((t) => (
                  <TaskRow key={t.id} task={t} today={today}
                    onPatch={(p) => void patch(t.id, p)}
                    onDone={() => void done(t)}
                    onRemove={() => void remove(t.id)} />
                ))}
              </ul>
            )}
            {/* 🔴 이번 주 칸에 적으면 **이번 주 일요일**이 마감으로 붙는다 — 그래야 이 칸에 남는다. */}
            <AddRow kind="todo" due={weekEnd(today)} placeholder="할 일 적기…"
              onAdd={(t, k, d) => void add(t, k, d)} />
          </div>
        </section>
      )}

      {!notReady && (
        <section aria-labelledby="planner-inbox" className="rounded-2xl border border-border bg-card">
          <div className="border-b border-border px-4 py-3.5">
            <h2 id="planner-inbox" className="text-sm font-bold text-foreground break-keep">적어 두기</h2>
            <p className="mt-0.5 text-xs text-muted-foreground break-keep">
              날짜 없이 생각나면 한 줄. 분류하지 않습니다 — 월요일에 Claude가 「이번 주로 올릴까요」 묻습니다.
            </p>
          </div>
          <div className="px-4 pb-3.5 pt-1">
            {inbox.length > 0 && (
              <ul>
                {inbox.map((t) => (
                  <TaskRow key={t.id} task={t} today={today}
                    onPatch={(p) => void patch(t.id, p)}
                    onDone={() => void done(t)}
                    onRemove={() => void remove(t.id)} />
                ))}
              </ul>
            )}
            <AddRow kind="todo" placeholder="생각나는 것 적기…" onAdd={(t, k, d) => void add(t, k, d)} />
          </div>
        </section>
      )}

      {undo && (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted p-3 text-xs text-muted-foreground break-keep">
          <span>
            방금 <b className="text-foreground">{undo.task.title}</b>을(를){' '}
            {undo.kind === 'done' ? '끝냈습니다' : '지웠습니다'}.
          </span>
          <button type="button" onClick={() => void undoLast()}
            className="ml-auto min-h-9 rounded-full border border-border bg-card px-3 text-xs font-bold text-foreground">
            되돌리기
          </button>
          <button type="button" onClick={() => setUndo(null)}
            className="min-h-9 rounded-full px-2 text-xs">
            닫기
          </button>
        </p>
      )}

      {err && (
        <p className="flex items-start gap-1.5 rounded-xl border border-destructive bg-card p-3 text-xs text-destructive break-keep">
          <X className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {err}
        </p>
      )}
    </>
  );
}
