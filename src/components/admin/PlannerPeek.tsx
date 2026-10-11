/**
 * PlannerPeek — «일일 점검» 맨 위 한 줄: 결정 대기·오늘 할 일·지난 것 개수 + «플래너 열기».
 * [2026-10-11] 플래너 본체는 `/admin/planner`로 따로 뺐다. 여기는 **결정이 숫자보다 먼저 보이게**(편집장 결정 2-A)만 지킨다.
 */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ListChecks } from 'lucide-react';
import { fetchTasks } from '@/lib/plannerClient';
import { splitPlanner, ymd, type AdminTask } from '@/lib/plannerLogic';

export default function PlannerPeek() {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<AdminTask[] | null>(null);
  const [failed, setFailed] = useState(false);
  /* 못 읽었으면 «결정 대기 0»이라고 말하지 않는다 — 그게 이 칸이 지키는 것(결정 2-A)을 거꾸로 말한다(검수 지적). */
  useEffect(() => { fetchTasks().then(setTasks).catch(() => { setFailed(true); setTasks([]); }); }, []);
  const today = ymd(new Date());
  const { decisions, week } = splitPlanner(tasks ?? [], today);
  const todayCount = week.filter((t) => t.due && t.due <= today).length;
  const overdue = [...decisions, ...week].filter((t) => t.due && t.due < today).length;
  return (
    <button
      type="button" onClick={() => navigate('/admin/planner')}
      className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-primary"
    >
      <ListChecks className="h-5 w-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1 text-sm text-muted-foreground break-keep">
        {failed ? '플래너를 불러오지 못했어요 — 열어서 확인해 주세요' : tasks == null ? '플래너 불러오는 중…' : (
          <>
            결정 대기 <b className={decisions.length > 0 ? 'text-destructive' : 'text-foreground'}>{decisions.length}</b>
            {' · '}오늘 할 일 <b className="text-foreground">{todayCount}</b>
            {overdue > 0 && <> · <b className="text-destructive">{overdue}개 마감 지남</b></>}
          </>
        )}
      </span>
      <span className="flex shrink-0 items-center text-sm font-bold text-foreground">플래너 열기<ChevronRight className="h-4 w-4" aria-hidden /></span>
    </button>
  );
}
