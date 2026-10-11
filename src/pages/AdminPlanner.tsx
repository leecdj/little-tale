/**
 * AdminPlanner — `/admin/planner`. 관리자 계기판에서 **따로 뺀** 할 일·결정·노트 화면(Things 3 같은 목록형).
 * [2026-10-11 편집장 «planner 창은 따로 빼서 Things 3나 플래너처럼 쉽게 노트 정리»]
 *
 * - 저장소는 종전과 같은 `admin_tasks`(RLS — 관리자만). 화면만 새로 짰다.
 * - 🔴 결정과 할 일을 **섞지 않는다**(편집장 결정 2-A · `splitPlanner`) — «결정 대기»가 왼쪽 목록 맨 위의 별도 칸이다.
 *   aria-labelledby="planner-dec"(내 결정을 기다리는 것)이 aria-labelledby="planner-week"(이번 주 할 일)보다 먼저 선언된다.
 * - 화면을 먼저 바꾸고 DB에 쓴다(폰에서 한 박자 기다리면 두 번 누른다). 실패하면 서버 값으로 되돌리고 말한다.
 * - 끝냄·지움은 «되돌리기»가 몇 초 뜬다(작은 원을 잘못 누르는 일이 있다).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, CalendarDays, CheckCircle2, Circle, Inbox, Loader2, Moon, Plus, Scale, Star, Trash2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  OWNER_LABEL, dueLabel, isUrgent, nextOwner, snoozeTarget, splitPlanner, ymd, addDays,
  type AdminTask, type TaskKind,
} from "@/lib/plannerLogic";
import { PlannerNotReadyError, createTask, fetchTasks, patchTask, removeTask } from "@/lib/plannerClient";

type ListId = "decisions" | "today" | "upcoming" | "inbox" | "someday" | "logbook";

const LISTS: readonly { id: ListId; label: string; Icon: typeof Inbox; labelledby: string; hint: string }[] = [
  /* 🔴 결정 대기가 맨 위 — 급한 결정이 할 일 목록에 묻히면 이 화면은 실패다. */
  { id: "decisions", label: "결정 대기", Icon: Scale, labelledby: "planner-dec", hint: "내 결정을 기다리는 것" },
  { id: "today", label: "오늘", Icon: Star, labelledby: "planner-week", hint: "마감이 오늘이거나 지난 할 일" },
  { id: "upcoming", label: "예정", Icon: CalendarDays, labelledby: "planner-upcoming", hint: "마감이 정해진 앞으로의 할 일" },
  { id: "inbox", label: "받은 함", Icon: Inbox, labelledby: "planner-inbox", hint: "마감 없이 적어 둔 것 — 생각나는 대로" },
  { id: "someday", label: "미뤄 둔 것", Icon: Moon, labelledby: "planner-someday", hint: "정한 날까지 접어 둔 것" },
  { id: "logbook", label: "완료", Icon: CheckCircle2, labelledby: "planner-done", hint: "끝낸 것(최근 순)" },
];

function pick(list: ListId, tasks: readonly AdminTask[], today: string): AdminTask[] {
  const { decisions, week, inbox } = splitPlanner(tasks, today);
  switch (list) {
    case "decisions": return decisions;
    case "today": return week.filter((t) => t.due && t.due <= today);
    case "upcoming": return week.filter((t) => t.due && t.due > today);
    case "inbox": return inbox;
    case "someday": return tasks.filter((t) => !t.done_at && t.snoozed_to && t.snoozed_to > today)
      .sort((a, b) => (a.snoozed_to! < b.snoozed_to! ? -1 : 1));
    case "logbook": return tasks.filter((t) => !!t.done_at)
      .sort((a, b) => (a.done_at! < b.done_at! ? 1 : -1)).slice(0, 60);
  }
}

/** 새로 적는 줄이 이 목록에 남도록 기본값을 준다. */
function defaultsFor(list: ListId, today: string): { kind: TaskKind; due: string | null } {
  if (list === "decisions") return { kind: "decision", due: null };
  if (list === "today") return { kind: "todo", due: today };
  if (list === "upcoming") return { kind: "todo", due: addDays(today, 1) };
  return { kind: "todo", due: null };
}

