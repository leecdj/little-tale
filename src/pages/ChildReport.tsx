/**
 * ChildReport — `/child-report` 「우리 아이 기질 리포트」 **무료 리드 마그넷**(ADR-0071 · 2026-10-21).
 *
 * [2026-10-21 벤치마크 회신 E1-A·E2-A·E3-A·E4-B·E5-B] 실측 벤치마크(Interact · Your Parenting Mojo · 푸망 · 16Personalities)를 따라 다시 지었다.
 *  - 첫 화면 제목 = 질문 하나: «우리 아이에게 지금 필요한 건 뭘까요?» (E4-B)
 *  - 질문 = **한 화면 한 장면** + n/12 + 주어가 박힌 머리줄(«서아는 이럴 때 어떻게 하나요?») (E3-A — 셋 다 이렇게 한다)
 *  - 결과 = 푸망식 **키워드 그림 한 장**(유형 이름 두 단어 + 키워드 여섯) + 16P·Interact식 **장 셋**
 *    (이런 아이예요 / 이럴 땐 이렇게 / 지금 키워 주면 좋은 것) → 그 «배울 것»에 맞춘 동화 주제로 책을 연다 (E2-A · E1-A 교육 프레임)
 *  - **카카오 로그인 1탭**이 장 둘째부터를 연다 (E5-B — Mojo식 리드 수집을 새 개인정보 수집 없이: 가입 정보 범위)
 *  - 책 버튼: 주 = «{이름}와 직접 만들기 · 15분», 보조 = «오늘 밤 1분 맛보기» (1분은 맛보기로 — 편집장 2026-10-21)
 *
 * 퍼널: `creport_view → started → done → gate_shown → login_clicked → unlocked → cta_clicked | cta_quick` · `creport_type_*` · `creport_fit_*`.
 *
 * 하지 않는 것:
 *  - 연락처·태어난 날짜·시각·나이를 받지 않는다(처리방침 §2 · L3). 로그인은 기존 카카오 가입 그대로다.
 *  - 답·유형을 서버에 저장하지 않는다. 단계 이름만 센다(PII 0). 답은 세션에만 — 카카오 왕복도 세션으로 넘는다.
 *  - 아이를 줄 세우지 않는다(«같은 유형 %»는 30명이 넘을 때만, 그 전엔 줄 자체를 숨긴다).
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, ChevronLeft, Download, Lock, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/Footer';
import { TermsClickNotice } from '@/components/TermsConsent';
import { FreeBookLine } from '@/components/FreeBookLine';
import { PoleMeter } from '@/components/PoleMeter';
import { useNightChrome } from '@/hooks/useNightChrome';
import { useAuth } from '@/hooks/useAuth';
import { captureFunnelSource, trackFunnel } from '@/lib/funnelClient';
import { supabase } from '@/integrations/supabase/client';
import { saveQuestHandoff } from '@/lib/questHandoff';
import { startKakaoForQuickPay } from '@/lib/quickPayLogin';
import {
  CHILD_AXES,
  CHILD_NAME_MAX,
  CHILD_POLE_SCORE,
  CHILD_QUESTIONS,
  CHILD_REPORTS,
  buildChildResult,
  childPolePercent,
  childQuotes,
  childSubject,
  childTopic,
  normalizeChildName,
  readChildName,
  saveChildName,
  creportSampleSize,
  creportTypeShare,
  creportTypeStage,
  readChildAnswers,
  saveChildAnswers,
  type ChildAnswer,
  type ChildAnswers,
  type ChildQuestion,
  type ChildResult,
  type CreportTypeCounts,
} from '@/lib/childReport';
import { cn } from '@/lib/utils';

const TOTAL = CHILD_QUESTIONS.length;
const PAGE_URL = 'littletale.co.kr/child-report';
/** 카카오 로그인 왕복의 착지 — 세션의 답으로 리포트를 다시 연다. */
const LOGIN_RETURN_PATH = '/child-report?saved=1';
/**
 * 책 버튼이 보내는 곳 — [E1-A] 기본 랜딩(«아이가 직접 만드는, 내 아이만의 동화책»). 옛 L11 «마음 듣기»(`?lp=k`)는 속마음 프레임이라 뺐다.
 * 랜딩은 `questHandoff` 표식을 보고 퀘스트 시트를 바로 연다 — 주제가 정해져 있으면 ★2(주인공, 이름 채움)부터.
 */
