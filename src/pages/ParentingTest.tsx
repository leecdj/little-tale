/**
 * ParentingTest — `/parenting-test` 「나는 어떤 엄마일까?」 **리드 마그넷**(광고 진입 상품).
 * [2026-10-21 두 테스트 개선 PR1 #1] 옛 제목 «당신은 상위 몇 % 엄마인가요?»는 참여자 0명일 때 약속을 못 지켰다 —
 * 「상위 %」는 참여자가 `PTEST_MIN_SAMPLE`(30) 이상일 때만 첫 화면·받는 것·결과에 보인다.
 *
 * [2026-10-18 편집장 «단순히 육아 정보를 주는 PDF가 아니라, 엄마가 자기 양육 방식을 진단하고 맞춤 조언을 받은 다음
 *  리틀테일을 직접 경험해 보도록 만드는 인터랙티브 리드 마그넷»]
 * [2026-10-19 편집장 실테스트 «노잼» → 결정 1-A 상황극 2지선다 12장면을 **한 페이지에 쭉** · 2-A 장면·유형 그림 · 3-A 유형 캐릭터 카드]
 *
 * 퍼널(편집장 설계 ①~⑤): 광고 → 이 화면(테스트) → 카드 → 리틀테일 소개(카드 아래) → 무료 체험(랜딩).
 * `ptest_view`(시작률 분모) · `ptest_started`(첫 장면 답) · `ptest_done`(카드 뜸) · `ptest_cta_clicked`(체험 버튼) ·
 * 품질 게이트(설계 §5): `ptest_type_*` · `ptest_item_*` · `ptest_lead|talk_*` · `ptest_fit_*`.
 *
 * 하지 않는 것:
 *  - **연락처를 받지 않는다**(처리방침 §2·`LEGAL_VERSION` 재동의 비용). 카드는 그 자리에서 보여 주고 **저장**하게 한다.
 *  - 답을 서버에 저장하지 않는다. 단계 이름만 센다(PII 0 — `clientFunnelStages.ts`).
 *
 * 테마: 틀 화면이라 밤(DESIGN §3-N). 광고 링크 `littletale.co.kr/parenting-test?src=<꼬리표>` — 출처는 세션에 담겨 랜딩까지 따라간다.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { Footer } from '@/components/Footer';
import { PoleMeter } from '@/components/PoleMeter';
import { FreeBookLine } from '@/components/FreeBookLine';
import { useNightChrome } from '@/hooks/useNightChrome';
import { captureFunnelSource, trackFunnel } from '@/lib/funnelClient';
import { supabase } from '@/integrations/supabase/client';
import { saveQuestHandoff } from '@/lib/questHandoff';
import {
  PARENTING_AXES,
  PARENTING_QUESTIONS,
  PARENTING_REPORTS,
  POLE_SCORE,
  PTEST_MIN_SAMPLE,
  parentingQuotes,
  buildParentingResult,
  parentingTotalScore,
  polePercent,
  ptestAxisStage,
  ptestItemStage,
  ptestSampleSize,
  ptestScoreStage,
  ptestTopPercent,
  type ParentingAnswer,
  type ParentingAnswers,
  type ParentingQuestion,
  type ParentingResult,
  type PtestDistribution,
} from '@/lib/parentingTest';
import { cn } from '@/lib/utils';
import { seoPage } from '@/lib/seoPages';

/**
 * 체험 CTA가 보내는 곳. [2026-10-21 벤치마크 회신 E1-A] **기본 랜딩 `/`**(«아이가 직접 만드는, 내 아이만의 동화책») — 속마음 프레임(L11)을 뺐다.
 * 그 전 — [2026-10-21 편집장 결정 1-A] **`?lp=k` = L11 한국어 «마음 듣기» 랜딩**(L7 골격 + 챗 시연 + 대화 카드 + «영어로도» 한 칸).
 * 그 전(결정 2-A, 2026-10-18)은 `?lp=a`(L7)였다 — L7 에는 살아 있는 시연이 없어 «아이가 직접 만든다»가 안 보였다.
 * 기본 랜딩(L10)은 엄마표 영어 메시지라, 방금 아이 마음 듣기 카드를 받은 엄마가 영어 랜딩에 떨어지면 메시지가 끊긴다.
 * **편집장 결정 2-A(2026-10-18)** — 영어 메인(L10)은 기각. 되돌리기 쉬움(이 한 줄).
 */
