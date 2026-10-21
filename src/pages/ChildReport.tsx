/**
 * ChildReport — `/child-report` 「우리 아이 기질 리포트」 **스모크 랜딩 + 결제벽**(ADR-0070 · 결정 1-A·2-A).
 *
 * 흐름: 광고 → 인트로 → 열두 장면(한 페이지에 쭉) → **결제벽**(유형 이름·한 줄은 보여 주고 나머지는 잠근다)
 *       → 결제 시트(`CheckoutSheet variant="report"` — 로그인은 시트 안 카카오 1탭) → 토스 → `/payment/success`
 *       → `?paid=1` 로 돌아와 **리포트 전체**(유형 카드 · 두 축 · 같은 유형 비율 · 오늘 밤 · 강점/연습) + 맞춤 편지 예고.
 *
 * 퍼널(수요 원장 P1): `creport_view → started → done → paywall → paid`(마지막은 승인 착지가 쏜다) · `creport_type_*` · `creport_fit_*`.
 * 판정 숫자 = paid/view ≥3% 그린 · <2% kill — 결과를 본 뒤 통과선을 옮기지 않는다.
 *
 * 하지 않는 것:
 *  - 연락처·태어난 날짜·시각·나이를 받지 않는다(처리방침 §2 · L3). 납품은 **가입 이메일**로(결제에 로그인이 있다).
 *  - 답을 서버에 저장하지 않는다. 단계 이름만 센다(PII 0 — `clientFunnelStages.ts`). 답은 세션에만(왕복 복원용).
 *  - 동화책 입구를 두지 않는다(결정 3-A — 별도 주소라 측정을 안 흐린다). 책은 맞춤 편지 안에서만 말한다(P2).
 *  - 자동 생성 코드 0 — 맞춤 편지는 사람이 쓴다(`demand_gate` P1 이 `src/lib/report/`·`report-` Edge 를 막는다).
 *
 * 테마: 틀 화면이라 밤(DESIGN §3-N). 광고 링크 `littletale.co.kr/child-report?src=<꼬리표>`.
 * 그림·문안은 v1 초안이다 — 편집장 편집판 검수 대상(장면 그림은 양육 테스트 것을 빌렸다).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Download, Lock, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { Footer } from '@/components/Footer';
import { CheckoutSheet } from '@/components/CheckoutSheet';
import { useNightChrome } from '@/hooks/useNightChrome';
import { useAuth } from '@/hooks/useAuth';
import { captureFunnelSource, trackFunnel } from '@/lib/funnelClient';
import { supabase } from '@/integrations/supabase/client';
import { REPORT_CHECKOUT_PRODUCT } from '@/lib/checkoutProduct';
import { saveQuickPayAuto, takeQuickPayAuto } from '@/lib/quickPayAuto';
import { startKakaoForQuickPay } from '@/lib/quickPayLogin';
import {
  CHILD_AXES,
  CHILD_NAME_MAX,
  CHILD_POLE_SCORE,
  CHILD_QUESTIONS,
  CHILD_REPORTS,
  buildChildResult,
  childPolePercent,
  childTopic,
  normalizeChildName,
  readChildName,
  saveChildName,
  creportSampleSize,
  creportTypeShare,
  creportTypeStage,
  isChildReportPaid,
  markChildReportPaid,
  markChildReportPayReturn,
  readChildAnswers,
  saveChildAnswers,
  CREPORT_MIN_SAMPLE,
  type ChildAnswer,
  type ChildAnswers,
  type ChildQuestion,
  type ChildResult,
  type CreportTypeCounts,
} from '@/lib/childReport';
import { cn } from '@/lib/utils';

const TOTAL = CHILD_QUESTIONS.length;
const PAGE_URL = 'littletale.co.kr/child-report';
const RETURN_PATH = '/child-report?resume=1';
const PRICE_LABEL = `₩${REPORT_CHECKOUT_PRODUCT.price.toLocaleString('ko-KR')}`;

type Step = 'intro' | 'quiz' | 'wall' | 'report';

const ChildReport = () => {
  useNightChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  /* 왕복(카카오·토스)에서 돌아왔으면 세션의 답으로 이어 간다 — 열두 장면을 다시 묻지 않는다. */
  const [answers, setAnswers] = useState<Record<string, ChildAnswer>>(() => readChildAnswers(sessionStorage));
  /* [편집장 결정 1-Y] 아이 이름(별명) — 선택 · 세션에만 · 서버로 안 보낸다(`childReport.ts` 이름 절). */
  const [childName, setChildName] = useState<string>(() => readChildName(sessionStorage));
  const [paid, setPaid] = useState<boolean>(() => params.has('paid') || isChildReportPaid(sessionStorage));
  const [step, setStep] = useState<Step>(() => {
    const done = Object.keys(readChildAnswers(sessionStorage)).length >= TOTAL;
    if (done && (params.has('paid') || isChildReportPaid(sessionStorage))) return 'report';
    if (done && params.has('resume')) return 'wall';
    return 'intro';
  });
  const [sheetOpen, setSheetOpen] = useState(false);
  /* 카카오에서 돌아왔다 — 시트를 묻지 않고 결제창(`quickPayAuto` 표식, 15분 TTL). */
  const [autoPayKey] = useState(() => (params.has('resume') ? takeQuickPayAuto(sessionStorage, Date.now()) : null));
  const [resuming, setResuming] = useState(() => autoPayKey === 'report');
  const [counts, setCounts] = useState<CreportTypeCounts | null>(null);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    captureFunnelSource(location.search);
    void trackFunnel('creport_view');
    const prev = document.title;
    document.title = '우리 아이, 먼저 뛰어드는 편일까 지켜보는 편일까? · 2분 기질 리포트 — Little Tale';
    return () => { document.title = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);
  useEffect(() => { if (resuming) setSheetOpen(true); }, [resuming]);

  const answered = Object.keys(answers).length;
  const result = useMemo(() => (step === 'wall' || step === 'report' ? buildChildResult(answers as ChildAnswers) : null), [step, answers]);

  /* 결제벽에 닿는 순간이 「열두 장면 끝」이다 — 유형도 여기서 센다(변별 게이트는 결제와 무관하다). */
  useEffect(() => {
    if (step !== 'wall' || !result) return;
    void trackFunnel('creport_done');
    void trackFunnel(creportTypeStage(result.type));
  }, [step, result]);

  /* 리포트가 열리면 유형 분포를 한 번 읽는다 — 「참여한 아이 N명 중 같은 유형 X%」. 못 읽으면 그 줄만 비운다. */
  useEffect(() => {
    if (step !== 'report') return;
    let alive = true;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('parenting-test-stats', { body: { kind: 'creport' } });
        const c = (data as { counts?: unknown } | null)?.counts;
        if (alive && !error && c && typeof c === 'object') setCounts(c as CreportTypeCounts);
      } catch { /* 분포 없이 그린다 */ }
    })();
    return () => { alive = false; };
  }, [step]);

  const answer = useCallback((q: ChildQuestion, index: number, v: ChildAnswer) => {
    setAnswers((prev) => {
      if (Object.keys(prev).length === 0) void trackFunnel('creport_started');
      const next = { ...prev, [q.id]: v };
      saveChildAnswers(sessionStorage, next);
      if (Object.keys(next).length >= TOTAL) {
        window.setTimeout(() => setStep('wall'), 450);
      } else {
        const nextQ = CHILD_QUESTIONS.slice(index + 1).find((x) => !(x.id in next)) ?? CHILD_QUESTIONS.find((x) => !(x.id in next));
        if (nextQ) window.setTimeout(() => cardRefs.current[nextQ.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
      }
      return next;
    });
  }, []);

  const openWall = () => {
    void trackFunnel('creport_paywall');
    /* 🔴 결제창으로 떠나기 **전에** 표식을 세운다 — 승인 착지(`/payment/success`)가 책이 아니라 여기로 돌아오게. */
    markChildReportPayReturn(sessionStorage);
    setSheetOpen(true);
  };

  const onPaid = () => {
    /* mock(토스 키 없음) 경로만 여기로 온다 — 실결제는 `/payment/success` 가 `?paid=1` 로 돌려보낸다. */
    markChildReportPaid(sessionStorage);
    setSheetOpen(false);
    setPaid(true);
    setStep('report');
  };

  const restart = () => {
    setAnswers({});
    saveChildAnswers(sessionStorage, {});
    setChildName('');
    saveChildName(sessionStorage, '');
    setStep('intro');
  };
  const startQuiz = (name: string) => {
    const n = normalizeChildName(name);
    setChildName(n);
    saveChildName(sessionStorage, n);
    setStep('quiz');
  };

  return (
    <div className="theme-night min-h-[100dvh] bg-background font-sans text-foreground antialiased">
      {step === 'quiz' && (
        <div className="sticky top-0 z-20 border-b border-white/10 bg-background/90 backdrop-blur">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <ProgressStars total={TOTAL} current={Math.min(TOTAL, answered + 1)} className="gap-1" />
            <p className="text-sm font-semibold text-muted-foreground">{answered} / {TOTAL}</p>
          </div>
        </div>
      )}
      <main id="main" className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {step === 'intro' && <Intro initialName={childName} onStart={startQuiz} />}
        {step === 'quiz' && (
          <section className="flex flex-col gap-5" aria-label="열두 장면">
            {CHILD_QUESTIONS.map((q, i) => (
              <QuestionCard key={q.id} index={i} q={q} value={answers[q.id]} refCb={(el) => { cardRefs.current[q.id] = el; }} onPick={(v) => answer(q, i, v)} />
            ))}
            <p className="text-center text-sm text-muted-foreground break-keep">
              {answered < TOTAL ? (answered >= 6 ? `거의 다 왔어요. ${TOTAL - answered}장면만 더요.` : `${TOTAL - answered}장면만 더 고르면 우리 아이 유형이 나와요.`) : '유형을 찾는 중…'}
            </p>
          </section>
        )}
        {step === 'wall' && result && (
          <Wall result={result} name={childName} resuming={resuming} onPay={openWall} onRetry={restart} />
        )}
        {step === 'report' && result && paid && (
          <Report result={result} name={childName} counts={counts} onRetry={restart} />
        )}
      </main>
      <Footer />
      {(step === 'wall' || sheetOpen) && (
        <CheckoutSheet
          open={sheetOpen}
          onOpenChange={(o) => { setSheetOpen(o); if (!o) setResuming(false); }}
          variant="report"
          /* 책이 없다 — 시트가 `report` 면 부르지 않지만, 계약상 함수는 넘긴다(null = 책 없음). */
          resolveStoryId={() => null}
          /* 카카오 복귀는 방금 어른이 한 로그인이다(`PreviewStory` 의 1분 책과 같은 규율). 처음 열 때는 어른 확인을 받는다. */
          adultVerifiedInitially={resuming}
          loginFirst={!user ? {
            onKakao: async (productKey) => {
              saveQuickPayAuto(sessionStorage, productKey, Date.now());
              return startKakaoForQuickPay(RETURN_PATH);
            },
            onOtherLogin: () => { navigate(`/login?returnTo=${encodeURIComponent(RETURN_PATH)}`); },
          } : undefined}
          autoStartProductKey={autoPayKey === 'report' ? 'report' : null}
          onAutoStartSettled={() => setResuming(false)}
          onAlreadyPaid={() => { /* 리포트에는 409 가 없다(서버가 책 경로를 타지 않는다) */ }}
          onPaid={onPaid}
        />
      )}
    </div>
  );
};

export default ChildReport;

/* ───────────────────────────── 첫 화면 ───────────────────────────── */

const Intro = ({ initialName, onStart }: { initialName: string; onStart: (name: string) => void }) => {
  const [name, setName] = useState(initialName);
  return (
    <section className="flex flex-col gap-7">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-primary">2분 기질 리포트 · 4~8세</p>
        <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep sm:text-4xl">
          우리 아이, 먼저 뛰어드는 편일까 지켜보는 편일까?
        </h1>
        <p className="text-lg text-muted-foreground break-keep">12장면 · 2분 · 유형 4가지. 아이가 평소에 하는 쪽만 고르면 돼요.</p>
      </header>
      <ul className="grid grid-cols-4 gap-2" aria-label="네 가지 유형">
        {(['explorer', 'pioneer', 'artist', 'observer'] as const).map((t) => (
          <li key={t} className="flex flex-col items-center gap-1.5">
            <img src={CHILD_REPORTS[t].img} alt="" className="aspect-square w-full rounded-2xl object-cover" loading="eager" decoding="async" />
            <span className="text-center text-sm font-semibold break-keep">{CHILD_REPORTS[t].label}</span>
          </li>
        ))}
      </ul>
      <p className="text-base break-keep">좋은 기질·나쁜 기질은 없어요. 네 유형 모두의 강점과 그늘을 함께 봐요.</p>
      <div className="rounded-2xl bg-card p-5 shadow-sm">
        <p className="text-base font-semibold break-keep">받는 것</p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {['우리 아이 기질 유형 카드 한 장 (저장·공유)', '참여한 아이들 중 같은 유형이 몇 %인지', '오늘 밤 아이에게 그대로 해 볼 한 가지', '24시간 안에 이메일로 받는 맞춤 편지 — 사람이 읽고 써요'].map((t) => (
            <li key={t} className="flex gap-2 break-keep">
              <span aria-hidden className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      {/* [결정 1-Y] 이름은 선택 — 결과 카드·공유 문구에 들어간다. 세션에만 두고 서버로 보내지 않는다. */}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold break-keep">아이 이름이나 별명 <span className="font-normal text-muted-foreground">(선택 · 카드에 들어가요)</span></span>
        <input
          type="text"
          value={name}
          maxLength={CHILD_NAME_MAX}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
          placeholder="예: 서아"
          className="min-h-12 rounded-xl border border-border bg-card px-4 text-base text-foreground placeholder:text-muted-foreground"
        />
      </label>
      <div className="flex flex-col items-stretch gap-3">
        <Button size="xl" className="w-full font-extrabold" onClick={() => onStart(name)}>2분 만에 알아보기</Button>
        <p className="text-center text-sm text-muted-foreground break-keep">유형은 무료로 보여 드려요. 리포트 전체는 {PRICE_LABEL.replace('₩', '')}원, 한 번만 내요.</p>
      </div>
    </section>
  );
};

/* ───────────────────────────── 장면 카드 ───────────────────────────── */

const QuestionCard = ({
  index, q, value, onPick, refCb,
}: { index: number; q: ChildQuestion; value?: ChildAnswer; onPick: (v: ChildAnswer) => void; refCb: (el: HTMLElement | null) => void }) => (
  <article ref={refCb} className="overflow-hidden rounded-2xl bg-card shadow-sm" aria-label={`장면 ${index + 1}`}>
    <img src={q.img} alt="" className="aspect-square w-full object-cover" loading={index < 2 ? 'eager' : 'lazy'} decoding="async" />
    <div className="flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-primary">장면 {index + 1}</p>
      <h2 className="text-xl font-semibold leading-snug break-keep">{q.scene}</h2>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={q.scene}>
        {q.options.map((o, i) => {
          const v = CHILD_POLE_SCORE[o.pole];
          const on = value === v;
          return (
            <button
              key={o.label}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(v)}
              className={cn(
                'flex min-h-14 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-base transition-colors break-keep',
                on ? 'border-primary bg-primary/15 font-semibold' : value ? 'border-border bg-card opacity-60' : 'border-border bg-card hover:bg-muted/50',
              )}
            >
              <span aria-hidden className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold', on ? 'bg-primary text-hero-ink' : 'bg-muted/60')}>{i === 0 ? 'A' : 'B'}</span>
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  </article>
);

/* ───────────────────────────── 결제벽 — 유형은 보여 주고, 리포트는 잠근다 ───────────────────────────── */

const Wall = ({ result, name, resuming, onPay, onRetry }: { result: ChildResult; name: string; resuming: boolean; onPay: () => void; onRetry: () => void }) => {
  const { report, title } = result;
  return (
    <article className="flex flex-col gap-5" aria-label="우리 아이 유형">
      <section className="overflow-hidden rounded-3xl bg-card shadow-sm">
        <img src={report.img} alt="" className="aspect-square w-full object-cover" loading="eager" decoding="async" />
        <div className="flex flex-col gap-2 p-5">
          <p className="text-sm font-semibold text-primary">우리 아이 기질 카드</p>
          <h1 className="text-2xl font-bold leading-tight tracking-tight break-keep sm:text-3xl">{childTopic(name)} {title}</h1>
          <p className="text-base text-muted-foreground break-keep">{report.blurb}</p>
        </div>
      </section>
      {/* 잠긴 자리 — 무엇이 열리는지 **이름**만 보인다(16P 「무료는 전체의 5%」 프레임을 정직한 수치로). 흐린 가짜 본문을 깔지 않는다. */}
      <section className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-card p-5 shadow-sm" aria-label="리포트에 들어 있는 것">
        <h2 className="text-base font-semibold break-keep">지금 본 건 리포트의 첫 장이에요 — 다섯 장이 더 잠겨 있어요</h2>
        {[
          '두 축 그래프 — 우리 아이가 어디쯤 서 있는지 한 장에',
          '같은 유형 비율 — 참여한 아이들 중 같은 유형이 몇 %인지 (30명이 모이기 전엔 참여 수만 보여요)',
          '오늘 밤 한 가지 — 잠들기 전 그대로 해 볼 질문 두 개',
          '잘 자라고 있는 것과 다음 계단 — 지금 잘하는 것, 다음에 올라갈 것',
          '맞춤 편지 — 사람이 열두 장면을 읽고 써서 24시간 안에 가입 이메일로',
        ].map((t) => (
          <p key={t} className="flex items-start gap-2 text-base break-keep"><Lock aria-hidden className="mt-1 h-4 w-4 shrink-0 text-primary" />{t}</p>
        ))}
        <Button size="xl" className="mt-2 w-full font-extrabold" onClick={onPay} disabled={resuming}>
          {resuming ? '결제 창 여는 중…' : `${PRICE_LABEL.replace('₩', '')}원에 전부 열기`}
        </Button>
        <p className="text-center text-sm text-muted-foreground break-keep">구독 아님 · 자동결제 없음 · 리포트는 결제 즉시, 편지는 24시간 안에</p>
        <p className="text-center text-sm text-muted-foreground break-keep">그림책 한 권 값이에요.</p>
      </section>
      <p className="text-center text-xs text-muted-foreground break-keep">임상 검사나 진단이 아니에요. 동화를 만드는 사람들이 아이와 더 잘 지내려고 만든 성향 참고 자료예요.</p>
      <Button variant="ghost" className="self-center" onClick={onRetry}>처음부터 다시 해 보기</Button>
    </article>
  );
};

/* ───────────────────────────── 리포트 전체 (결제 뒤) ───────────────────────────── */

const Report = ({ result, name, counts, onRetry }: { result: ChildResult; name: string; counts: CreportTypeCounts | null; onRetry: () => void }) => {
  const { report, scores, second, edges, title, type } = result;
  const n = counts ? creportSampleSize(counts) : 0;
  const share = counts ? creportTypeShare(type, counts) : null;
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);

  /** 카드 PNG — 캔버스에 직접 그린다(양육 테스트 카드와 같은 방식 · 외부 라이브러리 0 · 색은 토큰에서). */
  const renderCard = useCallback(async (): Promise<Blob | null> => {
    const W = 1080; const H = 1350; const PAD = 80;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); if (!ctx) return null;
    const root = document.querySelector('.theme-night') ?? document.documentElement;
    const cs = getComputedStyle(root);
    const tok = (name: string, alpha?: number) => { const v = cs.getPropertyValue(name).trim(); return alpha === undefined ? `hsl(${v})` : `hsl(${v} / ${alpha})`; };
    const font = (weight: string, px: number) => `${weight} ${px}px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
    const wrap = (text: string, maxW: number): string[] => {
      const lines: string[] = []; let line = '';
      const push = (piece: string) => {
        const next = line ? `${line} ${piece}` : piece;
        if (ctx.measureText(next).width <= maxW) { line = next; return; }
        if (line) lines.push(line);
        line = '';
        if (ctx.measureText(piece).width <= maxW) { line = piece; return; }
        for (const ch of piece) { if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ''; } line += ch; }
      };
      for (const w of text.split(' ')) push(w);
      if (line) lines.push(line);
      return lines;
    };
    const bg = tok('--background');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const img = new Image(); img.src = report.img;
    await new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); });
    if (img.naturalWidth) ctx.drawImage(img, 0, 0, W, W);
    ctx.textAlign = 'center';
    const MAXW = W - PAD * 2;
    ctx.font = font('bold', 72); const titleLines = wrap(`${childTopic(name)} ${title}`, MAXW);
    const sub = share !== null ? `참여한 아이 ${n}명 중 같은 유형 ${share}%` : report.blurb;
    ctx.font = font('normal', 34); const subLines = wrap(sub, MAXW);
    ctx.font = font('bold', 38); const qLines = wrap(`오늘 밤: ${report.tonight.questions[0]}`, MAXW);
    const total = 92 + titleLines.length * 80 + 6 + subLines.length * 44 + 28 + qLines.length * 50;
    let y = Math.min(W - 110, H - 100 - total);
    const gradTop = Math.max(0, y - 150);
    const grad = ctx.createLinearGradient(0, gradTop, 0, W); grad.addColorStop(0, tok('--background', 0)); grad.addColorStop(0.55, tok('--background', 0.85)); grad.addColorStop(1, bg);
    ctx.fillStyle = grad; ctx.fillRect(0, gradTop, W, W - gradTop);
    ctx.fillStyle = tok('--primary'); ctx.font = font('bold', 34);
    ctx.fillText("OUR CHILD'S TEMPERAMENT", W / 2, y); y += 92;
    ctx.fillStyle = tok('--foreground'); ctx.font = font('bold', 72);
    for (const l of titleLines) { ctx.fillText(l, W / 2, y); y += 80; }
    y += 6;
    ctx.fillStyle = tok('--muted-foreground'); ctx.font = font('normal', 34);
    for (const l of subLines) { ctx.fillText(l, W / 2, y); y += 44; }
    y += 28;
    ctx.fillStyle = tok('--foreground'); ctx.font = font('bold', 38);
    for (const l of qLines) { ctx.fillText(l, W / 2, y); y += 50; }
    ctx.fillStyle = tok('--muted-foreground', 0.8); ctx.font = font('normal', 30);
    ctx.fillText(PAGE_URL, W / 2, H - 40);
    return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
  }, [report, title, share, n, name]);

  const save = async () => {
    if (busy) return; setBusy('save');
    try {
      const blob = await renderCard(); if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `littletale-child-${type}.png`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally { setBusy(null); }
  };
  const shareCard = async () => {
    if (busy) return; setBusy('share');
    try {
      const blob = await renderCard(); if (!blob) return;
      const file = new File([blob], `littletale-child-${type}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) await nav.share({ files: [file], title, text: `${childTopic(name)} '${report.label}'래요 🧸 너네 집 아이는? ${PAGE_URL}` });
      else await save();
    } catch { /* 공유 취소·미지원 */ } finally { setBusy(null); }
  };

  return (
    <article className="flex flex-col gap-5">
      <p className="text-base font-semibold text-primary break-keep">열렸어요. 오늘 밤 한 가지부터 보세요.</p>
      <section className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="우리 아이 유형 카드">
        <div className="relative">
          <img src={report.img} alt="" className="aspect-square w-full object-cover" loading="eager" decoding="async" />
          {result.absorbed && <span className="absolute left-3 top-3 rounded-full bg-primary px-3 py-1 text-sm font-bold text-hero-ink">푹 빠지는</span>}
        </div>
        <div className="flex flex-col gap-2 p-5">
          <p className="text-sm font-semibold text-primary">OUR CHILD'S TEMPERAMENT</p>
          <h1 className="text-2xl font-bold leading-tight tracking-tight break-keep sm:text-3xl">{childTopic(name)} {title}</h1>
          <p className="text-base text-muted-foreground break-keep">{report.blurb}</p>
          {counts && (
            <p className="mt-1 text-base break-keep">
              {share !== null
                ? <>우리 리포트에 참여한 아이 {n}명 중 같은 유형이 <b className="text-xl text-primary">{share}%</b></>
                : <>지금까지 {n}명이 참여했어요. {CREPORT_MIN_SAMPLE}명이 넘으면 같은 유형이 몇 %인지 보여 드려요.</>}
            </p>
          )}
          <div className="mt-2 flex gap-2">
            <Button variant="outline" className="min-h-11 flex-1" onClick={save} disabled={busy !== null}><Download aria-hidden />카드 저장</Button>
            <Button variant="outline" className="min-h-11 flex-1" onClick={shareCard} disabled={busy !== null}><Share2 aria-hidden />공유</Button>
          </div>
        </div>
      </section>

      {/* 맞춤 편지 예고 — 사람이 쓴다(P1 손 납품). 약속한 시간을 화면에 그대로 둔다. */}
      <section className="rounded-2xl border border-primary/40 bg-primary/10 p-5" aria-label="맞춤 편지">
        <h2 className="text-base font-semibold text-primary break-keep">맞춤 편지는 24시간 안에 가입 이메일로 보내 드려요</h2>
        <p className="mt-2 text-sm break-keep">열두 장면의 답을 사람이 읽고, 우리 아이에게 맞는 말과 하루 한 가지를 편지로 써요. 못 받으셨으면 아래 문의로 알려 주세요.</p>
      </section>

      <section className="rounded-2xl border border-primary/40 bg-card p-5 shadow-sm">
        <h2 className="text-base font-semibold text-primary break-keep">오늘 밤 한 가지</h2>
        <p className="mt-2 text-base break-keep">{report.tonight.lead}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {report.tonight.questions.map((q) => <li key={q} className="rounded-xl bg-primary/10 px-4 py-3 text-lg font-semibold break-keep">{q}</li>)}
        </ul>
      </section>

      <section className="rounded-2xl bg-card p-5 shadow-sm" aria-label="두 축의 위치">
        <ul className="flex flex-col gap-4">
          {CHILD_AXES.filter((a) => a.id !== 'focus').map((ax) => {
            const pct = childPolePercent(scores[ax.id]);
            return (
              <li key={ax.id} className="flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={cn('break-keep', pct < 50 ? 'font-semibold' : 'text-muted-foreground')}>{ax.low} {100 - pct}%</span>
                  <span className="font-semibold text-muted-foreground">{ax.label}</span>
                  <span className={cn('break-keep', pct >= 50 ? 'font-semibold' : 'text-muted-foreground')}>{ax.high} {pct}%</span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted/40" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${ax.label}: ${ax.high} ${pct}%`}>
                  <div className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(pct, 3)}%` }} />
                  <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-primary/10 p-3">
          <img src={CHILD_REPORTS[second].img} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" loading="lazy" decoding="async" />
          <p className="text-sm break-keep">
            {edges.length ? '가운데에 가까워요. ' : ''}가까운 다른 유형은 <b>{CHILD_REPORTS[second].label}</b>. 그쪽 질문도 하나 가져가 보세요: {CHILD_REPORTS[second].tonight.questions[0]}
          </p>
        </div>
      </section>

      <Fold title="잘 자라고 있는 것">{report.strength}</Fold>
      <Fold title="다음 계단">{report.practice}</Fold>

      <FitTap />

      <Button variant="ghost" className="self-center" onClick={onRetry}>다른 아이로 다시 해 보기</Button>
    </article>
  );
};

const Fold = ({ title, children }: { title: string; children: string }) => (
  <details className="group rounded-2xl bg-card p-5 shadow-sm">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold break-keep">
      {title}
      <ChevronDown aria-hidden className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" />
    </summary>
    <p className="mt-3 text-base leading-relaxed break-keep">{children}</p>
  </details>
);

/** 결과가 맞나요 — 수용도 게이트(맞아요 70% 이상 · 손 납품 품질의 자[尺]). 세션 1회. */
const FitTap = () => {
  const [fit, setFit] = useState<'yes' | 'no' | null>(null);
  const pick = (v: 'yes' | 'no') => {
    setFit(v);
    void trackFunnel(v === 'yes' ? 'creport_fit_yes' : 'creport_fit_no', 'creport_fit');
  };
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="결과가 맞나요">
      <p className="text-base font-semibold break-keep">이 결과, 우리 아이랑 맞나요?</p>
      {fit ? (
        <p className="text-sm text-muted-foreground break-keep">고마워요. 답이 모여 다음 아이의 결과가 더 정확해져요.</p>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" className="min-h-11 flex-1" onClick={() => pick('yes')}>맞아요</Button>
          <Button variant="outline" className="min-h-11 flex-1" onClick={() => pick('no')}>아니에요</Button>
        </div>
      )}
    </section>
  );
};
