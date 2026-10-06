/**
 * MarketingDashboardPanel — `/admin` 「마케팅」 탭. **보기 전용 임시 창구.**
 *
 * 왜 iframe인가: 본문은 Aside가 R2 **공개 버킷**에 올리는 정적 HTML이다. 우리가 쓴 코드가
 * 아니고 공개 경로를 거치므로 **신뢰하지 않는다.** 그래서 우리 DOM에 주입하지 않고
 * (dangerouslySetInnerHTML = 우리 토큰·세션과 같은 문서 안에 남의 마크업을 넣는 것),
 * `sandbox` iframe에 격리한다.
 *
 * 🔴 sandbox 속성에 `allow-scripts`·`allow-same-origin`을 **넣지 말 것.**
 *    둘 중 하나만 들어와도 이 격리의 의미가 사라지고(같이 들어오면 sandbox 자체가 무력),
 *    남의 HTML이 관리자 세션 안에서 돌아간다. 가드:
 *    `supabase/functions/_shared/mktDashboardWiring.test.ts`.
 *
 * 왜 `srcdoc`인가: 주소를 클라가 아예 모른다(서버 비밀값). 본문만 받아서 띄운다.
 * blob URL이 아니라 srcdoc인 이유는 **해제(revoke) 생명주기가 없어서**다 — 1.6MB짜리
 * blob을 언마운트마다 흘리는 버그를 만들 자리가 없다.
 *
 * 2026-10-14 본 구현(명세 v2)으로 교체된다. DESIGN.md 준수: 토큰만 · 이모지 0(lucide).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  fetchMarketingDashboard, MarketingDashboardError,
  type MarketingDashboard, type MarketingDashboardFailure,
} from '@/lib/marketingDashboard';

/** 사유별 안내. "깨졌다"와 "아직 연결 안 됨"을 섞으면 런칭 주에 오진한다. */
const FAILURE_TEXT: Record<MarketingDashboardFailure, string> = {
  not_configured: '아직 연결되지 않았습니다 — 주소 비밀값(MKT_DASHBOARD_URL)이 설정되면 보입니다.',
  forbidden: '접근 권한이 없습니다.',
  upstream: '현황판 원본을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
  unknown: '현황판을 불러오지 못했습니다.',
};

const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString('ko-KR')}KB`;

export default function MarketingDashboardPanel() {
  const [dash, setDash] = useState<MarketingDashboard | null>(null);
  const [failure, setFailure] = useState<MarketingDashboardFailure | null>(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const next = await fetchMarketingDashboard();
      if (!mounted.current) return;
      setDash(next);
      setFailure(null);
    } catch (e) {
      if (!mounted.current) return;
      setFailure(e instanceof MarketingDashboardError ? e.reason : 'unknown');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }, []);

  // 자동 갱신은 두지 않는다 — 원본이 하루 1~2번 바뀐다. 60초마다 1.6MB를 다시 끌어오면
  // 폰에서 데이터만 태우고 새 숫자는 0이다.
  useEffect(() => { void load(); }, [load]);

  return (
    <section className="mx-auto max-w-5xl space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="break-keep">
          Aside가 하루 1~2번 올리는 보기 전용 현황판입니다. 숫자를 여기서 고칠 수는 없습니다.
        </span>
        {dash && (
          <span className="font-mono tabular-nums">
            {new Date(dash.fetchedAt).toLocaleString('ko-KR')} · {kb(dash.bytes)}
          </span>
        )}
        <button
          type="button" onClick={() => void load()} disabled={busy}
          className="ml-auto flex min-h-11 items-center gap-1 rounded-full px-3 font-bold hover:bg-muted disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden />
          새로 읽기
        </button>
      </div>

      {failure && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-10 text-center">
          <ShieldAlert className="h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground break-keep">{FAILURE_TEXT[failure]}</p>
          {failure !== 'forbidden' && (
            <Button variant="outline" className="min-h-11 px-6" onClick={() => void load()} disabled={busy}>
              다시 시도
            </Button>
          )}
        </div>
      )}

      {!failure && !dash && (
        <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center text-sm text-muted-foreground">
          불러오는 중…
        </div>
      )}

      {dash && !failure && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <iframe
            title="마케팅 현황판"
            srcDoc={dash.html}
            /* 🔴 빈 sandbox = 스크립트·폼·팝업·상위이동 전부 차단. 값을 추가하지 말 것. */
            sandbox=""
            referrerPolicy="no-referrer"
            loading="lazy"
            className="h-[calc(100dvh-220px)] min-h-[520px] w-full border-0 bg-card"
          />
        </div>
      )}

      <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground break-keep">
        <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
        10/14 본 구현(마케팅 탭 명세 v2)이 들어오면 이 화면은 그걸로 교체됩니다.
      </p>
    </section>
  );
}
