/**
 * ParentingTest — `/parenting-test` 「당신은 상위 몇 % 엄마인가요?」 **리드 마그넷**(광고 진입 상품).
 *
 * [2026-10-18 편집장 «단순히 육아 정보를 주는 PDF가 아니라, 엄마가 자기 양육 방식을 진단하고 맞춤 조언을 받은 다음
 *  리틀테일을 직접 경험해 보도록 만드는 인터랙티브 리드 마그넷»]
 * [2026-10-18 편집장 결정 1-A 2축 사분면 · 2-A 16문항 — 설계 `docs/superpowers/specs/2026-10-18-parenting-test-design.md`]
 *
 * 퍼널(편집장 설계 ①~⑤): 광고 → 이 화면(테스트) → 맞춤 리포트 → 리틀테일 소개(리포트 안에 자연스럽게) → 무료 체험(랜딩).
 * 다섯 지표가 각각 자기 단계를 가진다 — `ptest_view`(시작률 분모) · `ptest_started`(시작률) · `ptest_done`(완주율) ·
 * `ptest_cta_clicked`(결과 페이지 전환율) · 체험 시작은 랜딩의 기존 단계가 잇는다(`landing_view` → …).
 * 품질 게이트(설계 §5): `ptest_type_*` 유형 분포 · `ptest_item_*` 문항 분포 · `ptest_lead|talk_*` 축 분포 · `ptest_fit_*` 「맞아요」.
 *
 * 하지 않는 것:
 *  - **연락처를 받지 않는다**(이메일·전화). 수집 항목이 늘면 처리방침 §2 표와 `LEGAL_VERSION`이 바뀐다
 *    (= 전 유저 재동의, `DEMAND-TESTS.md` 머리말). 리포트는 그 자리에서 보여 준다 — PDF를 보내지 않는다.
 *  - 답을 서버에 저장하지 않는다. 단계 이름만 센다(PII 0 계약 — `clientFunnelStages.ts`).
 *
 * 테마: 틀 화면이라 밤(DESIGN §3-N). 긴 글 화면이 아니라(약관처럼 낮이 아니다) 랜딩과 같은 톤으로 이어진다.
 * 광고 링크: `littletale.co.kr/parenting-test?src=<꼬리표>` — 출처는 여기서 세션에 담겨 랜딩까지 따라간다(`captureFunnelSource`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProgressStars } from '@/components/ui/ProgressStars';
import { Footer } from '@/components/Footer';
import { useNightChrome } from '@/hooks/useNightChrome';
import { captureFunnelSource, trackFunnel } from '@/lib/funnelClient';
import { supabase } from '@/integrations/supabase/client';
import {
  PARENTING_AXES,
  PARENTING_QUESTIONS,
  PARENTING_REPORTS,
  PTEST_MIN_SAMPLE,
  SCALE_FREQUENCY,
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
  type ParentingResult,
  type PtestDistribution,
} from '@/lib/parentingTest';
import { cn } from '@/lib/utils';

/**
 * 체험 CTA가 보내는 곳. 🔴 **`?lp=a` = 옛 가치 랜딩(L7 «잔소리 대신, 아이가 주인공인 동화로» · 대화 카드)**.
 * 기본 랜딩(L10)은 엄마표 영어 메시지라, 방금 「아이 마음 듣기」 리포트를 읽은 엄마가 영어 랜딩에 떨어지면
 * 메시지가 끊긴다. 리포트의 약속(대화의 출발점)과 같은 말을 하는 판으로 보낸다 — `landingVariant.ts`.
 * **편집장 결정 2-A(2026-10-18)** — 영어 메인(L10)은 기각. 되돌리기 쉬움(이 한 줄). 반증 실험은 결정 브리프에.
 */
export const PARENTING_TEST_CTA_PATH = '/?lp=a';

const TOTAL = PARENTING_QUESTIONS.length;

type Step = 'intro' | 'report' | number;