export const CHILD_REPORT_CTA_PATH = '/';

type Step = 'intro' | 'quiz' | 'report';

/** 이름이 있으면 「서아와」/「민준이와」, 없으면 「아이와」. */
const withChild = (name: string) => {
  const t = childTopic(name);
  if (t === '우리 아이는') return '아이와';
  return t.endsWith('이는') ? `${t.slice(0, -2)}이와` : `${t.slice(0, -1)}와`;
};

const ChildReport = () => {
  useNightChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoggedIn, loading: authLoading } = useAuth();
  /* 같은 탭에서 다시 열면(책 보고 뒤로 · 카카오 왕복) 세션의 답으로 리포트를 이어 보여 준다 — 열두 장면을 다시 묻지 않는다. */
  const [answers, setAnswers] = useState<Record<string, ChildAnswer>>(() => readChildAnswers(sessionStorage));
  /* [편집장 결정 1-Y] 아이 이름(별명) — 선택 · 세션에만 · 서버로 안 보낸다(`childReport.ts` 이름 절). */
  const [childName, setChildName] = useState<string>(() => readChildName(sessionStorage));
  const [step, setStep] = useState<Step>(() => (Object.keys(readChildAnswers(sessionStorage)).length >= TOTAL ? 'report' : 'intro'));
  const [qi, setQi] = useState(0);
  const [counts, setCounts] = useState<CreportTypeCounts | null>(null);

  useEffect(() => {
    captureFunnelSource(location.search);
    void trackFunnel('creport_view');
    const prev = document.title;
    document.title = '우리 아이에게 지금 필요한 건 뭘까요? · 2분 기질 리포트 — Little Tale';
    return () => { document.title = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [step, qi]);

  const result = useMemo(() => (step === 'report' ? buildChildResult(answers as ChildAnswers) : null), [step, answers]);

  /* 카카오에서 돌아와 로그인이 확인되면 «열림»을 센다(세션 1회 — 퍼널 카운터가 중복을 접는다). */
  useEffect(() => {
    if (step === 'report' && isLoggedIn && new URLSearchParams(location.search).has('saved')) void trackFunnel('creport_unlocked');
  }, [step, isLoggedIn, location.search]);

  /* 리포트가 열리면 유형 분포를 한 번 읽는다 — 30명이 넘을 때만 «같은 유형 X%». 못 읽으면 그 줄을 안 그린다. */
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
        /* 「열두 장면 끝」은 여기서 한 번만 센다 — 같은 탭에서 리포트를 다시 열 때 또 쏘지 않게. 유형도 여기서. */
        if (Object.keys(prev).length < TOTAL) {
          void trackFunnel('creport_done');
          void trackFunnel(creportTypeStage(buildChildResult(next as ChildAnswers).type));
        }
        window.setTimeout(() => setStep('report'), 300);
      } else {
        const nextIdx = CHILD_QUESTIONS.findIndex((x, i) => i > index && !(x.id in next));
        window.setTimeout(() => setQi(nextIdx >= 0 ? nextIdx : CHILD_QUESTIONS.findIndex((x) => !(x.id in next))), 250);
      }
      return next;
    });
  }, []);

  const goBook = (mode: 'together' | 'quick') => {
    if (!result) return;
    void trackFunnel(mode === 'together' ? 'creport_cta_clicked' : 'creport_cta_quick');
    /* 랜딩 첫 화면이 아니라 퀘스트 시트로 곧장 — 주제(«지금 키워 주면 좋은 것»)를 고른 채 ★2부터, 이름 채움(`questHandoff.ts`). */
    const report = result.report;
    saveQuestHandoff(sessionStorage, { name: childName, from: 'creport', theme: report.grow.theme, mode }, Date.now());
    navigate(CHILD_REPORT_CTA_PATH);
  };

  const [loginFailed, setLoginFailed] = useState(false);
  const login = async () => {
    void trackFunnel('creport_login_clicked');
    setLoginFailed(false);
    /* [검수 경고 5] 떠나지 못하면 false — 말없이 멈추지 않게 한 줄 알린다. */
    if (!(await startKakaoForQuickPay(LOGIN_RETURN_PATH))) setLoginFailed(true);
  };

  const restart = () => {
    setAnswers({});
    saveChildAnswers(sessionStorage, {});
    setChildName('');
    saveChildName(sessionStorage, '');
    setQi(0);
    setStep('intro');
  };
  const startQuiz = (name: string) => {
    const n = normalizeChildName(name);
    setChildName(n);
    saveChildName(sessionStorage, n);
    setQi(0);
    setStep('quiz');
  };

  return (
    <div className="theme-night min-h-[100dvh] bg-background font-sans text-foreground antialiased">
      <main id="main" className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {step === 'intro' && <Intro initialName={childName} onStart={startQuiz} />}
        {step === 'quiz' && (
          <QuestionScreen
            index={qi} name={childName} q={CHILD_QUESTIONS[qi]} value={answers[CHILD_QUESTIONS[qi].id]}
            onPick={(v) => answer(CHILD_QUESTIONS[qi], qi, v)}
            onBack={() => (qi > 0 ? setQi(qi - 1) : setStep('intro'))}
          />
        )}
        {step === 'report' && result && (
          <Report
            result={result} name={childName} counts={counts} quotes={childQuotes(answers as ChildAnswers)}
            unlocked={isLoggedIn} authLoading={authLoading}
            onLogin={login} loginFailed={loginFailed} onBook={goBook} onParentTest={() => navigate('/parenting-test')} onRetry={restart}
          />
        )}
      </main>
      <Footer />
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
        <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep sm:text-4xl">우리 아이에게 지금 필요한 건 뭘까요?</h1>
        <p className="text-lg text-muted-foreground break-keep">열두 장면에서 우리 아이가 평소에 하는 쪽만 고르면, 기질과 지금 키워 주면 좋은 것을 알려 드려요.</p>
      </header>
      <ul className="grid grid-cols-4 gap-2" aria-label="네 가지 유형">
        {(['explorer', 'pioneer', 'artist', 'observer'] as const).map((t) => (
          <li key={t} className="flex flex-col items-center gap-1.5">
            <img src={CHILD_REPORTS[t].img} alt="" className="aspect-square w-full rounded-2xl object-cover" loading="eager" decoding="async" />
            <span className="text-center text-sm font-semibold break-keep">{CHILD_REPORTS[t].label}</span>
          </li>
        ))}
      </ul>
      <div className="rounded-2xl bg-card p-5 shadow-sm">
        <p className="text-base font-semibold break-keep">받는 것</p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {['우리 아이 기질 카드 — 키워드 여섯 개로 한 장에', '이런 아이예요 · 이럴 땐 이렇게 말해 주세요', '지금 키워 주면 좋은 것', '그 주제를 다룬, 아이가 직접 만드는 동화'].map((t) => (
            <li key={t} className="flex gap-2 break-keep">
              <span aria-hidden className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      {/* [결정 1-Y] 이름은 선택 — 질문 머리줄·결과 카드에 들어간다. 세션에만 두고 서버로 보내지 않는다. */}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold break-keep">아이 이름이나 별명 <span className="font-normal text-muted-foreground">(선택)</span></span>
        <input
          type="text" value={name} maxLength={CHILD_NAME_MAX} autoComplete="off"
          onChange={(e) => setName(e.target.value)} placeholder="예: 서아"
          className="min-h-12 rounded-xl border border-border bg-card px-4 text-base text-foreground placeholder:text-muted-foreground"
        />
      </label>
      <div className="flex flex-col items-stretch gap-3">
        <Button size="xl" className="w-full font-extrabold" onClick={() => onStart(name)}>2분 만에 알아보기</Button>
        <p className="text-center text-sm text-muted-foreground break-keep">무료 · 가입 없이 시작해요</p>
      </div>
    </section>
  );
};

/* ───────────────────────────── 질문 — 한 화면 한 장면 (E3-A) ───────────────────────────── */

const QuestionScreen = ({
  index, name, q, value, onPick, onBack,
}: { index: number; name: string; q: ChildQuestion; value?: ChildAnswer; onPick: (v: ChildAnswer) => void; onBack: () => void }) => (
  <section className="flex flex-col gap-4" aria-label={`장면 ${index + 1}`}>
    <div className="flex items-center justify-between gap-3">
      <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-1 text-sm text-muted-foreground" aria-label="이전 장면"><ChevronLeft aria-hidden className="h-5 w-5" />이전</button>
      <p className="text-sm font-semibold text-muted-foreground tabular-nums">{index + 1} / {TOTAL}</p>
    </div>
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/40" aria-hidden>
      <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${((index + 1) / TOTAL) * 100}%` }} />
    </div>
    <article className="overflow-hidden rounded-2xl bg-card shadow-sm">
      <img src={q.img} alt="" className="aspect-square w-full object-cover" loading="eager" decoding="async" />
      <div className="flex flex-col gap-3 p-4">
        {/* 주어를 문장 위에 박는다 — 누구 얘기인지 질문 안에서 보이게(벤치마크: «Your child wakes up…»). */}
        <p className="text-base font-semibold text-primary break-keep">{childTopic(name)} 이럴 때 어떻게 하나요?</p>
        <h1 className="text-xl font-semibold leading-snug break-keep">{q.scene}</h1>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label={q.scene}>
          {q.options.map((o) => {
            const v = CHILD_POLE_SCORE[o.pole];
            const on = value === v;
            return (
              <button
                key={o.label} type="button" role="radio" aria-checked={on} onClick={() => onPick(v)}
                className={cn('flex min-h-14 w-full items-center rounded-xl border px-4 py-3 text-left text-base transition-colors break-keep',
                  on ? 'border-primary bg-primary/15 font-semibold' : 'border-border bg-card hover:bg-muted/50')}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  </section>
);

/* ───────────────────────────── 결과 (E2-A) ───────────────────────────── */

const Report = ({
  result, name, counts, quotes, unlocked, authLoading, onLogin, loginFailed, onBook, onParentTest, onRetry,
}: {
  result: ChildResult; name: string; counts: CreportTypeCounts | null; quotes: { scene: string; choice: string }[]; unlocked: boolean; authLoading: boolean;
  onLogin: () => void; loginFailed: boolean; onBook: (mode: 'together' | 'quick') => void; onParentTest: () => void; onRetry: () => void;
}) => {
  const { report, title, type, keywords } = result;
  const n = counts ? creportSampleSize(counts) : 0;
  const share = counts ? creportTypeShare(type, counts) : null;
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);
  const heading = `${childTopic(name)} ${title}`;

  /* 잠긴 칸이 처음 보였을 때(세션 1회). 로그인 확인 중엔 세지 않는다 — 깜박임으로 잘못 세지 않게. */
  useEffect(() => { if (!authLoading && !unlocked) void trackFunnel('creport_gate_shown'); }, [authLoading, unlocked]);

  /** 결과 그림 — 캔버스에 직접 그린다(외부 라이브러리 0 · 색은 토큰에서). 푸망식: 이름 + 키워드 여섯 칸. */
  const renderCard = useCallback(async (): Promise<Blob | null> => {
    const W = 1080; const H = 1350; const PAD = 72;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); if (!ctx) return null;
    const root = document.querySelector('.theme-night') ?? document.documentElement;
    const cs = getComputedStyle(root);
    const tok = (v: string, alpha?: number) => { const x = cs.getPropertyValue(v).trim(); return alpha === undefined ? `hsl(${x})` : `hsl(${x} / ${alpha})`; };
    const font = (weight: string, px: number) => `${weight} ${px}px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
    ctx.fillStyle = tok('--background'); ctx.fillRect(0, 0, W, H);
    const img = new Image(); img.src = report.img;
    await new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); });
    const IMG_H = 620;
    if (img.naturalWidth) { const s = Math.max(W / img.naturalWidth, IMG_H / img.naturalHeight); const w = img.naturalWidth * s; const h = img.naturalHeight * s; ctx.drawImage(img, (W - w) / 2, (IMG_H - h) / 2, w, h); }
    ctx.textAlign = 'center';
    let y = IMG_H + 80;
    ctx.fillStyle = tok('--primary'); ctx.font = font('bold', 34); ctx.fillText('우리 아이 기질 카드', W / 2, y); y += 84;
    ctx.fillStyle = tok('--foreground'); ctx.font = font('bold', 70); ctx.fillText(heading, W / 2, y, W - PAD * 2); y += 56;
    const CW = (W - PAD * 2 - 24 * 2) / 3; const CH = 120;
    keywords.forEach((k, i) => {
      const cx = PAD + (i % 3) * (CW + 24); const cy = y + Math.floor(i / 3) * (CH + 24);
      ctx.fillStyle = tok('--primary', 0.16); ctx.beginPath(); ctx.roundRect(cx, cy, CW, CH, 24); ctx.fill();
      ctx.fillStyle = tok('--foreground'); ctx.font = font('bold', 34); ctx.fillText(k, cx + CW / 2, cy + CH / 2 + 12, CW - 24);
    });
    ctx.fillStyle = tok('--muted-foreground', 0.85); ctx.font = font('normal', 30); ctx.fillText(PAGE_URL, W / 2, H - 40);
    return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
  }, [report, heading, keywords]);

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
      {/* ① 결과 그림 한 장 — 이름 두 단어 + 키워드 여섯(푸망식). 저장·공유가 곧 광고다. */}
      <section className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="우리 아이 기질 카드">
        <img src={report.img} alt="" className="aspect-[4/3] w-full object-cover" loading="eager" decoding="async" />
        <div className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-primary">우리 아이 기질 카드</p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep">{heading}</h1>
          </div>
          <ul className="grid grid-cols-3 gap-2" aria-label="키워드">
            {keywords.map((k) => <li key={k} className="flex min-h-14 items-center justify-center rounded-xl bg-primary/15 px-2 py-2 text-center text-sm font-semibold break-keep">{k}</li>)}
          </ul>
          {share !== null && (
            <p className="text-sm text-muted-foreground break-keep">참여한 아이 {n.toLocaleString('ko-KR')}명 중 같은 유형 <b className="text-primary">{share}%</b></p>
          )}
          <div className="flex gap-2">
            <Button variant="outline" className="min-h-11 flex-1" onClick={save} disabled={busy !== null}><Download aria-hidden />카드 저장</Button>
            <Button variant="outline" className="min-h-11 flex-1" onClick={shareCard} disabled={busy !== null}><Share2 aria-hidden />공유</Button>
          </div>
        </div>
      </section>

      {/* ② 이런 아이예요 — 관찰 가능한 행동 셋(무료). */}
      <Chapter no={1} title="이런 아이예요">
        {/* [PR2 #4] 고르신 장면을 다시 — «우리 애 얘기다». 저장하지 않는다. */}
        {quotes.length > 0 && (
          <ul className="flex flex-col gap-3" aria-label="고르신 장면">
            {quotes.map((q) => (
              <li key={q.scene} className="flex flex-col gap-1 rounded-xl bg-primary/10 px-4 py-3">
                <p className="text-sm text-muted-foreground break-keep">{q.scene}</p>
                <p className="text-base font-semibold break-keep">{q.choice}</p>
              </li>
            ))}
          </ul>
        )}
        {/* [PR2 #5] 축 막대 — 같은 유형이어도 강도가 다르게 보이게. 가운데 가까우면 «두 모습이 다 있어요». */}
        <ul className="flex flex-col gap-4">
          {CHILD_AXES.filter((a) => a.id !== 'focus').map((ax) => (
            <li key={ax.id} className="flex flex-col gap-1">
              <PoleMeter label={ax.label} low={ax.low} high={ax.high} pct={childPolePercent(result.scores[ax.id])} />
              {result.edges.includes(ax.id) && <p className="text-sm text-muted-foreground break-keep">두 모습이 다 있어요.</p>}
            </li>
          ))}
        </ul>
        <ul className="flex flex-col gap-2">
          {report.traits.map((t) => <li key={t} className="flex gap-2 text-base break-keep"><span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{t}</li>)}
        </ul>
      </Chapter>

      {unlocked ? (
        <>
          {/* ③ 이럴 땐 이렇게 — 상황 셋 × 한 마디. */}
          <Chapter no={2} title="이럴 땐 이렇게 말해 주세요">
            <ul className="flex flex-col gap-3">
              {report.tips.map((t) => (
                <li key={t.when} className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-muted-foreground break-keep">{t.when}</p>
                  <p className="rounded-xl bg-primary/10 px-4 py-3 text-base font-semibold break-keep">{t.say}</p>
                </li>
              ))}
            </ul>
          </Chapter>

          {/* ④ 지금 키워 주면 좋은 것 → 그걸 배우는 동화(E1-A 교육 프레임). */}
          <section className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-5" aria-label="지금 키워 주면 좋은 것">
            <p className="text-sm font-semibold text-primary">3 · 지금 키워 주면 좋은 것</p>
            <h2 className="text-2xl font-bold leading-snug break-keep">{report.grow.need}</h2>
            {/* [검수 차단 2] «…마음로» 조사 오류 — 주제 이름 뒤에 조사를 붙이지 않는 꼴로. 효과 단정(«배워요»)도 뺐다. */}
            <p className="text-sm font-semibold text-muted-foreground break-keep">이어 줄 동화 주제 · {report.grow.themeLabel}</p>
            <p className="text-base break-keep">{childSubject(name)} 주인공이 되어 갈림길마다 직접 고르며 만드는, 하나뿐인 동화예요. 한국어로도, 영어로도.</p>
            <Button size="xl" className="w-full font-extrabold" onClick={() => onBook('together')}><BookOpen aria-hidden />{withChild(name)} 직접 만들기 · 15분</Button>
            <Button variant="outline" className="min-h-12 w-full" onClick={() => onBook('quick')}>1분 만에 만들어 보기</Button>
            <FreeBookLine />
          </section>
        </>
      ) : (
        /* [E5-B] 장 둘째부터는 카카오 로그인 1탭 뒤 — Mojo가 이메일을 받는 자리. 새 개인정보는 받지 않는다(가입 정보 범위). */
        <section className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-card p-5 shadow-sm" aria-label="나머지 리포트">
          <h2 className="text-lg font-semibold break-keep">나머지 리포트는 카카오로 한 번에 열려요</h2>
          {['이럴 땐 이렇게 말해 주세요 — 상황 세 가지', '지금 키워 주면 좋은 것', '그 주제를 다룬, 아이가 직접 만드는 동화'].map((t) => (
            <p key={t} className="flex items-start gap-2 text-base break-keep"><Lock aria-hidden className="mt-1 h-4 w-4 shrink-0 text-primary" />{t}</p>
          ))}
          <Button size="xl" className="mt-1 w-full font-extrabold" onClick={onLogin} disabled={authLoading}>카카오로 계속하기</Button>
          {loginFailed && <p role="alert" className="text-center text-sm text-destructive break-keep">카카오로 넘어가지 못했어요. 잠시 뒤 다시 눌러 주세요.</p>}
          <TermsClickNotice action="누르면" />
        </section>
      )}

      <FitTap />

      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="엄마 유형도 알아보기">
        <p className="text-base font-semibold break-keep">엄마는 어떤 편일까요?</p>
        <p className="text-sm text-muted-foreground break-keep">열두 장면 · 2분. 아이 유형과 나란히 놓고 보세요.</p>
        <Button variant="outline" className="min-h-11 w-full" onClick={onParentTest}>엄마 유형도 알아보기</Button>
      </section>

      <p className="text-center text-xs text-muted-foreground break-keep">임상 검사나 진단이 아니에요. 동화를 만드는 사람들이 아이와 더 잘 지내려고 만든 성향 참고 자료예요.</p>
      <Button variant="ghost" className="self-center" onClick={onRetry}>다른 아이로 다시 해 보기</Button>
    </article>
  );
};

const Chapter = ({ no, title, children }: { no: number; title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm">
    <h2 className="text-lg font-semibold break-keep"><span className="mr-2 text-primary">{no}</span>{title}</h2>
    {children}
  </section>
);

/** 결과가 맞나요 — 수용도 게이트(맞아요 70% 이상). 세션 1회. */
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
