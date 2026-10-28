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
 *  - [2026-10-26 편집장] «할머니·아빠에게 오늘 밤 동화 보내기» 링크는 뺐다 — 아직 책이 없어 글·주소만 갔고, 진짜 책 공유는 책장이 맡는다. 공유는 «다른 엄마 초대»(ShareInvite) 하나.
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
import { BookOpen, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/Footer';
import { SiteTopBar } from '@/components/SiteTopBar';
import { FreeBookLine } from '@/components/FreeBookLine';
import { TonightChainCard } from '@/components/TonightChainCard';
import { OtherTypes } from '@/components/OtherTypes';
import { CrossTestCard } from '@/components/CrossTestCard';
import { Quoted, ReportPoints } from '@/components/ReportPoints';
import { ShareInvite } from '@/components/ShareInvite';
import { StickyBookBar } from '@/components/StickyBookBar';
import { TestQuestionScreen } from '@/components/TestQuestionScreen';
import { useNightChrome } from '@/hooks/useNightChrome';
import { captureFunnelSource, trackFunnel } from '@/lib/funnelClient';
import { saveQuestHandoff } from '@/lib/questHandoff';
import { THEME_STORY_LINE, THEME_SHORT, THEME_VALUE } from '@/lib/themeStoryLines';
import {
  CHILD_TYPES,
  CHILD_NAME_MAX,
  CHILD_POLE_SCORE,
  CHILD_QUESTIONS,
  CHILD_REPORTS,
  askNames,
  buildChildResult,
  childCallName,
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
      {/* [2026-10-26 편집장 «top navi 에 리틀테일 그대로 둬서 누르면 랜딩으로»] 랜딩·책장과 같은 상단바. */}
      <SiteTopBar onLogo={() => void trackFunnel('creport_home_clicked')} />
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
            result={result} name={childName}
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
  result, name, onBook, onParentTest, onRetry,
}: {
  result: ChildResult; name: string;
  onBook: (mode: 'together' | 'quick') => void; onParentTest: () => void; onRetry: () => void;
}) => {
  const navigate = useNavigate();
  const { report, title, type, keywords } = result;
  const [busy, setBusy] = useState(false);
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
    const IMG_H = 720;
    /* [2026-10-26] 그림을 위 칸에 가둔다 — 안 가두면 cover 비율로 넘쳐 제목이 그림 위에 겹쳐 찍혔다(편집장 «공유용 사진 디자인이 이상해»). */
    if (img.naturalWidth) { const s = Math.max(W / img.naturalWidth, IMG_H / img.naturalHeight); const w = img.naturalWidth * s; const h = img.naturalHeight * s; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, IMG_H); ctx.clip(); ctx.drawImage(img, (W - w) / 2, (IMG_H - h) / 2, w, h); ctx.restore(); }
    ctx.textAlign = 'center';
    let y = IMG_H + 80;
    ctx.fillStyle = tok('--primary'); ctx.font = font('bold', 34); ctx.fillText('우리 아이 기질 카드', W / 2, y); y += 84;
    ctx.fillStyle = tok('--foreground'); ctx.font = font('bold', 70); ctx.fillText(heading, W / 2, y, W - PAD * 2); y += 56;
    const CW = (W - PAD * 2 - 24 * 2) / 3; const CH = 120;
    keywords.forEach((k, i) => {
      const cx = PAD + (i % 3) * (CW + 24); const cy = y + Math.floor(i / 3) * (CH + 24);
      ctx.fillStyle = tok('--primary'); ctx.beginPath(); ctx.roundRect(cx, cy, CW, CH, 24); ctx.fill();
      ctx.fillStyle = tok('--background'); ctx.font = font('bold', 30); ctx.fillText(k, cx + CW / 2, cy + CH / 2 + 12, CW - 24);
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

  return (
    <article className="flex flex-col gap-5">
      {/* [2026-10-26 리포트 본문 개편 — 판 ③] 위에서 아래로: 어떤 형 → 이런 아이 → 가르치기 → 키우기 → 키울 마음 → 그래서 이 동화(왜) → 다른 유형 → 엄마 테스트 → 공유.
          막대(두 축)·고르신 답·접힌 «더 알아보기»는 걷었다(편집장 «바 그래프 다 없애고 … 어떤 형인지, 어떻게 가르치고 키울지»). */}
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

      <ReportPoints title="이런 아이예요" items={report.traits} tone="sky" />
      <ReportPoints title="이렇게 도와주세요" items={report.help} tone="gold" />
      {/* [2026-10-26 색 회신 C] 키울 마음 = 금빛 카드 한 장 — 리포트에서 하나만 튀는 자리. */}
      <section className="flex flex-col gap-2 rounded-2xl bg-gradient-to-br from-hero-from to-hero-to p-5 text-hero-ink shadow-sm" aria-label="지금 키워 줄 마음">
        <h2 className="self-start rounded-full bg-hero-ink/15 px-3 py-1 text-sm font-semibold break-keep"><span className="text-hero-ink">지금 키워 줄 마음</span></h2>
        <p className="text-xl font-bold leading-snug break-keep">{report.grow.need}</p>
        <p className="text-base leading-relaxed break-keep"><Quoted text={report.mindWhy} onGold /></p>
      </section>

      <TonightChainCard
        title={`그래서 ${childCallName(name) ? `${childCallName(name)}에게` : '우리 아이에게'} 이 동화를 추천해요`}
        recommendPoints={report.bookPoints(askNames(name))}
        chain={report.tonight} names={askNames(name)} heroSubject={childSubject(name)} callName={callName} theme={theme}
        onQuick={() => onBook('quick')} onTogether={() => onBook('together')}
      />

      <OtherTypes items={CHILD_TYPES.filter((t) => t !== type).map((t) => ({
        key: t, label: CHILD_REPORTS[t].label, img: CHILD_REPORTS[t].img, blurb: CHILD_REPORTS[t].blurb,
        book: `${THEME_SHORT[CHILD_REPORTS[t].grow.theme]} 동화 · ${THEME_VALUE[CHILD_REPORTS[t].grow.theme]}`,
      }))} />

      <ShareInvite
        testPath="/child-report" stage="creport_shared" onSaveCard={save}
        inviteText="4~8세 아이 기질 테스트예요. 2분이면 우리 아이가 어떤 아이인지 알 수 있어요."
        kakaoTitle={`우리 아이는 ${title}`} kakaoDesc="4~8세 아이 기질 테스트 · 2분" buttonTitle="우리 아이도 해 보기"
      />

      <FitTap />

      <CrossTestCard
        label="나는 어떤 엄마일까" question="그렇다면, 나는 어떤 엄마일까?"
        line={`${childSubject(name)} ${title}이라면, 엄마의 대화 습관과는 잘 맞을까요?`}
        cta="나는 어떤 엄마일까? 알아보기" onClick={onParentTest}
      />

      <p className="text-center text-xs text-muted-foreground break-keep">임상 검사나 진단이 아니에요. 동화를 만드는 사람들이 아이와 더 잘 지내려고 만든 성향 참고 자료예요.</p>
      <div className="flex flex-col items-center gap-1">
        <Button variant="ghost" onClick={onRetry}>다른 아이로 다시 해 보기</Button>
        {/* [2026-10-26] 처음 온 엄마가 «리틀테일이 뭐 하는 곳인지» 볼 길 — 작게(1분 버튼에서 사람을 빼 가지 않게). */}
        <button type="button" className="text-sm text-muted-foreground underline underline-offset-4" onClick={() => { void trackFunnel('creport_home_clicked'); navigate('/'); window.scrollTo(0, 0); }}>리틀테일 둘러보기 · 샘플 동화 보기</button>
      </div>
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
    /* [2026-10-26 편집장 «하단이 지저분하다»] 카드 없이 한 줄 — 수용도 게이트(맞아요 70%)는 그대로 센다. */
    <div className="flex items-center justify-between gap-3 px-1" role="group" aria-label="결과가 맞나요">
      <p className="text-sm text-muted-foreground break-keep">이 결과, 우리 아이랑 맞나요?</p>
      {fit ? (
        <p className="shrink-0 text-sm text-muted-foreground">고마워요</p>
      ) : (
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => pick('yes')}>맞아요</Button>
          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => pick('no')}>아니에요</Button>
        </div>
      )}
    </div>
  );
};