export const PARENTING_TEST_CTA_PATH = '/';

const TOTAL = PARENTING_QUESTIONS.length;
const PAGE_URL = 'littletale.co.kr/parenting-test';

type Step = 'intro' | 'quiz' | 'report';

const ParentingTest = () => {
  useNightChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState<Step>('intro');
  const [answers, setAnswers] = useState<Record<string, ParentingAnswer>>({});
  /** 실제 참여자 분포 — 카드가 뜰 때 한 번 읽는다. `null` = 아직/실패(그때는 백분위 줄을 안 그린다 — 거짓말보다 공백). */
  const [dist, setDist] = useState<PtestDistribution | null>(null);
  /* [PR1 #1] 첫 화면의 «상위 %» 약속은 참여자가 30명 이상일 때만 — 첫 화면에서 한 번 읽는다. 못 읽으면 약속하지 않는다. */
  const [rankReady, setRankReady] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('parenting-test-stats', { body: {} });
        const counts = (data as { counts?: unknown } | null)?.counts;
        if (alive && !error && counts && typeof counts === 'object') setRankReady(ptestSampleSize(counts as PtestDistribution) >= PTEST_MIN_SAMPLE);
      } catch { /* 약속 없이 그린다 */ }
    })();
    return () => { alive = false; };
  }, []);
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    captureFunnelSource(location.search);
    void trackFunnel('ptest_view');
    const prev = document.title;
    /* [2026-10-21] 구글은 JS가 바꾼 제목을 색인한다 — 빌드 때 구운 HTML 제목(seoPages)과 같은 원본을 쓴다. */
    document.title = seoPage('/parenting-test')?.title ?? document.title;
    return () => { document.title = prev; };
    // 출처·방문은 첫 로드에 한 번.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 단계가 바뀌면 맨 위로 — 인트로에서 내려간 채 시작하면 1번 장면 그림이 반쯤 잘린 채 시작한다(검수). */
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const answered = Object.keys(answers).length;
  const result = useMemo(() => (step === 'report' ? buildParentingResult(answers as ParentingAnswers) : null), [step, answers]);
  const totalScore = useMemo(() => (step === 'report' ? parentingTotalScore(answers as ParentingAnswers) : null), [step, answers]);

  useEffect(() => {
    if (!result || totalScore === null) return;
    void trackFunnel('ptest_done');
    void trackFunnel(`ptest_type_${result.type}`);
    /* 분포에 내 총점을 보탠다 — 세션에서 다시 풀어도 한 번만(`ptest_score` 키). */
    void trackFunnel(ptestScoreStage(totalScore), 'ptest_score');
    void trackFunnel(ptestAxisStage('lead', answers as ParentingAnswers), 'ptest_lead');
    void trackFunnel(ptestAxisStage('talk', answers as ParentingAnswers), 'ptest_talk');
    let alive = true;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('parenting-test-stats', { body: {} });
        const counts = (data as { counts?: unknown } | null)?.counts;
        if (alive && !error && counts && typeof counts === 'object') setDist(counts as PtestDistribution);
      } catch { /* 분포를 못 읽으면 백분위 줄만 비운다 — 카드는 그대로 */ }
    })();
    return () => { alive = false; };
    // answers 는 카드가 뜬 뒤 바뀌지 않는다(다시 하기는 intro 로 돌아간다).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, totalScore]);

  const answer = useCallback((q: ParentingQuestion, index: number, v: ParentingAnswer) => {
    setAnswers((prev) => {
      const first = Object.keys(prev).length === 0;
      if (first) void trackFunnel('ptest_started');
      /* 장면별 어느 쪽을 골랐나(설계 §5). 장면당 세션 1회 — 바꿔 골라도 첫 답만 센다. */
      if (!(q.id in prev)) void trackFunnel(ptestItemStage(q.id, v), `ptest_item_${q.id}`);
      const next = { ...prev, [q.id]: v };
      if (Object.keys(next).length >= TOTAL) {
        /* 마지막 장면을 고르면 고른 표시를 잠깐 보여 주고 카드로. */
        window.setTimeout(() => setStep('report'), 450);
      } else {
        /* 다음 **안 고른** 장면으로 스르르 — 한 페이지에 쭉 있어도 손가락은 한 번이면 된다. */
        const nextQ = PARENTING_QUESTIONS.slice(index + 1).find((x) => !(x.id in next)) ?? PARENTING_QUESTIONS.find((x) => !(x.id in next));
        if (nextQ) window.setTimeout(() => cardRefs.current[nextQ.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
      }
      return next;
    });
  }, []);

  const goTrial = (mode: 'together' | 'quick' = 'together') => {
    void trackFunnel('ptest_cta_clicked');
    /* [패널 D1-A · E1-A] 퀘스트 시트(★1)로 곧장 — 고른 방법(15분 직접 / 1분 맛보기) 카드를 짚어 둔다(이 테스트는 아이 이름을 받지 않는다). */
    /* [PR2 #7] 유형의 «다음 연습»에 맞춘 주제를 고른 채 ★2부터. */
    saveQuestHandoff(sessionStorage, { name: '', from: 'ptest', mode, theme: result?.report.book.theme }, Date.now());
    navigate(PARENTING_TEST_CTA_PATH);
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
        {step === 'intro' && <Intro onStart={() => setStep('quiz')} showRank={rankReady} />}
        {step === 'quiz' && (
          <section className="flex flex-col gap-5" aria-label="열두 장면">
            {PARENTING_QUESTIONS.map((q, i) => (
              <QuestionCard
                key={q.id}
                index={i}
                q={q}
                value={answers[q.id]}
                refCb={(el) => { cardRefs.current[q.id] = el; }}
                onPick={(v) => answer(q, i, v)}
              />
            ))}
            <p className="text-center text-sm text-muted-foreground break-keep">
              {answered < TOTAL ? `${TOTAL - answered}장면만 더 고르면 카드가 나와요.` : '카드를 만드는 중…'}
            </p>
          </section>
        )}
        {step === 'report' && result && (
          <Report result={result} score={totalScore ?? 0} dist={dist} quotes={parentingQuotes(answers as ParentingAnswers)} onTrial={goTrial} onChildTest={() => navigate('/child-report')} onRetry={() => { setAnswers({}); setDist(null); setStep('intro'); }} />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ParentingTest;

/* ───────────────────────────── 첫 화면 ───────────────────────────── */

const Intro = ({ onStart, showRank }: { onStart: () => void; showRank: boolean }) => (
  <section className="flex flex-col gap-7">
    <header className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-primary">2분 양육 습관 테스트</p>
      <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep sm:text-4xl">
        나는 어떤 엄마일까?
      </h1>
      <p className="text-lg text-muted-foreground break-keep">열두 장면. 둘 중 하나만 고르면 돼요.</p>
    </header>

    {/* 네 유형이 먼저 보인다 — 무엇을 받게 되는지 그림이 말한다. */}
    <ul className="grid grid-cols-4 gap-2" aria-label="네 가지 유형">
      {(['care', 'empathy', 'effort', 'autonomy'] as const).map((t) => (
        <li key={t} className="flex flex-col items-center gap-1.5">
          <img src={PARENTING_REPORTS[t].img} alt="" className="aspect-square w-full rounded-2xl object-cover" loading="eager" decoding="async" />
          <span className="text-center text-sm font-semibold break-keep">{PARENTING_REPORTS[t].label}</span>
        </li>
      ))}
    </ul>

    <div className="rounded-2xl bg-card p-5 shadow-sm">
      <p className="text-base font-semibold break-keep">내가 아이에게 잘하고 있는 것과, 놓치고 있는 것은?</p>
      <ul className="mt-3 flex flex-col gap-2 text-sm">
        {['나의 양육 유형 카드 한 장 (저장해서 자랑하기)', ...(showRank ? ['참여한 엄마들 중 상위 몇 %인지'] : []), '오늘 밤 아이에게 그대로 물어볼 질문 두 개'].map((t) => (
          <li key={t} className="flex gap-2 break-keep">
            <span aria-hidden className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            {t}
          </li>
        ))}
      </ul>
    </div>

    <div className="flex flex-col items-stretch gap-3">
      <Button size="xl" className="w-full font-extrabold" onClick={onStart}>
        시작하기
      </Button>
      <p className="text-center text-sm text-muted-foreground break-keep">{TOTAL}장면 · 약 2분{showRank ? ' · 상위 몇 %는 참여한 엄마들의 응답과 견준 숫자예요.' : ''}</p>
    </div>
  </section>
);

/* ───────────────────────────── 장면 카드 ───────────────────────────── */

const QuestionCard = ({
  index, q, value, onPick, refCb,
}: { index: number; q: ParentingQuestion; value?: ParentingAnswer; onPick: (v: ParentingAnswer) => void; refCb: (el: HTMLElement | null) => void }) => (
  <article ref={refCb} className="overflow-hidden rounded-2xl bg-card shadow-sm" aria-label={`장면 ${index + 1}`}>
    <img src={q.img} alt="" className="aspect-square w-full object-cover" loading={index < 2 ? 'eager' : 'lazy'} decoding="async" />
    <div className="flex flex-col gap-3 p-4">
      <p className="text-sm font-semibold text-primary">장면 {index + 1}</p>
      <h2 className="text-lg font-semibold leading-relaxed break-keep">{q.scene}</h2>
      <p className="text-sm font-semibold text-muted-foreground">이럴 때 나는…</p>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label={q.scene}>
        {q.options.map((o, i) => {
          const v = POLE_SCORE[o.pole];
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

/* ───────────────────────────── 결과 카드 ───────────────────────────── */

const Report = ({
  result, score, dist, quotes, onTrial, onChildTest, onRetry,
}: { result: ParentingResult; score: number; dist: PtestDistribution | null; quotes: { scene: string; choice: string }[]; onTrial: (mode: 'together' | 'quick') => void; onChildTest: () => void; onRetry: () => void }) => {
  const { report, scores, second, edges, title } = result;
  const n = dist ? ptestSampleSize(dist) : 0;
  const top = dist && n >= PTEST_MIN_SAMPLE ? ptestTopPercent(score, dist) : null;
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);

  /**
   * 카드 PNG — 캔버스에 직접 그린다(외부 라이브러리 0). 그림은 같은 출처라 캔버스가 더럽혀지지 않는다.
   * 색·폰트는 하드코딩하지 않고 `.theme-night` 토큰을 런타임에 읽는다(DESIGN §1 · `confettiColors.ts` 선례).
   * 글은 폭에 맞춰 줄을 바꾼다 — 한글은 띄어쓰기 단위로 끊고, 한 어절이 폭을 넘기면 글자 단위로 끊는다(검수 1차 심각).
   */
  const renderCard = useCallback(async (): Promise<Blob | null> => {
    const W = 1080; const H = 1350; const PAD = 80;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); if (!ctx) return null;
    const root = document.querySelector('.theme-night') ?? document.documentElement;
    const cs = getComputedStyle(root);
    const tok = (name: string, alpha?: number) => {
      const v = cs.getPropertyValue(name).trim();
      return alpha === undefined ? `hsl(${v})` : `hsl(${v} / ${alpha})`;
    };
    const font = (weight: string, px: number) => `${weight} ${px}px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
    const wrap = (text: string, maxW: number): string[] => {
      const lines: string[] = []; let line = '';
      const push = (piece: string) => {
        const next = line ? `${line} ${piece}` : piece;
        if (ctx.measureText(next).width <= maxW) { line = next; return; }
        if (line) lines.push(line);
        line = '';
        if (ctx.measureText(piece).width <= maxW) { line = piece; return; }
        for (const ch of piece) {
          if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ''; }
          line += ch;
        }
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
    /* 먼저 줄을 전부 세고, 전체 높이가 URL 띠(H-100) 위에 들어가도록 시작점을 올린다 — 최악(blurb 2줄 + 질문 2줄)에서 URL 과 겹쳤다(검수 2차). */
    const MAXW = W - PAD * 2;
    ctx.font = font('bold', 72); const titleLines = wrap(title, MAXW);
    const sub = top !== null ? `참여한 엄마 ${n}명 중 상위 ${top}%` : report.blurb;
    ctx.font = font('normal', 34); const subLines = wrap(sub, MAXW);
    ctx.font = font('bold', 38); const qLines = wrap(`오늘 밤: ${report.tonight.questions[0]}`, MAXW);
    const total = 92 + titleLines.length * 80 + 6 + subLines.length * 44 + 28 + qLines.length * 50;
    let y = Math.min(W - 110, H - 100 - total);
    const gradTop = Math.max(0, y - 150);
    const grad = ctx.createLinearGradient(0, gradTop, 0, W); grad.addColorStop(0, tok('--background', 0)); grad.addColorStop(0.55, tok('--background', 0.85)); grad.addColorStop(1, bg);
    ctx.fillStyle = grad; ctx.fillRect(0, gradTop, W, W - gradTop);
    ctx.fillStyle = tok('--primary'); ctx.font = font('bold', 34);
    ctx.fillText('나의 양육 카드', W / 2, y); y += 92;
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
  }, [report, title, top, n]);

  const save = async () => {
    if (busy) return; setBusy('save');
    try {
      const blob = await renderCard(); if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `littletale-${result.type}.png`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally { setBusy(null); }
  };
  const share = async () => {
    if (busy) return; setBusy('share');
    try {
      const blob = await renderCard(); if (!blob) return;
      const file = new File([blob], `littletale-${result.type}.png`, { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title, text: `나는 ${report.headline} — ${PAGE_URL}` });
      } else {
        await save();
      }
    } catch { /* 공유 취소·미지원 — 조용히 */ } finally { setBusy(null); }
  };

  return (
    <article className="flex flex-col gap-5">
      {/* ── 카드 한 장 ── */}
      <section className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="나의 양육 유형 카드">
        <div className="relative">
          <img src={report.img} alt="" className="aspect-square w-full object-cover" loading="eager" decoding="async" />
          {result.warm && (
            <span className="absolute left-3 top-3 rounded-full bg-primary px-3 py-1 text-sm font-bold text-hero-ink">따뜻한</span>
          )}
        </div>
        <div className="flex flex-col gap-2 p-5">
          <p className="text-sm font-semibold text-primary">나의 양육 카드</p>
          <h1 className="text-2xl font-bold leading-tight tracking-tight break-keep sm:text-3xl">
            나는 {report.headline.replace(report.label, title)}
          </h1>
          <p className="text-base text-muted-foreground break-keep">{report.blurb}</p>
          {/* [PR1 #1] 30명 미만이면 줄 자체를 숨긴다(«0명이 참여했어요»는 역효과). */}
          {dist && top !== null && (
            <p className="mt-1 text-base break-keep">지금까지 참여한 엄마 {n}명 중 <b className="text-xl text-primary">상위 {top}%</b></p>
          )}
          <div className="mt-2 flex gap-2">
            <Button variant="outline" className="min-h-11 flex-1" onClick={save} disabled={busy !== null}><Download aria-hidden />카드 저장</Button>
            <Button variant="outline" className="min-h-11 flex-1" onClick={share} disabled={busy !== null}><Share2 aria-hidden />공유</Button>
          </div>
        </div>
      </section>

      {/* [PR2 #4] 고른 답을 다시 보여 준다 — «내 얘기다». 저장하지 않는다. */}
      {quotes.length > 0 && (
        <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="고르신 장면">
          <h2 className="text-base font-semibold break-keep">고르신 장면에서 이런 모습이 보였어요</h2>
          <ul className="flex flex-col gap-3">
            {quotes.map((q) => (
              <li key={q.scene} className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground break-keep">{q.scene}</p>
                <p className="text-base font-semibold break-keep">{q.choice}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── 오늘 밤 ── */}
      <section className="rounded-2xl border border-primary/40 bg-card p-5 shadow-sm">
        <h2 className="text-base font-semibold text-primary break-keep">오늘 밤 실천할 한 가지</h2>
        <p className="mt-2 text-base break-keep">{report.tonight.lead}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {report.tonight.questions.map((q) => (
            <li key={q} className="rounded-xl bg-primary/10 px-4 py-3 text-lg font-semibold break-keep">{q}</li>
          ))}
        </ul>
      </section>

      {/* [PR2 #7] 오늘 밤 한 가지를 동화로 — 이 유형의 «다음 연습»에 맞춘 주제(누르면 그 주제로 ★2부터). 옛 일반 소개(«용기·배려·나눔») 칸을 대신한다. */}
      <section className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-5" aria-label="동화로 이어 보기">
        <h2 className="text-lg font-semibold break-keep">오늘 밤 한 가지, 동화로 이어 보세요</h2>
        <p className="text-sm font-semibold text-muted-foreground break-keep">이어 줄 동화 주제 · {report.book.label}</p>
        <p className="text-base break-keep">{report.book.line}</p>
        <Button size="xl" className="w-full font-extrabold" onClick={() => onTrial('together')}>아이와 직접 만들기 · 15분</Button>
        <Button variant="outline" className="min-h-12 w-full" onClick={() => onTrial('quick')}>1분 만에 만들어 보기</Button>
        <FreeBookLine />
      </section>

      {/* ── 두 축 + 궁합 ── */}
      <section className="rounded-2xl bg-card p-5 shadow-sm" aria-label="두 축의 위치">
        <ul className="flex flex-col gap-5">
          {PARENTING_AXES.filter((a) => a.id !== 'empathy').map((ax) => (
            <li key={ax.id}><PoleMeter label={ax.label} low={ax.low} high={ax.high} pct={polePercent(scores[ax.id])} /></li>
          ))}
        </ul>
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-primary/10 p-3">
          <img src={PARENTING_REPORTS[second].img} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" loading="lazy" decoding="async" />
          <p className="text-sm break-keep">
            {edges.length ? '가운데에 가까워요. ' : ''}나랑 가까운 유형은 <b>{PARENTING_REPORTS[second].label}</b>. 그쪽 질문도 하나 가져가 보세요: {PARENTING_REPORTS[second].tonight.questions[0]}
          </p>
        </div>
      </section>

      <Para title="내가 이미 잘하고 있는 것">{report.strength}</Para>
      <Para title="조금 더 연습하면 좋은 것">{report.practice}</Para>

      <FitTap />

      {/* [패널 D3-A] 두 테스트를 양쪽으로 잇는다 — 아이 리포트 쪽엔 «엄마 유형도 알아보기»가 있다. */}
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="아이 기질도 알아보기">
        <p className="text-base font-semibold break-keep">우리 아이는 어떤 편일까요?</p>
        <p className="text-sm text-muted-foreground break-keep">열두 장면 · 2분. 엄마 유형과 나란히 놓고 보세요.</p>
        <Button variant="outline" className="min-h-11 w-full" onClick={onChildTest}>아이 기질도 알아보기</Button>
      </section>


      <Button variant="ghost" className="self-center" onClick={onRetry}>처음부터 다시 해 보기</Button>
    </article>
  );
};

/** [패널 D3-A] 무료 리포트의 가장 개인적인 문단 — 접어 두지 않는다(옛 `Fold`). */
const Para = ({ title, children }: { title: string; children: string }) => (
  <section className="flex flex-col gap-2 rounded-2xl bg-card p-5 shadow-sm">
    <h2 className="text-base font-semibold break-keep">{title}</h2>
    <p className="text-base leading-relaxed break-keep">{children}</p>
  </section>
);

/** 결과가 맞나요 — 수용도 게이트(설계 §5, 맞아요 70% 이상). 세션 1회. */
const FitTap = () => {
  const [fit, setFit] = useState<'yes' | 'no' | null>(null);
  const pick = (v: 'yes' | 'no') => {
    setFit(v);
    void trackFunnel(v === 'yes' ? 'ptest_fit_yes' : 'ptest_fit_no', 'ptest_fit');
  };
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="결과가 맞나요">
      <p className="text-base font-semibold break-keep">이 결과, 나랑 맞나요?</p>
      {fit ? (
        <p className="text-sm text-muted-foreground break-keep">고마워요. 답이 모여 다음 엄마의 결과가 더 정확해져요.</p>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" className="min-h-11 flex-1" onClick={() => pick('yes')}>맞아요</Button>
          <Button variant="outline" className="min-h-11 flex-1" onClick={() => pick('no')}>아니에요</Button>
        </div>
      )}
    </section>
  );
};
