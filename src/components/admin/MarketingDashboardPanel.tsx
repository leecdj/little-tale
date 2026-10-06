/**
 * MarketingDashboardPanel — `/admin` 「마케팅」. **보기 전용 임시 창구**를 탭 셋으로 가른다.
 *
 * 왜 iframe인가: 본문은 Aside가 R2 **공개 버킷**에 올리는 정적 HTML이다. 우리가 쓴 코드가
 * 아니고 공개 경로를 거치므로 **신뢰하지 않는다.** 우리 DOM에 주입하지 않고
 * (`dangerouslySetInnerHTML` = 우리 토큰·세션과 같은 문서 안에 남의 마크업을 넣는 것),
 * `sandbox` iframe에 격리한다.
 *
 * 🔴 sandbox 속성에 `allow-scripts`·`allow-same-origin`을 **넣지 말 것.** 둘 중 하나만 들어와도
 *    격리의 의미가 사라지고(같이 들어오면 sandbox 자체가 무력), 남의 HTML이 관리자 세션
 *    안에서 돌아간다. 가드: `supabase/functions/_shared/mktDashboardWiring.test.ts`.
 *
 * 🔴 **왜 한 장을 셋으로 가르나** (편집장 2026-10-07 「캘린더·할 일 등 3개 탭으로 구분해」):
 *    받은 HTML은 절이 열두 개 넘는 한 장이라 스크롤만 길다. 저자도 같은 셋으로 생각하고
 *    썼다 — 그 파일에 이미 「오늘·캘린더·주간 리뷰」라는 **정적 띠**가 들어 있다(눌리지 않는
 *    장식). 우리는 그 띠를 걷어내고 **진짜 탭**을 준다. 분류 규칙은 `marketingSections.ts`.
 *    가르기가 실패하면(저자가 제목을 바꾸면) **통째로 한 덩이**로 떨어진다 — 지금보다
 *    나빠지지 않는다.
 *
 * 2026-10-14 본 구현(명세 v2)으로 교체된다. DESIGN.md 준수: 토큰만 · 이모지 0(lucide).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  fetchMarketingDashboard, MarketingDashboardError,
  type MarketingDashboard, type MarketingDashboardFailure,
} from '@/lib/marketingDashboard';
import {
  MKT_TABS, classifyHeading, classifyTopClass, isDropped, isUsableSplit, type MktTabId,
} from '@/lib/marketingSections';

/** 사유별 안내. 「깨졌다」와 「아직 연결 안 됨」을 섞으면 런칭 주에 오진한다. */
const FAILURE_TEXT: Record<MarketingDashboardFailure, string> = {
  not_configured: '아직 연결되지 않았습니다 — 주소 비밀값(MKT_DASHBOARD_URL)이 설정되면 보입니다.',
  forbidden: '접근 권한이 없습니다.',
  upstream: '현황판 원본을 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
  unknown: '현황판을 불러오지 못했습니다.',
};

