/**
 * ChildReport — `/child-report` 「우리 아이 기질 리포트」 **무료 리드 마그넷**(ADR-0071 · 2026-10-21).
 *
 * [2026-10-21 벤치마크 회신 E1-A·E2-A·E3-A·E4-B·E5-B] 실측 벤치마크(Interact · Your Parenting Mojo · 푸망 · 16Personalities)를 따라 다시 지었다.
 *  - 첫 화면 제목 = 질문 하나: «우리 아이에게 지금 필요한 건 뭘까요?» (E4-B)
 *  - 질문 = **한 화면 한 장면** + n/12 + 주어가 박힌 머리줄(«서아는 이럴 때 어떻게 하나요?») (E3-A — 셋 다 이렇게 한다)
 *  - 결과 = 푸망식 **키워드 그림 한 장**(유형 이름 두 단어 + 키워드 여섯) + 16P·Interact식 **장 셋**
 *    (이런 아이예요 / 이럴 땐 이렇게 / 지금 키워 주면 좋은 것) → 그 «배울 것»에 맞춘 동화 주제로 책을 연다 (E2-A · E1-A 교육 프레임)
 *
 * [2026-10-22 두 리포트 v2 + 견본 3 회신 — D2-A·D4-A·D5-A·P3-A·C1-A]
 *  - 카카오 잠금을 뺐다(D4-A) — 결과 전부 무료로 보이고, 로그인은 책 만들 때만. 옛 잠금 단계(gate_shown·login_clicked·unlocked)는 더 쏘지 않는다.
 *  - «같은 유형 %» 줄을 뺐다(D5-A) — 비교가 아니라 동화 찾기 테스트.
 *  - 결과 순서: 기질 카드 → 고르신 답·두 축 → **오늘 밤, 동화 읽고 물어보세요**(왜 → 동화 → 다 읽고 물을 것 → 보이는 것) → 더 알아보기(접힘).
 *  - 책 버튼: 결과에서는 1분이 주 버튼(D2-A — 결과를 보는 부모는 혼자·밤일 가능성이 크다), 15분은 링크.
 *  - 보내기는 테스트 결과가 아니라 «오늘 밤 동화»를 할머니·아빠에게(P3-A) — 그림 없이 글과 주소만.
 *
 * 퍼널: `creport_view → started → done → cta_quick | cta_clicked` · `creport_type_*` · `creport_fit_*`.
 *
 * 하지 않는 것:
 *  - 연락처·태어난 날짜·시각·나이를 받지 않는다(처리방침 §2 · L3). 로그인은 기존 카카오 가입 그대로다.
 *  - 답·유형을 서버에 저장하지 않는다. 단계 이름만 센다(PII 0). 답은 세션에만 — 카카오 왕복도 세션으로 넘는다.
 *  - 아이를 줄 세우지 않는다(같은 유형 % 줄도 뺐다 — D5-A).
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BookOpen, Download, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/Footer';
import { FreeBookLine } from '@/components/FreeBookLine';
import { TonightChainCard } from '@/components/TonightChainCard';
import { PoleMeter } from '@/components/PoleMeter';
import { StickyBookBar } from '@/components/StickyBookBar';
import { TestQuestionScreen } from '@/components/TestQuestionScreen';
import { useNightChrome } from '@/hooks/useNightChrome';
import { captureFunnelSource, trackFunnel } from '@/lib/funnelClient';
import { saveQuestHandoff } from '@/lib/questHandoff';
import { THEME_STORY_LINE, THEME_SHORT } from '@/lib/themeStoryLines';
import {
  CHILD_AXES,
  CHILD_NAME_MAX,
  CHILD_POLE_SCORE,
  CHILD_QUESTIONS,
  CHILD_REPORTS,
  askNames,
  buildChildResult,
  childCallName,
  childPolePercent,
  childQuotes,
  childSubject,
  childTopic,
  normalizeChildName,
  readChildName,
  saveChildName,
  creportTypeStage,
  readChildAnswers,
  saveChildAnswers,
  type ChildAnswer,
  type ChildAnswers,
  type ChildQuestion,
  type ChildResult,
} from '@/lib/childReport';
import { cn } from '@/lib/utils';

const TOTAL = CHILD_QUESTIONS.length;
const PAGE_URL = 'littletale.co.kr/child-report';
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
  /* 같은 탭에서 다시 열면(책 보고 뒤로 · 카카오 왕복) 세션의 답으로 리포트를 이어 보여 준다 — 열두 장면을 다시 묻지 않는다. */
  const [answers, setAnswers] = useState<Record<string, ChildAnswer>>(() => readChildAnswers(sessionStorage));
  /* [편집장 결정 1-Y] 아이 이름(별명) — 선택 · 세션에만 · 서버로 안 보낸다(`childReport.ts` 이름 절). */
  const [childName, setChildName] = useState<string>(() => readChildName(sessionStorage));
  const [step, setStep] = useState<Step>(() => (Object.keys(readChildAnswers(sessionStorage)).length >= TOTAL ? 'report' : 'intro'));
  const [qi, setQi] = useState(0);

  useEffect(() => {
    captureFunnelSource(location.search);
    /* [2026-10-22 계기판 B] 꼬리표 없이 들어온 방문엔 «creport» 출처를 붙인다 — 첫 출처가 이기므로 광고 꼬리표가 있으면 그대로다.
       이 출처가 세션 끝까지 따라가 책 완성·결제가 «기질 리포트에서 온 손님» 줄로 이어진다(계측은 세션 숫자뿐이라 끈은 출처 하나). */
    captureFunnelSource('?src=creport');
    void trackFunnel('creport_view');
    const prev = document.title;
    document.title = '우리 아이는 어떤 아이일까? · 2분 기질 리포트 — Little Tale';
    return () => { document.title = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [step, qi]);

  const result = useMemo(() => (step === 'report' ? buildChildResult(answers as ChildAnswers) : null), [step, answers]);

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
          <TestQuestionScreen
            index={qi} total={TOTAL} lead={`${childTopic(childName)} 이럴 때 어떻게 하나요?`}
            scene={CHILD_QUESTIONS[qi].scene} img={CHILD_QUESTIONS[qi].img}
            options={CHILD_QUESTIONS[qi].options.map((o) => ({ label: o.label, v: CHILD_POLE_SCORE[o.pole] }))}
            value={answers[CHILD_QUESTIONS[qi].id]}
            onPick={(v) => answer(CHILD_QUESTIONS[qi], qi, v)}
            onBack={() => (qi > 0 ? setQi(qi - 1) : setStep('intro'))}
          />
        )}
        {step === 'report' && result && (
          <Report
            result={result} name={childName} quotes={childQuotes(answers as ChildAnswers)}
            onBook={goBook} onParentTest={() => navigate('/parenting-test')} onRetry={restart}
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
        <p className="text-sm font-semibold text-primary">2분 · 무료</p>
        {/* [2026-10-22 첫 화면 문구 회신 기질-A] 제목 = 결과를 궁금하게 하는 질문(양육 «나는 어떤 엄마일까?»와 짝) · 둘째 줄 = 하는 법보다 받는 것. 광고 첫 줄도 이 문장. */}
        <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep sm:text-4xl">우리 아이는 어떤 아이일까?</h1>
        <p className="text-lg text-muted-foreground break-keep">평소 모습 열두 가지만 골라 주세요. 우리 아이 기질 유형과, 지금 딱 맞는 동화 한 권을 알려 드려요.</p>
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
        <p className="text-base font-semibold break-keep">2분 뒤에 받는 것</p>
        {/* 결과 화면 순서와 같은 두 줄. [2026-10-22 편집장] 동화·무료 줄은 첫 화면에서 뺐다 — 시작 전에 상품이 보이면 광고로 읽힌다. 동화는 결과의 «오늘 밤» 칸에서 나온다. */}
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {['우리 아이는 어떤 아이인지 한 줄과 키워드', '지금 키워 주면 좋은 마음 하나'].map((t) => (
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
        <Button size="xl" className="w-full font-extrabold" onClick={() => onStart(name)}>우리 아이 알아보기</Button>
        <p className="text-center text-sm text-muted-foreground break-keep">4~8세 아이 기준 · 가입 없이 시작해요</p>
      </div>
    </section>
  );
};

/* ───────────────────────────── 결과 (E2-A) ───────────────────────────── */

const Report = ({
  result, name, quotes, onBook, onParentTest, onRetry,
}: {
  result: ChildResult; name: string; quotes: { scene: string; choice: string }[];
  onBook: (mode: 'together' | 'quick') => void; onParentTest: () => void; onRetry: () => void;
}) => {
  const { report, title, type, keywords } = result;
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<'shared' | 'copied' | null>(null);
  const heading = `${childTopic(name)} ${title}`;
  const cardRef = useRef<HTMLElement>(null);
  const callName = childCallName(name);
  const theme = report.grow.theme;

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
      ctx.fillStyle = tok('--primary'); ctx.beginPath(); ctx.roundRect(cx, cy, CW, CH, 24); ctx.fill();
      ctx.fillStyle = tok('--background'); ctx.font = font('bold', 34); ctx.fillText(k, cx + CW / 2, cy + CH / 2 + 12, CW - 24);
    });
    ctx.fillStyle = tok('--muted-foreground', 0.85); ctx.font = font('normal', 30); ctx.fillText(PAGE_URL, W / 2, H - 40);
    return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
  }, [report, heading, keywords]);

  const save = async () => {
    if (busy) return; setBusy(true);
    try {
      const blob = await renderCard(); if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `littletale-child-${type}.png`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally { setBusy(false); }
  };
  /**
   * [패널 P3-A] 테스트 결과(비교·자랑)가 아니라 «오늘 밤 동화»를 같이 읽을 사람에게 — 그림·실사 없이 글과 주소만.
   * 공유 시트가 없으면 글을 복사한다(이름은 세션에만 살고 서버로는 안 간다 — 사람이 직접 보내는 글에만 들어간다).
   */
  const sendTonight = async () => {
    const text = `${childSubject(name)} 좋아할 오늘 밤 동화를 찾았어요. ${THEME_SHORT[theme]} 이야기예요. ${THEME_STORY_LINE[theme]}. 같이 읽어 줄래요?`;
    const url = 'https://littletale.co.kr';
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    try {
      if (nav.share) { await nav.share({ text, url }); setSent('shared'); return; }
      await navigator.clipboard.writeText(`${text} ${url}`); setSent('copied');
    } catch { /* 공유 취소·미지원 — 조용히 */ }
  };

  return (
    <article className="flex flex-col gap-5">
      {/* ① 기질 카드 — 이름 두 단어 + 키워드 여섯(푸망식). [D5-A] 같은 유형 % 줄은 뺐다. */}
      <section ref={cardRef} className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="우리 아이 기질 카드">
        <div className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-primary">우리 아이 기질 카드</p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep">{heading}</h1>
          </div>
          <ul className="grid grid-cols-3 gap-2" aria-label="키워드">
            {keywords.map((k) => <li key={k} className="flex min-h-14 items-center justify-center rounded-xl bg-primary px-2 py-2 text-center text-sm font-bold text-hero-ink break-keep">{k}</li>)}
          </ul>
          <img src={report.img} alt="" className="aspect-[16/9] w-full rounded-2xl object-cover" loading="eager" decoding="async" />
        </div>
      </section>

      {/* ② 고르신 답 + 두 축 → 그래서 지금 키워 주면 좋은 마음. [견본 3] 고르신 답은 « » 대신 인용 상자. */}
      <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm" aria-label="고르신 장면">
        {quotes.length > 0 && <h2 className="text-base font-semibold break-keep">고르신 답에서 이런 모습이 보였어요</h2>}
        {quotes.length > 0 && (
          <ul className="flex flex-col gap-3">
            {quotes.map((q) => (
              <li key={q.scene} className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground break-keep">{q.scene}</p>
                <blockquote className="rounded-r-xl border-l-4 border-primary bg-primary/10 px-4 py-2.5 text-base font-semibold break-keep">{q.choice}</blockquote>
              </li>
            ))}
          </ul>
        )}
        <ul className="flex flex-col gap-4">
          {CHILD_AXES.filter((a) => a.id !== 'focus').map((ax) => (
            <li key={ax.id} className="flex flex-col gap-1">
              <PoleMeter label={ax.label} low={ax.low} high={ax.high} pct={childPolePercent(result.scores[ax.id])} />
              {result.edges.includes(ax.id) && <p className="text-sm text-muted-foreground break-keep">두 모습이 다 있어요.</p>}
            </li>
          ))}
        </ul>
        <p className="text-base break-keep">그래서 지금 키워 주면 좋은 건 <b className="text-primary">{report.grow.need}</b>이에요.</p>
      </section>

      {/* ③ 오늘 밤 이음매 — 이 화면의 주인공(C1-A). */}
      <TonightChainCard
        chain={report.tonight} names={askNames(name)} heroSubject={childSubject(name)} callName={callName} theme={theme}
        onQuick={() => onBook('quick')} onTogether={() => onBook('together')}
      />

      {/* ④ 더 알아보기 — 접어 둔다. 이런 아이예요 · 이럴 땐 이렇게. */}
      <details className="group rounded-2xl bg-card p-5 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-base font-semibold break-keep">
          더 알아보기 · 이런 아이예요, 이럴 땐 이렇게
          <span aria-hidden className="text-primary transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div className="mt-4 flex flex-col gap-5">
          <ul className="flex flex-col gap-2">
            {report.traits.map((t) => <li key={t} className="flex gap-2 text-base break-keep"><span aria-hidden className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />{t}</li>)}
          </ul>
          <p className="text-base leading-relaxed break-keep">{report.strength}</p>
          <div className="flex flex-col gap-3">
            <p className="text-base font-semibold break-keep">이럴 땐 이렇게 말해 주세요</p>
            {report.tips.map((t) => (
              <div key={t.when} className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-muted-foreground break-keep">{t.when}</p>
                <blockquote className="rounded-r-xl border-l-4 border-primary bg-primary/10 px-4 py-2.5 text-base font-semibold break-keep">{t.say}</blockquote>
              </div>
            ))}
          </div>
          <p className="text-base leading-relaxed break-keep">{report.practice}</p>
        </div>
      </details>

      <FitTap />

      {/* 두 테스트를 양쪽으로 잇는다. [v2 · 편집장 2026-10-21] 양육 테스트는 엄마용. */}
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="엄마 대화 습관도 알아보기">
        <p className="text-base font-semibold break-keep">나는 어떤 엄마일까?</p>
        <p className="text-sm text-muted-foreground break-keep">열두 장면 · 2분. 아이 결과와 나란히 놓고 보세요.</p>
        <Button variant="outline" className="min-h-11 w-full" onClick={onParentTest}>나 알아보기 · 2분</Button>
      </section>

      {/* [P3-A] 공유는 작게 — 카드 저장 · 오늘 밤 동화 보내기. */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <Button variant="ghost" className="text-sm text-muted-foreground underline underline-offset-4" onClick={save} disabled={busy}><Download aria-hidden />카드 저장</Button>
        <Button variant="ghost" className="text-sm text-muted-foreground underline underline-offset-4" onClick={sendTonight}><Send aria-hidden />할머니·아빠에게 오늘 밤 동화 보내기</Button>
      </div>
      {sent === 'copied' && <p role="status" className="text-center text-sm text-muted-foreground break-keep">보낼 글을 복사했어요. 메시지에 붙여 넣어 보내 주세요.</p>}

      <p className="text-center text-xs text-muted-foreground break-keep">임상 검사나 진단이 아니에요. 동화를 만드는 사람들이 아이와 더 잘 지내려고 만든 성향 참고 자료예요.</p>
      <Button variant="ghost" className="self-center" onClick={onRetry}>다른 아이로 다시 해 보기</Button>
      {/* [PR3 #13] 카드를 지나면 아래에 1분 책 버튼 — 잠금이 없어져 늘 켠다. */}
      <StickyBookBar anchor={cardRef} label={`${callName ? `${callName} ` : ''}${THEME_SHORT[theme]} 동화 만들기 · 1분`} onClick={() => onBook('quick')} />
    </article>
  );
};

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