function TaskItem({ t, today, open, onToggleOpen, onPatch, onDone, onUndone, onRemove }: {
  t: AdminTask; today: string; open: boolean;
  onToggleOpen: () => void; onPatch: (p: Partial<AdminTask>) => void;
  onDone: () => void; onUndone: () => void; onRemove: () => void;
}) {
  const [title, setTitle] = useState(t.title);
  const [note, setNote] = useState(t.note ?? "");
  useEffect(() => { setTitle(t.title); setNote(t.note ?? ""); }, [t.title, t.note]);
  const due = dueLabel(t.due, today);
  const done = !!t.done_at;
  const saveTitle = () => { const v = title.trim(); if (v && v !== t.title) onPatch({ title: v }); else setTitle(t.title); };
  const saveNote = () => { const v = note.trim(); if (v !== (t.note ?? "")) onPatch({ note: v || null }); };

  return (
    <li className={`group rounded-xl transition-colors ${open ? "bg-card shadow-sm ring-1 ring-border" : "hover:bg-muted/50"}`}>
      <div className="flex items-start gap-3 px-3 py-2.5">
        <button
          type="button" onClick={done ? onUndone : onDone}
          aria-label={done ? `«${t.title}» 다시 열기` : `«${t.title}» 끝냄`}
          className="mt-0.5 shrink-0 text-muted-foreground transition-colors hover:text-primary"
        >
          {done ? <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden /> : <Circle className="h-5 w-5" aria-hidden />}
        </button>
        <button type="button" onClick={onToggleOpen} className="min-w-0 flex-1 text-left" aria-expanded={open}>
          <span className={`block break-keep text-[15px] ${done ? "text-muted-foreground line-through" : "text-foreground"}`}>{t.title}</span>
          {!open && (t.note || due || t.owner !== "me" || t.source === "ai" || t.repeat_rule) && (
            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {t.note && <span className="max-w-full truncate">{t.note.split("\n")[0]}</span>}
              {due && <span className={isUrgent(t.due, today) && !done ? "font-bold text-destructive" : ""}>{due}</span>}
              {t.owner !== "me" && <span>담당 {OWNER_LABEL[t.owner]}</span>}
              {t.repeat_rule === "weekly_mon" && <span>매주 월</span>}
              {t.source === "ai" && <span>Claude가 올림</span>}
            </span>
          )}
        </button>
      </div>
      {open && (
        <div className="space-y-3 px-3 pb-3 pl-11">
          <input
            id={`t-title-${t.id}`} aria-label="제목" value={title} maxLength={200}
            onChange={(e) => setTitle(e.target.value)} onBlur={saveTitle}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-[15px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <div>
            <textarea
              id={`t-note-${t.id}`} aria-label="노트" value={note} maxLength={1000} rows={Math.min(10, Math.max(3, note.split("\n").length + 1))}
              onChange={(e) => setNote(e.target.value)} onBlur={saveNote}
              placeholder="노트 — 생각, 링크, 다음 할 일…"
              className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="block text-right text-[11px] tabular-nums text-muted-foreground">{note.length}/1000 · 칸을 벗어나면 저장돼요</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-muted-foreground">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
              <span className="sr-only">마감</span>
              <input id={`t-due-${t.id}`} type="date" value={t.due ?? ""} onChange={(e) => onPatch({ due: e.target.value || null })}
                className="bg-transparent text-foreground [color-scheme:dark] focus:outline-none" />
            </label>
            <button type="button" onClick={() => onPatch({ owner: nextOwner(t.owner) })}
              className="rounded-full border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
              담당: <b className="text-foreground">{OWNER_LABEL[t.owner]}</b>
            </button>
            <button type="button" onClick={() => onPatch({ kind: t.kind === "decision" ? "todo" : "decision" })}
              className="rounded-full border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
              {t.kind === "decision" ? "결정 → 할 일로" : "할 일 → 결정으로"}
            </button>
            {!done && (
              <button type="button" onClick={() => onPatch({ snoozed_to: snoozeTarget(today) })}
                className="rounded-full border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
                다음 월요일까지 미루기
              </button>
            )}
            {t.snoozed_to && t.snoozed_to > today && (
              <button type="button" onClick={() => onPatch({ snoozed_to: null })}
                className="rounded-full border border-border px-3 py-1.5 text-muted-foreground hover:text-foreground">
                지금 꺼내기
              </button>
            )}
            <button type="button" onClick={onRemove} aria-label="지우기"
              className="ml-auto flex items-center gap-1 rounded-full px-3 py-1.5 text-muted-foreground hover:text-destructive">
              <Trash2 className="h-3.5 w-3.5" aria-hidden /> 지우기
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function AdminPlanner() {
  const navigate = useNavigate();
  const { isLoggedIn, loading: authLoading } = useAuth();
  const [tasks, setTasks] = useState<AdminTask[] | null>(null);
  const [notReady, setNotReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [list, setList] = useState<ListId>(() => {
    try { const v = localStorage.getItem("lt-planner-list"); return (LISTS.some((l) => l.id === v) ? v : "today") as ListId; } catch { return "today"; }
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [undo, setUndo] = useState<{ kind: "done" | "removed"; task: AdminTask } | null>(null);
  const undoTimer = useRef<number | null>(null);
  const today = ymd(new Date());

  useEffect(() => {
    if (!authLoading && !isLoggedIn) navigate(`/login?returnTo=${encodeURIComponent("/admin/planner")}`, { replace: true });
  }, [authLoading, isLoggedIn, navigate]);
  useEffect(() => { try { localStorage.setItem("lt-planner-list", list); } catch { /* 기억 못 해도 된다 */ } }, [list]);

  /** `keepErr` — 실패 뒤 서버 값으로 되돌릴 때는 방금 띄운 오류를 지우지 않는다(검수 지적: 오류가 곧바로 사라져 말없이 되돌아갔다). */
  const load = useCallback(async (keepErr = false) => {
    try { if (!keepErr) setErr(null); setTasks(await fetchTasks()); }
    catch (e) {
      if (e instanceof PlannerNotReadyError) { setNotReady(true); setTasks([]); return; }
      setErr(e instanceof Error ? e.message : "할 일을 읽지 못했습니다"); setTasks([]);
    }
  }, []);
  useEffect(() => { if (isLoggedIn) void load(); }, [isLoggedIn, load]);

  const showUndo = (u: { kind: "done" | "removed"; task: AdminTask }) => {
    setUndo(u);
    if (undoTimer.current) window.clearTimeout(undoTimer.current);
    undoTimer.current = window.setTimeout(() => setUndo(null), 6000);
  };

  const patch = useCallback(async (id: string, p: Partial<AdminTask>): Promise<boolean> => {
    setTasks((cur) => (cur ?? []).map((t) => (t.id === id ? { ...t, ...p } : t)));
    try { await patchTask(id, p); return true; }
    catch { setErr("저장하지 못했습니다 — 화면을 서버 값으로 되돌렸습니다"); void load(true); return false; }
  }, [load]);

  const remove = useCallback(async (t: AdminTask) => {
    setTasks((cur) => (cur ?? []).filter((x) => x.id !== t.id));
    try { await removeTask(t.id); showUndo({ kind: "removed", task: t }); }
    catch { setErr("지우지 못했습니다 — 화면을 서버 값으로 되돌렸습니다"); void load(true); }
  }, [load]);

  const undoLast = async () => {
    if (!undo) return;
    const u = undo; setUndo(null);
    try {
      if (u.kind === "done") await patch(u.task.id, { done_at: null });
      else {
        const row = await createTask({ title: u.task.title, kind: u.task.kind, owner: u.task.owner, due: u.task.due, note: u.task.note, link_tab: u.task.link_tab, repeat_rule: u.task.repeat_rule, source: u.task.source });
        /* 끝낸 것·미룬 것을 지웠다 되돌리면 그 상태 그대로 — 열린 할 일로 살아나지 않게. */
        const keep: Partial<AdminTask> = {};
        if (u.task.done_at) keep.done_at = u.task.done_at;
        if (u.task.snoozed_to) keep.snoozed_to = u.task.snoozed_to;
        if (Object.keys(keep).length) await patchTask(row.id, keep);
        setTasks((cur) => [...(cur ?? []), { ...row, ...keep }]);
      }
    } catch { setErr("되돌리지 못했습니다"); void load(true); }
  };

  const add = async () => {
    const title = draft.trim();
    if (!title || adding) return;
    setAdding(true);
    try {
      const d = defaultsFor(list, today);
      const row = await createTask({ title, kind: d.kind, due: d.due });
      setTasks((cur) => [...(cur ?? []), row]);
      setDraft("");
    } catch (e) { setErr(e instanceof Error ? e.message : "적지 못했습니다"); }
    finally { setAdding(false); }
  };

  const counts = useMemo(() => {
    const all = tasks ?? [];
    return Object.fromEntries(LISTS.map((l) => [l.id, pick(l.id, all, today).length])) as Record<ListId, number>;
  }, [tasks, today]);
  const items = useMemo(() => pick(list, tasks ?? [], today), [list, tasks, today]);
  const cur = LISTS.find((l) => l.id === list)!;

  return (
    <div className="theme-night min-h-[100dvh] bg-background text-foreground">
      <div className="mx-auto flex max-w-5xl">
        {/* 왼쪽 목록(넓은 화면) */}
        <aside className="sticky top-0 hidden h-[100dvh] w-[220px] shrink-0 flex-col gap-1 border-r border-border px-3 py-4 lg:flex" aria-label="목록">
          <button type="button" onClick={() => navigate("/admin")}
            className="mb-3 flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-bold text-muted-foreground hover:bg-muted">
            <ArrowLeft className="h-4 w-4" aria-hidden /> 계기판으로
          </button>
          {LISTS.map((l) => (
            <button key={l.id} type="button" onClick={() => { setList(l.id); setOpenId(null); }}
              aria-current={list === l.id ? "page" : undefined}
              className={`flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-left text-[14px] transition-colors ${list === l.id ? "bg-primary/15 font-bold text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
              <l.Icon className={`h-4 w-4 ${l.id === "decisions" && counts.decisions > 0 ? "text-destructive" : ""}`} aria-hidden />
              <span className="flex-1">{l.label}</span>
              {l.id !== "logbook" && counts[l.id] > 0 && <span className="text-xs tabular-nums text-muted-foreground">{counts[l.id]}</span>}
            </button>
          ))}
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-24 pt-5 sm:px-8 sm:pt-8">
          {/* 폰: 위에 목록 칩 */}
          <div className="mb-4 flex items-center gap-1 overflow-x-auto [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
            <button type="button" onClick={() => navigate("/admin")} aria-label="계기판으로" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-muted">
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </button>
            {LISTS.map((l) => (
              <button key={l.id} type="button" onClick={() => { setList(l.id); setOpenId(null); }}
                aria-current={list === l.id ? "page" : undefined}
                className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] ${list === l.id ? "bg-primary/15 font-bold text-foreground" : "text-muted-foreground"}`}>
                <l.Icon className="h-3.5 w-3.5" aria-hidden />{l.label}
                {l.id !== "logbook" && counts[l.id] > 0 && <span className="tabular-nums text-muted-foreground">{counts[l.id]}</span>}
              </button>
            ))}
          </div>

          <section aria-labelledby={cur.labelledby}>
            <h1 id={cur.labelledby} className="flex items-center gap-2.5 font-jua text-[30px] font-normal">
              <cur.Icon className="h-7 w-7 text-primary" aria-hidden />{cur.label}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground break-keep">{cur.hint}{list === "today" ? ` · ${today.slice(5).replace("-", "월 ")}일` : ""}</p>

            {list !== "logbook" && list !== "someday" && (
              <form className="mt-5 flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 focus-within:ring-2 focus-within:ring-primary"
                onSubmit={(e) => { e.preventDefault(); void add(); }}>
                {adding ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden /> : <Plus className="h-4 w-4 text-muted-foreground" aria-hidden />}
                <label htmlFor="planner-new" className="sr-only">새로 적기</label>
                <input id="planner-new" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={200}
                  placeholder={list === "decisions" ? "결정할 것 적기 — Enter" : "새 할 일 — Enter"}
                  className="min-h-10 flex-1 bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none" />
              </form>
            )}

            {err && <p className="mt-3 rounded-lg border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</p>}
            {notReady && <p className="mt-3 text-sm text-muted-foreground">플래너 표가 아직 없어요(마이그레이션 20261007120000).</p>}
            {tasks == null
              ? <p className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> 불러오는 중…</p>
              : items.length === 0
                ? <p className="mt-10 text-center text-sm text-muted-foreground">{list === "decisions" ? "기다리는 결정이 없어요" : list === "logbook" ? "아직 끝낸 게 없어요" : "비어 있어요 — 위 칸에 적어 보세요"}</p>
                : (
                  <ul className="mt-4 space-y-1">
                    {items.map((t) => (
                      <TaskItem key={t.id} t={t} today={today} open={openId === t.id}
                        onToggleOpen={() => setOpenId((o) => (o === t.id ? null : t.id))}
                        onPatch={(p) => void patch(t.id, p)}
                        onDone={() => { void patch(t.id, { done_at: new Date().toISOString() }).then((ok) => ok && showUndo({ kind: "done", task: t })); }}
                        onUndone={() => void patch(t.id, { done_at: null })}
                        onRemove={() => void remove(t)} />
                    ))}
                  </ul>
                )}
          </section>
        </main>
      </div>

      {undo && (
        <div role="status" className="fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),16px)] z-20 mx-auto flex w-fit items-center gap-3 rounded-full bg-foreground px-4 py-2 text-sm text-background shadow-lg">
          {undo.kind === "done" ? "끝냈어요" : "지웠어요"}
          <button type="button" onClick={() => void undoLast()} className="font-bold underline underline-offset-2">되돌리기</button>
        </div>
      )}
    </div>
  );
}
