/**
 * ParentingTest — `/parenting-test` 「나는 어떤 엄마·아빠일까?」 **리드 마그넷**(광고 진입 상품).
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
 * [2026-10-22 두 리포트 v2 + 견본 3 회신 — W2·P1-나·P2-A·P4-A·D5-A·D6-A · 편집장 «아빠 없애고 엄마용으로»]
 *  - 제목 «나는 어떤 엄마일까?»(첫 화면 문구 회신 양육-B — 기질 «우리 아이는 어떤 아이일까?»와 짝) · 엄마용(문항 그림이 엄마와 아이뿐이라).
 *  - 결과: 대화 습관(«~편이에요») → 이미 잘하고 있는 것(펼침) → 두 축·고르신 답 → **오늘 밤, 동화 읽고 물어보세요**(이름 칸 · 기질에서 넣은 이름을 미리 채운다) → 더 알아보기(접힘).
 *  - «상위 %»는 뺐다(D5-A) — 분포 읽기(`parenting-test-stats`)도 화면에서 뺐다. 총점·장면·축 카운터는 그대로 쏜다(계기판이 읽는다).
 *  - 이름 칸은 **아이 이름(선택)** 하나뿐 — 연락처가 아니다. 세션에만 두고 서버로 안 보낸다(`childReport.ts` 이름 절과 같은 키).
 *
 * 테마: 틀 화면이라 밤(DESIGN §3-N). 광고 링크 `littletale.co.kr/parenting-test?src=<꼬리표>` — 출처는 세션에 담겨 랜딩까지 따라간다.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Download, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TestQuestionScreen } from '@/components/TestQuestionScreen';
import { Footer } from '@/components/Footer';
import { PoleMeter } from '@/components/PoleMeter';
import { StickyBookBar } from '@/components/StickyBookBar';
import { TonightChainCard } from '@/components/TonightChainCard';
import { useNightChrome } from '@/hooks/useNightChrome';
import { captureFunnelSource, trackFunnel } from '@/lib/funnelClient';
import { saveQuestHandoff } from '@/lib/questHandoff';
import { THEME_SHORT, THEME_STORY_LINE } from '@/lib/themeStoryLines';
import { CHILD_NAME_MAX, askNames, childCallName, childSubject, normalizeChildName, readChildName, saveChildName } from '@/lib/childReport';
import {
  PARENTING_AXES,
  PARENTING_QUESTIONS,
  PARENTING_REPORTS,
  POLE_SCORE,
  parentingQuotes,
  buildParentingResult,
  parentingTotalScore,
  polePercent,
  ptestAxisStage,
  ptestItemStage,
  ptestScoreStage,
  type ParentingAnswer,
  type ParentingAnswers,
  type ParentingQuestion,
  type ParentingResult,
} from '@/lib/parentingTest';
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
  const [qi, setQi] = useState(0);
  /* [D6-A] 아이 이름 — 기질 리포트에서 넣은 이름이 같은 탭 세션에 있으면 미리 채운다. 세션에만 산다. */
  const [childName, setChildName] = useState<string>(() => readChildName(sessionStorage));

  useEffect(() => {
    captureFunnelSource(location.search);
    /* [2026-10-22 계기판 B] 꼬리표 없이 들어온 방문엔 «ptest» 출처(첫 출처가 이긴다 — 광고 꼬리표가 먼저). */
    captureFunnelSource('?src=ptest');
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
        /* [PR3 #8] 한 화면 한 장면 — 다음 **안 고른** 장면으로 넘긴다(기질 리포트와 같은 규칙). */
        const nextIdx = PARENTING_QUESTIONS.findIndex((x, i) => i > index && !(x.id in next));
        window.setTimeout(() => setQi(nextIdx >= 0 ? nextIdx : PARENTING_QUESTIONS.findIndex((x) => !(x.id in next))), 250);
      }
      return next;
    });
  }, []);

  const goTrial = (mode: 'together' | 'quick' = 'together') => {
    void trackFunnel('ptest_cta_clicked');
    /* [패널 D1-A · E1-A] 퀘스트 시트(★1)로 곧장 — 고른 방법(15분 직접 / 1분 맛보기) 카드를 짚어 둔다. 아이 이름은 결과의 이름 칸(선택·세션에만 — D6-A)에서 싣는다. */
    /* [PR2 #7] 유형의 «다음 연습»에 맞춘 주제를 고른 채 ★2부터. */
    /* [D6-A] 이름 칸에 쓴 이름을 싣는다(비우면 책 만들기에서 쓴다). */
    const n = normalizeChildName(childName);
    saveChildName(sessionStorage, n);
    saveQuestHandoff(sessionStorage, { name: n, from: 'ptest', mode, theme: result?.report.book.theme }, Date.now());
    navigate(PARENTING_TEST_CTA_PATH);
  };

  return (
    <div className="theme-night min-h-[100dvh] bg-background font-sans text-foreground antialiased">
      <main id="main" className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {step === 'intro' && <Intro onStart={() => setStep('quiz')} />}
        {step === 'quiz' && (
          <TestQuestionScreen
            index={qi} total={TOTAL} lead="이럴 때 나는?"
            scene={PARENTING_QUESTIONS[qi].scene} img={PARENTING_QUESTIONS[qi].img}
            options={PARENTING_QUESTIONS[qi].options.map((o) => ({ label: o.label, v: POLE_SCORE[o.pole] }))}
            value={answers[PARENTING_QUESTIONS[qi].id]}
            onPick={(v) => answer(PARENTING_QUESTIONS[qi], qi, v)}
            onBack={() => (qi > 0 ? setQi(qi - 1) : setStep('intro'))}
          />
        )}
        {step === 'report' && result && (
          <Report result={result} quotes={parentingQuotes(answers as ParentingAnswers)} childName={childName} onChildName={setChildName} onTrial={goTrial} onChildTest={() => navigate('/child-report')} onRetry={() => { setAnswers({}); setStep('intro'); }} />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ParentingTest;

/* ───────────────────────────── 첫 화면 ───────────────────────────── */

const Intro = ({ onStart }: { onStart: () => void }) => (
  <section className="flex flex-col gap-7">
    <header className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-primary">2분 · 무료</p>
      {/* [2026-10-22 첫 화면 문구 회신 양육-B] 기질과 짝 제목 · 둘째 줄 = 받는 것. 광고 첫 줄도 이 문장. */}
      <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep sm:text-4xl">
        나는 어떤 엄마일까?
      </h1>
      <p className="text-lg text-muted-foreground break-keep">평소 모습 열두 가지만 골라 주세요. 이미 잘하고 있는 것과, 오늘 밤 아이에게 물어볼 질문을 알려 드려요.</p>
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
      <p className="text-base font-semibold break-keep">2분 뒤에 받는 것</p>
      {/* 결과 화면 순서와 같은 두 줄. [2026-10-22 편집장] 동화·무료 줄은 첫 화면에서 뺐다 — 시작 전에 상품이 보이면 광고로 읽힌다. 동화는 결과의 «오늘 밤» 칸에서 나온다. */}
      <ul className="mt-3 flex flex-col gap-2 text-sm">
        {['나의 대화 습관 한 줄과 이미 잘하고 있는 것', '오늘 밤 아이 마음을 여는 질문'].map((t) => (
          <li key={t} className="flex gap-2 break-keep">
            <span aria-hidden className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            {t}
          </li>
        ))}
      </ul>
    </div>

    <div className="flex flex-col items-stretch gap-3">
      <Button size="xl" className="w-full font-extrabold" onClick={onStart}>
        나 알아보기
      </Button>
      <p className="text-center text-sm text-muted-foreground break-keep">{TOTAL}장면 · 약 2분 · 가입 없이 시작해요</p>
    </div>
  </section>
);


/* ───────────────────────────── 결과 카드 ───────────────────────────── */

const Report = ({
  result, quotes, childName, onChildName, onTrial, onChildTest, onRetry,
}: {
  result: ParentingResult; quotes: { scene: string; choice: string }[]; childName: string; onChildName: (v: string) => void;
  onTrial: (mode: 'together' | 'quick') => void; onChildTest: () => void; onRetry: () => void;
}) => {
  const cardRef = useRef<HTMLElement>(null);
  const { report, scores, second, edges, title } = result;
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<'shared' | 'copied' | null>(null);
  const theme = report.book.theme;
  const callName = childCallName(childName);
  const names = askNames(childName);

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
    /* 먼저 줄을 전부 세고, 전체 높이가 URL 띠(H-100) 위에 들어가도록 시작점을 올린다 — 최악(제목 2줄 + 한 줄 2줄 + 질문 2줄)에서 URL 과 겹쳤다(검수 2차). */
    const MAXW = W - PAD * 2;
    ctx.font = font('bold', 64); const titleLines = wrap(report.headline, MAXW);
    ctx.font = font('normal', 34); const subLines = wrap(report.good, MAXW);
    ctx.font = font('bold', 38); const qLines = wrap(`오늘 밤: ${report.tonight.askChild(names)}`, MAXW);
    const total = 92 + titleLines.length * 74 + 6 + subLines.length * 44 + 28 + qLines.length * 50;
    let y = Math.min(W - 110, H - 100 - total);
    const gradTop = Math.max(0, y - 150);
    const grad = ctx.createLinearGradient(0, gradTop, 0, W); grad.addColorStop(0, tok('--background', 0)); grad.addColorStop(0.55, tok('--background', 0.85)); grad.addColorStop(1, bg);
    ctx.fillStyle = grad; ctx.fillRect(0, gradTop, W, W - gradTop);
    ctx.fillStyle = tok('--primary'); ctx.font = font('bold', 34);
    ctx.fillText(`나의 대화 습관 · ${title}`, W / 2, y); y += 92;
    ctx.fillStyle = tok('--foreground'); ctx.font = font('bold', 64);
    for (const l of titleLines) { ctx.fillText(l, W / 2, y); y += 74; }
    y += 6;
    ctx.fillStyle = tok('--muted-foreground'); ctx.font = font('normal', 34);
    for (const l of subLines) { ctx.fillText(l, W / 2, y); y += 44; }
    y += 28;
    ctx.fillStyle = tok('--foreground'); ctx.font = font('bold', 38);
    for (const l of qLines) { ctx.fillText(l, W / 2, y); y += 50; }
    ctx.fillStyle = tok('--muted-foreground', 0.8); ctx.font = font('normal', 30);
    ctx.fillText(PAGE_URL, W / 2, H - 40);
    return new Promise((res) => c.toBlob((b) => res(b), 'image/png'));
  }, [report, title, names]);

  const save = async () => {
    if (busy) return; setBusy(true);
    try {
      const blob = await renderCard(); if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `littletale-${result.type}.png`; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    } finally { setBusy(false); }
  };
  /** [패널 P3-A] 결과 자랑이 아니라 «오늘 밤 동화»를 같이 읽을 사람에게 — 글과 주소만. 공유 시트가 없으면 복사. */
  const sendTonight = async () => {
    const text = `${childSubject(childName)} 좋아할 오늘 밤 동화를 찾았어요. ${THEME_SHORT[theme]} 이야기예요. ${THEME_STORY_LINE[theme]}. 같이 읽어 줄래요?`;
    const url = 'https://littletale.co.kr';
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    try {
      if (nav.share) { await nav.share({ text, url }); setSent('shared'); return; }
      await navigator.clipboard.writeText(`${text} ${url}`); setSent('copied');
    } catch { /* 공유 취소·미지원 — 조용히 */ }
  };

  return (
    <article className="flex flex-col gap-5">
      {/* ── 대화 습관 카드 ── [v2] «~엄마» 대신 «~편이에요». [D5-A] 상위 % 줄은 뺐다. */}
      <section ref={cardRef} className="overflow-hidden rounded-3xl bg-card shadow-sm" aria-label="나의 대화 습관 카드">
        <div className="flex flex-col gap-2 p-5">
          <p className="text-sm font-semibold text-primary">나의 대화 습관 · {title}</p>
          <h1 className="text-2xl font-bold leading-tight tracking-tight break-keep sm:text-3xl">{report.headline}</h1>
          <p className="text-base text-muted-foreground break-keep">{report.blurb}</p>
          <div className="relative mt-2">
            <img src={report.img} alt="" className="aspect-[16/9] w-full rounded-2xl object-cover" loading="eager" decoding="async" />
            {result.warm && (
              <span className="absolute left-3 top-3 rounded-full bg-primary px-3 py-1 text-sm font-bold text-hero-ink">따뜻한</span>
            )}
          </div>
        </div>
      </section>

      {/* [P4-A] 인정이 먼저 — 접지 않고 유형 바로 밑에. */}
      <section className="flex flex-col gap-2 rounded-2xl bg-card p-5 shadow-sm" aria-label="이미 잘하고 있는 것">
        <p className="text-sm font-semibold text-primary">이미 잘하고 있는 것</p>
        <p className="text-lg font-semibold leading-snug break-keep">{report.good}</p>
        <p className="text-base text-muted-foreground break-keep">{report.next}</p>
      </section>

      {/* ── 두 축 + 고르신 답 ── [견본 3] 고르신 답은 « » 대신 인용 상자. */}
      <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm" aria-label="두 축의 위치">
        <ul className="flex flex-col gap-5">
          {PARENTING_AXES.filter((a) => a.id !== 'empathy').map((ax) => (
            <li key={ax.id}><PoleMeter label={ax.label} low={ax.low} high={ax.high} pct={polePercent(scores[ax.id])} /></li>
          ))}
        </ul>
        {quotes.length > 0 && <h2 className="text-base font-semibold break-keep">고르신 답에서 이런 모습이 보였어요</h2>}
        {quotes.length > 0 && (
          <ul className="flex flex-col gap-3" aria-label="고르신 장면">
            {quotes.map((q) => (
              <li key={q.scene} className="flex flex-col gap-1">
                <p className="text-sm text-muted-foreground break-keep">{q.scene}</p>
                <blockquote className="rounded-r-xl border-l-4 border-primary bg-primary/10 px-4 py-2.5 text-base font-semibold break-keep">{q.choice}</blockquote>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── 오늘 밤 이음매 (P2-A) — 이름 칸(D6-A)을 끼운다. ── */}
      <TonightChainCard
        chain={report.tonight} names={names} heroSubject={childSubject(childName)} callName={callName} theme={theme}
        onQuick={() => onTrial('quick')} onTogether={() => onTrial('together')}
        nameSlot={(
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold break-keep">아이 이름 <span className="font-normal text-muted-foreground">(선택 · 동화 주인공이 돼요)</span></span>
            <input
              type="text" value={childName} maxLength={CHILD_NAME_MAX} autoComplete="off"
              onChange={(e) => onChildName(e.target.value)} placeholder="예: 서아"
              className="min-h-12 rounded-xl border border-border bg-card px-4 text-base text-foreground placeholder:text-muted-foreground"
            />
          </label>
        )}
      />

      {/* ── 더 알아보기 — 접어 둔다. ── */}
      <details className="group rounded-2xl bg-card p-5 shadow-sm">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-base font-semibold break-keep">
          더 알아보기 · 조금 더 연습하면 좋은 것
          <span aria-hidden className="text-primary transition-transform group-open:rotate-180">▾</span>
        </summary>
        <div className="mt-4 flex flex-col gap-4">
          <p className="text-base leading-relaxed break-keep">{report.strength}</p>
          <p className="text-base leading-relaxed break-keep">{report.practice}</p>
          <div className="flex items-center gap-3 rounded-xl bg-primary/10 p-3">
            <img src={PARENTING_REPORTS[second].img} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" loading="lazy" decoding="async" />
            <p className="text-sm break-keep">
              {edges.length ? '가운데에 가까워요. ' : ''}나랑 가까운 유형은 <b>{PARENTING_REPORTS[second].label}</b>이에요.
            </p>
          </div>
        </div>
      </details>

      <FitTap />

      {/* [패널 D3-A] 두 테스트를 양쪽으로 잇는다. */}
      <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="아이 기질도 알아보기">
        <p className="text-base font-semibold break-keep">우리 아이는 어떤 아이일까?</p>
        <p className="text-sm text-muted-foreground break-keep">열두 장면 · 2분. 내 결과와 나란히 놓고 보세요.</p>
        <Button variant="outline" className="min-h-11 w-full" onClick={onChildTest}>우리 아이 알아보기 · 2분</Button>
      </section>

      {/* [P3-A] 공유는 작게. */}
      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <Button variant="ghost" className="text-sm text-muted-foreground underline underline-offset-4" onClick={save} disabled={busy}><Download aria-hidden />카드 저장</Button>
        <Button variant="ghost" className="text-sm text-muted-foreground underline underline-offset-4" onClick={sendTonight}><Send aria-hidden />할머니·아빠에게 오늘 밤 동화 보내기</Button>
      </div>
      {sent === 'copied' && <p role="status" className="text-center text-sm text-muted-foreground break-keep">보낼 글을 복사했어요. 메시지에 붙여 넣어 보내 주세요.</p>}

      <Button variant="ghost" className="self-center" onClick={onRetry}>처음부터 다시 해 보기</Button>
      {/* [PR3 #13] 카드를 지나면 아래에 1분 책 버튼. */}
      <StickyBookBar anchor={cardRef} label={`${callName ? `${callName} ` : ''}${THEME_SHORT[theme]} 동화 만들기 · 1분`} onClick={() => onTrial('quick')} />
    </article>
  );
};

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
        <p className="text-sm text-muted-foreground break-keep">고마워요. 답이 모여 다음 분의 결과가 더 정확해져요.</p>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" className="min-h-11 flex-1" onClick={() => pick('yes')}>맞아요</Button>
          <Button variant="outline" className="min-h-11 flex-1" onClick={() => pick('no')}>아니에요</Button>
        </div>
      )}
    </section>
  );
};