const kb = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString('ko-KR')}KB`;

type Split = { parts: Record<MktTabId, string> | null; whole: string };

/**
 * 받은 한 장을 탭별 srcdoc 셋으로 가른다. 실패는 전부 `parts: null`(= 통째로 한 덩이)로 접는다.
 * 🔴 저자의 `<style>`을 그대로 들고 간다 — 안 가져오면 탭마다 스타일 없는 날것이 뜬다.
 */
function splitDocument(html: string): Split {
  const whole = html;
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const page = doc.querySelector('.page') ?? doc.body;
    if (!page) return { parts: null, whole };

    const style = Array.from(doc.querySelectorAll('head style')).map((s) => s.outerHTML).join('');
    const buckets: Record<MktTabId, string[]> = { today: [], calendar: [], review: [] };
    const counts: Record<MktTabId, number> = { today: 0, calendar: 0, review: 0 };

    const place = (el: Element) => {
      const cls = el.classList[0] ?? '';
      if (isDropped(cls)) return;
      const heading = el.querySelector('h2')?.textContent ?? '';
      const tab = (heading && classifyHeading(heading)) ?? classifyTopClass(cls);
      if (!tab) return;
      buckets[tab].push(el.outerHTML);
      counts[tab] += 1;
    };

    // 저자는 일부 절을 `.cols` 안에 2단으로 묶는다 — 한 단계만 들어가 본다.
    for (const el of Array.from(page.children)) {
      if (el.classList.contains('cols')) {
        for (const col of Array.from(el.children)) {
          for (const inner of Array.from(col.children)) place(inner);
        }
      } else {
        place(el);
      }
    }
    if (!isUsableSplit(counts)) return { parts: null, whole };

    const head = `<!doctype html><html lang="ko"><head><meta charset="utf-8">`
      + `<meta name="viewport" content="width=device-width,initial-scale=1">${style}</head>`;
    const wrap = (body: string) => `${head}<body><div class="page">${body}</div></body></html>`;
    return {
      parts: {
        today: wrap(buckets.today.join('')),
        calendar: wrap(buckets.calendar.join('')),
        review: wrap(buckets.review.join('')),
      },
      whole,
    };
  } catch {
    return { parts: null, whole };
  }
}

export default function MarketingDashboardPanel() {
  const [dash, setDash] = useState<MarketingDashboard | null>(null);
  const [failure, setFailure] = useState<MarketingDashboardFailure | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<MktTabId>('today');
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

  // 🔴 1.6MB 파싱은 한 번만. 탭을 누를 때마다 다시 하면 폰에서 눈에 띄게 끊긴다.
  const split = useMemo(() => (dash ? splitDocument(dash.html) : null), [dash]);
  const srcDoc = split ? (split.parts ? split.parts[tab] : split.whole) : '';

  /*
   * 🔴 폭을 묶지 않는다 — 편집장 2026-10-07 「그 안에 공간에 두지 말고 더 넓게 쓰도록」.
   * 본문은 Aside가 2단으로 짠 현황판이라 1024px에 가두면 두 단이 서로 밀려 세로로 길어진다.
   * 넓은 화면에서는 왼쪽 세로 메뉴를 뺀 나머지를 **전부** 쓴다.
   */
  return (
    <section className="w-full space-y-3 px-3 py-4 sm:px-4">
      {/**
       * 🔴 **위 탭과 다른 모양이어야 한다.** 같은 알약을 두 줄로 쌓으면 어느 쪽이 상위인지
       * 눈이 못 가른다. 위(제품 탭)는 채운 알약, 여기(현황판 안)는 **밑줄**로 — 위계를
       * 굵기가 아니라 형태로 말한다(DESIGN §2 「위계를 굵기에만 의존하지 마라」).
       */}
      {dash && split?.parts && (
        <div className="flex items-center gap-1 border-b border-border" role="tablist" aria-label="마케팅 현황판">
          {MKT_TABS.map(({ id, label }) => (
            <button
              key={id} type="button" role="tab" aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`-mb-px min-h-11 border-b-2 px-3.5 text-[13px] font-bold transition-colors ${
                tab === id
                  ? 'border-primary text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="break-keep">
          Aside가 하루 1~2번 올리는 보기 전용 현황판입니다. 숫자를 여기서 고칠 수는 없습니다.
        </span>
        {dash && (
          <span className="font-mono tabular-nums">
            {new Date(dash.fetchedAt).toLocaleString('ko-KR')} · {kb(dash.bytes)}
          </span>
        )}
        {dash && split && !split.parts && (
          <span className="text-foreground">탭으로 가르지 못해 통째로 보여줍니다(원본 제목이 바뀐 듯합니다).</span>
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
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-12 text-center">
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
        <div className="rounded-2xl border border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
          불러오는 중…
        </div>
      )}

      {dash && !failure && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <iframe
            key={tab}
            title={`마케팅 현황판 — ${MKT_TABS.find((t) => t.id === tab)?.label ?? ''}`}
            srcDoc={srcDoc}
            /* 🔴 빈 sandbox = 스크립트·폼·팝업·상위이동 전부 차단. 값을 추가하지 말 것. */
            sandbox=""
            referrerPolicy="no-referrer"
            /*
             * 264px = 이 화면에서 iframe 위아래가 쓰는 세로(탭 줄·메타 줄·꼬리 안내·여백).
             * 🔴 어림으로 정하지 않았다 — 1024·1280·1440 세 폭에서 `pageH - iframeH`가 전부
             *    264로 같았다(브라우저 실측 2026-10-07). 종전 170은 아래 줄을 못 넣은 값이라
             *    어느 폭에서나 페이지 스크롤이 94px 남았다(검수 지적).
             * ⚠️ 화면 세로가 824px 밑이면 `min-h`(560)가 이겨 스크롤이 조금 남는다
             *    (실측: 1024×768 56px · 1280×800 24px · 390×844 97px). 일부러 그렇게 둔다 —
             *    현황판 본문을 560px 밑으로 눌러 두 단이 서로 밀리는 것보다 낫다.
             *    1440×900에서는 정확히 맞는다(페이지 900 = 화면 900).
             */
            className="h-[calc(100dvh-264px)] min-h-[560px] w-full border-0 bg-card"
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