const ParentingTest = () => {
  useNightChrome();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState<Step>('intro');
  const [answers, setAnswers] = useState<Record<string, ParentingAnswer>>({});
  /** 실제 참여자 분포 — 리포트가 뜰 때 한 번 읽는다. `null` = 아직/실패(그때는 백분위 칸을 안 그린다 — 거짓말보다 공백). */
  const [dist, setDist] = useState<PtestDistribution | null>(null);
  /* 답을 누르면 같은 자리에 다음 문항의 보기가 오므로 더블탭이 다음 문항의 오답이 된다(검수 W4) — 넘긴 직후 잠깐 잠근다. */
  const lockUntil = useRef(0);

  useEffect(() => {
    captureFunnelSource(location.search);
    void trackFunnel('ptest_view');
    const prev = document.title;
    document.title = '당신은 상위 몇 % 엄마인가요? · 5분 양육 습관 테스트 — Little Tale';
    return () => { document.title = prev; };
    // 출처·방문은 첫 로드에 한 번 — 질문을 넘길 때마다 다시 세지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const result = useMemo(() => (step === 'report' ? buildParentingResult(answers as ParentingAnswers) : null), [step, answers]);

  const totalScore = useMemo(() => (step === 'report' ? parentingTotalScore(answers as ParentingAnswers) : null), [step, answers]);

  useEffect(() => {
    if (!result || totalScore === null) return;
    void trackFunnel('ptest_done');
    void trackFunnel(`ptest_type_${result.type}`);
    /* 분포에 내 총점을 보탠다 — 세션에서 다시 풀어도 한 번만(`ptest_score` 키). 안 그러면 한 사람이 분포를 여러 번 민다. */
    void trackFunnel(ptestScoreStage(totalScore), 'ptest_score');
    /* 두 축의 총점 — 컷을 실측 중앙값으로 옮길 때(설계 §5) · 경계 비율. 같은 세션 1회 키. */
    void trackFunnel(ptestAxisStage('lead', answers as ParentingAnswers), 'ptest_lead');
    void trackFunnel(ptestAxisStage('talk', answers as ParentingAnswers), 'ptest_talk');
    let alive = true;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('parenting-test-stats', { body: {} });
        const counts = (data as { counts?: unknown } | null)?.counts;
        if (alive && !error && counts && typeof counts === 'object') setDist(counts as PtestDistribution);
      } catch { /* 분포를 못 읽으면 백분위 칸만 비운다 — 리포트는 그대로 */ }
    })();
    return () => { alive = false; };
    // answers 는 리포트가 뜬 뒤 바뀌지 않는다(다시 하기는 intro 로 돌아간다) — result 가 그 스냅샷의 대리다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, totalScore]);

  const answer = useCallback((qid: string, v: ParentingAnswer, index: number) => {
    const now = Date.now();
    if (now < lockUntil.current) return;
    lockUntil.current = now + 350;
    if (index === 0 && Object.keys(answers).length === 0) void trackFunnel('ptest_started');
    /* 문항별 응답 분포(설계 §5 — 한 보기 70% 초과면 죽은 문항). 문항당 세션 1회 — 이전으로 돌아가 고쳐도 첫 답만 센다. */
    void trackFunnel(ptestItemStage(qid, v), `ptest_item_${qid}`);
    setAnswers((prev) => ({ ...prev, [qid]: v }));
    setStep(index + 1 >= TOTAL ? 'report' : index + 1);
  }, [answers]);

  const goTrial = () => {
    void trackFunnel('ptest_cta_clicked');
    navigate(PARENTING_TEST_CTA_PATH);
  };

  return (
    <div className="theme-night min-h-[100dvh] bg-background font-sans text-foreground antialiased">
      <main id="main" className="mx-auto w-full max-w-xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        {step === 'intro' && <Intro onStart={() => setStep(0)} />}
        {typeof step === 'number' && (
          <Question
            index={step}
            value={answers[PARENTING_QUESTIONS[step].id]}
            onAnswer={(v) => answer(PARENTING_QUESTIONS[step].id, v, step)}
            onBack={() => setStep(step === 0 ? 'intro' : step - 1)}
          />
        )}
        {step === 'report' && result && (
          <Report result={result} score={totalScore ?? 0} dist={dist} onTrial={goTrial} onRetry={() => { setAnswers({}); setDist(null); setStep('intro'); }} />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ParentingTest;

/* ───────────────────────────── 첫 화면 ───────────────────────────── */

const Intro = ({ onStart }: { onStart: () => void }) => (
  <section className="flex flex-col gap-8">
    <header className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-primary">5분 양육 습관 테스트</p>
      <h1 className="text-3xl font-bold leading-tight tracking-tight break-keep sm:text-4xl">
        당신은 상위 몇 % 엄마인가요?
      </h1>
      <p className="text-lg text-muted-foreground break-keep">우리 아이와의 관계를 알아보세요.</p>
    </header>

    <div className="rounded-2xl bg-card p-5 shadow-sm">
      <p className="text-base font-semibold break-keep">내가 아이에게 잘하고 있는 것과, 놓치고 있는 것은?</p>
      <p className="mt-1 text-sm text-muted-foreground break-keep">
        나의 양육 습관을 돌아보고, 오늘부터 바꿀 수 있는 한 가지를 찾아보세요.
      </p>
      <ul className="mt-4 flex flex-col gap-2 text-sm">
        {['나의 양육 유형과 두 축의 위치, 공감 점수', '내가 이미 잘하고 있는 것 · 조금 더 연습하면 좋은 것', '오늘 밤 아이에게 그대로 물어볼 질문 두 개'].map((t) => (
          <li key={t} className="flex gap-2 break-keep">
            <span aria-hidden className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            {t}
          </li>
        ))}
      </ul>
    </div>

    <div className="flex flex-col items-stretch gap-3">
      <Button size="xl" className="w-full font-extrabold" onClick={onStart}>
        테스트 시작하기
      </Button>
      <p className="text-center text-sm text-muted-foreground break-keep">
        {TOTAL}문항 · 약 4분 · 「상위 몇 %」는 참여한 엄마들의 응답과 견준 숫자예요.
      </p>
    </div>
  </section>
);

/* ───────────────────────────── 질문 ───────────────────────────── */

const Question = ({
  index, value, onAnswer, onBack,
}: { index: number; value?: ParentingAnswer; onAnswer: (v: ParentingAnswer) => void; onBack: () => void }) => {
  const q = PARENTING_QUESTIONS[index];
  /* 상황형은 보기가 행동이고 점수를 든다(점수 순이 아니다 — 정답이 안 보이게). 빈도형은 보기 순서 = 1~5점. */
  const choices: readonly { label: string; score: ParentingAnswer }[] =
    q.options ?? (q.scale ?? SCALE_FREQUENCY).map((label, i) => ({ label, score: (i + 1) as ParentingAnswer }));
  return (
    <section className="flex flex-col gap-6" aria-live="polite">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          이전
        </button>
        <p className="text-sm text-muted-foreground">{index + 1} / {TOTAL}</p>
      </div>
      {/* 16개가 390px 폰에서 한 줄에 들어가게 간격을 줄인다(기본 gap-1.5 는 한 개가 둘째 줄로 떨어졌다 — 실측). */}
      <ProgressStars total={TOTAL} current={index + 1} className="flex-wrap gap-1" />

      <h2 className="text-xl font-semibold leading-snug break-keep sm:text-2xl">{q.text}</h2>

      <div className="flex flex-col gap-2" role="radiogroup" aria-label={q.text}>
        {choices.map(({ label, score }) => {
          const on = value === score;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onAnswer(score)}
              className={cn(
                'min-h-12 w-full rounded-xl border px-4 py-3 text-left text-base transition-colors break-keep',
                on ? 'border-primary bg-primary/15 font-semibold' : 'border-border bg-card hover:bg-muted/50',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>
    </section>
  );
};

/* ───────────────────────────── 리포트 ───────────────────────────── */

const Report = ({
  result, score, dist, onTrial, onRetry,
}: { result: ParentingResult; score: number; dist: PtestDistribution | null; onTrial: () => void; onRetry: () => void }) => {
  /* 「따뜻한」은 유형 이름 바로 앞에 — 「아이의 마음을 먼저 헤아리는 따뜻한 공감 대화형 엄마」. */
  const { report, scores, second, edges, title } = result;
  const edgeLabels = edges.map((e) => PARENTING_AXES.find((a) => a.id === e)!.label);
  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-primary">MY PARENTING REPORT</p>
        <h1 className="text-2xl font-bold leading-tight tracking-tight break-keep sm:text-3xl">
          나는 {report.headline.replace(report.label, title)}
        </h1>
        <p className="text-sm text-muted-foreground break-keep">
          두 축의 위치가 유형을 정하고, 공감은 강점으로 따로 봐요. 아래 「상위 몇 %」만 다른 엄마들의 응답과 견준 숫자예요.
        </p>
      </header>

      <Percentile score={score} dist={dist} />

      <section className="rounded-2xl bg-card p-5 shadow-sm" aria-label="두 축의 위치">
        <ul className="flex flex-col gap-4">
          {PARENTING_AXES.filter((a) => a.id !== 'empathy').map((ax) => {
            const pct = polePercent(scores[ax.id]);
            return (
              <li key={ax.id} className="flex flex-col gap-1.5">
                <p className="text-sm font-semibold break-keep">{ax.label}</p>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={cn('break-keep', pct < 50 ? 'font-semibold' : 'text-muted-foreground')}>{ax.low} {100 - pct}%</span>
                  <span className={cn('break-keep', pct >= 50 ? 'font-semibold' : 'text-muted-foreground')}>{ax.high} {pct}%</span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted/40" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${ax.label}: ${ax.high} ${pct}%`}>
                  <div className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(pct, 3)}%` }} />
                  <span aria-hidden className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
                </div>
                <p className="text-sm text-muted-foreground break-keep">{ax.hint}</p>
              </li>
            );
          })}
          <li className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              {/* 「강점」 라벨은 따뜻할 때만 — 낮은 점수 옆에 강점이라 적으면 막대와 모순된다(검수 3차 W1). */}
              <p className="text-sm font-semibold break-keep">감정 공감 <span className="font-normal text-muted-foreground">{result.warm ? '· 강점' : '· 연습 중'}</span></p>
              <span className="text-sm text-muted-foreground">{scores.empathy.toFixed(1)} / 5</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted/40" role="meter" aria-valuemin={1} aria-valuemax={5} aria-valuenow={scores.empathy} aria-label="감정 공감">
              <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.max(polePercent(scores.empathy), 3)}%` }} />
            </div>
            <p className="text-sm text-muted-foreground break-keep">{PARENTING_AXES[2].hint}{result.warm ? ' — 「따뜻한」이 붙는 점수예요.' : ''}</p>
          </li>
        </ul>
        {edges.length > 0 && (
          <p className="mt-4 rounded-xl bg-primary/10 px-4 py-3 text-sm break-keep">
            {edgeLabels.join('·')} 축이 가운데 가까이 있어요. <b>{PARENTING_REPORTS[second].label}</b>의 조언도 같이 보면 좋아요.
          </p>
        )}
      </section>

      <ReportCard title="당신이 이미 잘하고 있는 것">{report.strength}</ReportCard>
      <ReportCard title="조금 더 연습하면 좋은 것">{report.practice}</ReportCard>

      <section className="rounded-2xl border border-primary/40 bg-card p-5 shadow-sm">
        <h2 className="text-base font-semibold text-primary break-keep">오늘 밤 실천할 한 가지</h2>
        <p className="mt-2 text-base break-keep">{report.tonight.lead}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {report.tonight.questions.map((q) => (
            <li key={q} className="rounded-xl bg-primary/10 px-4 py-3 text-lg font-semibold break-keep">
              “{q}”
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl bg-card p-5 shadow-sm">
        {/* 경계 밖(두 축이 또렷)이면 「가까운」이 부정확하다(검수 3차 W2) — 문구를 낮춘다. */}
        <h2 className="text-base font-semibold break-keep">{edges.length ? '당신과 가까운 다른 유형' : '다른 유형의 조언도 하나'}</h2>
        <p className="mt-2 text-base break-keep">
          <b>{PARENTING_REPORTS[second].label}</b> — {PARENTING_REPORTS[second].headline}. 그쪽의 오늘 밤 질문도 하나 가져가 보세요: “{PARENTING_REPORTS[second].tonight.questions[0]}”
        </p>
      </section>

      <FitTap />

      <section className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm">
        <h2 className="text-lg font-semibold break-keep">아이의 마음을 듣는 시간을 더 쉽게 만들고 싶다면?</h2>
        <p className="text-sm font-semibold text-primary">리틀테일 | 아이가 직접 만드는 AI 동화책</p>
        <p className="text-base break-keep">
          아이가 이야기의 갈림길을 직접 고르고 만들어 가는 동안, 엄마는 평소 대화만으로는 듣기 어려웠던
          아이의 생각을 만날 수 있어요. 책을 만든 뒤에는 이야기와 이어지는 질문으로 대화를 이어갈 수 있고요.
        </p>
        <p className="text-base break-keep">{report.bridge}</p>
        <Button size="xl" className="w-full font-extrabold" onClick={onTrial}>
          아이와 함께 첫 동화 만들기
        </Button>
        <p className="text-center text-sm text-muted-foreground break-keep">미리보기 무료 · 카드 등록 없이</p>
      </section>

      <Button variant="ghost" className="self-center" onClick={onRetry}>
        처음부터 다시 해 보기
      </Button>
    </article>
  );
};

/** 「맞아요 / 아니에요」 1탭 — 수용도 게이트(설계 §5, 맞아요 70% 이상). 세션 1회. 응답 뒤에는 고맙다는 한 줄. */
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

/**
 * 「지금까지 참여한 엄마 N명 중 상위 X%」 — **실제 참여자 분포**(편집장 결정 1-A). 가정 기준선 백분위는 기각.
 * 표본이 `PTEST_MIN_SAMPLE` 미만이면 숫자를 미루고 그 사실을 말한다. 분포를 못 읽으면(`dist === null`) 칸을 안 그린다.
 */
const Percentile = ({ score, dist }: { score: number; dist: PtestDistribution | null }) => {
  if (!dist) return null;
  const n = ptestSampleSize(dist);
  if (n < PTEST_MIN_SAMPLE) {
    return (
      <section className="rounded-2xl bg-card p-5 shadow-sm" aria-label="상위 몇 %">
        <p className="text-sm font-semibold text-primary">상위 몇 % 엄마인가요?</p>
        <p className="mt-1 text-base break-keep">
          지금까지 {n}명이 참여했어요. {PTEST_MIN_SAMPLE}명이 넘으면 참여한 엄마들 가운데 상위 몇 %인지 보여 드려요.
        </p>
      </section>
    );
  }
  const top = ptestTopPercent(score, dist);
  return (
    <section className="rounded-2xl bg-card p-5 shadow-sm" aria-label="상위 몇 %">
      <p className="text-sm font-semibold text-primary">지금까지 참여한 엄마 {n}명 중</p>
      <p className="mt-1 text-3xl font-bold tracking-tight">상위 {top}%</p>
      <p className="mt-1 text-sm text-muted-foreground break-keep">
        열여섯 문항 총점 {score}점을 참여자 분포에 놓은 자리예요. 참여가 쌓이면 숫자가 조금씩 움직여요.
      </p>
    </section>
  );
};

const ReportCard = ({ title, children }: { title: string; children: string }) => (
  <section className="rounded-2xl bg-card p-5 shadow-sm">
    <h2 className="text-base font-semibold break-keep">{title}</h2>
    <p className="mt-2 text-base leading-relaxed break-keep">{children}</p>
  </section>
);
